import { Router } from 'express';
import { createAutoInvoiceForOrder, db, serializeInvoice, serializeOrder } from '../db.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';

const router = Router();

function getSetting(key, fallback) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : fallback;
}

function computeOrderTotals(items, couponCode) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('Cart is empty.');
  }

  let subtotal = 0;
  const resolvedItems = [];

  for (const item of items) {
    const qty = Math.max(1, Math.min(20, Number(item.quantity) || 1));
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(Number(item.productId));
    if (!product) {
      throw new Error(`Product ID ${item.productId} does not exist.`);
    }
    if (product.stock < qty) {
      throw new Error(`Insufficient stock for ${product.name} (${product.stock} left).`);
    }
    const images = JSON.parse(product.images_json || '[]');
    subtotal += product.price_inr * qty;
    resolvedItems.push({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      price_inr: product.price_inr,
      quantity: qty,
      size: String(item.size || 'M'),
      color: String(item.color || 'Midnight Black'),
      image: images[0] || '/images/prod-oversized-tee.jpg',
    });
  }

  let discount = 0;
  let validCoupon = null;
  if (couponCode && String(couponCode).trim()) {
    const code = String(couponCode).trim().toUpperCase();
    const coupon = db
      .prepare('SELECT * FROM coupons WHERE code = ? AND active = 1')
      .get(code);
    if (!coupon) {
      throw new Error('Invalid or inactive coupon code.');
    }
    if (coupon.used_count >= coupon.max_uses) {
      throw new Error('Coupon redemption limit reached.');
    }
    if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
      throw new Error('Coupon has expired.');
    }
    if (subtotal < coupon.min_order_inr) {
      throw new Error(`Minimum order of ₹${coupon.min_order_inr.toLocaleString('en-IN')} required for ${code}.`);
    }
    if (coupon.discount_type === 'percent') {
      discount = Math.round((subtotal * coupon.discount_value) / 100);
    } else {
      discount = Math.min(subtotal, coupon.discount_value);
    }
    validCoupon = coupon.code;
  }

  const freeThreshold = Number(getSetting('free_shipping_threshold_inr', '4999'));
  const standardShipping = Number(getSetting('standard_shipping_inr', '199'));
  const shipping = subtotal - discount >= freeThreshold ? 0 : standardShipping;
  const total = Math.max(0, subtotal - discount + shipping);

  return { resolvedItems, subtotal, discount, shipping, total, validCoupon };
}

router.post('/validate-coupon', (req, res) => {
  const { code, subtotal = 0 } = req.body || {};
  if (!code) {
    return res.status(400).json({ error: 'Coupon code is required.' });
  }
  const normalized = String(code).trim().toUpperCase();
  const coupon = db
    .prepare('SELECT * FROM coupons WHERE code = ? AND active = 1')
    .get(normalized);

  if (!coupon) {
    return res.status(404).json({ error: 'Coupon code not found or inactive.' });
  }
  if (coupon.used_count >= coupon.max_uses) {
    return res.status(400).json({ error: 'This coupon has reached its usage limit.' });
  }
  if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
    return res.status(400).json({ error: 'This coupon has expired.' });
  }
  if (Number(subtotal) < coupon.min_order_inr) {
    return res.status(400).json({
      error: `Add ₹${(coupon.min_order_inr - Number(subtotal)).toLocaleString('en-IN')} more to apply ${normalized}.`,
    });
  }

  const discount =
    coupon.discount_type === 'percent'
      ? Math.round((Number(subtotal) * coupon.discount_value) / 100)
      : Math.min(Number(subtotal), coupon.discount_value);

  res.json({
    valid: true,
    code: coupon.code,
    discount_type: coupon.discount_type,
    discount_value: coupon.discount_value,
    discount_inr: discount,
  });
});

router.post('/', optionalAuth, (req, res) => {
  const {
    customerName,
    customerEmail,
    customerPhone,
    shippingAddress,
    items,
    couponCode,
    paymentMethod = 'COD',
  } = req.body || {};

  if (!customerName || !customerEmail || !customerPhone || !shippingAddress) {
    return res.status(400).json({ error: 'Customer and shipping address details are required.' });
  }
  if (paymentMethod !== 'COD') {
    return res.status(400).json({ error: 'Only Cash on Delivery (COD) is supported.' });
  }
  if (getSetting('cod_enabled', 'true') !== 'true') {
    return res.status(400).json({ error: 'Cash on Delivery is currently disabled.' });
  }

  let totals;
  try {
    totals = computeOrderTotals(items, couponCode);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  const paymentStatus = 'cod_pending';
  const orderNumber = `NW-2026-${Math.floor(1000 + Math.random() * 9000)}${String(Date.now()).slice(-2)}`;
  const timestampIst = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST';
  const initialEvents = [
    {
      status: 'Placed',
      time: timestampIst,
      note: 'Cash on Delivery (COD) order placed.',
    },
  ];
  const initialStatus = 'Placed';

  try {
    db.exec('BEGIN');

    const updateStock = db.prepare(
      'UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?'
    );
    for (const item of totals.resolvedItems) {
      const result = updateStock.run(item.quantity, item.productId, item.quantity);
      if (result.changes === 0) {
        throw new Error(`Insufficient stock for ${item.name}.`);
      }
    }

    if (totals.validCoupon) {
      db.prepare('UPDATE coupons SET used_count = used_count + 1 WHERE code = ?').run(
        totals.validCoupon
      );
    }

    const insertResult = db
      .prepare(
        `INSERT INTO orders (
          order_number, user_id, customer_name, customer_email, customer_phone,
          shipping_address_json, items_json, subtotal_inr, discount_inr, shipping_inr, total_inr,
          coupon_code, payment_method, payment_status, razorpay_order_id, razorpay_payment_id,
          upi_reference, order_status, tracking_events_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        orderNumber,
        req.user ? req.user.id : null,
        String(customerName).trim(),
        String(customerEmail).trim().toLowerCase(),
        String(customerPhone).trim(),
        JSON.stringify(shippingAddress),
        JSON.stringify(totals.resolvedItems),
        totals.subtotal,
        totals.discount,
        totals.shipping,
        totals.total,
        totals.validCoupon,
        'COD',
        paymentStatus,
        null,
        null,
        null,
        initialStatus,
        JSON.stringify(initialEvents)
      );

    db.exec('COMMIT');
    const created = db.prepare('SELECT * FROM orders WHERE id = ?').get(insertResult.lastInsertRowid);
    const invoice = createAutoInvoiceForOrder(created);
    res.status(201).json({ order: serializeOrder(created), invoice });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: err.message || 'Could not place order.' });
  }
});

router.get('/my', requireAuth, (req, res) => {
  const rows = db
    .prepare('SELECT * FROM orders WHERE user_id = ? OR customer_email = ? ORDER BY id DESC')
    .all(req.user.id, req.user.email);
  res.json({ orders: rows.map(serializeOrder) });
});

router.get('/invoice/:orderNumber', (req, res) => {
  const { orderNumber } = req.params;
  const orderRow = db
    .prepare('SELECT * FROM orders WHERE UPPER(order_number) = UPPER(?)')
    .get(String(orderNumber).trim());
  if (!orderRow) {
    return res.status(404).json({ error: `Order ${orderNumber} not found.` });
  }
  const invoice = createAutoInvoiceForOrder(orderRow);
  res.json({ invoice });
});

router.get('/track/:orderNumber', (req, res) => {
  const { orderNumber } = req.params;
  const row = db
    .prepare('SELECT * FROM orders WHERE UPPER(order_number) = UPPER(?)')
    .get(String(orderNumber).trim());
  if (!row) {
    return res.status(404).json({ error: `Order ${orderNumber} not found.` });
  }
  const order = serializeOrder(row);
  const invRow = db.prepare('SELECT * FROM invoices WHERE order_id = ?').get(order.id);
  const invoice = invRow ? serializeInvoice(invRow) : createAutoInvoiceForOrder(row);
  // Redact full street line on public track lookup unless only summary is needed
  res.json({
    order: {
      order_number: order.order_number,
      customer_name: order.customer_name,
      city: order.shipping_address?.city || '',
      state: order.shipping_address?.state || '',
      items: order.items,
      total_inr: order.total_inr,
      payment_method: order.payment_method,
      payment_status: order.payment_status,
      order_status: order.order_status,
      tracking_events: order.tracking_events,
      created_at: order.created_at,
      invoice_number: invoice?.invoice_number || null,
    },
    invoice,
  });
});

export default router;
