// Model Payment — akses tabel `payments` (V7).
// Menyimpan transaksi QRIS per order: referensi, mode (demo/live), amount,
// status, dan QR resmi dari provider (hanya mode live).

const db = require('../database/database');

function mapPayment(row) {
  if (!row) return null;
  return { ...row, amount: Number(row.amount) };
}

const Payment = {
  findByOrder(orderId) {
    return new Promise((resolve, reject) => {
      db.get(
        'SELECT * FROM payments WHERE order_id = ? ORDER BY id DESC LIMIT 1',
        [orderId],
        (err, row) => (err ? reject(err) : resolve(mapPayment(row)))
      );
    });
  },

  findByReference(reference) {
    return new Promise((resolve, reject) => {
      db.get(
        'SELECT * FROM payments WHERE reference = ? LIMIT 1',
        [reference],
        (err, row) => (err ? reject(err) : resolve(mapPayment(row)))
      );
    });
  },

  create(data) {
    const {
      order_id,
      provider,
      mode,
      reference,
      provider_reference = null,
      amount,
      currency = 'IDR',
      status = 'pending',
      qr_string = null,
      payload = null,
    } = data;
    return new Promise((resolve, reject) => {
      db.run(
        `INSERT INTO payments
         (order_id, provider, mode, reference, provider_reference, amount, currency, status, qr_string, payload)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          order_id,
          provider,
          mode,
          reference,
          provider_reference,
          amount,
          currency,
          status,
          qr_string,
          payload ? JSON.stringify(payload) : null,
        ],
        function (err) {
          if (err) reject(err);
          else resolve({ id: this.lastID });
        }
      );
    });
  },

  updateStatus(id, status, extra = {}) {
    const sets = ['status = ?', "updated_at = datetime('now', '+7 hours')"];
    const params = [status];
    if (extra.provider_reference !== undefined) {
      sets.push('provider_reference = ?');
      params.push(extra.provider_reference);
    }
    if (extra.qr_string !== undefined) {
      sets.push('qr_string = ?');
      params.push(extra.qr_string);
    }
    if (extra.payload !== undefined) {
      sets.push('payload = ?');
      params.push(extra.payload ? JSON.stringify(extra.payload) : null);
    }
    params.push(id);
    return new Promise((resolve, reject) => {
      db.run(`UPDATE payments SET ${sets.join(', ')} WHERE id = ?`, params, function (err) {
        if (err) reject(err);
        else resolve(this.changes);
      });
    });
  },
};

module.exports = Payment;
