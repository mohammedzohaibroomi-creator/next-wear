import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Pool } from 'pg';
// Existing synchronous SQLite database used as persistent local fallback when DATABASE_URL is not configured yet
// @ts-ignore - existing JS module
import { db as sqliteDb } from '../db.js';
import { getAutomationEnv } from './config.js';
import { redactSecrets } from './crypto.js';

let pgPool: Pool | null = null;
let postgresConnected = false;
let postgresError: string | null = null;
let initialized = false;

const SQLITE_SCHEMA = `
  CREATE TABLE IF NOT EXISTS shopify_connections (
    shop_domain TEXT PRIMARY KEY,
    encrypted_access_token TEXT NOT NULL,
    scopes TEXT NOT NULL DEFAULT '',
    installed_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS shopify_oauth_states (
    state TEXT PRIMARY KEY,
    shop_domain TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS shopify_product_drafts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    draft_uid TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    description_html TEXT NOT NULL,
    price_inr REAL NOT NULL DEFAULT 0,
    compare_at_inr REAL,
    category TEXT NOT NULL DEFAULT 'Apparel',
    tags TEXT NOT NULL DEFAULT '',
    seo_title TEXT NOT NULL DEFAULT '',
    seo_description TEXT NOT NULL DEFAULT '',
    variants_json TEXT NOT NULL DEFAULT '[]',
    image_prompt TEXT NOT NULL DEFAULT '',
    image_url TEXT,
    approval_status TEXT NOT NULL DEFAULT 'pending_approval',
    shopify_product_id TEXT,
    shopify_handle TEXT,
    published_channel INTEGER NOT NULL DEFAULT 0,
    last_error TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS webhook_events (
    event_id TEXT PRIMARY KEY,
    source TEXT NOT NULL,
    topic TEXT NOT NULL,
    order_id TEXT,
    payload_hash TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'received',
    received_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS automation_jobs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    job_uid TEXT NOT NULL UNIQUE,
    job_type TEXT NOT NULL,
    idempotency_key TEXT UNIQUE,
    payload_json TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'queued',
    attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 5,
    next_run_at TEXT NOT NULL DEFAULT (datetime('now')),
    last_error TEXT,
    result_json TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS whatsapp_deliveries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    delivery_uid TEXT NOT NULL UNIQUE,
    job_uid TEXT,
    order_id TEXT,
    order_number TEXT,
    recipient_slot INTEGER NOT NULL,
    recipient_phone_masked TEXT NOT NULL,
    message_type TEXT NOT NULL,
    template_name TEXT,
    status TEXT NOT NULL,
    meta_message_id TEXT,
    http_status INTEGER,
    response_json TEXT,
    error_message TEXT,
    attempt_count INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS whatsapp_conversations (
    customer_phone TEXT PRIMARY KEY,
    customer_name TEXT DEFAULT '',
    opted_in INTEGER NOT NULL DEFAULT 0,
    human_takeover INTEGER NOT NULL DEFAULT 0,
    escalated INTEGER NOT NULL DEFAULT 0,
    escalation_reason TEXT,
    last_customer_message_at TEXT,
    transcript_json TEXT NOT NULL DEFAULT '[]',
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS ai_conversations (
    conversation_id TEXT PRIMARY KEY,
    messages_json TEXT NOT NULL DEFAULT '[]',
    pending_confirmation_json TEXT,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS ai_activity_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    operation_id TEXT NOT NULL UNIQUE,
    actor TEXT NOT NULL DEFAULT 'gemini_brain',
    action TEXT NOT NULL,
    status TEXT NOT NULL,
    summary TEXT NOT NULL,
    details_json TEXT NOT NULL DEFAULT '{}',
    error_message TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`;

function convertPgParamsToSqlite(sql: string): string {
  // Replace $1, $2 ... with ? for SQLite fallback
  return sql.replace(/\$\d+/g, '?').replace(/NOW\(\)/gi, "datetime('now')");
}

export async function initAutomationDb(): Promise<void> {
  if (initialized) return;
  sqliteDb.exec(SQLITE_SCHEMA);

  const { databaseUrl } = getAutomationEnv();
  if (databaseUrl) {
    try {
      const useSsl = !databaseUrl.includes('localhost') && !databaseUrl.includes('127.0.0.1');
      pgPool = new Pool({
        connectionString: databaseUrl,
        ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
        max: 10,
        connectionTimeoutMillis: 6000,
      });
      await pgPool.query('SELECT 1');
      const schemaPath = path.resolve(process.cwd(), 'server', 'automation', 'schema.sql');
      const ddl = fs.readFileSync(schemaPath, 'utf8');
      await pgPool.query(ddl);
      postgresConnected = true;
      postgresError = null;
      console.log('Antigravity Automation Engine connected to PostgreSQL.');
    } catch (err) {
      postgresConnected = false;
      postgresError = err instanceof Error ? err.message : String(err);
      console.warn('PostgreSQL unavailable, using persistent SQLite fallback:', postgresError);
      if (pgPool) {
        await pgPool.end().catch(() => {});
        pgPool = null;
      }
    }
  } else {
    postgresConnected = false;
    postgresError = 'DATABASE_URL not configured';
  }
  initialized = true;
}

export function getDbStatus() {
  return { postgresConnected, postgresError };
}

export async function dbAll<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  await initAutomationDb();
  if (pgPool && postgresConnected) {
    const res = await pgPool.query(sql, params as never[]);
    return res.rows as T[];
  }
  const stmt = sqliteDb.prepare(convertPgParamsToSqlite(sql));
  return stmt.all(...params) as T[];
}

export async function dbGet<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | null> {
  const rows = await dbAll<T>(sql, params);
  return rows[0] ?? null;
}

export async function dbRun(sql: string, params: unknown[] = []): Promise<void> {
  await initAutomationDb();
  if (pgPool && postgresConnected) {
    await pgPool.query(sql, params as never[]);
    return;
  }
  const stmt = sqliteDb.prepare(convertPgParamsToSqlite(sql));
  stmt.run(...params);
}

export async function logAiActivity(entry: {
  actor?: string;
  action: string;
  status: 'success' | 'error' | 'pending_confirmation' | 'queued' | 'skipped';
  summary: string;
  details?: unknown;
  errorMessage?: string | null;
}): Promise<string> {
  const operationId = `op_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const cleanDetails = redactSecrets(entry.details ?? {});
  const cleanErr = entry.errorMessage ? String(redactSecrets(entry.errorMessage)) : null;

  await dbRun(
    `INSERT INTO ai_activity_logs (operation_id, actor, action, status, summary, details_json, error_message)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      operationId,
      entry.actor || 'gemini_brain',
      entry.action,
      entry.status,
      entry.summary,
      JSON.stringify(cleanDetails),
      cleanErr,
    ]
  );
  return operationId;
}

export async function recordWebhookEventIfNew(params: {
  eventId: string;
  source: string;
  topic: string;
  orderId?: string | null;
  payloadRaw: Buffer | string;
}): Promise<{ isNew: boolean; payloadHash: string }> {
  const payloadHash = crypto.createHash('sha256').update(params.payloadRaw).digest('hex');
  const existing = await dbGet<{ event_id: string }>(
    `SELECT event_id FROM webhook_events WHERE event_id = $1`,
    [params.eventId]
  );
  if (existing) {
    return { isNew: false, payloadHash };
  }
  await dbRun(
    `INSERT INTO webhook_events (event_id, source, topic, order_id, payload_hash, status)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [params.eventId, params.source, params.topic, params.orderId || null, payloadHash, 'processing']
  );
  return { isNew: true, payloadHash };
}

export async function markWebhookEventStatus(eventId: string, status: string): Promise<void> {
  await dbRun(`UPDATE webhook_events SET status = $1 WHERE event_id = $2`, [status, eventId]);
}

// Storefront existing data helpers (products & orders) so AI Brain can inspect real store state too
export function getLocalProductsSummary() {
  return sqliteDb.prepare('SELECT id, slug, name, category, gender, price_inr, stock, description, fabric_spec, is_featured, is_new_arrival, is_best_seller, is_trending FROM products ORDER BY id DESC').all();
}

export function getLocalOrdersSummary() {
  return sqliteDb.prepare('SELECT id, order_number, customer_name, customer_email, customer_phone, items_json, subtotal_inr, shipping_inr, total_inr, payment_method, payment_status, order_status, tracking_events_json, shipping_address_json, created_at FROM orders ORDER BY id DESC LIMIT 100').all();
}

export function updateLocalProductStock(productId: number, stock: number) {
  return sqliteDb.prepare('UPDATE products SET stock = ? WHERE id = ?').run(stock, productId);
}

export function updateLocalProductFields(productId: number, patch: { name?: string; description?: string; price_inr?: number }) {
  const current = sqliteDb.prepare('SELECT * FROM products WHERE id = ?').get(productId) as Record<string, unknown> | undefined;
  if (!current) return null;
  sqliteDb
    .prepare('UPDATE products SET name = ?, description = ?, price_inr = ? WHERE id = ?')
    .run(
      patch.name ?? current.name,
      patch.description ?? current.description,
      patch.price_inr ?? current.price_inr,
      productId
    );
  return sqliteDb.prepare('SELECT * FROM products WHERE id = ?').get(productId);
}

export function insertLocalProduct(p: {
  name: string;
  description: string;
  category: string;
  gender: 'Men' | 'Women' | 'Unisex';
  price_inr: number;
  stock: number;
  fabric_spec?: string;
  images?: string[];
}) {
  const baseSlug = p.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'nextwear-drop';
  const slug = `${baseSlug}-${Date.now().toString().slice(-4)}`;
  const catLower = (p.category || '').toLowerCase();
  const defaultImg = catLower.includes('hoodie')
    ? '/images/prod-hoodie.svg'
    : catLower.includes('jacket')
    ? '/images/prod-jacket.jpg'
    : catLower.includes('shirt') && !catLower.includes('t-shirt')
    ? '/images/prod-shirt.jpg'
    : catLower.includes('jean')
    ? '/images/prod-jeans.jpg'
    : catLower.includes('trouser')
    ? '/images/prod-trousers.svg'
    : catLower.includes('accessor')
    ? '/images/prod-accessory.svg'
    : catLower.includes('premium')
    ? '/images/prod-premium-tee.jpg'
    : '/images/prod-oversized-tee.jpg';
  const finalImages = p.images && p.images.length > 0 ? p.images : [defaultImg];
  const res = sqliteDb
    .prepare(
      `INSERT INTO products (slug, name, subtitle, description, category, gender, price_inr, stock, sizes_json, colors_json, images_json, fabric_spec, is_featured, is_new_arrival)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1)`
    )
    .run(
      slug,
      p.name,
      'AI Generated Drop',
      p.description,
      p.category || 'Oversized T-shirts',
      p.gender || 'Unisex',
      Math.max(1, Math.round(p.price_inr)),
      Math.max(0, Math.round(p.stock)),
      JSON.stringify(['S', 'M', 'L', 'XL']),
      JSON.stringify([{ name: 'Midnight Black', hex: '#101010' }]),
      JSON.stringify(finalImages),
      p.fabric_spec || ''
    );
  return sqliteDb.prepare('SELECT * FROM products WHERE id = ?').get(res.lastInsertRowid);
}
