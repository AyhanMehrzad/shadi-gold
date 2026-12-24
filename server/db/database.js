import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOT_DIR } from '../config/env.js';

const DATA_DIR = path.join(ROOT_DIR, 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export const DB_PATH = path.join(DATA_DIR, 'shadigold.sqlite');
export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    phone TEXT UNIQUE,
    email TEXT UNIQUE,
    google_id TEXT UNIQUE,
    full_name TEXT NOT NULL DEFAULT 'کاربر مهمان',
    national_id TEXT DEFAULT '',
    ring_size TEXT DEFAULT '54',
    role TEXT NOT NULL DEFAULT 'customer',
    status TEXT NOT NULL DEFAULT 'active',
    avatar_url TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    last_login_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS otp_codes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    phone TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    purpose TEXT NOT NULL DEFAULT 'login',
    expires_at TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    used_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS addresses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    label TEXT NOT NULL DEFAULT 'منزل',
    postal_code TEXT NOT NULL,
    province TEXT NOT NULL,
    city TEXT NOT NULL,
    district TEXT DEFAULT '',
    full_address TEXT NOT NULL,
    lat REAL,
    lng REAL,
    is_tabriz_zone INTEGER NOT NULL DEFAULT 0,
    is_default INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    sku TEXT NOT NULL UNIQUE,
    title_fa TEXT NOT NULL,
    title_en TEXT NOT NULL,
    category_slug TEXT NOT NULL,
    collection_slug TEXT NOT NULL,
    short_desc_fa TEXT NOT NULL,
    description_fa TEXT NOT NULL,
    gold_karat INTEGER NOT NULL DEFAULT 18,
    net_weight_grams REAL NOT NULL,
    stone_weight_grams REAL NOT NULL DEFAULT 0,
    stone_price_irt INTEGER NOT NULL DEFAULT 0,
    ojrat_type TEXT NOT NULL DEFAULT 'percent',
    ojrat_value REAL NOT NULL DEFAULT 14,
    profit_percent REAL NOT NULL DEFAULT 7,
    vat_percent REAL NOT NULL DEFAULT 10,
    stock_qty INTEGER NOT NULL DEFAULT 1,
    low_stock_threshold INTEGER NOT NULL DEFAULT 2,
    is_made_to_order INTEGER NOT NULL DEFAULT 0,
    lead_time_days INTEGER NOT NULL DEFAULT 3,
    default_metal TEXT NOT NULL DEFAULT 'yellow-gold',
    default_gem TEXT NOT NULL DEFAULT 'diamond',
    model_url TEXT DEFAULT '/models/shadigold-solitaire-ring.glb',
    showcase_mode TEXT NOT NULL DEFAULT 'glb',
    is_featured INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active',
    sales_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS wishlist_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    custom_metal TEXT DEFAULT 'yellow-gold',
    custom_gem TEXT DEFAULT 'diamond',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(user_id, product_id)
  );

  CREATE TABLE IF NOT EXISTS bespoke_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    request_code TEXT NOT NULL UNIQUE,
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    silhouette TEXT NOT NULL,
    metal TEXT NOT NULL,
    gem TEXT NOT NULL,
    target_weight_grams REAL NOT NULL DEFAULT 4.5,
    ring_size TEXT DEFAULT '54',
    engraving_text TEXT DEFAULT '',
    budget_irt INTEGER NOT NULL DEFAULT 0,
    notes TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'new',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS price_cache (
    cache_key TEXT PRIMARY KEY,
    payload_json TEXT NOT NULL,
    source TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS pricing_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    spread_percent REAL NOT NULL DEFAULT 0,
    default_profit_percent REAL NOT NULL DEFAULT 7,
    default_vat_percent REAL NOT NULL DEFAULT 10,
    price_lock_minutes INTEGER NOT NULL DEFAULT 15,
    tabriz_vip_fee_irt INTEGER NOT NULL DEFAULT 250000,
    free_shipping_threshold_irt INTEGER NOT NULL DEFAULT 50000000,
    nationwide_post_fee_irt INTEGER NOT NULL DEFAULT 380000,
    maintenance_mode INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS price_locks (
    token TEXT PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    rates_json TEXT NOT NULL,
    items_json TEXT NOT NULL,
    subtotal_irt INTEGER NOT NULL,
    vat_irt INTEGER NOT NULL,
    total_irt INTEGER NOT NULL,
    expires_at TEXT NOT NULL,
    used_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_code TEXT NOT NULL UNIQUE,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    customer_national_id TEXT DEFAULT '',
    shipping_method TEXT NOT NULL,
    pickup_slot TEXT DEFAULT '',
    postal_code TEXT DEFAULT '',
    province TEXT DEFAULT 'آذربایجان شرقی',
    city TEXT DEFAULT 'تبریز',
    district TEXT DEFAULT '',
    shipping_address TEXT NOT NULL,
    dest_lat REAL,
    dest_lng REAL,
    shipping_fee_irt INTEGER NOT NULL DEFAULT 0,
    gold_rate_18k_irt INTEGER NOT NULL,
    subtotal_irt INTEGER NOT NULL,
    vat_irt INTEGER NOT NULL,
    total_irt INTEGER NOT NULL,
    payment_status TEXT NOT NULL DEFAULT 'pending',
    payment_gateway TEXT NOT NULL DEFAULT 'zibal',
    payment_ref TEXT DEFAULT '',
    invoice_code TEXT DEFAULT '',
    order_status TEXT NOT NULL DEFAULT 'pending_review',
    tracking_barcode TEXT DEFAULT '',
    delivery_otp TEXT NOT NULL,
    courier_name TEXT DEFAULT '',
    courier_phone TEXT DEFAULT '',
    estimated_arrival_text TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
    title_fa TEXT NOT NULL,
    sku TEXT NOT NULL,
    gold_karat INTEGER NOT NULL,
    net_weight_grams REAL NOT NULL,
    stone_weight_grams REAL NOT NULL DEFAULT 0,
    unit_gold_rate_irt INTEGER NOT NULL,
    ojrat_irt INTEGER NOT NULL,
    profit_irt INTEGER NOT NULL,
    stone_irt INTEGER NOT NULL,
    vat_irt INTEGER NOT NULL,
    unit_total_irt INTEGER NOT NULL,
    qty INTEGER NOT NULL DEFAULT 1,
    selected_metal TEXT DEFAULT 'yellow-gold',
    selected_gem TEXT DEFAULT 'diamond',
    ring_size TEXT DEFAULT '',
    engraving_text TEXT DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS shipment_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    status_code TEXT NOT NULL,
    title_fa TEXT NOT NULL,
    description_fa TEXT NOT NULL,
    location_fa TEXT NOT NULL,
    eta_text TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS card_transfers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    order_code TEXT NOT NULL,
    sender_card_last4 TEXT DEFAULT '',
    tracking_code TEXT NOT NULL,
    transfer_date TEXT DEFAULT '',
    amount_irt INTEGER NOT NULL,
    receipt_data_url TEXT DEFAULT '',
    ocr_extracted_json TEXT DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'pending',
    reviewer_note TEXT DEFAULT '',
    reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    reviewed_at TEXT
  );

  CREATE TABLE IF NOT EXISTS invoices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_code TEXT NOT NULL UNIQUE,
    verify_serial TEXT NOT NULL UNIQUE,
    order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
    buyer_name TEXT NOT NULL,
    buyer_phone TEXT NOT NULL,
    buyer_national_id TEXT DEFAULT '',
    gold_rate_18k_irt INTEGER NOT NULL,
    total_weight_grams REAL NOT NULL DEFAULT 0,
    gold_base_total_irt INTEGER NOT NULL DEFAULT 0,
    ojrat_total_irt INTEGER NOT NULL DEFAULT 0,
    profit_total_irt INTEGER NOT NULL DEFAULT 0,
    stone_total_irt INTEGER NOT NULL DEFAULT 0,
    vat_irt INTEGER NOT NULL DEFAULT 0,
    total_irt INTEGER NOT NULL DEFAULT 0,
    seal_hash TEXT NOT NULL,
    issued_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS accounts (
    code TEXT PRIMARY KEY,
    name_fa TEXT NOT NULL,
    type TEXT NOT NULL,
    unit TEXT NOT NULL DEFAULT 'irt'
  );

  CREATE TABLE IF NOT EXISTS journal_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entry_code TEXT NOT NULL UNIQUE,
    entry_date TEXT NOT NULL DEFAULT (datetime('now')),
    reference_type TEXT NOT NULL,
    reference_code TEXT NOT NULL,
    description_fa TEXT NOT NULL,
    gold_rate_18k_irt INTEGER NOT NULL DEFAULT 6480000,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS journal_lines (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entry_id INTEGER NOT NULL REFERENCES journal_entries(id) ON DELETE CASCADE,
    account_code TEXT NOT NULL REFERENCES accounts(code),
    debit_irt INTEGER NOT NULL DEFAULT 0,
    credit_irt INTEGER NOT NULL DEFAULT 0,
    debit_grams REAL NOT NULL DEFAULT 0,
    credit_grams REAL NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS repair_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    repair_code TEXT NOT NULL UNIQUE,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    item_type TEXT NOT NULL,
    issue_type TEXT NOT NULL,
    description_fa TEXT NOT NULL,
    estimated_gold_grams REAL NOT NULL DEFAULT 0,
    gold_karat INTEGER NOT NULL DEFAULT 18,
    base_labor_irt INTEGER NOT NULL DEFAULT 0,
    estimated_total_irt INTEGER NOT NULL DEFAULT 0,
    admin_quote_irt INTEGER DEFAULT NULL,
    admin_note TEXT DEFAULT '',
    photo_data_url TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'submitted',
    paid_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS appointments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    full_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    preferred_date TEXT NOT NULL,
    preferred_slot TEXT NOT NULL,
    interest_note TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'confirmed',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    details_json TEXT DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

// Safe incremental column migrations for pre-existing local SQLite databases
function ensureColumn(table, column, definition) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}
ensureColumn('orders', 'pickup_slot', "TEXT DEFAULT ''");
ensureColumn('orders', 'invoice_code', "TEXT DEFAULT ''");
ensureColumn('orders', 'payment_mode', "TEXT NOT NULL DEFAULT 'zibal'");
ensureColumn('order_items', 'stone_weight_grams', 'REAL NOT NULL DEFAULT 0');
ensureColumn('products', 'showcase_slot', "TEXT DEFAULT ''");
ensureColumn('products', 'showcase_scale', 'REAL NOT NULL DEFAULT 1');
ensureColumn('pricing_settings', 'card_to_card_apply_tax', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('price_locks', 'payment_mode', "TEXT NOT NULL DEFAULT 'zibal'");

// Populate initial 6 boutique 3D stand assignments once (only if no product holds the slot yet)
const DEFAULT_SHOWCASE_SLOTS = [
  ['minimal-gift-teardrop-necklace', 'green-bust'],
  ['solitaire-royal-tabriz-ring', 'green-cone'],
  ['eternity-pavet-diamond-bracelet', 'green-cuff'],
  ['rose-gold-fantasy-pendant', 'white-bust'],
  ['sapphire-azure-solitaire', 'white-cone'],
  ['atelier-halo-drop-earrings', 'white-earring'],
];
for (const [slug, slot] of DEFAULT_SHOWCASE_SLOTS) {
  const occupied = db.prepare('SELECT id FROM products WHERE showcase_slot = ? LIMIT 1').get(slot);
  if (!occupied) {
    db.prepare("UPDATE products SET showcase_slot = ? WHERE slug = ? AND (showcase_slot IS NULL OR showcase_slot = '')").run(slot, slug);
  }
}

export function getPricingSettings() {
  let row = db.prepare('SELECT * FROM pricing_settings WHERE id = 1').get();
  if (!row) {
    db.prepare(`INSERT INTO pricing_settings (id) VALUES (1)`).run();
    row = db.prepare('SELECT * FROM pricing_settings WHERE id = 1').get();
  }
  return row;
}
