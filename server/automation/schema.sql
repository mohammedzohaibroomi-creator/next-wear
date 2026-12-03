-- Antigravity Gemini AI E-Commerce Automation Engine PostgreSQL Schema

CREATE TABLE IF NOT EXISTS shopify_connections (
  shop_domain TEXT PRIMARY KEY,
  encrypted_access_token TEXT NOT NULL,
  scopes TEXT NOT NULL DEFAULT '',
  installed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS shopify_oauth_states (
  state TEXT PRIMARY KEY,
  shop_domain TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS shopify_product_drafts (
  id SERIAL PRIMARY KEY,
  draft_uid TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description_html TEXT NOT NULL,
  price_inr NUMERIC(12, 2) NOT NULL DEFAULT 0,
  compare_at_inr NUMERIC(12, 2),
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS webhook_events (
  event_id TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  topic TEXT NOT NULL,
  order_id TEXT,
  payload_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'received',
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS automation_jobs (
  id SERIAL PRIMARY KEY,
  job_uid TEXT NOT NULL UNIQUE,
  job_type TEXT NOT NULL,
  idempotency_key TEXT UNIQUE,
  payload_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued',
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 5,
  next_run_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_error TEXT,
  result_json TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_automation_jobs_runnable ON automation_jobs (status, next_run_at);

CREATE TABLE IF NOT EXISTS whatsapp_deliveries (
  id SERIAL PRIMARY KEY,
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS whatsapp_conversations (
  customer_phone TEXT PRIMARY KEY,
  customer_name TEXT DEFAULT '',
  opted_in INTEGER NOT NULL DEFAULT 0,
  human_takeover INTEGER NOT NULL DEFAULT 0,
  escalated INTEGER NOT NULL DEFAULT 0,
  escalation_reason TEXT,
  last_customer_message_at TIMESTAMPTZ,
  transcript_json TEXT NOT NULL DEFAULT '[]',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_conversations (
  conversation_id TEXT PRIMARY KEY,
  messages_json TEXT NOT NULL DEFAULT '[]',
  pending_confirmation_json TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_activity_logs (
  id SERIAL PRIMARY KEY,
  operation_id TEXT NOT NULL UNIQUE,
  actor TEXT NOT NULL DEFAULT 'gemini_brain',
  action TEXT NOT NULL,
  status TEXT NOT NULL,
  summary TEXT NOT NULL,
  details_json TEXT NOT NULL DEFAULT '{}',
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
