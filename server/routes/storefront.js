import { Router } from 'express';
import { GoogleGenAI } from '@google/genai';
import { db } from '../db.js';

const router = Router();

const INITIAL_WELCOME =
  'Welcome to Next Way / NEXTWEAR Live Chat! Ask about sizing (XS–XXL), UPI QR or Cash on Delivery, or share your Order ID (e.g. NW-20261204-XXXX) for live tracking.';

function getOrCreateChatSession(sessionId) {
  const cleanId = String(sessionId || '').trim().slice(0, 80);
  if (!cleanId) return null;
  let row = db.prepare('SELECT * FROM live_chat_sessions WHERE session_id = ?').get(cleanId);
  if (!row) {
    const initial = [
      { id: 'welcome', role: 'assistant', text: INITIAL_WELCOME, time: new Date().toISOString() },
    ];
    db.prepare(
      'INSERT INTO live_chat_sessions (session_id, messages_json, unread_admin) VALUES (?, ?, 0)'
    ).run(cleanId, JSON.stringify(initial));
    row = db.prepare('SELECT * FROM live_chat_sessions WHERE session_id = ?').get(cleanId);
  }
  return {
    ...row,
    messages: JSON.parse(row.messages_json || '[]'),
  };
}

router.get('/config', (_req, res) => {
  const banners = db
    .prepare('SELECT * FROM banners WHERE active = 1 ORDER BY sort_order ASC, id ASC')
    .all();

  const settingsRows = db.prepare('SELECT key, value FROM settings').all();
  const settings = Object.fromEntries(settingsRows.map((r) => [r.key, r.value]));

  const reviews = db
    .prepare('SELECT * FROM reviews ORDER BY id DESC LIMIT 8')
    .all();

  const coupons = db
    .prepare('SELECT id, code, discount_type, discount_value, min_order_inr, expires_at FROM coupons WHERE active = 1 ORDER BY id DESC LIMIT 4')
    .all();

  res.json({
    banners,
    coupons,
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
  res.status(201).json({ ok: true, message: 'Our Hyderabad concierge has received your inquiry.' });
});

router.get('/chat/:sessionId', (req, res) => {
  const session = getOrCreateChatSession(req.params.sessionId);
  if (!session) return res.status(400).json({ error: 'Invalid chat session ID.' });
  res.json({ session });
});

router.post('/chat', async (req, res) => {
  const { sessionId, message, customerName = '', customerContact = '' } = req.body || {};
  const text = String(message || '').trim();
  if (!sessionId || !text) {
    return res.status(400).json({ error: 'sessionId and message are required.' });
  }

  const session = getOrCreateChatSession(sessionId);
  const nowIso = new Date().toISOString();
  const nextMsgs = [
    ...session.messages,
    { id: `u_${Date.now()}`, role: 'user', text, time: nowIso },
  ];

  const cleanName = String(customerName || '').trim() || session.customer_name || 'Storefront Visitor';
  const cleanContact = String(customerContact || '').trim() || session.customer_contact || '';

  // Check if customer mentioned an order number for genuine lookup
  const ordMatch = text.match(/(NW-\d{4,8}-\d{2,6})/i);
  let orderContext = null;
  if (ordMatch) {
    orderContext = db
      .prepare('SELECT order_number, order_status, payment_method, payment_status, total_inr FROM orders WHERE UPPER(order_number) = UPPER(?)')
      .get(ordMatch[1]);
  }

  const products = db
    .prepare('SELECT name, category, price_inr, stock FROM products ORDER BY id DESC LIMIT 12')
    .all();

  let replyText = '';
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (apiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const model = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
      const historySnippet = nextMsgs
        .slice(-8)
        .map((m) => `${m.role === 'user' ? 'Customer' : 'Concierge'}: ${m.text}`)
        .join('\n');
      const aiRes = await ai.models.generateContent({
        model,
        contents: [
          'You are the live storefront chat concierge for Next Way / NEXTWEAR (luxury streetwear & handicraft apparel in India). Reply clearly in 1-3 short helpful sentences. Never invent stock numbers or order statuses not listed below.',
          `Store Info: Free shipping above ₹4,999 (₹199 otherwise). Supports UPI QR (8333850878@fam) & Cash on Delivery (COD). 14-day unworn exchange. Hyderabad Studio (+91 70139 28603 / +91 83338 50878).`,
          orderContext ? `Matched Order: ${JSON.stringify(orderContext)}` : '',
          `Products Sample: ${JSON.stringify(products)}`,
          `Conversation:\n${historySnippet}`,
        ]
          .filter(Boolean)
          .join('\n'),
      });
      replyText = (aiRes.text || '').trim();
    } catch {
      replyText = '';
    }
  }

  if (!replyText) {
    const lower = text.toLowerCase();
    if (orderContext) {
      replyText = `Order ${orderContext.order_number} is currently ${orderContext.order_status} (Payment: ${orderContext.payment_method} • ${orderContext.payment_status}, Total: ₹${Number(orderContext.total_inr).toLocaleString('en-IN')}).`;
    } else if (/size|fit|xl|medium|small|large/.test(lower)) {
      replyText =
        'Our tees & hoodies come in XS–XXL with a relaxed architectural drop-shoulder fit. Check the Size selector on any product page for live availability.';
    } else if (/qr|upi|pay|cod|cash|ship|deliver/.test(lower)) {
      replyText =
        'You can pay effortlessly via dynamic UPI QR (PhonePe, GPay, Paytm, FamPay) or Cash on Delivery (COD) at checkout. Free express shipping applies above ₹4,999.';
    } else {
      replyText =
        'Thanks for reaching out! Your message is saved for our Next Way / NEXTWEAR support team — you can also tap WhatsApp Concierge below or share your Order ID for live tracking.';
    }
  }

  nextMsgs.push({ id: `a_${Date.now()}`, role: 'assistant', text: replyText, time: new Date().toISOString() });
  const trimmed = nextMsgs.slice(-50);

  db.prepare(
    `UPDATE live_chat_sessions
     SET customer_name = ?, customer_contact = ?, messages_json = ?, unread_admin = unread_admin + 1, updated_at = datetime('now')
     WHERE session_id = ?`
  ).run(cleanName, cleanContact, JSON.stringify(trimmed), session.session_id);

  // Also record customer message in contact_messages for Admin WhatsApp & Records history
  db.prepare('INSERT INTO contact_messages (name, email, subject, message) VALUES (?, ?, ?, ?)').run(
    cleanName,
    cleanContact || 'livechat@nextway.in',
    `Live Chat (${session.session_id.slice(0, 12)})`,
    text
  );

  res.status(201).json({
    ok: true,
    session: { ...session, customer_name: cleanName, customer_contact: cleanContact, messages: trimmed },
  });
});

export default router;
