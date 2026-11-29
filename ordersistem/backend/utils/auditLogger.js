// Audit Logger — mencatat perubahan penting operasional kasir (V8 spec §30).
// Disimpan di tabel audit_logs menggunakan timestamp WIB.
// Tidak menyimpan informasi sensitif (kartu, password, kredensial).

const db = require('../database/database');

function logAudit({ action, entity_type = null, entity_id = null, actor = 'kasir', meta = null }) {
  if (!action) return Promise.resolve();

  let metaStr = null;
  if (meta && typeof meta === 'object') {
    try {
      metaStr = JSON.stringify(meta);
    } catch (_) {
      metaStr = null;
    }
  } else if (typeof meta === 'string') {
    metaStr = meta;
  }

  return new Promise((resolve) => {
    db.run(
      `INSERT INTO audit_logs (action, entity_type, entity_id, actor, meta, created_at)
       VALUES (?, ?, ?, ?, ?, datetime('now', '+7 hours'))`,
      [action, entity_type, entity_id ? String(entity_id) : null, actor, metaStr],
      function (err) {
        if (err) {
          console.error('[AuditLog Error]', err.message);
        }
        resolve();
      }
    );
  });
}

module.exports = { logAudit };
