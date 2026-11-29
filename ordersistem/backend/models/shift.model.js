// Model Shift — manajemen sesi shift kasir (V8 spec §18–§19).
// Phase 1: shift bersifat PER KASIR. Kepemilikan ditentukan oleh user_id yang
// berasal dari sesi autentikasi, bukan dari nama yang dikirim browser.
//
// Catatan data lama: baris shift yang dibuat sebelum login ada memiliki
// user_id NULL. Baris itu tidak diubah, tidak diklaim oleh siapa pun, dan
// tetap terbaca di riwayat (khusus admin) — histori tidak hilang.

const db = require('../database/database');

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

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

const Shift = {
  // Shift aktif milik SATU pengguna (user_id NULL milik data lama tidak ikut).
  async getActiveFor(userId) {
    return get(
      `SELECT * FROM shift_sessions
       WHERE status = 'open' AND user_id = ?
       ORDER BY id DESC LIMIT 1`,
      [userId]
    );
  },

  async startShift(user, notes = '') {
    const active = await this.getActiveFor(user.id);
    if (active) {
      throw new Error('Anda masih memiliki shift aktif. Tutup shift tersebut terlebih dahulu.');
    }
    const { lastID } = await run(
      `INSERT INTO shift_sessions (user_id, cashier_name, status, started_at, notes)
       VALUES (?, ?, 'open', datetime('now', '+7 hours'), ?)`,
      [user.id, String(user.name || user.username || 'Kasir').trim(), notes || '']
    );
    return this.getById(lastID);
  },

  async getById(id) {
    return get(`SELECT * FROM shift_sessions WHERE id = ?`, [id]);
  },

  // Hitung metrik penjualan & cek pesanan belum selesai dalam rentang waktu shift.
  // Perhitungan TIDAK diubah oleh Phase 1: tetap berbasis rentang waktu shift.
  // (Orders tidak mencatat kasir yang melayani — pelanggan membuat order sendiri
  // lewat QR — sehingga atribusi pendapatan per kasir tidak tersedia dan tidak
  // dikarang di sini.)
  async calculateShiftMetrics(startedAt, endedAt = null) {
    const isNow = !endedAt;

    const timeWhere = isNow
      ? `WHERE created_at >= ? AND created_at <= datetime('now', '+7 hours')`
      : `WHERE created_at >= ? AND created_at <= ?`;
    const timeParams = isNow ? [startedAt] : [startedAt, endedAt];

    // Total orders & status breakdown
    const rows = await all(
      `SELECT status, payment_status, payment_method, total
       FROM orders ${timeWhere}`,
      timeParams
    );

    let totalOrders = rows.length;
    let completed = 0;
    let cancelled = 0;
    let inProcess = 0;
    let unpaidOrders = 0;
    let totalRevenue = 0;
    let qrisRevenue = 0;
    let cashRevenue = 0;

    for (const r of rows) {
      if (r.status === 'completed') {
        completed += 1;
        totalRevenue += r.total || 0;
        if (r.payment_method === 'qris') qrisRevenue += r.total || 0;
        else cashRevenue += r.total || 0;
      } else if (r.status === 'cancelled') {
        cancelled += 1;
      } else {
        inProcess += 1;
      }

      if (r.payment_status !== 'paid' && r.status !== 'cancelled') {
        unpaidOrders += 1;
      }
    }

    return {
      total_orders: totalOrders,
      completed,
      cancelled,
      in_process: inProcess,
      unpaid_orders: unpaidOrders,
      total_revenue: totalRevenue,
      qris_revenue: qrisRevenue,
      cash_revenue: cashRevenue,
    };
  },

  // Tutup shift dengan snapshot summary. WHERE menyertakan user_id agar kasir
  // tidak dapat menutup shift milik orang lain (ownerless/legacy tidak tertutup).
  async closeShift(id, userId, summaryData, notes = null) {
    const summaryStr = JSON.stringify(summaryData);
    const { changes } = await run(
      `UPDATE shift_sessions
       SET status = 'closed',
           ended_at = datetime('now', '+7 hours'),
           summary = ?,
           notes = COALESCE(?, notes)
       WHERE id = ? AND user_id = ?`,
      [summaryStr, notes, id, userId]
    );
    if (!changes) return null;
    return this.getById(id);
  },

  // Riwayat shift. userId null = seluruh kasir (admin); selain itu hanya miliknya.
  async getShiftHistory(limit = 10, userId = null) {
    if (userId == null) {
      return all(`SELECT * FROM shift_sessions ORDER BY id DESC LIMIT ?`, [limit]);
    }
    return all(
      `SELECT * FROM shift_sessions WHERE user_id = ? ORDER BY id DESC LIMIT ?`,
      [userId, limit]
    );
  },
};

module.exports = Shift;
