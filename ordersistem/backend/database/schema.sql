-- Skema database SQLite untuk Mizu Order System
-- File ini dijalankan otomatis oleh database.js saat server pertama kali start.

PRAGMA foreign_keys = ON;

-- ============================================================
-- users
-- Menyimpan akun admin, kasir, dapur, dan waiter (pramusaji).
-- Kolom password HANYA berisi hash scrypt (format scrypt$salt$hash),
-- tidak pernah plaintext. is_active = 0 menonaktifkan akun tanpa
-- menghapus riwayat yang terkait dengannya.
-- Peran 'waiter' ditambahkan pada fase alur Waiter → Kitchen → Kasir;
-- waiter hanya boleh mengantar pesanan dan meminta bill, tidak boleh
-- mengonfirmasi, membatalkan, atau mencatat pembayaran.
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  username TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'cashier', 'kitchen', 'waiter')),
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- sessions  (Phase 1 — autentikasi)
-- Sesi login berbasis token acak. Yang disimpan hanyalah hash
-- SHA-256 dari token; token asli hanya ada di cookie HttpOnly
-- milik browser. Baris dihapus saat logout atau kedaluwarsa.
-- Peran sesi mengikuti users: 'waiter' ikut berlaku sejak fase
-- alur Waiter → Kitchen → Kasir.
-- ============================================================
CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'cashier', 'kitchen', 'waiter')),
  created_at DATETIME NOT NULL DEFAULT (datetime('now', '+7 hours')),
  expires_at DATETIME NOT NULL,
  user_agent TEXT,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

-- ============================================================
-- categories
-- Kategori produk (misal: Makanan, Minuman, Dessert)
-- ============================================================
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- products
-- Produk/menu yang dijual, terhubung ke kategori
-- ============================================================
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER,
  name TEXT NOT NULL,
  description TEXT,
  price REAL NOT NULL DEFAULT 0,
  stock INTEGER NOT NULL DEFAULT 0,
  image TEXT,
  is_available INTEGER NOT NULL DEFAULT 1, -- 1 = tersedia, 0 = tidak
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
);

-- ============================================================
-- tables
-- Meja restoran/kafe dengan QR code
-- ============================================================
CREATE TABLE IF NOT EXISTS tables (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  table_number TEXT NOT NULL UNIQUE,
  qr_code TEXT,
  status TEXT NOT NULL DEFAULT 'available'
    CHECK (status IN ('available', 'occupied', 'reserved', 'cleaning')),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- orders
-- Header pesanan (struktur V5) + kolom alur Waiter → Kitchen → Kasir
-- ============================================================
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_code TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  order_type TEXT NOT NULL DEFAULT 'dine_in'
    CHECK (order_type IN ('dine_in', 'takeaway', 'delivery')),
  table_number TEXT,
  customer_note TEXT,
  payment_method TEXT
    CHECK (payment_method IS NULL OR payment_method IN ('cash', 'qris', 'debit', 'credit')),
  payment_status TEXT NOT NULL DEFAULT 'unpaid'
    CHECK (payment_status IN ('unpaid', 'pending', 'paid', 'failed')),
  -- 'served' = pesanan sudah diantar pramusaji ke meja, belum ditutup kasir.
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'confirmed', 'preparing', 'ready', 'served', 'completed', 'cancelled')),
  subtotal REAL NOT NULL DEFAULT 0,
  service_fee REAL NOT NULL DEFAULT 0,
  total REAL NOT NULL DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  cancel_reason TEXT,
  dashboard_cleared_at DATETIME,
  -- Kolom alur pramusaji. Semua nullable: pesanan lama tetap tampil normal
  -- dan nilainya TIDAK PERNAH dikarang oleh server. Label pelaku diisi dari
  -- sesi autentikasi di sisi server (bukan dari klien), sama seperti
  -- audit_logs.actor.
  handled_by TEXT,            -- pramusaji yang mencatat pesanan (web waiter, menyusul)
  served_at DATETIME,         -- waktu pesanan diantar ke meja
  served_by TEXT,             -- pramusaji yang mengantar
  bill_requested_at DATETIME, -- waktu tagihan diminta; permanen sebagai jejak
  bill_requested_by TEXT,     -- pihak yang meminta bill (tamu lewat QR / staf)
  bill_confirmed_at DATETIME, -- waktu pramusaji mengonfirmasi akan mengantar tagihan
  bill_confirmed_by TEXT,     -- pramusaji yang mengonfirmasi pengiriman tagihan
  payment_notice_at DATETIME, -- peninggalan: laporan bayar pramusaji dibatalkan (tak dipakai)
  payment_notice_by TEXT,     -- peninggalan: kolom disimpan agar DB lama tak perlu ditulis ulang
  paid_at DATETIME,           -- waktu pembayaran dicatat lunas
  closed_by TEXT              -- kasir yang menutup transaksi
);

-- ============================================================
-- order_items
-- Detail item di dalam sebuah pesanan (struktur V5)
-- product_name & unit_price di-snapshot agar histori order
-- tidak berubah walau nama/harga produk nantinya diedit.
-- ============================================================
CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL,
  product_id INTEGER,
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_price REAL NOT NULL DEFAULT 0,
  subtotal REAL NOT NULL DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

-- Index sederhana untuk mempercepat query umum
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

-- ============================================================
-- payments  (V7 — integrasi QRIS modular)
-- Menyimpan transaksi pembayaran per order. Tabel tambahan ini
-- tidak mengubah struktur orders yang sudah berjalan.
-- qr_string HANYA diisi dari provider resmi pada mode live;
-- pada mode demo dibiarkan NULL agar tidak ada QRIS palsu.
-- ============================================================
CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL,
  provider TEXT NOT NULL DEFAULT 'qris',
  mode TEXT NOT NULL DEFAULT 'demo' CHECK (mode IN ('demo', 'live')),
  reference TEXT UNIQUE,             -- referensi transaksi (dibuat server)
  provider_reference TEXT,           -- id transaksi dari provider (mode live)
  amount REAL NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'IDR',
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'paid', 'failed', 'expired')),
  qr_string TEXT,                    -- QR resmi dari provider (live saja)
  payload TEXT,                      -- respons provider mentah (JSON) untuk audit
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_payments_order ON payments(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_reference ON payments(reference);

-- ============================================================
-- restaurant_settings  (V8 — Pengaturan bersama antar-kasir)
-- Key/value untuk pengaturan yang HARUS sama di semua perangkat
-- (nama restoran, jam buka, toggle tipe order, dst).
-- Preferensi lokal per-kasir (suara/notifikasi/density) TIDAK
-- disimpan di sini — itu pakai localStorage di browser masing-masing.
-- ============================================================
CREATE TABLE IF NOT EXISTS restaurant_settings (
  key TEXT PRIMARY KEY,
  value TEXT,
  updated_at DATETIME DEFAULT (datetime('now', '+7 hours'))
);

-- ============================================================
-- shift_sessions  (V8 — Shift kasir sederhana; Phase 1 — per kasir)
-- Satu baris per shift. summary diisi snapshot JSON saat shift
-- ditutup (total pesanan/selesai/batal/pendapatan per metode).
-- Bukan sistem payroll/absensi — hanya penanda buka/tutup shift.
-- user_id = pemilik shift dari sesi autentikasi (nullable: baris
-- lama yang dibuat sebelum login ada tetap dipertahankan apa
-- adanya, cashier_name-nya tidak diubah).
-- ============================================================
CREATE TABLE IF NOT EXISTS shift_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  cashier_name TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  started_at DATETIME NOT NULL DEFAULT (datetime('now', '+7 hours')),
  ended_at DATETIME,
  summary TEXT,                                   -- JSON snapshot akhir shift
  notes TEXT,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_shift_status ON shift_sessions(status);
-- Index idx_shift_user_status dibuat di database.js (migrateShiftOwnership)
-- SETELAH ALTER TABLE: pada database lama kolom user_id belum ada saat
-- schema.sql dijalankan, sehingga index di sini akan gagal.

-- ============================================================
-- audit_logs  (V8 — Audit trail dasar)
-- Mencatat perubahan penting: status order, pembayaran, harga/
-- ketersediaan produk, pembatalan, shift buka/tutup.
-- meta = JSON nilai lama/baru. TIDAK menyimpan data sensitif
-- (kartu, kredensial, dsb). Timestamp memakai WIB (server).
-- ============================================================
CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  action TEXT NOT NULL,                           -- mis. order.status_changed
  entity_type TEXT,                               -- order | product | table | shift
  entity_id TEXT,
  actor TEXT,                                     -- label pelaku (default 'kasir')
  meta TEXT,                                      -- JSON { from, to, ... } tanpa data sensitif
  created_at DATETIME NOT NULL DEFAULT (datetime('now', '+7 hours'))
);

CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_action ON audit_logs(action);
