import { Router } from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import multer from 'multer';
import { createAutoInvoiceForOrder, db, serializeInvoice, serializeOrder, UPLOADS_DIR } from '../db.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';

const router = Router();

const proofStorage = multer.diskStorage({
  destination: UPLOADS_DIR,
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.png';
    cb(null, `upi-proof-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`);
  },
});

const uploadProof = multer({
  storage: proofStorage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (['.jpg', '.jpeg', '.png', '.webp'].includes(ext) || file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, or WEBP screenshots are allowed.'));
    }
  },
});

function getSetting(key, fallback) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : fallback;
}

function getUpiConfig() {
  const upiId = (process.env.UPI_VPA || getSetting('upi_vpa', '8333850878@fam')).trim();
  const payeeName = (process.env.UPI_PAYEE_NAME || getSetting('upi_payee_name', 'Next Way')).trim();
  return { upiId, payeeName };
}

function buildUpiDeepLink({ upiId, payeeName, amount, orderNumber }) {
  return `upi://pay?pa=${upiId}&pn=${encodeURIComponent(payeeName)}&am=${Number(amount)}&cu=INR&tn=${encodeURIComponent(orderNumber)}`;
}

function generateUniqueOrderId() {
  const istParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date()); // YYYY-MM-DD
  const yyyymmdd = istParts.replace(/-/g, '');
  for (let i = 0; i < 8; i++) {
    const suffix = String(Math.floor(1000 + Math.random() * 9000));
    const candidate = `NW-${yyyymmdd}-${suffix}`;
    const exists = db.prepare('SELECT id FROM orders WHERE order_number = ?').get(candidate);
    if (!exists) return candidate;
  }
  return `NW-${yyyymmdd}-${String(Date.now()).slice(-4)}`;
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

router.post('/payment-proof-upload', uploadProof.single('screenshot'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Payment screenshot file is required.' });
  }
  res.status(201).json({ url: `/uploads/${req.file.filename}` });
});

router.post('/', optionalAuth, (req, res) => {
  const {
    customerName,
    customerEmail = '',
    customerPhone,
    shippingAddress,
    items,
    couponCode,
    paymentMethod = 'UPI',
  } = req.body || {};

  if (!customerName || !customerPhone || !shippingAddress) {
    return res.status(400).json({ error: 'Customer name, phone, and shipping address are required.' });
  }
  if (!['UPI', 'COD'].includes(paymentMethod)) {
    return res.status(400).json({ error: 'Unsupported payment method. Choose UPI QR or COD.' });
  }
  if (paymentMethod === 'COD' && getSetting('cod_enabled', 'true') !== 'true') {
    return res.status(400).json({ error: 'Cash on Delivery is currently disabled.' });
  }

  let totals;
  try {
    totals = computeOrderTotals(items, couponCode);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  const orderNumber = generateUniqueOrderId();
  const { upiId, payeeName } = getUpiConfig();
  const upiDeepLink =
    paymentMethod === 'UPI'
      ? buildUpiDeepLink({ upiId, payeeName, amount: totals.total, orderNumber })
      : null;

  const paymentStatus = paymentMethod === 'COD' ? 'cod_pending' : 'pending';
  const initialStatus = paymentMethod === 'COD' ? 'Placed' : 'Pending';
  const statusNote =
    paymentMethod === 'COD'
      ? 'Cash on Delivery (COD) order placed.'
      : `UPI QR generated for ₹${totals.total.toLocaleString('en-IN')} (${upiId}). Awaiting customer payment proof.`;

  const timestampIst = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST';
  const initialEvents = [
    {
      status: initialStatus,
      time: timestampIst,
      note: statusNote,
    },
  ];
  const resolvedEmail = String(customerEmail || '').trim().toLowerCase() || `guest-${orderNumber.toLowerCase()}@nextway.in`;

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
        resolvedEmail,
        String(customerPhone).trim(),
        JSON.stringify(shippingAddress),
        JSON.stringify(totals.resolvedItems),
        totals.subtotal,
        totals.discount,
        totals.shipping,
        totals.total,
        totals.validCoupon,
        paymentMethod,
        paymentStatus,
        null,
        null,
        upiDeepLink,
        initialStatus,
        JSON.stringify(initialEvents)
      );

    db.exec('COMMIT');
    const created = db.prepare('SELECT * FROM orders WHERE id = ?').get(insertResult.lastInsertRowid);
    const invoice = createAutoInvoiceForOrder(created);
    res.status(201).json({
      order: serializeOrder(created),
      invoice,
      upiDeepLink,
      upiId,
      payeeName,
      amount: totals.total,
    });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: err.message || 'Could not place order.' });
  }
});

router.post('/:orderNumber/submit-payment', (req, res) => {
  const { orderNumber } = req.params;
  const { transactionId = '', screenshotUrl = '' } = req.body || {};
  const cleanTxn = String(transactionId).trim();
  const cleanShot = String(screenshotUrl).trim();

  if (cleanTxn.length < 4 && !cleanShot) {
    return res.status(400).json({
      error: 'Please enter a valid UPI Transaction ID / UTR or upload a payment screenshot.',
    });
  }

  const row = db
    .prepare('SELECT * FROM orders WHERE UPPER(order_number) = UPPER(?)')
    .get(String(orderNumber).trim());
  if (!row) {
    return res.status(404).json({ error: `Order ${orderNumber} not found.` });
  }

  const events = JSON.parse(row.tracking_events_json || '[]');
  const timestampIst = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST';
  events.push({
    status: 'Pending',
    time: timestampIst,
    note: `Payment proof submitted${cleanTxn ? ` (Txn ID: ${cleanTxn})` : ''}${cleanShot ? ' + screenshot uploaded' : ''}. Verification in progress.`,
  });

  db.prepare(
    `UPDATE orders
     SET upi_transaction_id = COALESCE(NULLIF(?, ''), upi_transaction_id),
         payment_screenshot_url = COALESCE(NULLIF(?, ''), payment_screenshot_url),
         payment_submitted_at = datetime('now'),
         order_status = 'Pending',
         tracking_events_json = ?,
         updated_at = datetime('now')
     WHERE id = ?`
  ).run(cleanTxn, cleanShot, JSON.stringify(events), row.id);

  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(row.id);
  const invRow = db.prepare('SELECT * FROM invoices WHERE order_id = ?').get(row.id);
  res.json({
    ok: true,
    message: 'Your payment is being verified by our team.',
    order: serializeOrder(updated),
    invoice: invRow ? serializeInvoice(invRow) : createAutoInvoiceForOrder(updated),
  });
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
