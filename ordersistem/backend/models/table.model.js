// Model Table — membungkus query SQLite untuk tabel `tables`.
// Status meja: available | occupied | reserved | cleaning.
// Info "pesanan aktif" pada setiap meja TIDAK disimpan sebagai data
// palsu: ia diturunkan (derived) dari tabel orders sungguhan — order
// dine_in pada meja tersebut yang belum selesai (belum completed/cancelled).

const db = require('../database/database');

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

// Status order yang dianggap "masih berjalan" untuk sebuah meja.
const ACTIVE_ORDER_STATUSES = ['pending', 'confirmed', 'preparing', 'ready'];
const ACTIVE_IN = ACTIVE_ORDER_STATUSES.map(() => '?').join(', ');

// Ambil order dine_in aktif terbaru untuk sebuah nomor meja (data aktual).
// Lengkap dengan jumlah item agar panel detail tidak perlu query ulang.
function activeOrderQuery() {
  return `
    SELECT o.id, o.order_code, o.customer_name, o.order_type, o.table_number,
           o.payment_method, o.payment_status, o.status, o.subtotal,
           o.service_fee, o.total, o.created_at, o.updated_at,
           COALESCE((SELECT SUM(oi.quantity) FROM order_items oi WHERE oi.order_id = o.id), 0) AS item_count
    FROM orders o
    WHERE o.table_number = ?
      AND o.order_type = 'dine_in'
      AND o.status IN (${ACTIVE_IN})
    ORDER BY o.created_at DESC, o.id DESC
    LIMIT 1
  `;
}

function findActiveOrder(tableNumber) {
  return get(activeOrderQuery(), [tableNumber, ...ACTIVE_ORDER_STATUSES]);
}

// Semua order dine_in aktif sekaligus (satu query), dipetakan per nomor meja.
// Lebih hemat daripada menjalankan activeOrderQuery() untuk tiap meja.
async function mapActiveOrders() {
  const rows = await all(
    `
    SELECT o.id, o.order_code, o.customer_name, o.order_type, o.table_number,
           o.payment_method, o.payment_status, o.status, o.subtotal,
           o.service_fee, o.total, o.created_at, o.updated_at,
           COALESCE((SELECT SUM(oi.quantity) FROM order_items oi WHERE oi.order_id = o.id), 0) AS item_count
    FROM orders o
    WHERE o.order_type = 'dine_in'
      AND o.status IN (${ACTIVE_IN})
      AND o.table_number IS NOT NULL
    ORDER BY o.created_at DESC, o.id DESC
    `,
    ACTIVE_ORDER_STATUSES
  );

  const byTable = new Map();
  for (const row of rows) {
    // Query sudah urut terbaru-dulu; simpan yang pertama ditemui per meja.
    if (!byTable.has(row.table_number)) byTable.set(row.table_number, row);
  }
  return byTable;
}

// Bentuk ringkas meja + pesanan aktif turunan untuk dikirim ke frontend.
function shapeTable(table, activeOrder) {
  return {
    id: table.id,
    table_number: table.table_number,
    qr_code: table.qr_code,
    status: table.status,
    created_at: table.created_at,
    // active_order null bila tidak ada order dine_in yang masih berjalan.
    active_order: activeOrder || null,
    has_active_order: Boolean(activeOrder),
  };
}

const Table = {
  ACTIVE_ORDER_STATUSES,

  async findAll() {
    const tables = await all('SELECT * FROM tables ORDER BY table_number ASC');
    const activeByTable = await mapActiveOrders();
    return tables.map((t) => shapeTable(t, activeByTable.get(t.table_number) || null));
  },

  async findById(id) {
    const table = await get('SELECT * FROM tables WHERE id = ?', [id]);
    if (!table) return null;
    const active = await findActiveOrder(table.table_number);
    return shapeTable(table, active);
  },

  async findByNumber(tableNumber) {
    const table = await get('SELECT * FROM tables WHERE table_number = ?', [tableNumber]);
    if (!table) return null;
    const active = await findActiveOrder(table.table_number);
    return shapeTable(table, active);
  },

  async create({ table_number, qr_code, status }) {
    const { lastID } = await run(
      `INSERT INTO tables (table_number, qr_code, status, created_at)
       VALUES (?, ?, ?, datetime('now', '+7 hours'))`,
      [table_number, qr_code || `/order?table=${table_number}`, status || 'available']
    );
    return lastID;
  },

  // Ubah status meja saja (available/occupied/reserved/cleaning).
  async updateStatus(id, status) {
    const { changes } = await run('UPDATE tables SET status = ? WHERE id = ?', [status, id]);
    return changes;
  },

  async update(id, { table_number, qr_code, status }) {
    const { changes } = await run(
      'UPDATE tables SET table_number = ?, qr_code = ?, status = ? WHERE id = ?',
      [table_number, qr_code, status, id]
    );
    return changes;
  },

  async delete(id) {
    const { changes } = await run('DELETE FROM tables WHERE id = ?', [id]);
    return changes;
  },

  // Dipakai saat order dine_in dibuat: meja otomatis menjadi occupied.
  // No-op bila nomor meja tidak terdaftar (mis. pesanan manual tanpa meja nyata).
  async markOccupiedByNumber(tableNumber) {
    if (!tableNumber) return 0;
    const { changes } = await run(
      `UPDATE tables SET status = 'occupied'
       WHERE table_number = ? AND status IN ('available', 'reserved', 'cleaning')`,
      [tableNumber]
    );
    return changes;
  },

  // Saat order dine_in terakhir di sebuah meja selesai/dibatalkan dan tidak
  // ada order aktif lain, meja kembali available (bukan dipaksa bila masih ada).
  async releaseIfIdle(tableNumber) {
    if (!tableNumber) return 0;
    const remaining = await get(
      `SELECT COUNT(*) AS n FROM orders
       WHERE table_number = ? AND order_type = 'dine_in' AND status IN (${ACTIVE_IN})`,
      [tableNumber, ...ACTIVE_ORDER_STATUSES]
    );
    if (remaining && remaining.n > 0) return 0;
    const { changes } = await run(
      `UPDATE tables SET status = 'available' WHERE table_number = ? AND status = 'occupied'`,
      [tableNumber]
    );
    return changes;
  },

  findActiveOrder,
};

module.exports = Table;
