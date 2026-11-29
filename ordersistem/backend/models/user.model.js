// Model User — membungkus query tabel `users` (sudah ada sejak skema V1).
// Kolom password HANYA berisi hash scrypt (lihat utils/password.js);
// tidak ada fungsi di sini yang mengembalikan password ke pemanggilnya.

const db = require('../database/database');
const { hashPassword } = require('../utils/password');

// Enum role mengikuti CHECK constraint di schema.sql.
const ROLES = ['admin', 'cashier', 'kitchen', 'waiter'];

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

// Bentuk aman untuk dikirim ke frontend: tanpa password/hash.
function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    role: user.role,
    is_active: user.is_active == null ? 1 : Number(user.is_active),
    created_at: user.created_at,
  };
}

const USERNAME_RE = /^[a-z0-9._-]{3,32}$/i;

const User = {
  ROLES,
  USERNAME_RE,
  publicUser,

  isValidUsername(username) {
    return typeof username === 'string' && USERNAME_RE.test(username.trim());
  },

  findById(id) {
    return get('SELECT * FROM users WHERE id = ?', [id]);
  },

  findByUsername(username) {
    return get('SELECT * FROM users WHERE username = ? COLLATE NOCASE', [String(username || '').trim()]);
  },

  list() {
    return all('SELECT id, name, username, role, is_active, created_at FROM users ORDER BY username ASC');
  },

  // Panel admin: jumlah admin aktif selain akun tertentu. Dipakai sebagai
  // pengaman agar sistem tidak pernah kehilangan admin terakhir.
  countActiveAdmins(excludeId = null) {
    const sql =
      excludeId == null
        ? "SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND is_active = 1"
        : "SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND is_active = 1 AND id <> ?";
    const params = excludeId == null ? [] : [excludeId];
    return get(sql, params).then((r) => (r ? r.n : 0));
  },

  countAll() {
    return get('SELECT COUNT(*) AS n FROM users').then((r) => (r ? r.n : 0));
  },

  async create({ name, username, password, role, is_active = 1 }) {
    const hash = await hashPassword(password);
    const { lastID } = await run(
      `INSERT INTO users (name, username, password, role, is_active, created_at)
       VALUES (?, ?, ?, ?, ?, datetime('now', '+7 hours'))`,
      [String(name || username).trim(), String(username).trim(), hash, role, is_active ? 1 : 0]
    );
    return this.findById(lastID);
  },

  async setPassword(id, password) {
    const hash = await hashPassword(password);
    const { changes } = await run('UPDATE users SET password = ? WHERE id = ?', [hash, id]);
    return changes;
  },

  async setActive(id, is_active) {
    const { changes } = await run('UPDATE users SET is_active = ? WHERE id = ?', [is_active ? 1 : 0, id]);
    return changes;
  },

  async updateProfile(id, { name, username }) {
    const { changes } = await run('UPDATE users SET name = ?, username = ? WHERE id = ?', [
      name,
      username,
      id,
    ]);
    return changes;
  },

  async updateRole(id, role) {
    const { changes } = await run('UPDATE users SET role = ? WHERE id = ?', [role, id]);
    return changes;
  },

  // ===== Kinerja per akun =====
  // Semua agregasi memakai tanggal WIB yang tersimpan sebagai wall-clock,
  // dan difilter di SQL (bukan di browser). Pelaku order/audit dicocokkan
  // lewat label nama yang dicatat server dari sesi saat aksi terjadi.
  // Akun dengan nama tampilan sama akan tergabung — controller menandai
  // duplikat itu agar admin tidak salah membaca angka.

  orderTotalsByName(from, to) {
    return all(
      `SELECT handled_by AS name, COUNT(*) AS orders
         FROM orders
        WHERE handled_by IS NOT NULL
          AND date(created_at) BETWEEN ? AND ?
        GROUP BY handled_by`,
      [from, to]
    );
  },

  closedTotalsByName(from, to) {
    return all(
      `SELECT closed_by AS name, COUNT(*) AS orders, COALESCE(SUM(total), 0) AS revenue
         FROM orders
        WHERE closed_by IS NOT NULL
          AND payment_status = 'paid'
          AND paid_at IS NOT NULL
          AND date(paid_at) BETWEEN ? AND ?
        GROUP BY closed_by`,
      [from, to]
    );
  },

  shiftTotalsByUserId(from, to) {
    return all(
      `SELECT user_id,
              COUNT(*) AS shifts,
              SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS active_shifts,
              SUM(
                ROUND(
                  (julianday(COALESCE(ended_at, datetime('now', '+7 hours'))) - julianday(started_at)) * 1440
                )
              ) AS minutes
         FROM shift_sessions
        WHERE user_id IS NOT NULL
          AND date(started_at) BETWEEN ? AND ?
        GROUP BY user_id`,
      [from, to]
    );
  },

  auditTotalsByName(from, to) {
    return all(
      `SELECT actor AS name, COUNT(*) AS actions
         FROM audit_logs
        WHERE actor IS NOT NULL
          AND date(created_at) BETWEEN ? AND ?
        GROUP BY actor`,
      [from, to]
    );
  },

  // Aktivitas khas pramusaji: mengantar pesanan & mengonfirmasi tagihan.
  // "Hari aktif" = hari (WIB) dengan setidaknya satu aksi antar/konfirmasi.
  waiterTotalsByName(from, to) {
    return all(
      `SELECT name,
              SUM(CASE WHEN kind = 'serve' THEN 1 ELSE 0 END) AS served,
              SUM(CASE WHEN kind = 'bill' THEN 1 ELSE 0 END) AS bills,
              COUNT(DISTINCT activity_date) AS active_days
         FROM (
           SELECT served_by AS name, 'serve' AS kind, date(served_at) AS activity_date
             FROM orders
            WHERE served_by IS NOT NULL AND served_at IS NOT NULL
              AND date(served_at) BETWEEN ? AND ?
           UNION ALL
           SELECT bill_confirmed_by AS name, 'bill' AS kind, date(bill_confirmed_at) AS activity_date
             FROM orders
            WHERE bill_confirmed_by IS NOT NULL AND bill_confirmed_at IS NOT NULL
              AND date(bill_confirmed_at) BETWEEN ? AND ?
         )
        WHERE name IS NOT NULL
        GROUP BY name`,
      [from, to, from, to]
    );
  },
};

module.exports = User;
