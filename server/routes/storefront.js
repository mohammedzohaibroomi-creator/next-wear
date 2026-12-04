import { Router } from 'express';
import { db } from '../db.js';

const router = Router();

router.get('/config', (_req, res) => {
  const banners = db
    .prepare('SELECT * FROM banners WHERE active = 1 ORDER BY sort_order ASC, id ASC')
    .all();

  const settingsRows = db.prepare('SELECT key, value FROM settings').all();
  const settings = Object.fromEntries(settingsRows.map((r) => [r.key, r.value]));

  const reviews = db
    .prepare('SELECT * FROM reviews ORDER BY id DESC LIMIT 6')
    .all();

  res.json({
    banners,
    codEnabled: settings.cod_enabled === 'true',
    whatsappNumber: settings.whatsapp_number || '917013928603',
    freeShippingThresholdInr: Number(settings.free_shipping_threshold_inr || 4999),
    standardShippingInr: Number(settings.standard_shipping_inr || 199),
    upiId: (process.env.UPI_VPA || settings.upi_vpa || '8333850878@fam').trim(),
    upiPayeeName: (process.env.UPI_PAYEE_NAME || settings.upi_payee_name || 'Next Way').trim(),
    reviews,
  });
});

router.post('/newsletter', (req, res) => {
  const { email } = req.body || {};
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  const normalized = String(email).trim().toLowerCase();
  db.prepare('INSERT OR IGNORE INTO newsletter_subscribers (email) VALUES (?)').run(normalized);
  res.json({ ok: true, message: 'Welcome to the NEXTWEAR Private Drop List.' });
});

router.post('/contact', (req, res) => {
  const { name, email, subject, message } = req.body || {};
  if (!name || !email || !subject || !message) {
    return res.status(400).json({ error: 'All contact fields are required.' });
  }
  db.prepare(
    'INSERT INTO contact_messages (name, email, subject, message) VALUES (?, ?, ?, ?)'
  ).run(String(name).trim(), String(email).trim(), String(subject).trim(), String(message).trim());
  res.status(201).json({ ok: true, message: 'Our Mumbai concierge has received your inquiry.' });
});

export default router;
