import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../db.js';
import { requireAuth, optionalAuth, signToken } from '../middleware/auth.js';

const router = Router();

function setAuthCookie(res, token) {
  res.cookie('nw_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: Boolean(
      process.env.VERCEL || process.env.NETLIFY || process.env.NODE_ENV === 'production'
    ),
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

router.post('/register', (req, res) => {
  const { name, email, phone = '', password } = req.body || {};
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required.' });
  }
  if (String(password).length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const passwordHash = bcrypt.hashSync(String(password), 10);
  const info = db
    .prepare('INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)')
    .run(String(name).trim(), normalizedEmail, String(phone).trim(), passwordHash, 'customer');

  const user = db
    .prepare('SELECT id, name, email, phone, role, created_at FROM users WHERE id = ?')
    .get(info.lastInsertRowid);

  const token = signToken(user);
  setAuthCookie(res, token);
  res.status(201).json({ user, token });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Username/email and password are required.' });
  }

  const identifier = String(email).trim();
  const row =
    db.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)').get(identifier) ||
    db.prepare("SELECT * FROM users WHERE LOWER(name) = LOWER(?) AND role = 'admin'").get(identifier);
  if (!row || !bcrypt.compareSync(String(password), row.password_hash)) {
    return res.status(401).json({ error: 'Invalid username/email or password.' });
  }

  const user = {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    created_at: row.created_at,
  };

  const token = signToken(user);
  setAuthCookie(res, token);
  res.json({ user, token });
});

router.post('/logout', (_req, res) => {
  res.clearCookie('nw_token');
  res.json({ ok: true });
});

router.get('/session', optionalAuth, (req, res) => {
  res.json({ user: req.user || null });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

export default router;
