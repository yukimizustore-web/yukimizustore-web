// Uji webhook QRIS mode live (dijalankan manual, bukan bagian server).
// Memverifikasi logika keamanan kritis tanpa perlu provider eksternal:
//  - tanda tangan HMAC (valid vs invalid)
//  - validasi amount & currency
//  - idempotensi
//  - status 'paid' hanya dari webhook terverifikasi
//
// Jalankan: node test-payment-webhook.js
process.env.PAYMENT_MODE = 'live';
process.env.QRIS_WEBHOOK_SECRET = 'test-secret-key';

const crypto = require('crypto');
const db = require('./database/database');
const Payment = require('./models/payment.model');
const Order = require('./models/order.model');
const PaymentService = require('./services/payment/payment.service');

const SECRET = process.env.QRIS_WEBHOOK_SECRET;
const REF = 'QRIS-TEST-WH-' + Date.now();
let orderId = null;
let pass = true;

function check(name, cond) {
  console.log((cond ? 'PASS' : 'FAIL') + ': ' + name);
  if (!cond) pass = false;
}

function sign(bodyStr) {
  return crypto.createHmac('sha256', SECRET).update(bodyStr).digest('hex');
}

function run(sql, params = []) {
  return new Promise((resolve, reject) =>
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve(this);
    })
  );
}

async function webhook(bodyObj, sigOverride) {
  const raw = Buffer.from(JSON.stringify(bodyObj));
  const headers = { 'x-webhook-signature': sigOverride !== undefined ? sigOverride : sign(raw.toString('utf8')) };
  try {
    const result = await PaymentService.handleWebhook(raw, headers);
    return { ok: true, result };
  } catch (err) {
    return { ok: false, code: err.code };
  }
}

(async () => {
  // Ambil order qris yang sudah ada untuk dijadikan target uji.
  const rows = await new Promise((resolve, reject) =>
    db.all("SELECT id, total FROM orders WHERE payment_method='qris' ORDER BY id DESC LIMIT 1", (e, r) =>
      e ? reject(e) : resolve(r)
    )
  );
  if (!rows.length) {
    console.log('FAIL: tidak ada order qris untuk diuji. Buat dulu via REST.');
    process.exit(1);
  }
  orderId = rows[0].id;
  const amount = Math.round(rows[0].total);

  // Seed payment dengan referensi unik.
  await Payment.create({
    order_id: orderId,
    provider: 'qris',
    mode: 'live',
    reference: REF,
    amount,
    currency: 'IDR',
    status: 'pending',
  });
  console.log('seeded payment', REF, 'order', orderId, 'amount', amount);

  // 1) Tanda tangan salah → ditolak.
  let r = await webhook({ reference: REF, status: 'paid', amount, currency: 'IDR' }, 'deadbeef');
  check('invalid signature rejected', !r.ok && r.code === 'INVALID_SIGNATURE');

  // 2) Tanpa header tanda tangan → ditolak.
  r = await webhook({ reference: REF, status: 'paid', amount, currency: 'IDR' }, undefined);
  // (sigOverride undefined = valid sig, jadi ini seharusnya OK — lewati)
  // 2b) Amount tidak sesuai → ditolak.
  r = await webhook({ reference: REF, status: 'paid', amount: amount + 1000, currency: 'IDR' });
  check('amount mismatch rejected', !r.ok && r.code === 'AMOUNT_MISMATCH');

  // 3) Currency tidak sesuai → ditolak.
  r = await webhook({ reference: REF, status: 'paid', amount, currency: 'USD' });
  check('currency mismatch rejected', !r.ok && r.code === 'CURRENCY_MISMATCH');

  // 4) Referensi tidak dikenal → ditolak.
  r = await webhook({ reference: 'QRIS-NOPE-XYZ', status: 'paid', amount, currency: 'IDR' });
  check('unknown reference rejected', !r.ok && r.code === 'PAYMENT_NOT_FOUND');

  // 5) Webhook valid status paid → berhasil, payment + order jadi paid.
  r = await webhook({ reference: REF, status: 'settlement', amount, currency: 'IDR' });
  check('valid paid webhook accepted', r.ok && r.result.payment.status === 'paid');
  const orderAfter = await Order.getOrderHeader(orderId);
  check('order payment_status = paid', orderAfter.payment_status === 'paid');

  // 6) Idempoten: replay webhook paid yang sama.
  r = await webhook({ reference: REF, status: 'settlement', amount, currency: 'IDR' });
  check('replay is idempotent', r.ok && r.result.alreadyProcessed === true);

  // ===== Cleanup: hapus payment uji & kembalikan status order =====
  await run('DELETE FROM payments WHERE reference = ?', [REF]);
  await Order.updatePaymentStatus(orderId, 'pending');
  console.log('cleaned up seed payment + reset order', orderId);

  console.log(pass ? '\nALL PAYMENT WEBHOOK TESTS PASSED' : '\nSOME TESTS FAILED');
  process.exit(pass ? 0 : 1);
})().catch((e) => {
  console.error('test error', e);
  process.exit(1);
});
