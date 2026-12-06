import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';

const IS_SERVERLESS = Boolean(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.LAMBDA_TASK_ROOT);
const DATA_DIR = IS_SERVERLESS
  ? '/tmp/nextware_data'
  : path.resolve(process.cwd(), 'server', 'data');
export const UPLOADS_DIR = IS_SERVERLESS
  ? '/tmp/nextware_uploads'
  : path.resolve(process.cwd(), 'server', 'uploads');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const dbPath = path.join(DATA_DIR, 'nextware.db');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA busy_timeout = 5000;');
db.exec('PRAGMA foreign_keys = ON;');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer' CHECK(role IN ('customer', 'admin')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      subtitle TEXT DEFAULT '',
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      gender TEXT NOT NULL CHECK(gender IN ('Men', 'Women', 'Unisex')),
      price_inr INTEGER NOT NULL,
      compare_at_inr INTEGER DEFAULT NULL,
      stock INTEGER NOT NULL DEFAULT 0,
      sizes_json TEXT NOT NULL DEFAULT '[]',
      colors_json TEXT NOT NULL DEFAULT '[]',
      images_json TEXT NOT NULL DEFAULT '[]',
      fabric_spec TEXT DEFAULT '',
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_new_arrival INTEGER NOT NULL DEFAULT 0,
      is_best_seller INTEGER NOT NULL DEFAULT 0,
      is_trending INTEGER NOT NULL DEFAULT 0,
      video_url TEXT DEFAULT NULL,
      model_3d_url TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS wishlists (
      user_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, product_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS coupons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      discount_type TEXT NOT NULL CHECK(discount_type IN ('percent', 'flat')),
      discount_value INTEGER NOT NULL,
      min_order_inr INTEGER NOT NULL DEFAULT 0,
      max_uses INTEGER NOT NULL DEFAULT 1000,
      used_count INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      expires_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS banners (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      subtitle TEXT DEFAULT '',
      cta_text TEXT DEFAULT 'SHOP NOW',
      cta_link TEXT DEFAULT '/shop',
      image_url TEXT NOT NULL,
      position TEXT NOT NULL DEFAULT 'hero' CHECK(position IN ('hero', 'editorial', 'promo')),
      active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      user_id INTEGER DEFAULT NULL,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      shipping_address_json TEXT NOT NULL,
      items_json TEXT NOT NULL,
      subtotal_inr INTEGER NOT NULL,
      discount_inr INTEGER NOT NULL DEFAULT 0,
      shipping_inr INTEGER NOT NULL DEFAULT 0,
      total_inr INTEGER NOT NULL,
      coupon_code TEXT DEFAULT NULL,
      payment_method TEXT NOT NULL CHECK(payment_method IN ('RAZORPAY', 'UPI', 'COD')),
      payment_status TEXT NOT NULL DEFAULT 'pending' CHECK(payment_status IN ('pending', 'paid', 'failed', 'cod_pending')),
      razorpay_order_id TEXT DEFAULT NULL,
      razorpay_payment_id TEXT DEFAULT NULL,
      upi_reference TEXT DEFAULT NULL,
      order_status TEXT NOT NULL DEFAULT 'Placed',
      tracking_events_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER DEFAULT NULL,
      author_name TEXT NOT NULL,
      city TEXT DEFAULT 'Mumbai',
      rating INTEGER NOT NULL DEFAULT 5,
      title TEXT NOT NULL,
      comment TEXT NOT NULL,
      verified INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_number TEXT NOT NULL UNIQUE,
      order_id INTEGER NOT NULL UNIQUE,
      order_number TEXT NOT NULL UNIQUE,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      billing_state TEXT NOT NULL DEFAULT 'Telangana',
      billing_address_json TEXT NOT NULL DEFAULT '{}',
      items_json TEXT NOT NULL DEFAULT '[]',
      hsn_code TEXT NOT NULL DEFAULT '6109',
      gst_rate_percent INTEGER NOT NULL DEFAULT 12,
      taxable_value_inr INTEGER NOT NULL,
      cgst_inr INTEGER NOT NULL DEFAULT 0,
      sgst_inr INTEGER NOT NULL DEFAULT 0,
      igst_inr INTEGER NOT NULL DEFAULT 0,
      discount_inr INTEGER NOT NULL DEFAULT 0,
      shipping_inr INTEGER NOT NULL DEFAULT 0,
      total_inr INTEGER NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'COD',
      billing_status TEXT NOT NULL DEFAULT 'generated' CHECK(billing_status IN ('generated', 'settled', 'void')),
      generated_at TEXT NOT NULL DEFAULT (datetime('now')),
      settled_at TEXT DEFAULT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS live_chat_sessions (
      session_id TEXT PRIMARY KEY,
      customer_name TEXT NOT NULL DEFAULT 'Storefront Visitor',
      customer_contact TEXT NOT NULL DEFAULT '',
      messages_json TEXT NOT NULL DEFAULT '[]',
      unread_admin INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Safe schema migration for existing databases
  const cols = db.prepare('PRAGMA table_info(products)').all().map((c) => c.name);
  if (!cols.includes('video_url')) {
    db.exec('ALTER TABLE products ADD COLUMN video_url TEXT DEFAULT NULL;');
  }
  if (!cols.includes('model_3d_url')) {
    db.exec('ALTER TABLE products ADD COLUMN model_3d_url TEXT DEFAULT NULL;');
  }

  const orderCols = db.prepare('PRAGMA table_info(orders)').all().map((c) => c.name);
  if (!orderCols.includes('upi_transaction_id')) {
    db.exec('ALTER TABLE orders ADD COLUMN upi_transaction_id TEXT DEFAULT NULL;');
  }
  if (!orderCols.includes('payment_screenshot_url')) {
    db.exec('ALTER TABLE orders ADD COLUMN payment_screenshot_url TEXT DEFAULT NULL;');
  }
  if (!orderCols.includes('payment_submitted_at')) {
    db.exec('ALTER TABLE orders ADD COLUMN payment_submitted_at TEXT DEFAULT NULL;');
  }

  seedInitialData();
  syncAllOrderInvoices();
}

function seedInitialData() {
  // Settings defaults
  const insertSetting = db.prepare(
    'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)'
  );
  insertSetting.run('cod_enabled', process.env.ENABLE_COD || 'true');
  insertSetting.run('whatsapp_number', process.env.WHATSAPP_NUMBER || '917013928603');
  insertSetting.run('owner_alert_phone', process.env.OWNER_ALERT_PHONE || '918333850878');
  insertSetting.run('free_shipping_threshold_inr', '4999');
  insertSetting.run('standard_shipping_inr', '199');

  // Seed admin & sample customer if users table is empty
  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (userCount === 0) {
    const insertUser = db.prepare(
      'INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)'
    );
    insertUser.run(
      'NEXTWEAR Owner Admin',
      'mohammedzohaibroomi@gmail.com',
      '+91 70139 28603',
      bcrypt.hashSync('next7013928603', 10),
      'admin'
    );
    insertUser.run(
      'Arjun Malhotra',
      'arjun@nextware.in',
      '+91 98111 45092',
      bcrypt.hashSync('WearTheFuture2026', 10),
      'customer'
    );
    insertUser.run(
      'Meera Kapoor',
      'meera@nextware.in',
      '+91 98450 77310',
      bcrypt.hashSync('WearTheFuture2026', 10),
      'customer'
    );
  }

  // Seed sample products if empty
  const productCount = db.prepare('SELECT COUNT(*) AS count FROM products').get().count;
  if (productCount === 0) {
    const sampleProducts = [
      {
        slug: 'nw-01-monolith-oversized-tee',
        name: 'NW-01 Monolith Oversized Tee',
        subtitle: 'Sample Product â€¢ 320GSM Drop-Shoulder Architecture',
        description:
          'Engineered from 320GSM combed organic Indian cotton with a sculpted drop-shoulder silhouette, double-rib collar, and high-density NW obsidian-burgundy chest insignia.',
        category: 'Oversized T-shirts',
        gender: 'Unisex',
        price_inr: 3490,
        compare_at_inr: 4290,
        stock: 42,
        sizes: ['XS', 'S', 'M', 'L', 'XL'],
        colors: [
          { name: 'Midnight Black', hex: '#101010' },
          { name: 'Burgundy', hex: '#681629' },
          { name: 'Champagne Ivory', hex: '#E8DFD3' },
        ],
        images: ['/images/prod-oversized-tee.jpg', '/images/editorial-male.jpg', '/images/prod-premium-tee.jpg'],
        fabric_spec: '320 GSM â€¢ 100% Supima Ring-Spun Cotton â€¢ Bio-Wash Finish',
        is_featured: 1,
        is_new_arrival: 1,
        is_best_seller: 1,
        is_trending: 1,
      },
      {
        slug: 'nw-02-crimson-axis-oversized-tee',
        name: 'NW-02 Crimson Axis Boxy Tee',
        subtitle: 'Sample Product â€¢ Heavyweight Pigment Dyed',
        description:
          'Boxy architectural fit treated with bespoke midnight enzyme wash and subtle crimson-silver flatlock seam panelling across the back yoke.',
        category: 'Oversized T-shirts',
        gender: 'Men',
        price_inr: 3790,
        compare_at_inr: null,
        stock: 28,
        sizes: ['S', 'M', 'L', 'XL', 'XXL'],
        colors: [
          { name: 'Midnight Black', hex: '#101010' },
          { name: 'Silver', hex: '#858585' },
        ],
        images: ['/images/prod-oversized-tee.jpg', '/images/hero-campaign.jpg'],
        fabric_spec: '300 GSM â€¢ Enzyme-Washed Heavy Jersey',
        is_featured: 0,
        is_new_arrival: 1,
        is_best_seller: 0,
        is_trending: 1,
      },
      {
        slug: 'nw-03-ivory-mercerized-premium-tee',
        name: 'NW-03 Ivory Mercerized Tee',
        subtitle: 'Sample Product â€¢ Silk-Lustre Luxury Knit',
        description:
          'Cut in a refined tailored drape from double-mercerized champagne ivory cotton with tonal NW monogram tab at the hem and clean laser-cut collar binding.',
        category: 'Premium T-shirts',
        gender: 'Unisex',
        price_inr: 2990,
        compare_at_inr: 3490,
        stock: 55,
        sizes: ['XS', 'S', 'M', 'L', 'XL'],
        colors: [
          { name: 'Champagne Ivory', hex: '#E8DFD3' },
          { name: 'Midnight Black', hex: '#101010' },
        ],
        images: ['/images/prod-premium-tee.jpg', '/images/editorial-female.jpg'],
        fabric_spec: '260 GSM â€¢ Double Mercerized Long-Staple Cotton',
        is_featured: 1,
        is_new_arrival: 1,
        is_best_seller: 1,
        is_trending: 0,
      },
      {
        slug: 'nw-04-atelier-rib-premium-tee',
        name: 'NW-04 Atelier Sculpted Tee',
        subtitle: 'Sample Product â€¢ Womenâ€™s Contoured Luxury Knit',
        description:
          'Body-skimming luxury interlock jersey designed for layered futuristic tailoring, finished with brushed silver micro-hardware at the neckline.',
        category: 'Premium T-shirts',
        gender: 'Women',
        price_inr: 2790,
        compare_at_inr: null,
        stock: 34,
        sizes: ['XS', 'S', 'M', 'L'],
        colors: [
          { name: 'Champagne Ivory', hex: '#E8DFD3' },
          { name: 'Burgundy', hex: '#681629' },
        ],
        images: ['/images/prod-premium-tee.jpg', '/images/editorial-female.jpg'],
        fabric_spec: '240 GSM â€¢ Cotton-Modal Luxury Interlock',
        is_featured: 0,
        is_new_arrival: 0,
        is_best_seller: 1,
        is_trending: 1,
      },
      {
        slug: 'nw-05-burgundy-sovereign-hoodie',
        name: 'NW-05 Sovereign Burgundy Hoodie',
        subtitle: 'Sample Product â€¢ 520GSM Double-Fleece Couture',
        description:
          'Signature NEXTWEAR centerpiece crafted in deep burgundy 520GSM French terry. Features a structured double-layer architectural hood, concealed welt pockets, and brushed silver metal aglets.',
        category: 'Hoodies',
        gender: 'Unisex',
        price_inr: 6990,
        compare_at_inr: 8490,
        stock: 24,
        sizes: ['XS', 'S', 'M', 'L', 'XL'],
        colors: [
          { name: 'Burgundy', hex: '#681629' },
          { name: 'Midnight Black', hex: '#101010' },
        ],
        images: ['/images/prod-hoodie.svg', '/images/hero-campaign.jpg', '/images/editorial-male.jpg'],
        fabric_spec: '520 GSM â€¢ Brushed Loopback Heavy Fleece â€¢ Silver Hardware',
        is_featured: 1,
        is_new_arrival: 1,
        is_best_seller: 1,
        is_trending: 1,
      },
      {
        slug: 'nw-06-obsidian-halo-zip-hoodie',
        name: 'NW-06 Obsidian Halo Hoodie',
        subtitle: 'Sample Product â€¢ Cropped Technical Fleece',
        description:
          'Modern cropped boxy proportions paired with articulated raglan sleeves, brushed interior comfort, and tonal NW embroidery.',
        category: 'Hoodies',
        gender: 'Women',
        price_inr: 6490,
        compare_at_inr: null,
        stock: 19,
        sizes: ['XS', 'S', 'M', 'L'],
        colors: [
          { name: 'Burgundy', hex: '#681629' },
          { name: 'Champagne Ivory', hex: '#E8DFD3' },
        ],
        images: ['/images/prod-hoodie.svg', '/images/editorial-female.jpg'],
        fabric_spec: '480 GSM â€¢ Organic Cotton Fleece',
        is_featured: 0,
        is_new_arrival: 1,
        is_best_seller: 0,
        is_trending: 1,
      },
      {
        slug: 'nw-07-architect-concealed-overshirt',
        name: 'NW-07 Architect Concealed Shirt',
        subtitle: 'Sample Product â€¢ Technical Poplin Overshirt',
        description:
          'Sharp Zara-inspired tailoring meets technical streetwear utility. Concealed snap placket, champagne ivory contrast topstitching, and water-repellent Japanese-weave cotton poplin.',
        category: 'Shirts',
        gender: 'Men',
        price_inr: 5490,
        compare_at_inr: 6290,
        stock: 31,
        sizes: ['S', 'M', 'L', 'XL'],
        colors: [
          { name: 'Midnight Black', hex: '#101010' },
          { name: 'Champagne Ivory', hex: '#E8DFD3' },
        ],
        images: ['/images/prod-shirt.jpg', '/images/editorial-male.jpg'],
        fabric_spec: '210 GSM â€¢ DWR Technical Cotton-Nylon Poplin',
        is_featured: 1,
        is_new_arrival: 1,
        is_best_seller: 1,
        is_trending: 0,
      },
      {
        slug: 'nw-08-drape-silk-blend-shirt',
        name: 'NW-08 Nocturne Drape Shirt',
        subtitle: 'Sample Product â€¢ Fluid Architectural Collar',
        description:
          'Fluid relaxed-fit button shirt with extended cuffs and subtle burgundy bar-tack reinforcements designed to transition effortlessly from gallery nights to street.',
        category: 'Shirts',
        gender: 'Women',
        price_inr: 5190,
        compare_at_inr: null,
        stock: 22,
        sizes: ['XS', 'S', 'M', 'L'],
        colors: [
          { name: 'Midnight Black', hex: '#101010' },
          { name: 'Burgundy', hex: '#681629' },
        ],
        images: ['/images/prod-shirt.jpg', '/images/editorial-female.jpg'],
        fabric_spec: '185 GSM â€¢ Tencel-Cotton Matte Twill',
        is_featured: 0,
        is_new_arrival: 0,
        is_best_seller: 0,
        is_trending: 1,
      },
      {
        slug: 'nw-09-kuro-wide-selvedge-jeans',
        name: 'NW-09 Kuro Wide Selvedge Jeans',
        subtitle: 'Sample Product â€¢ 14oz Charcoal-Washed Denim',
        description:
          'Architectural wide-leg silhouette cut from 14oz rope-dyed charcoal black denim with custom brushed silver rivets and deep burgundy selvedge ID taping.',
        category: 'Jeans',
        gender: 'Unisex',
        price_inr: 6790,
        compare_at_inr: 7990,
        stock: 27,
        sizes: ['28', '30', '32', '34', '36'],
        colors: [
          { name: 'Midnight Black', hex: '#101010' },
          { name: 'Silver', hex: '#858585' },
        ],
        images: ['/images/prod-jeans.jpg', '/images/editorial-male.jpg'],
        fabric_spec: '14 oz â€¢ 100% Raw Indigo/Sulfur Selvedge Denim',
        is_featured: 1,
        is_new_arrival: 1,
        is_best_seller: 1,
        is_trending: 1,
      },
      {
        slug: 'nw-10-sculpt-flare-noir-jeans',
        name: 'NW-10 Sculpt Flare Noir Denim',
        subtitle: 'Sample Product â€¢ High-Rise Split Hem',
        description:
          'Elongated high-waist wide flare with articulated knee darts and subtle burgundy leather NW back patch.',
        category: 'Jeans',
        gender: 'Women',
        price_inr: 6290,
        compare_at_inr: null,
        stock: 18,
        sizes: ['26', '28', '30', '32'],
        colors: [{ name: 'Midnight Black', hex: '#101010' }],
        images: ['/images/prod-jeans.jpg', '/images/editorial-female.jpg'],
        fabric_spec: '13.5 oz â€¢ Comfort-Stretch Luxury Denim',
        is_featured: 0,
        is_new_arrival: 0,
        is_best_seller: 1,
        is_trending: 0,
      },
      {
        slug: 'nw-11-kinetic-pleated-cargo-trousers',
        name: 'NW-11 Kinetic Cargo Trousers',
        subtitle: 'Sample Product â€¢ Magnetic-Closure Tech Tailoring',
        description:
          'Where Nike technical innovation meets Savile Row drape. Double front pleats, concealed Fidlock-style magnetic cargo bellows, and adjustable ankle cinch.',
        category: 'Trousers',
        gender: 'Men',
        price_inr: 7290,
        compare_at_inr: 8490,
        stock: 26,
        sizes: ['28', '30', '32', '34', '36'],
        colors: [
          { name: 'Midnight Black', hex: '#101010' },
          { name: 'Silver', hex: '#858585' },
        ],
        images: ['/images/prod-trousers.svg', '/images/editorial-male.jpg'],
        fabric_spec: '275 GSM â€¢ 4-Way Stretch Technical Gabardine',
        is_featured: 1,
        is_new_arrival: 1,
        is_best_seller: 1,
        is_trending: 1,
      },
      {
        slug: 'nw-12-atelier-wide-pleat-trousers',
        name: 'NW-12 Atelier Wide Trousers',
        subtitle: 'Sample Product â€¢ Fluid Tailored Crepe',
        description:
          'Full-length architectural wide-leg trousers with razor-sharp center crease, concealed side zip, and tonal silver waist buckle.',
        category: 'Trousers',
        gender: 'Women',
        price_inr: 6490,
        compare_at_inr: null,
        stock: 21,
        sizes: ['XS', 'S', 'M', 'L'],
        colors: [
          { name: 'Midnight Black', hex: '#101010' },
          { name: 'Champagne Ivory', hex: '#E8DFD3' },
        ],
        images: ['/images/prod-trousers.svg', '/images/editorial-female.jpg'],
        fabric_spec: '260 GSM â€¢ Heavy Luxury Viscose-Wool Blend',
        is_featured: 0,
        is_new_arrival: 1,
        is_best_seller: 0,
        is_trending: 1,
      },
      {
        slug: 'nw-13-apex-crimson-bomber-jacket',
        name: 'NW-13 Apex Crimson Bomber',
        subtitle: 'Sample Product â€¢ Paneled Ballistic & Wool Flight Jacket',
        description:
          'Flagship outerwear silhouette combining matte ballistic nylon with deep burgundy wool-blend panels, heavy two-way brushed silver zip, and quilted thermal lining.',
        category: 'Jackets',
        gender: 'Unisex',
        price_inr: 12990,
        compare_at_inr: 14990,
        stock: 14,
        sizes: ['XS', 'S', 'M', 'L', 'XL'],
        colors: [
          { name: 'Burgundy', hex: '#681629' },
          { name: 'Midnight Black', hex: '#101010' },
        ],
        images: ['/images/prod-jacket.jpg', '/images/hero-campaign.jpg', '/images/editorial-male.jpg'],
        fabric_spec: 'Ballistic Nylon / Merino-Blend Shell â€¢ 120g Primaloft Fill',
        is_featured: 1,
        is_new_arrival: 1,
        is_best_seller: 1,
        is_trending: 1,
      },
      {
        slug: 'nw-14-ivory-cropped-studio-jacket',
        name: 'NW-14 Ivory Studio Shell Jacket',
        subtitle: 'Sample Product â€¢ Architectural Cropped Outerwear',
        description:
          'As featured in our Mumbai Futuristic Editorial: structured champagne ivory shell with deep burgundy collar accents and concealed storm cuffs.',
        category: 'Jackets',
        gender: 'Women',
        price_inr: 11490,
        compare_at_inr: null,
        stock: 11,
        sizes: ['XS', 'S', 'M', 'L'],
        colors: [
          { name: 'Champagne Ivory', hex: '#E8DFD3' },
          { name: 'Burgundy', hex: '#681629' },
        ],
        images: ['/images/editorial-female.jpg', '/images/prod-jacket.jpg'],
        fabric_spec: '3-Layer Bonded Matte Technical Twill',
        is_featured: 1,
        is_new_arrival: 1,
        is_best_seller: 0,
        is_trending: 1,
      },
      {
        slug: 'nw-15-nexus-tactical-sling-bag',
        name: 'NW-15 Nexus Tactical Sling',
        subtitle: 'Sample Product â€¢ Full-Grain Leather & Cordura',
        description:
          'Modular futuristic crossbody sling crafted with waterproof Cordura ballistic nylon, vegetable-tanned leather trim, and engraved NW brushed silver clasp.',
        category: 'Accessories',
        gender: 'Unisex',
        price_inr: 4490,
        compare_at_inr: 4990,
        stock: 36,
        sizes: ['ONE SIZE'],
        colors: [
          { name: 'Midnight Black', hex: '#101010' },
          { name: 'Silver', hex: '#858585' },
        ],
        images: ['/images/prod-accessory.svg'],
        fabric_spec: '1000D Ballistic Cordura â€¢ Anodized Alloy Hardware',
        is_featured: 1,
        is_new_arrival: 1,
        is_best_seller: 1,
        is_trending: 1,
      },
      {
        slug: 'nw-16-monogram-hardware-cap',
        name: 'NW-16 Monogram Sculpt Cap',
        subtitle: 'Sample Product â€¢ 6-Panel Brushed Twill & Silver Badge',
        description:
          'Low-profile 6-panel luxury cap featuring a laser-etched metallic NW interlocking monogram crest and burgundy interior sweatband.',
        category: 'Accessories',
        gender: 'Unisex',
        price_inr: 2290,
        compare_at_inr: null,
        stock: 48,
        sizes: ['ONE SIZE'],
        colors: [
          { name: 'Midnight Black', hex: '#101010' },
          { name: 'Burgundy', hex: '#681629' },
        ],
        images: ['/images/prod-accessory.svg'],
        fabric_spec: '340 GSM â€¢ Water-Resistant Japanese Cotton Twill',
        is_featured: 0,
        is_new_arrival: 0,
        is_best_seller: 1,
        is_trending: 0,
      },
    ];

    const insertProduct = db.prepare(`
      INSERT INTO products (
        slug, name, subtitle, description, category, gender, price_inr, compare_at_inr,
        stock, sizes_json, colors_json, images_json, fabric_spec,
        is_featured, is_new_arrival, is_best_seller, is_trending
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const p of sampleProducts) {
      insertProduct.run(
        p.slug,
        p.name,
        p.subtitle,
        p.description,
        p.category,
        p.gender,
        p.price_inr,
        p.compare_at_inr,
        p.stock,
        JSON.stringify(p.sizes),
        JSON.stringify(p.colors),
        JSON.stringify(p.images),
        p.fabric_spec,
        p.is_featured,
        p.is_new_arrival,
        p.is_best_seller,
        p.is_trending
      );
    }
  }

  // Seed coupons
  const couponCount = db.prepare('SELECT COUNT(*) AS count FROM coupons').get().count;
  if (couponCount === 0) {
    const insertCoupon = db.prepare(`
      INSERT INTO coupons (code, discount_type, discount_value, min_order_inr, max_uses, active, expires_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertCoupon.run('FUTURE15', 'percent', 15, 3000, 500, 1, '2027-12-31');
    insertCoupon.run('NW1000', 'flat', 1000, 6999, 300, 1, '2027-12-31');
    insertCoupon.run('MUMBAIDROP', 'percent', 20, 9999, 100, 1, '2027-06-30');
  }

  // Seed banners
  const bannerCount = db.prepare('SELECT COUNT(*) AS count FROM banners').get().count;
  if (bannerCount === 0) {
    const insertBanner = db.prepare(`
      INSERT INTO banners (title, subtitle, cta_text, cta_link, image_url, position, active, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertBanner.run(
      'WEAR THE FUTURE.',
      'NEXTWEAR FW26 â€” Engineered in India for the New Vanguard. Precision tailoring meets architectural streetwear.',
      'SHOP NOW',
      '/shop',
      '/images/hero-campaign.jpg',
      'hero',
      1,
      1
    );
    insertBanner.run(
      'MONOLITH MENSWEAR',
      'Heavyweight 320â€“520GSM silhouettes sculpted in midnight obsidian and deep burgundy.',
      'EXPLORE MEN',
      '/shop?gender=Men',
      '/images/editorial-male.jpg',
      'editorial',
      1,
      2
    );
    insertBanner.run(
      'AVANT-GARDE WOMENSWEAR',
      'Champagne ivory structure paired with kinetic tailoring and fluid minimalism.',
      'EXPLORE WOMEN',
      '/shop?gender=Women',
      '/images/editorial-female.jpg',
      'editorial',
      1,
      3
    );
  }

  // Seed customer reviews
  const reviewCount = db.prepare('SELECT COUNT(*) AS count FROM reviews').get().count;
  if (reviewCount === 0) {
    const insertReview = db.prepare(`
      INSERT INTO reviews (product_id, author_name, city, rating, title, comment, verified)
      VALUES (?, ?, ?, ?, ?, ?, 1)
    `);
    insertReview.run(
      1,
      'Rohan Deshmukh',
      'Mumbai',
      5,
      'Heavyweight drape feels truly international',
      'The 320GSM fabric on the NW-01 Monolith Tee holds its boxy shape all day without feeling stiff. Easily rivals European luxury houses at a fraction of import markups.'
    );
    insertReview.run(
      5,
      'Ananya Singhania',
      'New Delhi',
      5,
      'That burgundy shade is unreal in person',
      'Ordered the Sovereign Burgundy Hoodie for a winter drop. The sculpted hood and brushed silver aglets look museum-grade.'
    );
    insertReview.run(
      11,
      'Vikramaditya Nair',
      'Bengaluru',
      5,
      'Tailored cargos with zero bulk',
      'Finally trousers that look sharp enough for studio meetings yet move like technical sportswear. Express delivery to Indiranagar took 36 hours.'
    );
    insertReview.run(
      13,
      'Zoya Merchant',
      'Hyderabad',
      5,
      'Showstopper outerwear',
      'The Apex Crimson Bomber has insane paneling and thermal weight. Packaging and WhatsApp concierge support were top-tier.'
    );
  }

  // Seed sample orders for analytics & demo tracking
  seedMarketplaceExpansion();

  const orderCount = db.prepare('SELECT COUNT(*) AS count FROM orders').get().count;
  if (orderCount === 0) {
    const insertOrder = db.prepare(`
      INSERT INTO orders (
        order_number, user_id, customer_name, customer_email, customer_phone,
        shipping_address_json, items_json, subtotal_inr, discount_inr, shipping_inr, total_inr,
        coupon_code, payment_method, payment_status, order_status, tracking_events_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertOrder.run(
      'NW-2026-1042',
      2,
      'Arjun Malhotra',
      'arjun@nextware.in',
      '+91 98111 45092',
      JSON.stringify({
        line1: '1402 Lodha World Crest, Lower Parel',
        city: 'Mumbai',
        state: 'Maharashtra',
        pincode: '400013',
      }),
      JSON.stringify([
        {
          productId: 5,
          name: 'NW-05 Sovereign Burgundy Hoodie',
          price_inr: 6990,
          quantity: 1,
          size: 'L',
          color: 'Burgundy',
          image: '/images/prod-hoodie.svg',
        },
        {
          productId: 1,
          name: 'NW-01 Monolith Oversized Tee',
          price_inr: 3490,
          quantity: 1,
          size: 'L',
          color: 'Midnight Black',
          image: '/images/prod-oversized-tee.jpg',
        },
      ]),
      10480,
      1572,
      0,
      8908,
      'FUTURE15',
      'COD',
      'cod_pending',
      'Shipped',
      JSON.stringify([
        { status: 'Placed', time: '2026-12-01 11:20 IST', note: 'Cash on Delivery (COD) order placed.' },
        { status: 'Confirmed', time: '2026-12-01 11:25 IST', note: 'Order confirmed. Assigned to Hyderabad Atelier.' },
        { status: 'Tailoring & QC', time: '2026-12-02 10:15 IST', note: '38-point garment inspection passed.' },
        { status: 'Shipped', time: '2026-12-02 18:40 IST', note: 'Dispatched via BlueDart Air (AWB #BD998421IN).' },
      ]),
      '2026-12-01 11:20:00'
    );

    insertOrder.run(
      'NW-2026-1043',
      3,
      'Meera Kapoor',
      'meera@nextware.in',
      '+91 98450 77310',
      JSON.stringify({
        line1: '42 Indiranagar 100ft Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560038',
      }),
      JSON.stringify([
        {
          productId: 14,
          name: 'NW-14 Ivory Studio Shell Jacket',
          price_inr: 11490,
          quantity: 1,
          size: 'S',
          color: 'Champagne Ivory',
          image: '/images/editorial-female.jpg',
        },
      ]),
      11490,
      1000,
      0,
      10490,
      'NW1000',
      'COD',
      'cod_pending',
      'Delivered',
      JSON.stringify([
        { status: 'Placed', time: '2026-11-26 14:10 IST', note: 'Cash on Delivery (COD) order placed.' },
        { status: 'Confirmed', time: '2026-11-26 14:12 IST', note: 'Order confirmed for dispatch.' },
        { status: 'Shipped', time: '2026-11-27 16:00 IST', note: 'Dispatched via Delhivery Air Express.' },
        { status: 'Delivered', time: '2026-11-29 13:20 IST', note: 'Delivered to recipient in Bengaluru.' },
      ]),
      '2026-11-26 14:10:00'
    );

    insertOrder.run(
      'NW-2026-1044',
      2,
      'Arjun Malhotra',
      'arjun@nextware.in',
      '+91 98111 45092',
      JSON.stringify({
        line1: '1402 Lodha World Crest, Lower Parel',
        city: 'Mumbai',
        state: 'Maharashtra',
        pincode: '400013',
      }),
      JSON.stringify([
        {
          productId: 13,
          name: 'NW-13 Apex Crimson Bomber',
          price_inr: 12990,
          quantity: 1,
          size: 'L',
          color: 'Burgundy',
          image: '/images/prod-jacket.jpg',
        },
      ]),
      12990,
      0,
      0,
      12990,
      null,
      'COD',
      'cod_pending',
      'Tailoring & QC',
      JSON.stringify([
        { status: 'Placed', time: '2026-12-03 09:05 IST', note: 'Cash on Delivery order confirmed via OTP.' },
        { status: 'Tailoring & QC', time: '2026-12-03 13:30 IST', note: 'Steamed, pressed & sealed in archival garment box.' },
      ]),
      '2026-12-03 09:05:00'
    );
  }
}

function seedMarketplaceExpansion() {
  const newCategoryProducts = [
    {
      slug: 'nw-17-monolith-leather-derby',
      name: 'NW-17 Monolith Leather Derby',
      subtitle: 'Hand-Burnished Calfskin â€¢ Goodyear Welt',
      description:
        'Sculpted matte-black Italian calfskin derby shoes featuring a brutalist stacked sole, waxed cotton laces, and cushioned lambskin lining.',
      category: 'Shoes',
      gender: 'Men',
      price_inr: 12990,
      compare_at_inr: 15990,
      stock: 18,
      sizes: ['UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11'],
      colors: [{ name: 'Obsidian Black', hex: '#0A0A0A' }],
      images: ['/images/cat-shoes.svg', '/images/editorial-male.jpg'],
      fabric_spec: 'Full-Grain Italian Calfskin â€¢ Vibram Commando Sole',
      is_featured: 1,
      is_new_arrival: 1,
      is_best_seller: 1,
      is_trending: 1,
    },
    {
      slug: 'nw-18-phantom-runner-v2',
      name: 'NW-18 Phantom Runner V2',
      subtitle: 'Monochrome Architectural Sneaker',
      description:
        'High-fashion monochrome luxury sneakers engineered with ballistic mesh panels, full-grain leather overlays, and a custom sculpted ivory-white Vibram sole.',
      category: 'Sneakers',
      gender: 'Unisex',
      price_inr: 14490,
      compare_at_inr: 17990,
      stock: 26,
      sizes: ['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11'],
      colors: [
        { name: 'Monochrome Noir', hex: '#0A0A0A' },
        { name: 'Stark White', hex: '#FFFFFF' },
      ],
      images: ['/images/cat-sneakers.svg', '/images/hero-campaign.jpg'],
      fabric_spec: 'Technical Knit & Calfskin â€¢ Sculpted Dual-Density Sole',
      is_featured: 1,
      is_new_arrival: 1,
      is_best_seller: 1,
      is_trending: 1,
    },
    {
      slug: 'nw-19-obsidian-chronograph-watch',
      name: 'NW-19 Obsidian Chronograph',
      subtitle: 'Grade-5 Titanium â€¢ Sapphire Crystal',
      description:
        'Minimalist luxury timepiece housed in a 40mm brushed titanium case with matte-black sunray dial, twin subdials, and FKM vulcanized rubber strap.',
      category: 'Watches',
      gender: 'Unisex',
      price_inr: 24990,
      compare_at_inr: 29990,
      stock: 12,
      sizes: ['40MM', '42MM'],
      colors: [{ name: 'Brushed Titanium', hex: '#262626' }],
      images: ['/images/cat-watches.svg'],
      fabric_spec: 'Grade-5 Titanium â€¢ Anti-Reflective Sapphire â€¢ 10ATM',
      is_featured: 1,
      is_new_arrival: 1,
      is_best_seller: 1,
      is_trending: 1,
    },
    {
      slug: 'nw-20-sterling-curb-signet-set',
      name: 'NW-20 Sterling Curb & Signet Set',
      subtitle: '925 Sterling Silver â€¢ Atelier Hallmarked',
      description:
        'Architectural heavy curb link chain paired with an engraved obsidian-inlay signet ring, hand-finished in solid 925 sterling silver.',
      category: 'Jewellery',
      gender: 'Unisex',
      price_inr: 7990,
      compare_at_inr: 9990,
      stock: 22,
      sizes: ['ONE SIZE'],
      colors: [{ name: 'Sterling Silver', hex: '#D4D4D4' }],
      images: ['/images/cat-jewellery.svg'],
      fabric_spec: '925 Sterling Silver â€¢ Rhodium Anti-Tarnish Coat',
      is_featured: 1,
      is_new_arrival: 1,
      is_best_seller: 0,
      is_trending: 1,
    },
    {
      slug: 'nw-21-acetate-horizon-sunglasses',
      name: 'NW-21 Horizon Acetate Shades',
      subtitle: 'Japanese Mazzucchelli Acetate â€¢ UV400',
      description:
        'Bold rectangular architectural frames sculpted from 8mm Japanese black acetate with five-barrel silver hinges and polarized obsidian lenses.',
      category: 'Sunglasses',
      gender: 'Unisex',
      price_inr: 6490,
      compare_at_inr: 7990,
      stock: 30,
      sizes: ['ONE SIZE'],
      colors: [{ name: 'Obsidian Frame', hex: '#0A0A0A' }],
      images: ['/images/cat-sunglasses.svg'],
      fabric_spec: '8mm Japanese Acetate â€¢ Polarized UV400 Nylon Lens',
      is_featured: 1,
      is_new_arrival: 1,
      is_best_seller: 1,
      is_trending: 1,
    },
    {
      slug: 'nw-22-apex-motorsport-capsule',
      name: 'NW-22 Apex Motorsport Capsule',
      subtitle: 'Car Collection â€¢ Carbon-Weave Driving Edition',
      description:
        'Limited-edition automotive lifestyle capsule combining a matte-black carbon-weave pit jacket and perforated lambskin driving gloves.',
      category: 'Car Collection',
      gender: 'Unisex',
      price_inr: 19990,
      compare_at_inr: 24990,
      stock: 10,
      sizes: ['S', 'M', 'L', 'XL'],
      colors: [{ name: 'Carbon Black', hex: '#0D0D0D' }],
      images: ['/images/cat-car-collection.svg', '/images/prod-jacket.jpg'],
      fabric_spec: 'Aramid Carbon Weave â€¢ Perforated Lambskin Trim',
      is_featured: 1,
      is_new_arrival: 1,
      is_best_seller: 1,
      is_trending: 1,
    },
    {
      slug: 'nw-23-noir-atelier-overcoat',
      name: 'NW-23 Noir Double-Breasted Coat',
      subtitle: "Men's Clothing â€¢ Italian Wool-Cashmere",
      description:
        'Floor-sweeping architectural overcoat tailored from brushed wool-cashmere in deep jet black with horn buttons and satin cupro lining.',
      category: "Men's Clothing",
      gender: 'Men',
      price_inr: 16990,
      compare_at_inr: 20990,
      stock: 14,
      sizes: ['S', 'M', 'L', 'XL'],
      colors: [{ name: 'Jet Black', hex: '#0A0A0A' }],
      images: ['/images/editorial-male.jpg', '/images/prod-jacket.jpg'],
      fabric_spec: '480 GSM â€¢ 90% Virgin Wool, 10% Cashmere',
      is_featured: 1,
      is_new_arrival: 1,
      is_best_seller: 1,
      is_trending: 0,
    },
    {
      slug: 'nw-24-sculpted-silk-trench',
      name: 'NW-24 Sculpted Monochrome Trench',
      subtitle: "Women's Clothing â€¢ Fluid Silk-Gabardine",
      description:
        'Sharp shoulder-padded luxury trench coat in crisp monochrome gabardine with belted waist hardware and storm-flap tailoring.',
      category: "Women's Clothing",
      gender: 'Women',
      price_inr: 15490,
      compare_at_inr: 18990,
      stock: 16,
      sizes: ['XS', 'S', 'M', 'L'],
      colors: [
        { name: 'Stark Ivory', hex: '#F5F5F5' },
        { name: 'Obsidian Black', hex: '#0A0A0A' },
      ],
      images: ['/images/editorial-female.jpg', '/images/prod-premium-tee.jpg'],
      fabric_spec: '310 GSM â€¢ Water-Repellent Silk-Cotton Gabardine',
      is_featured: 1,
      is_new_arrival: 1,
      is_best_seller: 1,
      is_trending: 1,
    },
  ];

  const existsStmt = db.prepare('SELECT id FROM products WHERE slug = ?');
  const insertProduct = db.prepare(`
    INSERT INTO products (
      slug, name, subtitle, description, category, gender, price_inr, compare_at_inr,
      stock, sizes_json, colors_json, images_json, fabric_spec,
      is_featured, is_new_arrival, is_best_seller, is_trending
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const p of newCategoryProducts) {
    if (!existsStmt.get(p.slug)) {
      insertProduct.run(
        p.slug,
        p.name,
        p.subtitle,
        p.description,
        p.category,
        p.gender,
        p.price_inr,
        p.compare_at_inr,
        p.stock,
        JSON.stringify(p.sizes),
        JSON.stringify(p.colors),
        JSON.stringify(p.images),
        p.fabric_spec,
        p.is_featured,
        p.is_new_arrival,
        p.is_best_seller,
        p.is_trending
      );
    }
  }

  const offerBannerExists = db.prepare("SELECT id FROM banners WHERE position = 'promo'").get();
  if (!offerBannerExists) {
    db.prepare(
      `INSERT INTO banners (title, subtitle, cta_text, cta_link, image_url, position, active, sort_order)
       VALUES (?, ?, ?, ?, ?, 'promo', 1, 4)`
    ).run(
      'ARCHIVE PRIVATE SALE â€” UP TO 20% OFF',
      'Limited-time monochrome luxury drops. Apply FUTURE15 for 15% off orders above â‚¹3,000 or MUMBAIDROP for 20% off orders above â‚¹9,999.',
      'CLAIM OFFER',
      '/shop?tag=trending',
      '/images/hero-campaign.jpg'
    );
  }
}

export function serializeProduct(row) {
  if (!row) return null;
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    subtitle: row.subtitle,
    description: row.description,
    category: row.category,
    gender: row.gender,
    price_inr: row.price_inr,
    compare_at_inr: row.compare_at_inr,
    stock: row.stock,
    sizes: JSON.parse(row.sizes_json || '[]'),
    colors: JSON.parse(row.colors_json || '[]'),
    images: JSON.parse(row.images_json || '[]'),
    fabric_spec: row.fabric_spec,
    is_featured: Boolean(row.is_featured),
    is_new_arrival: Boolean(row.is_new_arrival),
    is_best_seller: Boolean(row.is_best_seller),
    is_trending: Boolean(row.is_trending),
    video_url: row.video_url || null,
    model_3d_url: row.model_3d_url || null,
    created_at: row.created_at,
  };
}

export function serializeOrder(row) {
  if (!row) return null;
  return {
    id: row.id,
    order_number: row.order_number,
    user_id: row.user_id,
    customer_name: row.customer_name,
    customer_email: row.customer_email,
    customer_phone: row.customer_phone,
    shipping_address: JSON.parse(row.shipping_address_json || '{}'),
    items: JSON.parse(row.items_json || '[]'),
    subtotal_inr: row.subtotal_inr,
    discount_inr: row.discount_inr,
    shipping_inr: row.shipping_inr,
    total_inr: row.total_inr,
    coupon_code: row.coupon_code,
    payment_method: row.payment_method,
    payment_status: row.payment_status,
    razorpay_order_id: row.razorpay_order_id,
    razorpay_payment_id: row.razorpay_payment_id,
    upi_reference: row.upi_reference,
    upi_transaction_id: row.upi_transaction_id || null,
    payment_screenshot_url: row.payment_screenshot_url || null,
    payment_submitted_at: row.payment_submitted_at || null,
    order_status: row.order_status,
    tracking_events: JSON.parse(row.tracking_events_json || '[]'),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function serializeInvoice(row) {
  if (!row) return null;
  return {
    id: row.id,
    invoice_number: row.invoice_number,
    order_id: row.order_id,
    order_number: row.order_number,
    customer_name: row.customer_name,
    customer_email: row.customer_email,
    customer_phone: row.customer_phone,
    billing_state: row.billing_state,
    billing_address: JSON.parse(row.billing_address_json || '{}'),
    items: JSON.parse(row.items_json || '[]'),
    hsn_code: row.hsn_code,
    gst_rate_percent: row.gst_rate_percent,
    taxable_value_inr: row.taxable_value_inr,
    cgst_inr: row.cgst_inr,
    sgst_inr: row.sgst_inr,
    igst_inr: row.igst_inr,
    discount_inr: row.discount_inr,
    shipping_inr: row.shipping_inr,
    total_inr: row.total_inr,
    payment_method: row.payment_method,
    billing_status: row.billing_status,
    generated_at: row.generated_at,
    settled_at: row.settled_at,
    seller: {
      name: 'NEXTWEAR INDIA PVT. LTD.',
      gstin: '36AAACN2026F1Z5',
      address: 'Borabanda Atelier, Hyderabad, Telangana 500018',
      phone: '+91 70139 28603 / +91 83338 50878',
    },
  };
}

export function createAutoInvoiceForOrder(orderRow) {
  if (!orderRow) return null;
  const existing = db.prepare('SELECT * FROM invoices WHERE order_id = ?').get(orderRow.id);
  if (existing) return serializeInvoice(existing);

  const addr = JSON.parse(orderRow.shipping_address_json || '{}');
  const state = String(addr.state || 'Telangana').trim() || 'Telangana';
  const netMerchandise = Math.max(0, Number(orderRow.subtotal_inr || 0) - Number(orderRow.discount_inr || 0));
  const gstRate = 12;
  const taxableValue = Math.round(netMerchandise / (1 + gstRate / 100));
  const totalGst = Math.max(0, netMerchandise - taxableValue);
  const isIntraState = state.toLowerCase() === 'telangana';
  const cgst = isIntraState ? Math.floor(totalGst / 2) : 0;
  const sgst = isIntraState ? totalGst - cgst : 0;
  const igst = isIntraState ? 0 : totalGst;

  const billingStatus =
    orderRow.order_status === 'Cancelled' || orderRow.order_status === 'Rejected'
      ? 'void'
      : ['Delivered', 'Paid', 'Shipped'].includes(orderRow.order_status) || orderRow.payment_status === 'paid'
      ? 'settled'
      : 'generated';

  const seqRow = db.prepare('SELECT COALESCE(MAX(id), 0) + 1 AS nextSeq FROM invoices').get();
  const invoiceNumber = `INV-NW-2026-${String(seqRow.nextSeq).padStart(4, '0')}`;

  db.prepare(
    `INSERT INTO invoices (
      invoice_number, order_id, order_number, customer_name, customer_email, customer_phone,
      billing_state, billing_address_json, items_json, hsn_code, gst_rate_percent,
      taxable_value_inr, cgst_inr, sgst_inr, igst_inr, discount_inr, shipping_inr, total_inr,
      payment_method, billing_status, settled_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '6109', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    invoiceNumber,
    orderRow.id,
    orderRow.order_number,
    orderRow.customer_name,
    orderRow.customer_email,
    orderRow.customer_phone,
    state,
    orderRow.shipping_address_json || '{}',
    orderRow.items_json || '[]',
    gstRate,
    taxableValue,
    cgst,
    sgst,
    igst,
    Number(orderRow.discount_inr || 0),
    Number(orderRow.shipping_inr || 0),
    Number(orderRow.total_inr || 0),
    orderRow.payment_method || 'COD',
    billingStatus,
    billingStatus === 'settled' ? orderRow.updated_at || orderRow.created_at : null
  );

  const created = db.prepare('SELECT * FROM invoices WHERE invoice_number = ?').get(invoiceNumber);
  return serializeInvoice(created);
}

export function syncAllOrderInvoices() {
  const unbilled = db
    .prepare(
      `SELECT o.* FROM orders o
       LEFT JOIN invoices i ON i.order_id = o.id
       WHERE i.id IS NULL
       ORDER BY o.id ASC`
    )
    .all();

  const created = [];
  for (const ord of unbilled) {
    created.push(createAutoInvoiceForOrder(ord));
  }
  return created;
}
