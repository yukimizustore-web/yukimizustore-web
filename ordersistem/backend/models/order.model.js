// Model Order — membungkus semua query SQLite untuk tabel orders & order_items.
// Pembuatan order dijalankan dalam transaction agar orders dan order_items
// selalu konsisten (commit berdua atau rollback berdua).

const crypto = require('crypto');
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

// Contoh hasil: MZ-20260924-8F31
// Tanggal dihitung dalam WIB (UTC+7) agar konsisten dengan created_at,
// terlepas dari timezone server.
function generateOrderCode() {
  const wib = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const y = wib.getUTCFullYear();
  const m = String(wib.getUTCMonth() + 1).padStart(2, '0');
  const d = String(wib.getUTCDate()).padStart(2, '0');
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `MZ-${y}${m}${d}-${suffix}`;
}

async function createOrderTransaction(order, items) {
  await run('BEGIN TRANSACTION');
  try {
    const { lastID } = await run(
      `INSERT INTO orders
        (order_code, customer_name, customer_phone, order_type, table_number,
         customer_note, payment_method, payment_status, status, subtotal, service_fee, total,
         created_at, updated_at, handled_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'unpaid', 'pending', ?, ?, ?,
         datetime('now', '+7 hours'), datetime('now', '+7 hours'), ?)`,
      [
        order.order_code,
        order.customer_name,
        order.customer_phone,
        order.order_type,
        order.table_number,
        order.customer_note,
        order.payment_method,
        order.subtotal,
        order.service_fee,
        order.total,
        // Diisi dari label sesi (pramusaji yang mencatat) atau null untuk
        // pesanan mandiri pelanggan — tidak pernah dari body request.
        order.handled_by || null,
      ]
    );

    for (const item of items) {
      await run(
        `INSERT INTO order_items
          (order_id, product_id, product_name, quantity, unit_price, subtotal, created_at)
         VALUES (?, ?, ?, ?, ?, ?, datetime('now', '+7 hours'))`,
        [lastID, item.product_id, item.product_name, item.quantity, item.unit_price, item.subtotal]
      );
    }

    await run('COMMIT');
    return { id: lastID, order_code: order.order_code };
  } catch (err) {
    await run('ROLLBACK').catch(() => {});
    throw err;
  }
}

// Koneksi SQLite hanya satu: transaction diantre agar BEGIN/COMMIT
// dari dua request bersamaan tidak saling menimpa.
let txQueue = Promise.resolve();

function createOrder(order, items) {
  const task = txQueue.then(async () => {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        return await createOrderTransaction({ ...order, order_code: generateOrderCode() }, items);
      } catch (err) {
        const codeCollision = /UNIQUE constraint failed: orders\.order_code/i.test(err.message || '');
        if (!codeCollision) throw err;
      }
    }
    throw new Error('Gagal membuat kode order yang unik');
  });
  txQueue = task.catch(() => {});
  return task;
}

async function attachItems(order) {
  if (!order) return null;
  const items = await all('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC', [order.id]);
  return { ...order, items };
}

// Kolom untuk daftar order (dashboard kasir) — tanpa item lengkap,
// plus jumlah item agar list ringan. Detail item diambil lewat getOrderById.
// Kolom alur pramusaji ikut dikirim supaya badge "Diantar" dan "Bill diminta"
// terbaca dari data tersimpan, bukan dari perkiraan frontend.
const LIST_COLUMNS = `
  o.id, o.order_code, o.customer_name, o.order_type, o.table_number,
  o.customer_note, o.payment_method, o.payment_status, o.status,
  o.subtotal, o.service_fee, o.total, o.created_at, o.updated_at,
  o.handled_by, o.served_at, o.served_by,
  o.bill_requested_at, o.bill_requested_by,
  o.bill_confirmed_at, o.bill_confirmed_by,
  o.paid_at, o.closed_by,
  COALESCE((SELECT SUM(oi.quantity) FROM order_items oi WHERE oi.order_id = o.id), 0) AS item_count
`;

// Daftar order untuk dashboard kasir: filter status / order_type / search
// (code, nama, meja). Semua nilai lewat parameterized query — tidak ada
// string user yang dirangkai ke SQL.
// Sorting: default terbaru di atas; khusus status pending, yang paling lama menunggu
// diprioritaskan (teratas) agar tidak ada order menggantung.
// Pesanan yang sudah "dibersihkan" (dashboard_cleared_at terisi) tidak tampil
// di sini, tetapi tetap utuh di database dan tetap muncul di Riwayat (getHistory).
async function getOrders({ status, order_type, search, bill } = {}) {
  const clauses = ['o.dashboard_cleared_at IS NULL'];
  const params = [];

  if (status) {
    clauses.push('o.status = ?');
    params.push(status);
  }
  if (order_type) {
    clauses.push('o.order_type = ?');
    params.push(order_type);
  }
  // bill=pending: tagihan yang sudah diminta dan belum lunas. Dipakai antrean
  // kasir maupun pramusaji; isi kartu (konfirmasi, lapor bayar, menunggu
  // kasir) ditentukan dari kolom bill_*/payment_* oleh masing-masing layar.
  // Kondisinya tetap di SQL (parameter statis), bukan filter di browser, agar
  // daftar besar tidak pernah dikirim seluruhnya ke klien.
  if (bill === 'pending') {
    clauses.push("(o.bill_requested_at IS NOT NULL AND o.payment_status <> 'paid')");
  }
  if (search) {
    const like = `%${search}%`;
    clauses.push('(o.order_code LIKE ? OR o.customer_name LIKE ? OR o.table_number LIKE ?)');
    params.push(like, like, like);
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const orderBy =
    status === 'pending'
      ? 'ORDER BY o.created_at ASC, o.id ASC'
      : 'ORDER BY o.created_at DESC, o.id DESC';

  return all(`SELECT ${LIST_COLUMNS} FROM orders o ${where} ${orderBy}`, params);
}

// Riwayat order (spec §6-§9): hanya order selesai/batal, dengan filter
// waktu/status/tipe/pembayaran + pencarian, dan PAGINASI server-side
// agar seluruh database tidak pernah dikirim ke browser sekaligus.
// Semua nilai lewat parameter — tidak ada string user yang dirangkai ke SQL.
async function getHistory({
  statuses,
  order_type,
  payment_status,
  date_from,
  date_to,
  search,
  page = 1,
  page_size = 25,
} = {}) {
  const list = Array.isArray(statuses) && statuses.length ? statuses : ['completed', 'cancelled'];

  const clauses = [`o.status IN (${list.map(() => '?').join(', ')})`];
  const params = [...list];

  if (order_type) {
    clauses.push('o.order_type = ?');
    params.push(order_type);
  }
  if (payment_status) {
    clauses.push('o.payment_status = ?');
    params.push(payment_status);
  }
  if (date_from) {
    clauses.push('date(o.created_at) >= date(?)');
    params.push(date_from);
  }
  if (date_to) {
    clauses.push('date(o.created_at) <= date(?)');
    params.push(date_to);
  }
  if (search) {
    const like = `%${search}%`;
    clauses.push(
      `(o.order_code LIKE ? OR o.customer_name LIKE ? OR o.customer_phone LIKE ?
        OR o.table_number LIKE ?
        OR EXISTS (SELECT 1 FROM payments p WHERE p.order_id = o.id AND p.reference LIKE ?))`
    );
    params.push(like, like, like, like, like);
  }

  const where = `WHERE ${clauses.join(' AND ')}`;

  const countRow = await get(`SELECT COUNT(*) AS n FROM orders o ${where}`, params);
  const total = countRow ? countRow.n : 0;
  const total_pages = Math.max(1, Math.ceil(total / page_size));
  const safePage = Math.min(Math.max(1, page), total_pages);
  const offset = (safePage - 1) * page_size;

  const rows = await all(
    `SELECT ${LIST_COLUMNS} FROM orders o ${where}
     ORDER BY o.created_at DESC, o.id DESC
     LIMIT ? OFFSET ?`,
    [...params, page_size, offset]
  );

  return { rows, total, page: safePage, page_size, total_pages };
}

// Statistik dashboard operasional kasir (V8 spec §11–§13).
// Menghitung ringkasan penjualan, perincian status, tipe pesanan, metode bayar,
// data per jam hari ini, dan menu terlaris dari data order aktual.
async function getDashboardStats(dateStr = null) {
  let targetDate = dateStr;
  if (!targetDate) {
    const wib = new Date(Date.now() + 7 * 60 * 60 * 1000);
    const y = wib.getUTCFullYear();
    const m = String(wib.getUTCMonth() + 1).padStart(2, '0');
    const d = String(wib.getUTCDate()).padStart(2, '0');
    targetDate = `${y}-${m}-${d}`;
  }

  const orders = await all(
    `SELECT id, order_code, order_type, status, payment_method, payment_status, total, created_at
     FROM orders
     WHERE date(created_at) = date(?)`,
    [targetDate]
  );

  let totalOrders = orders.length;
  let revenue = 0;
  let pending = 0;
  let preparing = 0;
  let ready = 0;
  let served = 0;
  let completed = 0;
  let cancelled = 0;
  let dineIn = 0;
  let takeaway = 0;
  let qrisRevenue = 0;
  let cashRevenue = 0;

  const hourlyMap = {};
  for (let h = 8; h <= 22; h++) {
    const key = `${String(h).padStart(2, '0')}:00`;
    hourlyMap[key] = { hour: key, orders: 0, revenue: 0 };
  }

  for (const o of orders) {
    if (o.status === 'pending') pending++;
    else if (o.status === 'confirmed' || o.status === 'preparing') preparing++;
    else if (o.status === 'ready') ready++;
    else if (o.status === 'served') served++;
    else if (o.status === 'completed') {
      completed++;
      revenue += o.total || 0;
      if (o.payment_method === 'qris') qrisRevenue += o.total || 0;
      else cashRevenue += o.total || 0;
    } else if (o.status === 'cancelled') {
      cancelled++;
    }

    if (o.order_type === 'dine_in') dineIn++;
    else if (o.order_type === 'takeaway') takeaway++;

    const m = /[ T](\d{2}):/.exec(o.created_at || '');
    if (m) {
      const hStr = `${m[1]}:00`;
      if (!hourlyMap[hStr]) {
        hourlyMap[hStr] = { hour: hStr, orders: 0, revenue: 0 };
      }
      hourlyMap[hStr].orders += 1;
      if (o.status === 'completed') {
        hourlyMap[hStr].revenue += o.total || 0;
      }
    }
  }

  // Menu Terlaris (§13) strictly scoped to the target date — no all-time fallback.
  // Bila tidak ada penjualan pada tanggal ini, kembalikan kosong agar frontend
  // menampilkan "Belum ada data penjualan yang cukup." (bukan data hari lain).
  const topItems = await all(
    `SELECT oi.product_name, SUM(oi.quantity) as sold_count
     FROM order_items oi
     JOIN orders o ON o.id = oi.order_id
     WHERE date(o.created_at) = date(?) AND o.status != 'cancelled'
     GROUP BY oi.product_name
     ORDER BY sold_count DESC
     LIMIT 5`,
    [targetDate]
  );

  const hourly = Object.values(hourlyMap).sort((a, b) => a.hour.localeCompare(b.hour));

  return {
    date: targetDate,
    total_orders: totalOrders,
    revenue,
    status: {
      pending,
      preparing,
      ready,
      served,
      completed,
      cancelled,
    },
    types: {
      dine_in: dineIn,
      takeaway: takeaway,
    },
    payments: {
      qris_revenue: qrisRevenue,
      cash_revenue: cashRevenue,
    },
    hourly,
    top_items: topItems || [],
  };
}

// Kitchen Display (spec §32): order yang masih relevan bagi dapur, lengkap dengan
// item dalam satu putaran query (order + order_items via IN (...)), urut FIFO
// (yang paling lama masuk paling atas) agar dapur mengerjakan sesuai antrean.
const KITCHEN_STATUSES = ['pending', 'confirmed', 'preparing', 'ready'];

async function getKitchenOrders() {
  const statusPh = KITCHEN_STATUSES.map(() => '?').join(', ');
  const orders = await all(
    `SELECT ${LIST_COLUMNS} FROM orders o
     WHERE o.status IN (${statusPh})
     ORDER BY o.created_at ASC, o.id ASC`,
    KITCHEN_STATUSES
  );
  if (!orders.length) return [];

  const ids = orders.map((o) => o.id);
  const idPh = ids.map(() => '?').join(', ');
  const items = await all(
    `SELECT * FROM order_items WHERE order_id IN (${idPh}) ORDER BY id ASC`,
    ids
  );
  const byOrder = new Map();
  for (const it of items) {
    if (!byOrder.has(it.order_id)) byOrder.set(it.order_id, []);
    byOrder.get(it.order_id).push(it);
  }
  return orders.map((o) => ({ ...o, items: byOrder.get(o.id) || [] }));
}

async function getKitchenFinalOrders(limit = 50) {
  const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 50));
  const countRow = await get(
    `SELECT COUNT(*) AS total FROM orders
     WHERE status IN ('completed', 'cancelled')
       AND dashboard_cleared_at IS NULL`
  );
  const orders = await all(
    `SELECT ${LIST_COLUMNS} FROM orders o
     WHERE o.status IN ('completed', 'cancelled')
       AND o.dashboard_cleared_at IS NULL
     ORDER BY o.updated_at DESC, o.id DESC
     LIMIT ?`,
    [safeLimit]
  );
  if (!orders.length) return { orders: [], total: countRow ? countRow.total : 0 };

  const ids = orders.map((o) => o.id);
  const idPh = ids.map(() => '?').join(', ');
  const items = await all(
    `SELECT * FROM order_items WHERE order_id IN (${idPh}) ORDER BY id ASC`,
    ids
  );
  const byOrder = new Map();
  for (const item of items) {
    if (!byOrder.has(item.order_id)) byOrder.set(item.order_id, []);
    byOrder.get(item.order_id).push(item);
  }
  return {
    orders: orders.map((o) => ({ ...o, items: byOrder.get(o.id) || [] })),
    total: countRow ? countRow.total : orders.length,
  };
}

const Order = {
  createOrder,
  generateOrderCode,
  getOrders,
  getHistory,
  getDashboardStats,
  getKitchenOrders,
  getKitchenFinalOrders,

  getOrderById(id) {
    return get('SELECT * FROM orders WHERE id = ?', [id]).then(attachItems);
  },

  getOrderByCode(orderCode) {
    return get('SELECT * FROM orders WHERE order_code = ?', [orderCode]).then(attachItems);
  },

  getOrderHeader(id) {
    return get('SELECT * FROM orders WHERE id = ?', [id]);
  },

  // Versi by-code untuk jalur publik (tamu menekan Minta Tagihan dari halaman
  // status). Hanya header, tanpa item — aturan tagihan tidak butuh daftar menu.
  getOrderHeaderByCode(orderCode) {
    return get('SELECT * FROM orders WHERE order_code = ?', [orderCode]);
  },

  async updateOrderStatus(id, status) {
    const { changes } = await run(
      `UPDATE orders SET status = ?, updated_at = datetime('now', '+7 hours') WHERE id = ?`,
      [status, id]
    );
    return changes;
  },

  // ready -> served (langkah pramusaji mengantar ke meja).
  // Status 'ready' dibaca ulang dari database lewat klausa WHERE, jadi dua
  // klik bersamaan tidak menghasilkan dua waktu antar.
  async markServed(id, actor) {
    const { changes } = await run(
      `UPDATE orders
         SET status = 'served',
             served_at = datetime('now', '+7 hours'),
             served_by = ?,
             updated_at = datetime('now', '+7 hours')
       WHERE id = ? AND status = 'ready'`,
      [actor, id]
    );
    return changes;
  },

  // Minta bill untuk order dine-in yang sudah dikonfirmasi kasir dan belum
  // lunas. Sejak revisi 2026-10-28 tamu boleh meminta tagihan lebih awal —
  // begitu kasir menerima pesanan (confirmed), tanpa harus menunggu dapur.
  // Dipakai dua jalur: tamu menekan Minta Tagihan di halaman status (publik,
  // identitasnya dicatat 'tamu (QR)') dan staf lewat endpoint internal.
  // Waktu pertama dipertahankan (COALESCE): permintaan ulang tidak menimpa
  // kapan tagihan pertama kali diminta.
  async requestBill(id, actor) {
    const { changes } = await run(
      `UPDATE orders
         SET bill_requested_at = COALESCE(bill_requested_at, datetime('now', '+7 hours')),
             bill_requested_by = COALESCE(bill_requested_by, ?),
             updated_at = datetime('now', '+7 hours')
       WHERE id = ?
         AND status IN ('confirmed', 'preparing', 'ready', 'served')
         AND payment_status <> 'paid'`,
      [actor, id]
    );
    return changes;
  },

  // Pramusaji mengonfirmasi tagihan: ia akan mengambil cetakannya di kasir
  // dan mengantarkannya ke meja. Hanya bisa terjadi bila tagihan SUDAH diminta
  // dan belum lunas. Waktu & pelaku pertama dipertahankan (COALESCE) supaya
  // konfirmasi ganda dari dua pramusaji tidak mengubah jejak asli.
  async markBillConfirmed(id, actor) {
    const { changes } = await run(
      `UPDATE orders
         SET bill_confirmed_at = COALESCE(bill_confirmed_at, datetime('now', '+7 hours')),
             bill_confirmed_by = COALESCE(bill_confirmed_by, ?),
             updated_at = datetime('now', '+7 hours')
       WHERE id = ?
         AND bill_requested_at IS NOT NULL
         AND payment_status <> 'paid'`,
      [actor, id]
    );
    return changes;
  },

  // Catatan: bill_requested_at SENGAJA tidak dihapus saat pembayaran lunas,
  // agar kapan tagihan diminta tetap terbaca sebagai riwayat (prinsip yang
  // sama dengan dashboard_cleared_at). "Bill belum ditangani" disaring dari
  // payment_status, bukan dengan menghapus data — lihat getOrders.
  async updatePaymentStatus(id, payment_status, actor = null) {
    const lunas = payment_status === 'paid' ? 1 : 0;
    const { changes } = await run(
      `UPDATE orders
         SET payment_status = ?,
             paid_at = CASE WHEN ? = 1 AND paid_at IS NULL THEN datetime('now', '+7 hours') ELSE paid_at END,
             closed_by = CASE WHEN ? = 1 AND closed_by IS NULL THEN ? ELSE closed_by END,
             updated_at = datetime('now', '+7 hours')
       WHERE id = ?`,
      [payment_status, lunas, lunas, actor, id]
    );
    return changes;
  },

  async updatePaymentMethod(id, payment_method) {
    const { changes } = await run(
      `UPDATE orders SET payment_method = ?, updated_at = datetime('now', '+7 hours') WHERE id = ?`,
      [payment_method, id]
    );
    return changes;
  },

  // Tandai satu pesanan final agar tidak tampil lagi di daftar aktif dashboard.
  // Hanya pesanan berstatus completed/cancelled yang boleh; status aktif
  // tidak pernah disentuh. Data pesanan itu sendiri tidak dihapus.
  async clearFromDashboard(id) {
    const { changes } = await run(
      `UPDATE orders
         SET dashboard_cleared_at = datetime('now', '+7 hours')
       WHERE id = ?
         AND status IN ('completed', 'cancelled')
         AND dashboard_cleared_at IS NULL`,
      [id]
    );
    return changes;
  },

  // Versi massal: semua pesanan final yang belum dibersihkan.
  async clearAllFinished() {
    const { changes } = await run(
      `UPDATE orders
         SET dashboard_cleared_at = datetime('now', '+7 hours')
       WHERE status IN ('completed', 'cancelled')
         AND dashboard_cleared_at IS NULL`
    );
    return changes;
  },
};

module.exports = Order;
