-- SumitUSDTora Cloudflare D1 Initial Schema
-- Note: audit_logs are retained for 30 days (enforced on query and pruned on write).

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_by TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS rate_history (
  id TEXT PRIMARY KEY,
  rate_inr REAL NOT NULL,
  changed_by TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_rate_history_created_at ON rate_history(created_at DESC);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  order_code TEXT NOT NULL UNIQUE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  inr_amount REAL NOT NULL,
  rate_inr REAL NOT NULL,
  usdt_amount REAL NOT NULL,
  network TEXT NOT NULL CHECK (network IN ('TRC20', 'BEP20', 'ERC20', 'POL')),
  wallet_address TEXT NOT NULL,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('UPI', 'BANK')),
  payment_reference TEXT,
  payment_note TEXT,
  payment_submitted_at TEXT,
  status TEXT NOT NULL DEFAULT 'pending_payment' CHECK (
    status IN ('pending_payment', 'payment_submitted', 'fund_confirmed', 'completed', 'rejected', 'cancelled')
  ),
  fund_confirmed_by TEXT REFERENCES users(id),
  fund_confirmed_at TEXT,
  tx_hash TEXT,
  usdt_sent_by TEXT REFERENCES users(id),
  usdt_sent_at TEXT,
  admin_note TEXT,
  rejected_reason TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_order_code ON orders(order_code);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT,
  actor_email TEXT,
  actor_role TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details_json TEXT,
  ip_address TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs(entity_type, entity_id);

-- Default settings
INSERT OR IGNORE INTO settings (key, value) VALUES (
  'usdt_inr_rate',
  '97'
);

INSERT OR IGNORE INTO settings (key, value) VALUES (
  'payment_config',
  '{"upi_enabled":true,"upi_id":"sumitusdtora@upi","upi_merchant_name":"SumitUSDTora","upi_qr_url":"","bank_enabled":true,"bank_name":"HDFC Bank","bank_account_name":"SumitUSDTora Services","bank_account_number":"50200012345678","bank_ifsc":"HDFC0001234","bank_account_type":"Current"}'
);

INSERT OR IGNORE INTO rate_history (id, rate_inr, changed_by) VALUES (
  'seed-rate-1',
  97,
  'system'
);
