CREATE TABLE IF NOT EXISTS users (
    user_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    token_version INT DEFAULT 1, -- Untuk mendukung strategi pembatalan JWT
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS accounts (
    account_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(user_id),
    account_number VARCHAR(20) UNIQUE NOT NULL,
    balance NUMERIC(15, 2) DEFAULT 0.00, -- Data ini akan di-cache di Redis
    currency VARCHAR(3) DEFAULT 'IDR',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- KATEGORI 2: TABEL TRANSAKSI (Data Dinamis/Volume Tinggi)
-- Fokus utama penulisan asinkron dari Message Queue.

CREATE TABLE IF NOT EXISTS transactions (
    transaction_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reference_number VARCHAR(50) UNIQUE NOT NULL,
    from_account_id UUID REFERENCES accounts(account_id),
    to_account_id UUID REFERENCES accounts(account_id),
    amount NUMERIC(15, 2) NOT NULL,
    transaction_type VARCHAR(20) NOT NULL, -- Contoh: 'TRANSFER', 'PAYMENT'
    status VARCHAR(20) DEFAULT 'PENDING', -- PENDING, SUCCESS, FAILED
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS audit_logs (
    log_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID, -- Tidak di-RESTRICT dengan REFERENCES agar bisa melacak user yang gagal login (user tidak ditemukan)
    action VARCHAR(50) NOT NULL, -- Contoh: 'LOGIN_SUCCESS', 'LOGIN_FAILED', 'TRANSFER_INITIATED'
    ip_address VARCHAR(45), -- Mendukung IPv4 dan IPv6
    user_agent TEXT, -- Info perangkat/browser nasabah
    details JSONB, -- Sangat berguna di Postgres untuk menyimpan payload dinamis (misal: nominal transfer, device ID)
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- INDEXING UNTUK PERFORMA (Mengatasi Latensi saat Peak Load)
CREATE INDEX IF NOT EXISTS idx_accounts_user_id ON accounts(user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_from_account ON transactions(from_account_id);
CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions(created_at);

-- INDEXING UNTUK OBSERVABILITY & AUDIT
-- Sangat penting agar tim SRE/Admin bisa mencari log dengan cepat tanpa membebani database
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);
-- Index khusus untuk mencari data di dalam JSONB (opsional tapi disarankan untuk scale besar)
CREATE INDEX IF NOT EXISTS idx_audit_logs_details ON audit_logs USING GIN (details);

-- 1. Seed Users (1.500)
INSERT INTO users (user_id, username, password_hash, full_name, token_version)
SELECT
  gen_random_uuid(),
  'user_' || i,
  md5('password_' || i),
  'Nasabah ' || i,
  1
FROM generate_series(1, 1500) AS i;

-- 2. Seed Accounts (1 per user)
INSERT INTO accounts (account_id, user_id, account_number, balance, currency)
SELECT
  gen_random_uuid(),
  u.user_id,
  '1000' || LPAD(ROW_NUMBER() OVER ()::TEXT, 8, '0'),
  (random() * 50000000 + 100000)::NUMERIC(15,2),
  'IDR'
FROM users u;

-- 3. Seed Transactions (10.000 historis)
INSERT INTO transactions (
  transaction_id,
  reference_number,
  from_account_id,
  to_account_id,
  amount,
  transaction_type,
  status,
  created_at
)
SELECT
  gen_random_uuid(),
  'REF-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || LPAD(i::TEXT, 8, '0'),
  a1.account_id,
  a2.account_id,
  (random() * 5000000 + 10000)::NUMERIC(15,2),
  CASE (random() * 1)::INT
    WHEN 0 THEN 'TRANSFER'
    ELSE 'PAYMENT'
  END,
  CASE (random() * 2)::INT
    WHEN 0 THEN 'SUCCESS'
    WHEN 1 THEN 'PENDING'
    ELSE 'FAILED'
  END,
  NOW() - (random() * INTERVAL '90 days')
FROM generate_series(1, 10000) AS i
JOIN LATERAL (
  SELECT account_id FROM accounts ORDER BY random() LIMIT 1
) a1 ON true
JOIN LATERAL (
  SELECT account_id FROM accounts WHERE account_id != a1.account_id ORDER BY random() LIMIT 1
) a2 ON true;
