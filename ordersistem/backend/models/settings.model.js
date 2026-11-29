// Model Settings — pengaturan restoran bersama (tabel restaurant_settings).
// Disimpan di backend karena HARUS sama antar-perangkat kasir (spec §17).
// Preferensi lokal per-kasir (suara/notifikasi/density) TIDAK di sini —
// itu disimpan di localStorage browser masing-masing.

const db = require('../database/database');
const site = require('../config/site');

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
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

// Nilai default bila key belum pernah disimpan. Identitas awal diambil dari
// site.config.json instalasi ini; setelah admin menyimpan lewat Pengaturan,
// nilai di database yang menang.
const DEFAULTS = {
  restaurant_name: site.brand.name,
  restaurant_phone: site.contact.phone,
  restaurant_address: site.contact.address,
  opening_hours: site.contact.hours,
  order_dine_in_enabled: String(site.order.dineIn),
  order_takeaway_enabled: String(site.order.takeaway),
  order_delivery_enabled: String(site.order.delivery),
  cashier_payment_enabled: String(site.order.payAtCashier),
};

// Key yang diperbolehkan disimpan (whitelist) — di luar ini diabaikan.
const ALLOWED_KEYS = Object.keys(DEFAULTS);

// Key yang diperlakukan sebagai boolean (disimpan 'true'/'false').
const BOOLEAN_KEYS = new Set([
  'order_dine_in_enabled',
  'order_takeaway_enabled',
  'order_delivery_enabled',
  'cashier_payment_enabled',
]);

const MAX_TEXT = 300;

function coerce(key, value) {
  if (BOOLEAN_KEYS.has(key)) {
    if (typeof value === 'boolean') return value ? 'true' : 'false';
    return String(value).toLowerCase() === 'true' ? 'true' : 'false';
  }
  const s = value == null ? '' : String(value).trim();
  return s.slice(0, MAX_TEXT);
}

const Settings = {
  ALLOWED_KEYS,
  BOOLEAN_KEYS,
  DEFAULTS,

  // Gabungkan default + nilai tersimpan, dengan boolean sudah di-coerce.
  async getAll() {
    const rows = await all('SELECT key, value FROM restaurant_settings');
    const merged = { ...DEFAULTS };
    for (const r of rows) {
      if (Object.prototype.hasOwnProperty.call(merged, r.key)) merged[r.key] = r.value;
    }
    const out = {};
    for (const key of ALLOWED_KEYS) {
      out[key] = BOOLEAN_KEYS.has(key) ? String(merged[key]).toLowerCase() === 'true' : merged[key] ?? '';
    }
    return out;
  },

  // Simpan beberapa key sekaligus. Key tak dikenal diabaikan (whitelist).
  async setMany(patch) {
    const applied = {};
    for (const [key, rawValue] of Object.entries(patch || {})) {
      if (!ALLOWED_KEYS.includes(key)) continue;
      const value = coerce(key, rawValue);
      await run(
        `INSERT OR REPLACE INTO restaurant_settings (key, value, updated_at)
         VALUES (?, ?, datetime('now', '+7 hours'))`,
        [key, value]
      );
      applied[key] = value;
    }
    return applied;
  },
};

module.exports = Settings;
