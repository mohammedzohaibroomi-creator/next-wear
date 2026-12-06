import { Router } from 'express';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { GoogleGenAI, Type } from '@google/genai';
import {
  createAutoInvoiceForOrder,
  db,
  IS_SERVERLESS,
  serializeInvoice,
  serializeOrder,
  serializeProduct,
  syncAllOrderInvoices,
  UPLOADS_DIR,
} from '../db.js';
import { requireAdmin, requireAuth, signToken } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth, requireAdmin);

const storage = multer.diskStorage({
  destination: UPLOADS_DIR,
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    cb(null, `nw-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 35 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const allowedExt = [
      '.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.svg',
      '.jfif', '.bmp', '.heic', '.heif',
      '.mp4', '.webm', '.glb', '.gltf',
    ];
    const allowedMime = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/avif',
      'image/gif',
      'image/svg+xml',
      'image/bmp',
      'image/heic',
      'image/heif',
      'video/mp4',
      'video/webm',
      'model/gltf-binary',
      'model/gltf+json',
      'application/octet-stream',
    ];
    if (
      String(file.mimetype || '').startsWith('image/') ||
      allowedMime.includes(file.mimetype) ||
      allowedExt.includes(ext)
    ) {
      cb(null, true);
    } else {
      cb(new Error('Allowed formats: JPG, PNG, WEBP, AVIF, GIF, SVG, HEIC, MP4, WEBM, GLB, GLTF.'));
    }
  },
});

router.post('/upload', (req, res) => {
  upload.single('image')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Could not process uploaded media file.' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'No media file provided.' });
    }
    if (
      IS_SERVERLESS &&
      String(req.file.mimetype || '').startsWith('image/') &&
      req.file.size <= 2 * 1024 * 1024
    ) {
      const dataUri = `data:${req.file.mimetype};base64,${fs.readFileSync(req.file.path).toString('base64')}`;
      return res.status(201).json({
        url: dataUri,
        filename: req.file.filename,
        size: req.file.size,
      });
    }
    return res.status(201).json({
      url: `/uploads/${req.file.filename}`,
      filename: req.file.filename,
      size: req.file.size,
    });
  });
});

router.get('/analytics', (_req, res) => {
  const orderStats = db
    .prepare(
      `SELECT
        COUNT(*) AS totalOrders,
        COALESCE(SUM(CASE WHEN order_status != 'Cancelled' THEN total_inr ELSE 0 END), 0) AS totalRevenue,
        COALESCE(AVG(CASE WHEN order_status != 'Cancelled' THEN total_inr ELSE NULL END), 0) AS avgOrderValue
      FROM orders`
    )
    .get();

  const customerCount = db
    .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'customer'")
    .get().count;
  const productCount = db.prepare('SELECT COUNT(*) AS count FROM products').get().count;
  const lowStock = db
    .prepare('SELECT id, name, category, stock FROM products WHERE stock <= 15 ORDER BY stock ASC')
    .all();

  const allOrders = db
    .prepare("SELECT items_json, total_inr, order_status, payment_method, created_at FROM orders WHERE order_status != 'Cancelled'")
    .all();

  const categoryRevenue = {};
  const paymentBreakdown = { COD: 0 };
  const dailyRevenue = {};

  for (const ord of allOrders) {
    paymentBreakdown[ord.payment_method] = (paymentBreakdown[ord.payment_method] || 0) + 1;
    const dateKey = String(ord.created_at).slice(0, 10);
    dailyRevenue[dateKey] = (dailyRevenue[dateKey] || 0) + ord.total_inr;

    const items = JSON.parse(ord.items_json || '[]');
    for (const item of items) {
      const prod = db.prepare('SELECT category FROM products WHERE id = ?').get(item.productId);
      const cat = prod ? prod.category : 'Other';
      categoryRevenue[cat] = (categoryRevenue[cat] || 0) + item.price_inr * item.quantity;
    }
  }

  const recentOrders = db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 5').all().map(serializeOrder);

  res.json({
    kpis: {
      totalRevenue: Math.round(orderStats.totalRevenue),
      totalOrders: orderStats.totalOrders,
      avgOrderValue: Math.round(orderStats.avgOrderValue),
      totalCustomers: customerCount,
      totalProducts: productCount,
    },
    lowStock,
    categoryRevenue: Object.entries(categoryRevenue).map(([category, revenue]) => ({ category, revenue })),
    paymentBreakdown,
    dailySeries: Object.entries(dailyRevenue)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, revenue]) => ({ date, revenue })),
    recentOrders,
  });
});

// Products CRUD
router.get('/products', (_req, res) => {
  const rows = db.prepare('SELECT * FROM products ORDER BY id DESC').all();
  res.json({ products: rows.map(serializeProduct) });
});

router.post('/products', (req, res) => {
  const {
    name,
    subtitle = '',
    description = '',
    category = 'Oversized T-shirts',
    gender = 'Unisex',
    price_inr,
    compare_at_inr = null,
    stock = 20,
    sizes = ['S', 'M', 'L', 'XL'],
    colors = [{ name: 'Midnight Black', hex: '#101010' }],
    images = ['/images/prod-oversized-tee.jpg'],
    fabric_spec = '',
    is_featured = true,
    is_new_arrival = true,
    is_best_seller = false,
    is_trending = false,
    video_url = null,
    model_3d_url = null,
  } = req.body || {};

  const cleanName = String(name || '').trim();
  const numericPrice = Number(price_inr);
  if (!cleanName || !Number.isFinite(numericPrice) || numericPrice <= 0) {
    return res.status(400).json({ error: 'Product name and valid selling price (₹) are required.' });
  }

  const enriched = buildAutoEnrichment(cleanName, numericPrice, String(category || 'Oversized T-shirts').trim(), gender);
  const finalDescription = String(description || '').trim() || enriched.description;
  const finalSubtitle = String(subtitle || '').trim() || enriched.subtitle;
  const finalFabricSpec = String(fabric_spec || '').trim() || enriched.fabric_spec;
  const rawImages = Array.isArray(images) ? images.map((u) => String(u || '').trim()).filter(Boolean) : [];
  const customImages = rawImages.filter((u) => u !== '/images/prod-oversized-tee.jpg');
  const finalImages = customImages.length > 0 ? customImages : (rawImages.length > 0 ? rawImages : enriched.images);
  const finalSizes = Array.isArray(sizes) && sizes.length > 0 ? sizes : enriched.sizes;
  const finalColors = Array.isArray(colors) && colors.length > 0 ? colors : enriched.colors;

  const baseSlug = cleanName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'nextwear-drop';
  const slug = `${baseSlug}-${Date.now().toString().slice(-4)}`;

  const info = db
    .prepare(
      `INSERT INTO products (
        slug, name, subtitle, description, category, gender, price_inr, compare_at_inr,
        stock, sizes_json, colors_json, images_json, fabric_spec,
        is_featured, is_new_arrival, is_best_seller, is_trending, video_url, model_3d_url
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      slug,
      cleanName,
      finalSubtitle,
      finalDescription,
      String(category || enriched.category).trim(),
      gender || 'Unisex',
      numericPrice,
      compare_at_inr ? Number(compare_at_inr) : null,
      Number.isFinite(Number(stock)) ? Number(stock) : 20,
      JSON.stringify(finalSizes),
      JSON.stringify(finalColors),
      JSON.stringify(finalImages),
      finalFabricSpec,
      is_featured ? 1 : 0,
      is_new_arrival ? 1 : 0,
      is_best_seller ? 1 : 0,
      is_trending ? 1 : 0,
      video_url ? String(video_url).trim() : null,
      model_3d_url ? String(model_3d_url).trim() : null
    );

  const created = db.prepare('SELECT * FROM products WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ product: serializeProduct(created) });
});

router.put('/products/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Product not found.' });

  const b = req.body || {};
  db.prepare(
    `UPDATE products SET
      name = ?, subtitle = ?, description = ?, category = ?, gender = ?,
      price_inr = ?, compare_at_inr = ?, stock = ?,
      sizes_json = ?, colors_json = ?, images_json = ?, fabric_spec = ?,
      is_featured = ?, is_new_arrival = ?, is_best_seller = ?, is_trending = ?,
      video_url = ?, model_3d_url = ?
    WHERE id = ?`
  ).run(
    b.name ?? existing.name,
    b.subtitle ?? existing.subtitle,
    b.description ?? existing.description,
    b.category ?? existing.category,
    b.gender ?? existing.gender,
    b.price_inr !== undefined ? Number(b.price_inr) : existing.price_inr,
    b.compare_at_inr !== undefined ? (b.compare_at_inr ? Number(b.compare_at_inr) : null) : existing.compare_at_inr,
    b.stock !== undefined ? Number(b.stock) : existing.stock,
    b.sizes ? JSON.stringify(b.sizes) : existing.sizes_json,
    b.colors ? JSON.stringify(b.colors) : existing.colors_json,
    b.images ? JSON.stringify(b.images) : existing.images_json,
    b.fabric_spec ?? existing.fabric_spec,
    b.is_featured !== undefined ? (b.is_featured ? 1 : 0) : existing.is_featured,
    b.is_new_arrival !== undefined ? (b.is_new_arrival ? 1 : 0) : existing.is_new_arrival,
    b.is_best_seller !== undefined ? (b.is_best_seller ? 1 : 0) : existing.is_best_seller,
    b.is_trending !== undefined ? (b.is_trending ? 1 : 0) : existing.is_trending,
    b.video_url !== undefined ? (b.video_url || null) : existing.video_url,
    b.model_3d_url !== undefined ? (b.model_3d_url || null) : existing.model_3d_url,
    id
  );

  const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  res.json({ product: serializeProduct(updated) });
});

router.patch('/inventory/:id', (req, res) => {
  const id = Number(req.params.id);
  const { stock } = req.body || {};
  if (stock === undefined || Number(stock) < 0) {
    return res.status(400).json({ error: 'Valid non-negative stock is required.' });
  }
  const result = db.prepare('UPDATE products SET stock = ? WHERE id = ?').run(Number(stock), id);
  if (result.changes === 0) return res.status(404).json({ error: 'Product not found.' });
  const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  res.json({ product: serializeProduct(updated) });
});

router.delete('/products/:id', (req, res) => {
  const result = db.prepare('DELETE FROM products WHERE id = ?').run(Number(req.params.id));
  if (result.changes === 0) return res.status(404).json({ error: 'Product not found.' });
  res.json({ ok: true });
});

// Orders Management
router.get('/orders', (_req, res) => {
  const rows = db.prepare('SELECT * FROM orders ORDER BY id DESC').all();
  res.json({ orders: rows.map(serializeOrder) });
});

router.patch('/orders/:id/status', async (req, res) => {
  const id = Number(req.params.id);
  const { orderStatus, paymentStatus, note } = req.body || {};
  const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Order not found.' });

  const events = JSON.parse(existing.tracking_events_json || '[]');
  const nextStatus = orderStatus || existing.order_status;
  if (orderStatus && orderStatus !== existing.order_status) {
    const timeIst = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST';
    events.push({
      status: orderStatus,
      time: timeIst,
      note:
        note ||
        (orderStatus === 'Paid'
          ? 'UPI Payment verified & confirmed by Next Way Admin.'
          : orderStatus === 'Rejected'
          ? 'Payment verification rejected. Contact support with valid UTR/screenshot.'
          : `Status updated to ${orderStatus} by Next Way Ops.`),
    });
  }

  const nextPaymentStatus =
    nextStatus === 'Paid' || nextStatus === 'Delivered'
      ? 'paid'
      : nextStatus === 'Rejected'
      ? 'failed'
      : paymentStatus || existing.payment_status;

  db.prepare(
    "UPDATE orders SET order_status = ?, payment_status = ?, tracking_events_json = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(nextStatus, nextPaymentStatus, JSON.stringify(events), id);

  // Auto-Billing lifecycle sync: settle invoice on Paid/Delivered, void on Cancelled/Rejected
  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  createAutoInvoiceForOrder(updated);
  if (nextStatus === 'Paid' || nextStatus === 'Delivered') {
    db.prepare(
      "UPDATE invoices SET billing_status = 'settled', settled_at = COALESCE(settled_at, datetime('now')) WHERE order_id = ?"
    ).run(id);
  } else if (nextStatus === 'Cancelled' || nextStatus === 'Rejected') {
    db.prepare("UPDATE invoices SET billing_status = 'void' WHERE order_id = ?").run(id);
  }

  const serialized = serializeOrder(updated);

  // Build Customer Notification + optional Meta WhatsApp Cloud delivery if credentials exist
  const digits = String(serialized.customer_phone || '').replace(/\D/g, '');
  const waPhone = digits.length === 10 ? `91${digits}` : digits;
  const itemNames = serialized.items.map((i) => `${i.name} (${i.size})`).join(', ');
  const whatsappMessage = `Hi ${serialized.customer_name}, your Next Way order ${serialized.order_number} (₹${Number(serialized.total_inr).toLocaleString('en-IN')} • ${itemNames}) status is now *${serialized.order_status}*! Track live at /track-order?order=${serialized.order_number}`;
  const whatsappNotifyUrl = waPhone
    ? `https://wa.me/${waPhone}?text=${encodeURIComponent(whatsappMessage)}`
    : null;

  let autoNotifyResult = null;
  if (waPhone && process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_ACCESS_TOKEN) {
    try {
      const { sendMetaWhatsAppPayload } = await import('../dist-automation/whatsappClient.js');
      autoNotifyResult = await sendMetaWhatsAppPayload({
        toPhone: waPhone,
        bodyText: whatsappMessage,
      });
    } catch {
      autoNotifyResult = null;
    }
  }

  res.json({ order: serialized, whatsappNotifyUrl, whatsappMessage, autoNotifyResult });
});

// Auto Billing & GST Invoices Ledger
function getBillingLedgerPayload() {
  syncAllOrderInvoices();
  const rows = db.prepare('SELECT * FROM invoices ORDER BY id DESC').all();
  const invoices = rows.map(serializeInvoice);
  const active = invoices.filter((inv) => inv.billing_status !== 'void');
  const totalBilledInr = active.reduce((acc, inv) => acc + Number(inv.total_inr || 0), 0);
  const totalTaxCollectedInr = active.reduce(
    (acc, inv) => acc + Number(inv.cgst_inr || 0) + Number(inv.sgst_inr || 0) + Number(inv.igst_inr || 0),
    0
  );
  const settledInr = active
    .filter((inv) => inv.billing_status === 'settled')
    .reduce((acc, inv) => acc + Number(inv.total_inr || 0), 0);
  const pendingCodCollectionInr = active
    .filter((inv) => inv.billing_status === 'generated')
    .reduce((acc, inv) => acc + Number(inv.total_inr || 0), 0);

  return {
    kpis: {
      invoiceCount: invoices.length,
      settledCount: active.filter((i) => i.billing_status === 'settled').length,
      totalBilledInr,
      totalTaxCollectedInr,
      settledInr,
      pendingCodCollectionInr,
    },
    rules: {
      autoGenerateOnOrderCreate: true,
      autoSettleOnDelivered: true,
      gstRatePercent: 12,
      homeState: 'Telangana',
    },
    invoices,
  };
}

router.get('/billing', (_req, res) => {
  res.json(getBillingLedgerPayload());
});

router.post('/billing/sync', (_req, res) => {
  const synced = syncAllOrderInvoices();
  res.json({ newlyGenerated: synced.length, ...getBillingLedgerPayload() });
});

router.post('/billing/:invoiceNumber/settle', (req, res) => {
  const invNum = String(req.params.invoiceNumber || '').trim();
  const inv = db.prepare('SELECT * FROM invoices WHERE UPPER(invoice_number) = UPPER(?)').get(invNum);
  if (!inv) return res.status(404).json({ error: `Invoice ${invNum} not found.` });
  db.prepare(
    "UPDATE invoices SET billing_status = 'settled', settled_at = COALESCE(settled_at, datetime('now')) WHERE id = ?"
  ).run(inv.id);
  db.prepare("UPDATE orders SET payment_status = 'paid', updated_at = datetime('now') WHERE id = ?").run(
    inv.order_id
  );
  res.json({ ok: true, ...getBillingLedgerPayload() });
});

// Customers
router.get('/customers', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.phone, u.role, u.created_at,
        COUNT(o.id) AS order_count,
        COALESCE(SUM(CASE WHEN o.order_status != 'Cancelled' THEN o.total_inr ELSE 0 END), 0) AS total_spend
       FROM users u
       LEFT JOIN orders o ON o.user_id = u.id OR LOWER(o.customer_email) = LOWER(u.email)
       GROUP BY u.id
       ORDER BY u.id DESC`
    )
    .all();
  res.json({ customers: rows });
});

// Coupons CRUD
router.get('/coupons', (_req, res) => {
  const coupons = db.prepare('SELECT * FROM coupons ORDER BY id DESC').all();
  res.json({ coupons });
});

router.post('/coupons', (req, res) => {
  const { code, discount_type = 'percent', discount_value, min_order_inr = 0, max_uses = 500, expires_at = null } = req.body || {};
  if (!code || !discount_value) {
    return res.status(400).json({ error: 'Coupon code and discount value are required.' });
  }
  const normalized = String(code).trim().toUpperCase();
  try {
    const info = db
      .prepare(
        'INSERT INTO coupons (code, discount_type, discount_value, min_order_inr, max_uses, active, expires_at) VALUES (?, ?, ?, ?, ?, 1, ?)'
      )
      .run(normalized, discount_type, Number(discount_value), Number(min_order_inr), Number(max_uses), expires_at);
    const created = db.prepare('SELECT * FROM coupons WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ coupon: created });
  } catch {
    res.status(409).json({ error: 'Coupon code already exists.' });
  }
});

router.patch('/coupons/:id', (req, res) => {
  const id = Number(req.params.id);
  const { active } = req.body || {};
  db.prepare('UPDATE coupons SET active = ? WHERE id = ?').run(active ? 1 : 0, id);
  const updated = db.prepare('SELECT * FROM coupons WHERE id = ?').get(id);
  res.json({ coupon: updated });
});

router.delete('/coupons/:id', (req, res) => {
  db.prepare('DELETE FROM coupons WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// Banners CRUD
router.get('/banners', (_req, res) => {
  const banners = db.prepare('SELECT * FROM banners ORDER BY sort_order ASC, id DESC').all();
  res.json({ banners });
});

router.post('/banners', (req, res) => {
  const { title, subtitle = '', cta_text = 'SHOP NOW', cta_link = '/shop', image_url, position = 'hero', sort_order = 1 } = req.body || {};
  if (!title || !image_url) {
    return res.status(400).json({ error: 'Title and image URL are required.' });
  }
  const info = db
    .prepare(
      'INSERT INTO banners (title, subtitle, cta_text, cta_link, image_url, position, active, sort_order) VALUES (?, ?, ?, ?, ?, ?, 1, ?)'
    )
    .run(title, subtitle, cta_text, cta_link, image_url, position, Number(sort_order));
  const created = db.prepare('SELECT * FROM banners WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ banner: created });
});

router.put('/banners/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM banners WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Banner not found.' });
  const b = req.body || {};
  db.prepare(
    'UPDATE banners SET title = ?, subtitle = ?, cta_text = ?, cta_link = ?, image_url = ?, position = ?, active = ?, sort_order = ? WHERE id = ?'
  ).run(
    b.title ?? existing.title,
    b.subtitle ?? existing.subtitle,
    b.cta_text ?? existing.cta_text,
    b.cta_link ?? existing.cta_link,
    b.image_url ?? existing.image_url,
    b.position ?? existing.position,
    b.active !== undefined ? (b.active ? 1 : 0) : existing.active,
    b.sort_order !== undefined ? Number(b.sort_order) : existing.sort_order,
    id
  );
  const updated = db.prepare('SELECT * FROM banners WHERE id = ?').get(id);
  res.json({ banner: updated });
});

router.delete('/banners/:id', (req, res) => {
  db.prepare('DELETE FROM banners WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// Storefront Settings
router.get('/settings', (_req, res) => {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  res.json({ settings: Object.fromEntries(rows.map((r) => [r.key, r.value])) });
});

router.patch('/settings', (req, res) => {
  const allowed = ['cod_enabled', 'whatsapp_number', 'owner_alert_phone', 'free_shipping_threshold_inr', 'standard_shipping_inr', 'ai_autopilot'];
  const upsert = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
  for (const key of allowed) {
    if (req.body && req.body[key] !== undefined) {
      upsert.run(key, String(req.body[key]));
    }
  }
  const rows = db.prepare('SELECT key, value FROM settings').all();
  res.json({ settings: Object.fromEntries(rows.map((r) => [r.key, r.value])) });
});

// AI Pricing & Merchandising Insights
router.get('/ai-insights', (_req, res) => {
  const products = db.prepare('SELECT * FROM products ORDER BY id ASC').all().map(serializeProduct);
  const orders = db
    .prepare("SELECT * FROM orders WHERE order_status != 'Cancelled' ORDER BY id DESC")
    .all()
    .map(serializeOrder);
  const coupons = db.prepare('SELECT * FROM coupons WHERE active = 1').all();
  const settingsRows = db.prepare('SELECT key, value FROM settings').all();
  const settings = Object.fromEntries(settingsRows.map((r) => [r.key, r.value]));

  const freeThreshold = Number(settings.free_shipping_threshold_inr || 4999);
  const totalRevenue = orders.reduce((s, o) => s + o.total_inr, 0);
  const avgOrder = orders.length ? Math.round(totalRevenue / orders.length) : 0;

  const priceSuggestions = [];
  for (const p of products) {
    if (p.stock <= 15) {
      const bumped = Math.round((p.price_inr * 1.08) / 10) * 10 - 10;
      priceSuggestions.push({
        productId: p.id,
        productName: p.name,
        category: p.category,
        currentPrice: p.price_inr,
        suggestedPrice: Math.max(p.price_inr + 200, bumped),
        reason: `Low inventory scarcity (${p.stock} left) in ${p.category}. Raising price ~8% protects margin before restock.`,
        confidence: 'High',
        actionType: 'price_update',
      });
    } else if (p.stock >= 40 && !p.compare_at_inr) {
      const promoPrice = Math.round((p.price_inr * 0.92) / 10) * 10 - 10;
      priceSuggestions.push({
        productId: p.id,
        productName: p.name,
        category: p.category,
        currentPrice: p.price_inr,
        suggestedPrice: promoPrice,
        reason: `High stock depth (${p.stock} units). Slight psychological markdown increases conversion without hurting perceived luxury.`,
        confidence: 'Medium',
        actionType: 'price_update',
      });
    }
  }

  const recommendations = [
    {
      id: 'rec-bundle-threshold',
      title: `Free-Shipping Anchor Optimization (Current: ₹${freeThreshold.toLocaleString('en-IN')})`,
      detail: `Your current AOV is ₹${avgOrder.toLocaleString('en-IN')}. Keeping Oversized Tees around ₹3,490 encourages pairing with a cap or second tee to cross ₹${freeThreshold.toLocaleString('en-IN')}.`,
      type: 'strategy',
    },
    {
      id: 'rec-cod-mix',
      title: `COD is currently ${settings.cod_enabled === 'true' ? 'Enabled' : 'Disabled'}`,
      detail:
        settings.cod_enabled === 'true'
          ? 'Cash on Delivery (COD) is active across India, maximizing buyer trust for first-time streetwear orders.'
          : 'Cash on Delivery is currently toggled off. Enable COD in Settings so customers can complete checkout.',
      type: 'payment',
    },
    {
      id: 'rec-coupon-pulse',
      title: `${coupons.length} Active Promo Codes Running`,
      detail:
        'Run a weekend flash code like VIP12 (12% off above ₹5,999) for dormant wishlist shoppers.',
      type: 'coupon',
      suggestedCoupon: { code: 'VIP12', discount_type: 'percent', discount_value: 12, min_order_inr: 5999 },
    },
  ];

  res.json({
    summary: {
      catalogCount: products.length,
      avgOrderValue: avgOrder,
      lowStockCount: products.filter((p) => p.stock <= 15).length,
      activeCoupons: coupons.length,
    },
    priceSuggestions: priceSuggestions.slice(0, 6),
    recommendations,
  });
});

// Admin Notifications Feed (for top phone & web alerts)
router.get('/notifications', (_req, res) => {
  const recentOrders = db
    .prepare('SELECT order_number, customer_name, total_inr, payment_method, order_status, created_at FROM orders ORDER BY id DESC LIMIT 5')
    .all();
  const lowStock = db
    .prepare('SELECT id, name, stock FROM products WHERE stock <= 15 ORDER BY stock ASC LIMIT 5')
    .all();

  const notifications = [
    ...recentOrders.map((o) => ({
      id: `ord-${o.order_number}`,
      level: 'order',
      title: `New ${o.payment_method} Order ${o.order_number}`,
      body: `${o.customer_name} • ₹${Number(o.total_inr).toLocaleString('en-IN')} (${o.order_status})`,
      time: o.created_at,
    })),
    ...lowStock.map((p) => ({
      id: `stk-${p.id}`,
      level: 'stock',
      title: `Low Stock Alert: ${p.name}`,
      body: `Only ${p.stock} units remaining in Hyderabad Atelier.`,
      time: 'Live Inventory',
    })),
  ];

  res.json({ notifications });
});

// Contact & Live Chat Sessions
router.get('/messages', (_req, res) => {
  const messages = db.prepare('SELECT * FROM contact_messages ORDER BY id DESC').all();
  const liveChats = db
    .prepare('SELECT * FROM live_chat_sessions ORDER BY updated_at DESC LIMIT 50')
    .all()
    .map((c) => ({ ...c, messages: JSON.parse(c.messages_json || '[]') }));
  res.json({ messages, liveChats });
});

router.post('/live-chats/:sessionId/reply', (req, res) => {
  const sid = String(req.params.sessionId || '').trim();
  const text = String(req.body?.text || '').trim();
  if (!text) return res.status(400).json({ error: 'Reply text is required.' });
  const row = db.prepare('SELECT * FROM live_chat_sessions WHERE session_id = ?').get(sid);
  if (!row) return res.status(404).json({ error: 'Live chat session not found.' });
  const msgs = JSON.parse(row.messages_json || '[]');
  msgs.push({ id: `adm_${Date.now()}`, role: 'admin', text, time: new Date().toISOString() });
  db.prepare(
    "UPDATE live_chat_sessions SET messages_json = ?, unread_admin = 0, updated_at = datetime('now') WHERE session_id = ?"
  ).run(JSON.stringify(msgs.slice(-50)), sid);
  const updated = db.prepare('SELECT * FROM live_chat_sessions WHERE session_id = ?').get(sid);
  res.json({ ok: true, chat: { ...updated, messages: JSON.parse(updated.messages_json || '[]') } });
});

// Update Admin Login Credentials (Username, Email & Password)
router.patch('/credentials', (req, res) => {
  const { name, email, password } = req.body || {};
  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const cleanPassword = typeof password === 'string' ? password : '';

  if (!cleanName && !cleanEmail && !cleanPassword) {
    return res.status(400).json({ error: 'Provide a new username, email, or password to update.' });
  }
  if (cleanPassword && cleanPassword.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  const current = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!current) {
    return res.status(404).json({ error: 'Admin user not found.' });
  }

  if (cleanEmail && cleanEmail !== current.email.toLowerCase()) {
    const clash = db
      .prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?) AND id != ?')
      .get(cleanEmail, req.user.id);
    if (clash) {
      return res.status(409).json({ error: 'Another account already uses this email.' });
    }
  }

  const nextName = cleanName || current.name;
  const nextEmail = cleanEmail || current.email;
  const nextHash = cleanPassword ? bcrypt.hashSync(cleanPassword, 10) : current.password_hash;

  db.prepare('UPDATE users SET name = ?, email = ?, password_hash = ? WHERE id = ?').run(
    nextName,
    nextEmail,
    nextHash,
    req.user.id
  );
  const updated = db
    .prepare('SELECT id, name, email, phone, role FROM users WHERE id = ?')
    .get(req.user.id);
  const token = signToken(updated);
  res.cookie('nw_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  res.json({ user: updated, token });
});

function inferCategoryAndMedia(text = '', fallbackCat = 'Oversized T-shirts') {
  const lower = text.toLowerCase();
  if (lower.includes('sneaker') || lower.includes('trainer') || lower.includes('runner')) {
    return {
      category: 'Sneakers',
      image: '/images/cat-sneakers.svg',
      fabric: 'Full-Grain Calfskin & Vibram Sculpted Sole',
      sizes: ['UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11'],
    };
  }
  if (lower.includes('shoe') || lower.includes('derby') || lower.includes('loafer') || lower.includes('boot')) {
    return {
      category: 'Shoes',
      image: '/images/cat-shoes.svg',
      fabric: 'Hand-Burnished Italian Calf Leather • Goodyear Welt',
      sizes: ['UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11'],
    };
  }
  if (lower.includes('watch') || lower.includes('chronograph') || lower.includes('timepiece')) {
    return {
      category: 'Watches',
      image: '/images/cat-watches.svg',
      fabric: 'Grade-5 Brushed Titanium • Sapphire Crystal • Automatic',
      sizes: ['40MM', '42MM'],
    };
  }
  if (lower.includes('jewel') || lower.includes('ring') || lower.includes('necklace') || lower.includes('chain') || lower.includes('bracelet')) {
    return {
      category: 'Jewellery',
      image: '/images/cat-jewellery.svg',
      fabric: '925 Sterling Silver • Rhodium & Obsidian Finish',
      sizes: ['ONE SIZE'],
    };
  }
  if (lower.includes('sunglass') || lower.includes('eyewear') || lower.includes('shades') || lower.includes('frame')) {
    return {
      category: 'Sunglasses',
      image: '/images/cat-sunglasses.svg',
      fabric: 'Japanese Mazzucchelli Acetate • UV400 Polarized Lens',
      sizes: ['ONE SIZE'],
    };
  }
  if (lower.includes('car') || lower.includes('motorsport') || lower.includes('racing') || lower.includes('driving') || lower.includes('supercar')) {
    return {
      category: 'Car Collection',
      image: '/images/cat-car-collection.svg',
      fabric: 'Carbon-Weave Motorsport Capsule • Kevlar Stitch',
      sizes: ['S', 'M', 'L', 'XL'],
    };
  }
  if (lower.includes('hoodie')) {
    return {
      category: 'Hoodies',
      image: '/images/prod-hoodie.svg',
      fabric: '520 GSM • Brushed Loopback Heavy Fleece • Silver Hardware',
      sizes: ['XS', 'S', 'M', 'L', 'XL'],
    };
  }
  if (lower.includes('jacket') || lower.includes('bomber') || lower.includes('parka')) {
    return {
      category: 'Jackets',
      image: '/images/prod-jacket.jpg',
      fabric: 'Ballistic Nylon / Merino-Blend Shell • Quilted Thermal Lining',
      sizes: ['XS', 'S', 'M', 'L', 'XL'],
    };
  }
  if (lower.includes('premium tee') || lower.includes('premium t-shirt') || lower.includes('ivory')) {
    return {
      category: 'Premium T-shirts',
      image: '/images/prod-premium-tee.jpg',
      fabric: '260 GSM • Double Mercerized Long-Staple Cotton',
      sizes: ['XS', 'S', 'M', 'L', 'XL'],
    };
  }
  if (lower.includes('shirt') && !lower.includes('t-shirt') && !lower.includes('tee')) {
    return {
      category: 'Shirts',
      image: '/images/prod-shirt.jpg',
      fabric: '210 GSM • Technical Cotton-Nylon Poplin',
      sizes: ['S', 'M', 'L', 'XL'],
    };
  }
  if (lower.includes('jean') || lower.includes('denim')) {
    return {
      category: 'Jeans',
      image: '/images/prod-jeans.jpg',
      fabric: '14 oz • Raw Selvedge Charcoal Denim',
      sizes: ['28', '30', '32', '34', '36'],
    };
  }
  if (lower.includes('trouser') || lower.includes('cargo') || lower.includes('pant')) {
    return {
      category: 'Trousers',
      image: '/images/prod-trousers.svg',
      fabric: '275 GSM • 4-Way Stretch Technical Gabardine',
      sizes: ['28', '30', '32', '34', '36'],
    };
  }
  if (lower.includes('cap') || lower.includes('bag') || lower.includes('sling') || lower.includes('accessor')) {
    return {
      category: 'Accessories',
      image: '/images/prod-accessory.svg',
      fabric: '1000D Ballistic Cordura • Anodized Alloy Hardware',
      sizes: ['ONE SIZE'],
    };
  }
  if (lower.includes("women's clothing") || lower.includes('womenswear') || lower.includes('trench') || lower.includes('dress')) {
    return {
      category: "Women's Clothing",
      image: '/images/editorial-female.jpg',
      fabric: '280 GSM • Double-Mercerized Wool-Silk Blend',
      sizes: ['XS', 'S', 'M', 'L'],
    };
  }
  if (lower.includes("men's clothing") || lower.includes('menswear') || lower.includes('coat') || lower.includes('blazer')) {
    return {
      category: "Men's Clothing",
      image: '/images/editorial-male.jpg',
      fabric: '340 GSM • Architectural Wool-Gabardine Tailoring',
      sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    };
  }
  return {
    category: fallbackCat,
    image: '/images/prod-oversized-tee.jpg',
    fabric: '320 GSM • 100% Supima Ring-Spun Cotton • Bio-Wash Finish',
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
  };
}

function buildAutoEnrichment(name, priceInr, categoryHint, genderHint) {
  const inferred = inferCategoryAndMedia(`${name} ${categoryHint || ''}`, categoryHint || 'Oversized T-shirts');
  const gender =
    genderHint ||
    (/\bwomen|woman|female|ladies\b/i.test(name)
      ? 'Women'
      : /\bmen|man|male\b/i.test(name)
      ? 'Men'
      : 'Unisex');
  const subtitle = `FW26 Capsule • ${inferred.fabric.split('•')[0].trim()}`;
  const description = `${name} is engineered in our Hyderabad Atelier under the NEXTWEAR FW26 drop. Crafted from ${inferred.fabric.toLowerCase()}, cut for modern architectural drape across ${gender.toLowerCase()} silhouettes.`;
  const colors = [
    { name: 'Midnight Black', hex: '#101010' },
    { name: 'Burgundy', hex: '#681629' },
    { name: 'Champagne Ivory', hex: '#E8DFD3' },
  ];
  return {
    name,
    subtitle,
    description,
    category: inferred.category,
    gender,
    price_inr: Number(priceInr) || 3490,
    fabric_spec: inferred.fabric,
    sizes: inferred.sizes,
    colors,
    images: [inferred.image],
  };
}

// AI Product Auto-Fill Endpoint (from just Name + Price)
router.post('/ai-autofill', (req, res) => {
  const { name = 'NEXTWEAR Signature Tee', price_inr = 3490, category, gender } = req.body || {};
  res.json(buildAutoEnrichment(String(name).trim(), price_inr, category, gender));
});

// 24/7 Action-Capable Gemini AI Merchandising & Catalog Agent
router.post('/ai-agent', async (req, res) => {
  const raw = String(req.body?.message || '').trim();
  const uploadedImage = req.body?.uploadedImage ? String(req.body.uploadedImage).trim() : null;
  const requireApproval = req.body?.requireApproval === true;
  if (!raw) {
    return res.status(400).json({ error: 'Prompt message is required.' });
  }
  const lower = raw.toLowerCase();
  const products = db.prepare('SELECT * FROM products ORDER BY id DESC').all().map(serializeProduct);
  const orders = db
    .prepare("SELECT * FROM orders WHERE order_status != 'Cancelled' ORDER BY id DESC")
    .all()
    .map(serializeOrder);

  // Helper: find matching product by code (NW-01), ID, or overlapping words
  const findTargetProduct = (hint = '') => {
    const searchStr = `${hint} ${raw}`.trim();
    const sLower = searchStr.toLowerCase();
    const codeMatch = searchStr.match(/nw[-\s]?\d{1,2}/i);
    if (codeMatch) {
      const norm = codeMatch[0].toUpperCase().replace(/\s+/g, '-');
      const byCode = products.find((p) => p.name.toUpperCase().includes(norm));
      if (byCode) return byCode;
    }
    let best = null;
    let bestScore = 0;
    const words = sLower.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length > 2);
    for (const p of products) {
      const pLower = p.name.toLowerCase();
      let score = 0;
      for (const w of words) {
        if (pLower.includes(w)) score += 1;
      }
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
    return bestScore >= 1 ? best : null;
  };

  // Try Real Gemini Intent & Structured Catalog Execution first
  let geminiPlan = null;
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (geminiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey: geminiKey });
      const totalRevenue = orders.reduce((s, o) => s + Number(o.total_inr || 0), 0);
      const pendingOrders = orders.filter((o) => !['Delivered', 'Cancelled'].includes(o.order_status));
      const lowStock = products.filter((p) => p.stock <= 15).map((p) => `${p.name} (${p.stock} left)`);
      const codRow = db.prepare("SELECT value FROM settings WHERE key = 'cod_enabled'").get();
      const catalogSummary = products.slice(0, 25).map((p) => ({
        id: p.id,
        name: p.name,
        category: p.category,
        price_inr: p.price_inr,
        stock: p.stock,
      }));

      const geminiRes = await ai.models.generateContent({
        model: (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim(),
        contents: [
          `Owner message: "${raw}"`,
          `Uploaded photo URL staged right now: ${uploadedImage ? uploadedImage : 'NONE'}`,
          `Live Store KPIs: ${orders.length} valid orders, revenue ₹${totalRevenue}, ${pendingOrders.length} pending orders, COD ${codRow?.value || 'true'}, low stock: ${lowStock.join(', ') || 'none'}.`,
          `Catalog products: ${JSON.stringify(catalogSummary)}`,
          `Recent orders sample: ${JSON.stringify(orders.slice(0, 8).map((o) => ({ order_number: o.order_number, customer: o.customer_name, total_inr: o.total_inr, payment: o.payment_method, status: o.order_status })))}`,
        ].join('\n'),
        config: {
          systemInstruction:
            'You are the 24/7 NEXTWEAR Luxury Fashion & Streetwear Store AI Agent. Choose the best single action for the store owner command. For create_product (when owner wants to add, list, create, post, publish, or sell a product, especially with a staged uploaded photo), generate an accurate luxury product name (clean, without command verbs), selling price in INR (integer), stock (default 25 if unspecified), category (one of: Men\'s Clothing, Women\'s Clothing, Shoes, Sneakers, Watches, Jewellery, Sunglasses, Car Collection, Accessories, Oversized T-shirts, Premium T-shirts, Hoodies, Shirts, Jeans, Trousers, Jackets), gender (Men, Women, Unisex), concise 2-sentence luxury description, and fabric_spec. For insight/questions, give concrete numbers from the provided store data. Be crisp, helpful, and accurate.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              action: {
                type: Type.STRING,
                enum: ['create_product', 'update_product', 'delete_product', 'create_coupon', 'toggle_cod', 'insight'],
              },
              productName: { type: Type.STRING },
              category: { type: Type.STRING },
              gender: { type: Type.STRING },
              priceInr: { type: Type.NUMBER },
              stock: { type: Type.NUMBER },
              description: { type: Type.STRING },
              fabricSpec: { type: Type.STRING },
              targetProductId: { type: Type.NUMBER },
              couponCode: { type: Type.STRING },
              discountType: { type: Type.STRING },
              discountValue: { type: Type.NUMBER },
              codEnabled: { type: Type.BOOLEAN },
              reply: { type: Type.STRING },
            },
            required: ['action', 'reply'],
          },
        },
      });
      geminiPlan = JSON.parse(geminiRes.text || 'null');
    } catch (err) {
      console.warn('Gemini /ai-agent fallback:', err instanceof Error ? err.message : String(err));
    }
  }

  // Execute action from Gemini or deterministic regex fallback
  const intent = geminiPlan?.action;

  // 1. Toggle COD
  if (
    intent === 'toggle_cod' ||
    /\b(enable|turn on|activate|disable|turn off|pause)\b.*\bcod\b/i.test(lower)
  ) {
    const enable =
      geminiPlan && typeof geminiPlan.codEnabled === 'boolean'
        ? geminiPlan.codEnabled
        : /\b(enable|turn on|activate)\b/i.test(lower);
    db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run('cod_enabled', enable ? 'true' : 'false');
    return res.json({
      executedAction: 'settings_updated',
      reply: `Done. Cash on Delivery (COD) is now ${enable ? 'ENABLED' : 'DISABLED'} on customer checkout.`,
    });
  }

  // 2. Create Coupon
  if (
    intent === 'create_coupon' ||
    (/\b(coupon|promo|code)\b/i.test(lower) && /\b(create|add|make)\b/i.test(lower))
  ) {
    const codeMatch = raw.match(/\b([A-Z0-9]{4,14})\b/);
    const valMatch = raw.match(/(\d+)\s*(%|percent|₹|rs|inr)?/i);
    const code = String(geminiPlan?.couponCode || (codeMatch ? codeMatch[1] : `NW${Date.now().toString().slice(-3)}`)).toUpperCase();
    const val = Number(geminiPlan?.discountValue || (valMatch ? valMatch[1] : 15));
    const type =
      geminiPlan?.discountType === 'flat' || lower.includes('flat') || lower.includes('₹')
        ? 'flat'
        : 'percent';
    try {
      db.prepare(
        'INSERT INTO coupons (code, discount_type, discount_value, min_order_inr, max_uses, active, expires_at) VALUES (?, ?, ?, ?, ?, 1, ?)'
      ).run(code, type, val, 2999, 500, '2027-12-31');
      return res.json({
        executedAction: 'coupon_created',
        reply: `Created active promo code ${code} (${type === 'percent' ? `${val}% off` : `₹${val} off`} on orders above ₹2,999). Customers can apply it immediately at checkout.`,
      });
    } catch {
      return res.json({
        executedAction: 'none',
        reply: `Coupon ${code} already exists in your store.`,
      });
    }
  }

  // 3. Delete / Remove Product
  if (intent === 'delete_product' || /\b(delete|remove)\b/i.test(lower)) {
    const target =
      (geminiPlan?.targetProductId && products.find((p) => p.id === Number(geminiPlan.targetProductId))) ||
      findTargetProduct(geminiPlan?.productName);
    if (target) {
      db.prepare('DELETE FROM products WHERE id = ?').run(target.id);
      return res.json({
        executedAction: 'product_deleted',
        reply: `Removed "${target.name}" from your live NEXTWEAR storefront catalog.`,
      });
    }
  }

  // 4. Add / List / Upload / Post / Create New Product
  const isCreateIntent =
    intent === 'create_product' ||
    /\b(add|upload|post|create|launch|publish|list|sell)\b/i.test(lower);
  if (isCreateIntent && intent !== 'update_product') {
    const priceMatch = raw.match(/(?:price|rs\.?|₹|inr|for|at)\s*[:=-]?\s*(\d{3,6})/i) || raw.match(/\b(\d{3,5})\b/);
    const stockMatch = raw.match(/(?:stock|qty|units?)\s*[:=-]?\s*(\d{1,4})/i);
    const price = Number(geminiPlan?.priceInr || (priceMatch ? priceMatch[1] : 3490)) || 3490;
    const stock = Number(geminiPlan?.stock ?? (stockMatch ? stockMatch[1] : 25)) || 25;

    let cleanedName = geminiPlan?.productName
      ? String(geminiPlan.productName).trim()
      : raw
          .replace(/\b(add|upload|post|create|launch|publish|list|sell|this|new|product|item|price|stock|qty|units?|inr|rs|for|at|with|me|please|my)\b/gi, ' ')
          .replace(/₹\s*\d+/g, ' ')
          .replace(/\b\d{3,6}\b/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();

    if (!cleanedName || cleanedName.length < 3) {
      cleanedName = `NW-${products.length + 1} Signature Drop`;
    } else if (!geminiPlan?.productName) {
      cleanedName = cleanedName.replace(/\b\w/g, (c) => c.toUpperCase());
    }

    const enriched = buildAutoEnrichment(cleanedName, price, geminiPlan?.category, geminiPlan?.gender);
    if (geminiPlan?.description) enriched.description = String(geminiPlan.description).trim();
    if (geminiPlan?.fabricSpec) enriched.fabric_spec = String(geminiPlan.fabricSpec).trim();
    // Use ONLY the owner's uploaded photo when staged so unrelated sample tees don't hover behind it
    if (uploadedImage) {
      enriched.images = [uploadedImage];
    }

    if (requireApproval) {
      return res.json({
        executedAction: 'approval_required',
        pendingApproval: {
          type: 'create_product',
          summary: `Publish "${enriched.name}" (${enriched.category}) at ₹${price.toLocaleString('en-IN')} (${stock} units)`,
          payload: {
            ...enriched,
            price_inr: price,
            stock,
            is_featured: true,
            is_new_arrival: true,
            is_best_seller: false,
            is_trending: true,
          },
        },
        reply: `I drafted "${enriched.name}" (${enriched.category}, ${enriched.gender}) at ₹${price.toLocaleString('en-IN')} with ${stock} units${uploadedImage ? ' and your uploaded photo' : ''}. Review the draft below and click Approve & Publish when ready.`,
      });
    }

    const baseSlug =
      cleanedName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || 'nextwear-drop';
    const slug = `${baseSlug}-${Date.now().toString().slice(-4)}`;

    const info = db
      .prepare(
        `INSERT INTO products (
          slug, name, subtitle, description, category, gender, price_inr, compare_at_inr,
          stock, sizes_json, colors_json, images_json, fabric_spec,
          is_featured, is_new_arrival, is_best_seller, is_trending
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        slug,
        enriched.name,
        enriched.subtitle,
        enriched.description,
        enriched.category,
        enriched.gender,
        price,
        null,
        stock,
        JSON.stringify(enriched.sizes),
        JSON.stringify(enriched.colors),
        JSON.stringify(enriched.images),
        enriched.fabric_spec,
        1,
        1,
        0,
        1
      );

    const created = serializeProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(info.lastInsertRowid));
    return res.json({
      executedAction: 'product_created',
      product: created,
      reply: `Published "${created.name}" (${created.category}, ${created.gender}) at ₹${created.price_inr.toLocaleString('en-IN')} with ${created.stock} units${uploadedImage ? ' and your uploaded photo' : ''}. It is live on your customer website now.`,
    });
  }

  // 5. Update / Change / Edit Price, Stock, or Photo on Existing Product
  if (
    intent === 'update_product' ||
    /\b(update|change|edit|set|raise|lower|reduce|increase|discount)\b/i.test(lower)
  ) {
    const target =
      (geminiPlan?.targetProductId && products.find((p) => p.id === Number(geminiPlan.targetProductId))) ||
      findTargetProduct(geminiPlan?.productName);
    const priceMatch = raw.match(/(?:price|to|at|₹|rs\.?)\s*[:=-]?\s*(\d{3,6})/i) || raw.match(/\b(\d{3,6})\b/);
    const stockMatch = raw.match(/(?:stock|qty|units?)\s*[:=-]?\s*(\d{1,4})/i);

    if (target && (geminiPlan?.priceInr || geminiPlan?.stock !== undefined || priceMatch || stockMatch || uploadedImage)) {
      const nextPrice = Number(geminiPlan?.priceInr || (priceMatch ? priceMatch[1] : target.price_inr));
      const nextStock = Number(geminiPlan?.stock ?? (stockMatch ? stockMatch[1] : target.stock));
      const nextImages = uploadedImage
        ? [uploadedImage, ...(target.images || []).filter((img) => img !== '/images/prod-oversized-tee.jpg' && img !== uploadedImage)]
        : target.images;

      if (requireApproval) {
        return res.json({
          executedAction: 'approval_required',
          pendingApproval: {
            type: 'update_product',
            productId: target.id,
            summary: `Update "${target.name}" → Price ₹${nextPrice.toLocaleString('en-IN')}, Stock ${nextStock}`,
            payload: {
              ...target,
              price_inr: nextPrice,
              stock: nextStock,
              images: nextImages,
            },
          },
          reply: `Draft ready to update "${target.name}" to ₹${nextPrice.toLocaleString('en-IN')} (${nextStock} units)${uploadedImage ? ' with your new photo' : ''}. Click Approve Update to push it live.`,
        });
      }

      db.prepare('UPDATE products SET price_inr = ?, stock = ?, images_json = ? WHERE id = ?').run(
        nextPrice,
        nextStock,
        JSON.stringify(nextImages),
        target.id
      );
      return res.json({
        executedAction: 'product_updated',
        product: serializeProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(target.id)),
        reply: `Updated "${target.name}": price is now ₹${nextPrice.toLocaleString('en-IN')} and stock is ${nextStock} units on your live storefront.`,
      });
    }
  }

  // 6. Store Intelligence Q&A (Gemini Answer or Fallback Summary)
  if (geminiPlan?.reply) {
    return res.json({
      executedAction: 'insight',
      reply: geminiPlan.reply,
    });
  }

  const totalRevenue = orders.reduce((s, o) => s + o.total_inr, 0);
  const avgOrder = orders.length ? Math.round(totalRevenue / orders.length) : 0;
  return res.json({
    executedAction: 'insight',
    reply: `24/7 AI Agent active: ₹${totalRevenue.toLocaleString('en-IN')} gross revenue across ${orders.length} orders (AOV ₹${avgOrder.toLocaleString('en-IN')}), ${products.length} live products, and ${products.filter((p) => p.stock <= 15).length} low-stock alerts. Upload a photo and say "List black boxy tee at 3490" to publish straight to your website.`,
  });
});

export default router;
