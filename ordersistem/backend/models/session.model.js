// Model Session — sesi autentikasi berbasis token acak.
// Yang disimpan di database HANYA hash SHA-256 dari token; token asli
// dikirim sekali lewat cookie HttpOnly dan tidak pernah dicatat ke log.

const crypto = require('crypto');
const db = require('../database/database');

const TOKEN_BYTES = 32;
const DEFAULT_TTL_HOURS = Number(process.env.SESSION_TTL_HOURS || 12);

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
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

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

// UTC epoch -> string wall-clock WIB (Asia/Jakarta, UTC+7, tanpa DST),
// format sama dengan hasil datetime('now', '+7 hours') di SQLite.
function toWibWallClock(epochMs) {
  return new Date(epochMs + 7 * 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' ');
}

const Session = {
  DEFAULT_TTL_HOURS,

  newToken() {
    return crypto.randomBytes(TOKEN_BYTES).toString('hex');
  },

  // Buat sesi baru. Mengembalikan token asli (untuk cookie) + metadata sesi.
  async create({ user, ttlHours = DEFAULT_TTL_HOURS, userAgent = null }) {
    await this.pruneExpired();

    const token = this.newToken();
    const hours = Math.max(1, Math.round(Number(ttlHours) || DEFAULT_TTL_HOURS));
    // expires_at disimpan sebagai wall-clock WIB, sama seperti seluruh kolom
    // waktu lain (datetime('now', '+7 hours')). Tanpa offset ini, expiry akan
    // terbaca 7 jam lebih awal dan sesi langsung dianggap kedaluwarsa.
    const expiresAt = toWibWallClock(Date.now() + hours * 60 * 60 * 1000);

    const { lastID } = await run(
      `INSERT INTO sessions (token_hash, user_id, role, created_at, expires_at, user_agent)
       VALUES (?, ?, ?, datetime('now', '+7 hours'), ?, ?)`,
      [
        hashToken(token),
        user.id,
        user.role,
        expiresAt,
        userAgent ? String(userAgent).slice(0, 200) : null,
      ]
    );

    return { id: lastID, token, expires_at: expiresAt, ttl_seconds: hours * 3600 };
  },

  // Cari sesi yang masih berlaku + pemiliknya aktif. Kolom password tidak ikut
  // dipilih agar hash tidak pernah berpindah ke lapisan lain.
  async findValid(token) {
    if (!token) return null;
    const row = await get(
      `SELECT s.id, s.user_id, s.role, s.created_at, s.expires_at,
              u.name, u.username, u.role AS user_role, u.is_active
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`,
      [hashToken(token)]
    );
    if (!row) return null;

    // expires_at disimpan sebagai wall-clock WIB; bandingkan dalam WIB juga.
    const expiresMs = Date.parse(String(row.expires_at).replace(' ', 'T') + '+07:00');
    if (!isNaN(expiresMs) && expiresMs <= Date.now()) {
      await this.revokeById(row.id);
      return null;
    }
    if (Number(row.is_active) !== 1) return null;

    return {
      id: row.id,
      user_id: row.user_id,
      role: row.user_role || row.role,
      name: row.name,
      username: row.username,
      expires_at: row.expires_at,
    };
  },

  async revoke(token) {
    if (!token) return 0;
    const { changes } = await run('DELETE FROM sessions WHERE token_hash = ?', [hashToken(token)]);
    return changes;
  },

  async revokeById(id) {
    const { changes } = await run('DELETE FROM sessions WHERE id = ?', [id]);
    return changes;
  },

  async revokeAllForUser(userId) {
    const { changes } = await run('DELETE FROM sessions WHERE user_id = ?', [userId]);
    return changes;
  },

  async pruneExpired() {
    const { changes } = await run(
      `DELETE FROM sessions WHERE expires_at <= datetime('now', '+7 hours')`
    );
    return changes;
  },
};

module.exports = Session;
