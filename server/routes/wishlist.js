import { Router } from 'express';
import { db, serializeProduct } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/', requireAuth, (req, res) => {
  const rows = db
    .prepare(
      `SELECT p.* FROM products p
       INNER JOIN wishlists w ON w.product_id = p.id
       WHERE w.user_id = ?
       ORDER BY w.created_at DESC`
    )
    .all(req.user.id);
  res.json({ items: rows.map(serializeProduct) });
});

router.post('/toggle', requireAuth, (req, res) => {
  const { productId } = req.body || {};
  if (!productId) {
    return res.status(400).json({ error: 'productId is required.' });
  }
  const existing = db
    .prepare('SELECT 1 FROM wishlists WHERE user_id = ? AND product_id = ?')
    .get(req.user.id, Number(productId));

  if (existing) {
    db.prepare('DELETE FROM wishlists WHERE user_id = ? AND product_id = ?').run(
      req.user.id,
      Number(productId)
    );
    return res.json({ saved: false });
  } else {
    const product = db.prepare('SELECT id FROM products WHERE id = ?').get(Number(productId));
    if (!product) return res.status(404).json({ error: 'Product not found.' });
    db.prepare('INSERT INTO wishlists (user_id, product_id) VALUES (?, ?)').run(
      req.user.id,
      Number(productId)
    );
    return res.json({ saved: true });
  }
});

export default router;
