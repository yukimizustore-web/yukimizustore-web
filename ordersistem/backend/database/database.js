// Koneksi SQLite + inisialisasi schema.
// File ini diekspor sebagai satu instance db yang dipakai di seluruh backend.

const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

// Path file .db diambil dari .env, default ke ./database/mizu.db
const dbFile = process.env.DB_FILE
  ? path.resolve(__dirname, '..', process.env.DB_FILE)
  : path.resolve(__dirname, 'mizu.db');

// verbose() menampilkan log SQL saat development (opsional, aman dihapus)
const db = new sqlite3.Database(dbFile, (err) => {
  if (err) {
    console.error('❌ Gagal membuka database SQLite:', err.message);
    process.exit(1);
  }
  console.log(`✅ SQLite terhubung: ${dbFile}`);
});

// Sinyal bahwa schema + seluruh migrasi sudah selesai dijalankan.
// Script CLI (mis. seed-users) menunggu db.ready agar tidak menulis
// ke tabel yang kolomnya belum dimigrasikan.
let resolveReady;
const ready = new Promise((resolve) => {
  resolveReady = resolve;
});
db.ready = ready;

/**
 * Menjalankan seluruh isi schema.sql.
 * sqlite3 mendukung multi-statement lewat db.exec().
 */
function initSchema() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');
  db.exec(sql, (err) => {
    if (err) {
      console.error('❌ Gagal menjalankan schema.sql:', err.message);
      process.exit(1);
    }
    console.log('✅ Schema database siap.');
    // Migrasi dijalankan berurutan agar tidak saling bertabrakan.
    migrateOrdersSchema(() => {
      migrateTablesCleaning(() => {
        migrateOrdersCancelReason(() => {
          migrateUsersIsActive(() => {
            migrateShiftOwnership(() => {
              migrateOrdersDashboardCleared(() => {
                migrateWaiterFlow(() => {
                  resolveReady();
                });
              });
            });
          });
        });
      });
    });
  });
}

/**
 * Migrasi V5: database lama (V1) punya tabel orders/order_items
 * dengan kolom yang belum lengkap (order_number, table_id, price, dst).
 * Tabel dibangun ulang dengan struktur V5 sambil memindahkan data lama
 * (jika ada), sehingga tidak ada data yang hilang.
 */
function migrateOrdersSchema(done = () => {}) {
  db.all('PRAGMA table_info(orders)', (err, cols) => {
    if (err || !cols || cols.some((c) => c.name === 'order_code')) return done();

    console.log('⬆️  Migrasi tabel orders/order_items ke struktur V5...');
    const sql = `
      CREATE TABLE orders_new (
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
        status TEXT NOT NULL DEFAULT 'pending'
          CHECK (status IN ('pending', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled')),
        subtotal REAL NOT NULL DEFAULT 0,
        service_fee REAL NOT NULL DEFAULT 0,
        total REAL NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      INSERT INTO orders_new
        (id, order_code, customer_name, customer_phone, order_type, table_number,
         customer_note, payment_method, payment_status, status, subtotal, service_fee,
         total, created_at, updated_at)
      SELECT id, order_number, COALESCE(customer_name, ''), '', order_type,
         (SELECT t.table_number FROM tables t WHERE t.id = orders.table_id),
         NULL, payment_method, payment_status, status, total, 0,
         total, created_at, updated_at
      FROM orders;
      CREATE TABLE order_items_new (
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
      INSERT INTO order_items_new
        (id, order_id, product_id, product_name, quantity, unit_price, subtotal, created_at)
      SELECT id, order_id, product_id,
         COALESCE((SELECT p.name FROM products p WHERE p.id = order_items.product_id), ''),
         quantity, price, subtotal, CURRENT_TIMESTAMP
      FROM order_items;
      DROP INDEX IF EXISTS idx_orders_table;
      DROP TABLE order_items;
      DROP TABLE orders;
      ALTER TABLE orders_new RENAME TO orders;
      ALTER TABLE order_items_new RENAME TO order_items;
      CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
      CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
    `;
    db.exec(sql, (migErr) => {
      if (migErr) {
        console.error('❌ Gagal migrasi orders:', migErr.message);
        process.exit(1);
      }
      console.log('✅ Migrasi orders/order_items selesai.');
      done();
    });
  });
}

/**
 * Migrasi V8: tambahkan status 'cleaning' ke tabel tables.
 * CHECK constraint tidak bisa diubah lewat ALTER di SQLite, jadi tabel
 * dibangun ulang lalu data lama dipindahkan (pola sama seperti orders).
 * Hanya berjalan jika definisi tabel lama belum memuat 'cleaning'.
 */
function migrateTablesCleaning(done = () => {}) {
  db.get("SELECT sql FROM sqlite_master WHERE type='table' AND name='tables'", (err, row) => {
    if (err || !row || /'cleaning'/.test(row.sql || '')) return done();

    console.log('⬆️  Migrasi tabel tables: menambahkan status cleaning...');
    const sql = `
      CREATE TABLE tables_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        table_number TEXT NOT NULL UNIQUE,
        qr_code TEXT,
        status TEXT NOT NULL DEFAULT 'available'
          CHECK (status IN ('available', 'occupied', 'reserved', 'cleaning')),
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      INSERT INTO tables_new (id, table_number, qr_code, status, created_at)
        SELECT id, table_number, qr_code, status, created_at FROM tables;
      DROP TABLE tables;
      ALTER TABLE tables_new RENAME TO tables;
    `;
    db.exec(sql, (migErr) => {
      if (migErr) {
        console.error('❌ Gagal migrasi tables:', migErr.message);
        process.exit(1);
      }
      console.log('✅ Migrasi tables selesai (status cleaning tersedia).');
      done();
    });
  });
}

/**
 * Migrasi V8: tambahkan kolom cancel_reason ke orders (nullable).
 * Kolom ini HANYA diisi saat kasir memberikan alasan pembatalan;
 * frontend tidak pernah mengarang alasan jika nilainya kosong.
 */
function migrateOrdersCancelReason(done = () => {}) {
  db.all('PRAGMA table_info(orders)', (err, cols) => {
    if (err || !cols || cols.some((c) => c.name === 'cancel_reason')) return done();

    console.log('⬆️  Migrasi orders: menambahkan kolom cancel_reason...');
    db.run('ALTER TABLE orders ADD COLUMN cancel_reason TEXT', (migErr) => {
      if (migErr) {
        console.error('❌ Gagal menambah kolom cancel_reason:', migErr.message);
        process.exit(1);
      }
      console.log('✅ Kolom cancel_reason ditambahkan ke orders.');
      done();
    });
  });
}

/**
 * Migrasi Phase 1: kolom is_active pada users (nullable-safe, default 1).
 * Database lama punya tabel users tanpa kolom ini; akun yang sudah ada
 * dianggap aktif agar tidak ada pengguna yang terkunci tanpa sengaja.
 */
function migrateUsersIsActive(done = () => {}) {
  db.all('PRAGMA table_info(users)', (err, cols) => {
    if (err || !cols || cols.some((c) => c.name === 'is_active')) return done();

    console.log('⬆️  Migrasi users: menambahkan kolom is_active...');
    db.run('ALTER TABLE users ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1', (migErr) => {
      if (migErr) {
        console.error('❌ Gagal menambah kolom users.is_active:', migErr.message);
        process.exit(1);
      }
      console.log('✅ Kolom users.is_active ditambahkan (default aktif).');
      done();
    });
  });
}

/**
 * Migrasi Phase 1: kepemilikan shift per kasir.
 * Menambahkan user_id (nullable) ke shift_sessions. Baris shift LAMA
 * dibiarkan apa adanya (user_id NULL, cashier_name tidak diubah) sehingga
 * histori tidak hilang dan tidak ada kepemilikan yang dikarang.
 */
function migrateShiftOwnership(done = () => {}) {
  db.all('PRAGMA table_info(shift_sessions)', (err, cols) => {
    if (err) {
      console.error('❌ Gagal memeriksa shift_sessions:', err.message);
      return done();
    }

    const finish = () => {
      db.run(
        'CREATE INDEX IF NOT EXISTS idx_shift_user_status ON shift_sessions(user_id, status)',
        (idxErr) => {
          if (idxErr) console.error('⚠️  Gagal membuat index shift:', idxErr.message);
          done();
        }
      );
    };

    if (!cols || cols.some((c) => c.name === 'user_id')) return finish();

    console.log('⬆️  Migrasi shift_sessions: menambahkan kolom user_id...');
    db.run('ALTER TABLE shift_sessions ADD COLUMN user_id INTEGER', (migErr) => {
      if (migErr) {
        console.error('❌ Gagal menambah kolom shift_sessions.user_id:', migErr.message);
        process.exit(1);
      }
      console.log('✅ Kolom shift_sessions.user_id ditambahkan (shift lama tetap utuh).');
      finish();
    });
  });
}

/**
 * Migrasi: penanda "sudah dibersihkan dari daftar aktif".
 * orders.dashboard_cleared_at (nullable) diisi saat kasir menekan tombol
 * Hapus pesanan yang sudah selesai. Pesanan TIDAK dihapus: baris orders,
 * order_items, dan payments tetap utuh dan tetap tampil di halaman Riwayat —
 * hanya daftar aktif dashboard kasir yang tidak menampilkannya lagi.
 * Baris lama dibiarkan NULL (tetap tampil seperti sebelumnya).
 */
function migrateOrdersDashboardCleared(done = () => {}) {
  db.all('PRAGMA table_info(orders)', (err, cols) => {
    if (err || !cols || cols.some((c) => c.name === 'dashboard_cleared_at')) return done();

    console.log('⬆️  Migrasi orders: menambahkan kolom dashboard_cleared_at...');
    db.run('ALTER TABLE orders ADD COLUMN dashboard_cleared_at DATETIME', (migErr) => {
      if (migErr) {
        console.error('❌ Gagal menambah kolom orders.dashboard_cleared_at:', migErr.message);
        process.exit(1);
      }
      console.log('✅ Kolom dashboard_cleared_at ditambahkan (riwayat tidak berubah).');
      done();
    });
  });
}

/**
 * Membangun ulang tabel sambil menonaktifkan foreign_keys sementara.
 * Alasannya: saat foreign_keys aktif, DROP TABLE pada tabel induk
 * menjalankan implicit DELETE yang memicu ON DELETE CASCADE — baris
 * payments (induk orders) atau shift_sessions (induk users) ikut
 * terhapus. PRAGMA ini hanya bisa diubah di luar transaksi, jadi
 * rebuild dijalankan tanpa transaksi dan pragma segera dikembalikan.
 */
function rebuildTable(sql, done) {
  db.run('PRAGMA foreign_keys = OFF', () => {
    db.exec(sql, (err) => {
      db.run('PRAGMA foreign_keys = ON', () => done(err));
    });
  });
}

/** Mengambil definisi CREATE TABLE tersimpan (untuk mendeteksi CHECK lama). */
function readTableSql(name, cb) {
  db.get(
    "SELECT sql FROM sqlite_master WHERE type='table' AND name=?",
    [name],
    (err, row) => cb(err, (row && row.sql) || '')
  );
}

const JUMLAH_RIWAYAT_SQL = `SELECT
    (SELECT COUNT(*) FROM orders)         AS orders,
    (SELECT COUNT(*) FROM order_items)    AS order_items,
    (SELECT COUNT(*) FROM payments)       AS payments,
    (SELECT COUNT(*) FROM users)          AS users,
    (SELECT COUNT(*) FROM sessions)       AS sessions,
    (SELECT COUNT(*) FROM shift_sessions) AS shift_sessions`;

/**
 * Migrasi fase Waiter → Kitchen → Kasir.
 * Menambahkan status 'served' pada orders dan peran 'waiter' pada
 * users/sessions. Keduanya berada di dalam CHECK constraint yang tidak
 * bisa diubah lewat ALTER di SQLite, jadi tabel dibangun ulang sambil
 * memindahkan seluruh baris lama (pola sama seperti migrateTablesCleaning).
 * Kolom baru semuanya nullable dan dibiarkan NULL pada pesanan lama:
 * tidak ada nilai yang dikarang saat migrasi.
 */
function migrateWaiterFlow(done = () => {}) {
  db.all(JUMLAH_RIWAYAT_SQL, (err, before) => {
    if (err || !before) {
      console.error('⚠️  Gagal membaca jumlah baris sebelum migrasi waiter:', err && err.message);
      before = null;
    }
    migrateWaiterOrders(() => {
      migrateWaiterRoles(() => {
        ensureWaiterColumns(() => verifyWaiterData(before, done));
      });
    });
  });
}

/** orders: status CHECK baru ('served') + kolom penanda alur pramusaji. */
function migrateWaiterOrders(done = () => {}) {
  readTableSql('orders', (err, sql) => {
    if (err || !sql || /'served'/.test(sql)) return done();

    console.log("⬆️  Migrasi orders: menambahkan status 'served'...");
    rebuildTable(
      `
      CREATE TABLE orders_new (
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
        status TEXT NOT NULL DEFAULT 'pending'
          CHECK (status IN ('pending', 'confirmed', 'preparing', 'ready', 'served', 'completed', 'cancelled')),
        subtotal REAL NOT NULL DEFAULT 0,
        service_fee REAL NOT NULL DEFAULT 0,
        total REAL NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        cancel_reason TEXT,
        dashboard_cleared_at DATETIME,
        handled_by TEXT,
        served_at DATETIME,
        served_by TEXT,
        bill_requested_at DATETIME,
        bill_requested_by TEXT,
        paid_at DATETIME,
        closed_by TEXT
      );
      INSERT INTO orders_new
        (id, order_code, customer_name, customer_phone, order_type, table_number,
         customer_note, payment_method, payment_status, status, subtotal, service_fee,
         total, created_at, updated_at, cancel_reason, dashboard_cleared_at)
      SELECT id, order_code, customer_name, customer_phone, order_type, table_number,
         customer_note, payment_method, payment_status, status, subtotal, service_fee,
         total, created_at, updated_at, cancel_reason, dashboard_cleared_at
      FROM orders;
      DROP TABLE orders;
      ALTER TABLE orders_new RENAME TO orders;
      CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
      `,
      (migErr) => {
        if (migErr) {
          console.error('❌ Gagal migrasi orders (served):', migErr.message);
          process.exit(1);
        }
        console.log("✅ Status 'served' tersedia pada orders.");
        done();
      }
    );
  });
}

/** users + sessions: peran CHECK baru ('waiter'). */
function migrateWaiterRoles(done = () => {}) {
  readTableSql('users', (err, usersSql) => {
    if (err || !usersSql || /'waiter'/.test(usersSql)) return migrateWaiterSessions(done);

    console.log("⬆️  Migrasi users: menambahkan peran 'waiter'...");
    rebuildTable(
      `
      CREATE TABLE users_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        username TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('admin', 'cashier', 'kitchen', 'waiter')),
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      INSERT INTO users_new (id, name, username, password, role, is_active, created_at)
        SELECT id, name, username, password, role, is_active, created_at FROM users;
      DROP TABLE users;
      ALTER TABLE users_new RENAME TO users;
      `,
      (migErr) => {
        if (migErr) {
          console.error('❌ Gagal migrasi users (waiter):', migErr.message);
          process.exit(1);
        }
        console.log("✅ Peran 'waiter' tersedia pada users.");
        migrateWaiterSessions(done);
      }
    );
  });
}

function migrateWaiterSessions(done = () => {}) {
  readTableSql('sessions', (err, sessionsSql) => {
    if (err || !sessionsSql || /'waiter'/.test(sessionsSql)) return done();

    console.log("⬆️  Migrasi sessions: menyamakan CHECK peran dengan 'waiter'...");
    rebuildTable(
      `
      CREATE TABLE sessions_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        token_hash TEXT NOT NULL UNIQUE,
        user_id INTEGER NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('admin', 'cashier', 'kitchen', 'waiter')),
        created_at DATETIME NOT NULL DEFAULT (datetime('now', '+7 hours')),
        expires_at DATETIME NOT NULL,
        user_agent TEXT,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
      INSERT INTO sessions_new
        (id, token_hash, user_id, role, created_at, expires_at, user_agent)
      SELECT id, token_hash, user_id, role, created_at, expires_at, user_agent FROM sessions;
      DROP TABLE sessions;
      ALTER TABLE sessions_new RENAME TO sessions;
      CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
      CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
      `,
      (migErr) => {
        if (migErr) {
          console.error('❌ Gagal migrasi sessions (waiter):', migErr.message);
          process.exit(1);
        }
        console.log("✅ CHECK peran sessions mengikuti 'waiter'.");
        done();
      }
    );
  });
}

/**
 * Menjamin kolom penanda alur pramusaji ada, baik pada database lama
 * yang baru saja dibangun ulang maupun pada database yang tabelnya sudah
 * memuat status 'served' tetapi kolomnya belum lengkap. Idempoten.
 */
const WAITER_COLUMNS = [
  ['handled_by', 'TEXT'],
  ['served_at', 'DATETIME'],
  ['served_by', 'TEXT'],
  ['bill_requested_at', 'DATETIME'],
  ['bill_requested_by', 'TEXT'],
  ['bill_confirmed_at', 'DATETIME'],
  ['bill_confirmed_by', 'TEXT'],
  // Dua kolom di bawah ini peninggalan laporan bayar pramusaji yang sudah
  // dibatalkan. Tetap dipertahankan supaya DB lama tidak perlu ditulis ulang
  // (non-destruktif), tetapi tidak dibaca maupun ditulis aplikasi lagi.
  ['payment_notice_at', 'DATETIME'],
  ['payment_notice_by', 'TEXT'],
  ['paid_at', 'DATETIME'],
  ['closed_by', 'TEXT'],
];

function ensureWaiterColumns(done = () => {}) {
  db.all('PRAGMA table_info(orders)', (err, cols) => {
    if (err || !cols) return done();

    const missing = WAITER_COLUMNS.filter(([name]) => !cols.some((c) => c.name === name));
    if (!missing.length) return done();

    console.log(`⬆️  Migrasi orders: menambahkan kolom ${missing.map((c) => c[0]).join(', ')}...`);
    const next = (i) => {
      if (i >= missing.length) {
        console.log('✅ Kolom alur pramusaji siap (semua NULL untuk pesanan lama).');
        return done();
      }
      const [name, type] = missing[i];
      db.run(`ALTER TABLE orders ADD COLUMN ${name} ${type}`, (alterErr) => {
        if (alterErr) {
          console.error(`❌ Gagal menambah kolom orders.${name}:`, alterErr.message);
          process.exit(1);
        }
        next(i + 1);
      });
    };
    next(0);
  });
}

/**
 * Pemeriksaan selesai migrasi: jumlah baris riwayat tidak boleh berubah
 * dan tidak boleh ada FK yang menggantung. Kalau berbeda, server berhenti
 * agar operator bisa memulihkan dari cadangan, bukan lanjut menulis di
 * database yang curiga.
 */
function verifyWaiterData(before, done = () => {}) {
  db.all('PRAGMA foreign_key_check', (err, violations) => {
    if (err) {
      console.log('ℹ️  foreign_key_check tidak tersedia, pemeriksaan dilewati.');
    } else if (violations && violations.length) {
      console.error(`❌ Ditemukan ${violations.length} baris dengan relasi rusak setelah migrasi.`);
      console.error('   Hentikan server dan pulihkan dari folder _backup-waiter-*.');
      process.exit(1);
    }

    db.get(JUMLAH_RIWAYAT_SQL, (countErr, after) => {
      if (countErr || !before || !after) return done();

      const awal = before[0];
      const berubah = Object.keys(after).filter((k) => Number(after[k]) !== Number(awal[k]));
      if (berubah.length) {
        console.error('❌ Jumlah baris berubah setelah migrasi waiter:', berubah.map((k) => `${k}: ${before[k]} -> ${after[k]}`).join(', '));
        console.error('   Hentikan server dan pulihkan dari folder _backup-waiter-*.');
        process.exit(1);
      }
      console.log(`✅ Migrasi waiter selesai tanpa kehilangan data (${after.orders} pesanan, ${after.payments} pembayaran, ${after.users} akun).`);
      done();
    });
  });
}

initSchema();

module.exports = db;
