import { Router } from 'express';
import { db, serializeProduct } from '../db.js';

const router = Router();

router.get('/', (req, res) => {
  const { category, gender, search, tag, sort = 'featured', minPrice, maxPrice } = req.query;

  const conditions = [];
  const params = [];

  if (category && category !== 'All') {
    if (category === "Men's Clothing") {
      conditions.push(
        "(category = ? OR (gender IN ('Men', 'Unisex') AND category IN ('Oversized T-shirts', 'Premium T-shirts', 'Hoodies', 'Shirts', 'Jeans', 'Trousers', 'Jackets')))"
      );
      params.push("Men's Clothing");
    } else if (category === "Women's Clothing") {
      conditions.push(
        "(category = ? OR (gender IN ('Women', 'Unisex') AND category IN ('Oversized T-shirts', 'Premium T-shirts', 'Hoodies', 'Shirts', 'Jeans', 'Trousers', 'Jackets')))"
      );
      params.push("Women's Clothing");
    } else {
      conditions.push('category = ?');
      params.push(String(category));
    }
  }
  if (gender && gender !== 'All') {
    if (gender === 'Men' || gender === 'Women') {
      conditions.push('(gender = ? OR gender = ?)');
      params.push(String(gender), 'Unisex');
    } else {
      conditions.push('gender = ?');
      params.push(String(gender));
    }
  }
  if (search) {
    const q = `%${String(search).trim()}%`;
    conditions.push('(name LIKE ? OR subtitle LIKE ? OR description LIKE ? OR category LIKE ?)');
    params.push(q, q, q, q);
  }
  if (tag === 'new') conditions.push('is_new_arrival = 1');
  if (tag === 'bestseller') conditions.push('is_best_seller = 1');
  if (tag === 'trending') conditions.push('is_trending = 1');
  if (tag === 'featured') conditions.push('is_featured = 1');

  if (minPrice) {
    conditions.push('price_inr >= ?');
    params.push(Number(minPrice));
  }
  if (maxPrice) {
    conditions.push('price_inr <= ?');
    params.push(Number(maxPrice));
  }

  let orderBy = '(id > 16) DESC, is_featured DESC, id DESC';
  if (sort === 'price_asc') orderBy = 'price_inr ASC';
  else if (sort === 'price_desc') orderBy = 'price_inr DESC';
  else if (sort === 'newest') orderBy = 'id DESC';

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db.prepare(`SELECT * FROM products ${whereClause} ORDER BY ${orderBy}`).all(...params);
  res.json({ products: rows.map(serializeProduct) });
});

router.get('/:slugOrId', (req, res) => {
  const { slugOrId } = req.params;
  const isNumeric = /^\d+$/.test(slugOrId);
  const row = isNumeric
    ? db.prepare('SELECT * FROM products WHERE id = ?').get(Number(slugOrId))
    : db.prepare('SELECT * FROM products WHERE slug = ?').get(slugOrId);

  if (!row) {
    return res.status(404).json({ error: 'Product not found.' });
  }

  const product = serializeProduct(row);
  const relatedRows = db
    .prepare(
      `SELECT * FROM products WHERE id != ? AND (category = ? OR gender = ?) ORDER BY is_featured DESC, id ASC LIMIT 4`
    )
    .all(product.id, product.category, product.gender);

  const reviews = db
    .prepare('SELECT * FROM reviews WHERE product_id = ? ORDER BY id DESC')
    .all(product.id);

  res.json({
    product,
    related: relatedRows.map(serializeProduct),
    reviews,
  });
});

export default router;
