// Uji integrasi Midtrans Snap tanpa memanggil server Midtrans sungguhan.
// Upstream palsu (HTTP lokal) meniru Snap & Status API, sehingga alur berikut
// diuji nyata lewat route Express:
//   - pembuatan transaksi Snap (Basic Auth, order_id, gross_amount, expiry)
//   - idempotensi (transaksi pending tidak dibuat dua kali)
//   - signature webhook SHA512 (valid / tidak valid)
//   - validasi nominal
//   - status paid dari webhook, replay idempoten, payload Snap tidak tertimpa
//   - cek status server-ke-server (fallback tanpa webhook)
//   - refund diabaikan (tidak menurunkan status paid)
//   - kunci lunas online: kasir tidak bisa menandai pesanan qris sebagai paid,
//     hanya jalur "pindah metode ke tunai" yang boleh, lalu dicatat manual
//   - kunci dua arah: hasil provider (expire) tidak membatalkan pesanan yang
//     sudah lunas, dan pesanan tunai tidak ditanyakan ke provider lagi
//
// KESELAMATAN DATA: memakai database uji yang dibuang; tidak menyentuh mizu.db.
// Jalankan dari folder backend/: node tests/midtrans.test.js

const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');

const TEST_DB_NAME = 'midtrans.test.db';
const DB_DIR = path.join(__dirname, '..', 'database');
const TEST_DB_PATH = path.join(DB_DIR, TEST_DB_NAME);

if (TEST_DB_NAME === 'mizu.db') {
  console.error('DITOLAK: uji tidak boleh memakai database produksi.');
  process.exit(1);
}

const SERVER_KEY = 'SB-Mid-server-UJICOBA';
const CLIENT_KEY = 'SB-Mid-client-UJICOBA';
const APP_PORT = '5102';
const UPSTREAM_PORT = '5199';
const BASE = `http://127.0.0.1:${APP_PORT}`;

process.env.DB_FILE = './database/' + TEST_DB_NAME;
process.env.PORT = APP_PORT;
process.env.NODE_ENV = 'test';
process.env.PAYMENT_MODE = 'live';
process.env.MIDTRANS_SERVER_KEY = SERVER_KEY;
process.env.MIDTRANS_CLIENT_KEY = CLIENT_KEY;
process.env.MIDTRANS_MERCHANT_ID = 'M000000000';
process.env.MIDTRANS_IS_PRODUCTION = 'false';
// Arahkan SDK ke upstream palsu, bukan api.sandbox.midtrans.com.
process.env.MIDTRANS_SNAP_BASE_URL = `http://127.0.0.1:${UPSTREAM_PORT}`;
process.env.MIDTRANS_API_BASE_URL = `http://127.0.0.1:${UPSTREAM_PORT}`;
process.env.PUBLIC_BASE_URL = BASE;

for (const suffix of ['', '-wal', '-shm']) {
  const f = TEST_DB_PATH + suffix;
  if (fs.existsSync(f)) fs.unlinkSync(f);
}

const snapRequests = [];
const upstreamStatus = {};
const upstreamAmount = {};

const upstream = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const authOk =
      req.headers.authorization ===
      'Basic ' + Buffer.from(`${SERVER_KEY}:`).toString('base64');
    const send = (code, obj) => {
      res.writeHead(code, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(obj));
    };

    if (req.method === 'POST' && req.url === '/snap/v1/transactions') {
      if (!authOk) return send(401, { error_messages: ['unauthorized'] });
      let parsed;
      try {
        parsed = JSON.parse(body || '{}');
      } catch {
        return send(400, { error_messages: ['bad json'] });
      }
      const orderId = parsed.transaction_details && parsed.transaction_details.order_id;
      if (!orderId) return send(400, { error_messages: ['order_id wajib'] });
      snapRequests.push(parsed);
      upstreamAmount[orderId] = String(parsed.transaction_details.gross_amount);
      const token = 'tok-' + orderId;
      return send(200, {
        token,
        redirect_url: `https://app.sandbox.midtrans.com/snap/v2/vtweb/${token}`,
      });
    }

    if (req.method === 'GET' && req.url.startsWith('/v2/')) {
      if (!authOk) return send(401, { status_code: '401' });
      const orderId = decodeURIComponent(req.url.slice(4).replace(/\/status$/, ''));
      return send(200, {
        status_code: '200',
        order_id: orderId,
        transaction_id: 'trx-' + orderId,
        transaction_status: upstreamStatus[orderId] || 'pending',
        fraud_status: 'accept',
        gross_amount: upstreamAmount[orderId] || '0.00',
        currency: 'IDR',
      });
    }

    return send(404, { error_messages: ['not found'] });
  });
});

let passed = 0;
let failed = 0;
const failures = [];

function check(name, ok, detail) {
  if (ok) {
    passed += 1;
    console.log(`  ✓ ${name}`);
  } else {
    failed += 1;
    failures.push(name);
    console.log(`  ✗ ${name}${detail ? ' — ' + detail : ''}`);
  }
}

function section(title) {
  console.log(`\n${title}`);
}

async function req(method, urlPath, { body, cookie } = {}) {
  const headers = { Referer: BASE + '/customer/checkout.html' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(BASE + urlPath, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, json, text, setCookie: res.headers.get('set-cookie') };
}

// Cookie sesi dikembalikan Set-Cookie login; identitas pelaku dibaca server dari
// cookie itu, jadi uji ini memakai jalur otentikasi sungguhan, bukan body palsu.
function parseCookieHeader(setCookie) {
  if (!setCookie) return null;
  const first = Array.isArray(setCookie) ? setCookie[0] : setCookie;
  const pair = String(first).split(';')[0];
  return pair.includes('=') ? pair.trim() : null;
}

function signWebhook(payload) {
  return crypto
    .createHash('sha512')
    .update(
      `${payload.order_id}${payload.status_code}${payload.gross_amount}${SERVER_KEY}`
    )
    .digest('hex');
}

async function postWebhook(payload, signatureOverride) {
  const body = { ...payload };
  body.signature_key = signatureOverride !== undefined ? signatureOverride : signWebhook(payload);
  const res = await fetch(BASE + '/api/payments/webhook/midtrans', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, json, text };
}

async function waitForServer() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch(BASE + '/api/health');
      if (res.ok) return true;
    } catch {
      // server belum siap
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

async function createQrisOrder(name) {
  const res = await req('POST', '/api/orders', {
    body: {
      customer_name: name,
      customer_phone: '081200000009',
      order_type: 'takeaway',
      payment_method: 'qris',
      items: [{ product_id: 1, quantity: 1 }],
    },
  });
  if (res.status !== 201) throw new Error('gagal membuat order: ' + res.text);
  const data = res.json.data || {};
  return { code: data.order_code, id: data.order_id || data.id };
}

(async () => {
  await new Promise((resolve) => upstream.listen(Number(UPSTREAM_PORT), '127.0.0.1', resolve));

  const db = require('../database/database');
  await db.ready;

  await new Promise((resolve, reject) => {
    db.run("INSERT INTO categories (name, description) VALUES ('Makanan', 'Fixture uji')", function (err) {
      if (err) return reject(err);
      db.run(
        'INSERT INTO products (category_id, name, description, price, stock, is_available) VALUES (?, ?, ?, 10000, 10, 1)',
        [this.lastID, 'Nasi Uji Midtrans', 'Fixture uji'],
        (pErr) => (pErr ? reject(pErr) : resolve())
      );
    });
  });

  require('../server');
  const up = await waitForServer();
  if (!up) throw new Error('server uji tidak siap');

  const Payment = require('../models/payment.model');
  const User = require('../models/user.model');
  const getOrderTotal = (code) =>
    new Promise((resolve, reject) =>
      db.get('SELECT total FROM orders WHERE order_code = ?', [code], (e, r) =>
        e ? reject(e) : resolve(Number(r.total))
      )
    );
  const getOrderRow = (code) =>
    new Promise((resolve, reject) =>
      db.get('SELECT * FROM orders WHERE order_code = ?', [code], (e, r) =>
        e ? reject(e) : resolve(r)
      )
    );
  const runSql = (sqlText, params = []) =>
    new Promise((resolve, reject) =>
      db.run(sqlText, params, function (e) {
        e ? reject(e) : resolve(this);
      })
    );
  const errorCodeOf = (r) => (r.json && r.json.error && r.json.error.code) || '';

  section('A. Konfigurasi provider');
  const cfg = await req('GET', '/api/payments/config');
  check('GET /api/payments/config → 200', cfg.status === 200, `dapat ${cfg.status}`);
  const cfgData = cfg.json && cfg.json.data ? cfg.json.data : {};
  check('mode live terdeteksi', cfgData.mode === 'live', JSON.stringify(cfgData));
  check('provider = midtrans', cfgData.provider === 'midtrans', JSON.stringify(cfgData));
  check('liveConfigured = true', cfgData.liveConfigured === true, JSON.stringify(cfgData));

  section('B. Pembuatan transaksi Snap');
  const orderA = await createQrisOrder('Pelanggan Snap A');
  const totalA = await getOrderTotal(orderA.code);
  const snapA = await req('POST', '/api/payments/snap', { body: { order_code: orderA.code } });
  check('POST /api/payments/snap → 201', snapA.status === 201, `dapat ${snapA.status} ${snapA.text}`);
  const payA = snapA.json && snapA.json.data ? snapA.json.data.payment : null;
  check('referensi berbasis kode order', Boolean(payA && payA.reference.startsWith(orderA.code)), payA && payA.reference);
  check('redirect_url Snap tersedia (https)', Boolean(payA && /^https:\/\/app\.sandbox\.midtrans\.com\//.test(payA.redirect_url || '')), payA && payA.redirect_url);
  check('provider tersimpan = midtrans', Boolean(payA && payA.provider === 'midtrans'), payA && payA.provider);
  check('upstream menerima tepat 1 transaksi', snapRequests.length === 1, `dapat ${snapRequests.length}`);
  const sent = snapRequests[0] || {};
  const sentDetails = sent.transaction_details || {};
  check('order_id dikirim = referensi server', sentDetails.order_id === payA.reference, `${sentDetails.order_id} vs ${payA.reference}`);
  check('gross_amount diambil dari total order', Number(sentDetails.gross_amount) === Math.round(totalA), `${sentDetails.gross_amount} vs ${totalA}`);
  check('expiry 15 menit dikirim', Boolean(sent.expiry && sent.expiry.unit === 'minutes' && sent.expiry.duration === 15), JSON.stringify(sent.expiry));
  check('callbacks.finish mengarah ke halaman pembayaran', Boolean(sent.callbacks && sent.callbacks.finish.includes('/customer/payment.html?code=')), JSON.stringify(sent.callbacks));

  const snapA2 = await req('POST', '/api/payments/snap', { body: { order_code: orderA.code } });
  check('permintaan kedua → 200 (transaksi lama dipakai)', snapA2.status === 200, `dapat ${snapA2.status}`);
  check('tidak ada transaksi Snap kedua', snapRequests.length === 1, `dapat ${snapRequests.length}`);

  section('C. Keamanan webhook');
  const totalStr = String(Math.round(totalA));
  const basePayload = {
    order_id: payA.reference,
    status_code: '200',
    gross_amount: totalStr + '.00',
    transaction_status: 'settlement',
    transaction_id: 'trx-webhook-A',
    currency: 'IDR',
  };
  const badSig = await postWebhook(basePayload, 'deadbeef');
  check('signature salah → 400 INVALID_SIGNATURE', badSig.status === 400 && badSig.json && badSig.json.error && badSig.json.error.code === 'INVALID_SIGNATURE', `${badSig.status} ${badSig.text}`);
  const stillPending = await Payment.findByOrder(orderA.id);
  check('order masih pending setelah signature salah', stillPending.status === 'pending', stillPending.status);

  const mismatch = await postWebhook({ ...basePayload, gross_amount: String(Math.round(totalA) + 1000) + '.00' });
  check('nominal tidak sesuai → 400 AMOUNT_MISMATCH', mismatch.status === 400 && mismatch.json && mismatch.json.error && mismatch.json.error.code === 'AMOUNT_MISMATCH', `${mismatch.status} ${mismatch.text}`);

  section('D. Status paid dari webhook');
  const paid = await postWebhook(basePayload);
  check('webhook settlement valid → 200', paid.status === 200, `${paid.status} ${paid.text}`);
  const afterPaid = await Payment.findByOrder(orderA.id);
  check('payment tercatat paid', afterPaid.status === 'paid', afterPaid.status);
  const orderAfter = await req('GET', '/api/orders/code/' + encodeURIComponent(orderA.code));
  const orderAfterData = orderAfter.json && orderAfter.json.data ? orderAfter.json.data : {};
  check('order payment_status = paid', orderAfterData.payment_status === 'paid', orderAfterData.payment_status);
  check('redirect_url Snap tetap tersimpan setelah webhook', Boolean(afterPaid.payload && JSON.parse(afterPaid.payload).redirect_url), afterPaid.payload);

  const replay = await postWebhook(basePayload);
  check('replay webhook → 200', replay.status === 200, `${replay.status}`);
  const afterReplay = await Payment.findByOrder(orderA.id);
  check('replay tidak mengubah status', afterReplay.status === 'paid', afterReplay.status);

  const refund = await postWebhook({ ...basePayload, transaction_status: 'refund' });
  const afterRefund = await Payment.findByOrder(orderA.id);
  check('refund diabaikan (tidak menurunkan paid)', refund.status === 200 && afterRefund.status === 'paid', `${refund.status}/${afterRefund.status}`);

  section('E. Cek status server-ke-server (tanpa webhook)');
  const orderB = await createQrisOrder('Pelanggan Snap B');
  const snapB = await req('POST', '/api/payments/snap', { body: { order_code: orderB.code } });
  const payB = snapB.json && snapB.json.data ? snapB.json.data.payment : null;
  check('transaksi B dibuat', snapB.status === 201 && Boolean(payB), `dapat ${snapB.status}`);
  upstreamStatus[payB.reference] = 'settlement';
  const refresh = await req('GET', '/api/payments/code/' + encodeURIComponent(orderB.code) + '/status');
  check('GET status → 200', refresh.status === 200, `${refresh.status} ${refresh.text}`);
  const refreshData = refresh.json && refresh.json.data ? refresh.json.data : {};
  check('status diperbarui dari provider', refreshData.refreshed === true, JSON.stringify(refreshData));
  check('payment B jadi paid', refreshData.payment && refreshData.payment.status === 'paid', refreshData.payment && refreshData.payment.status);
  check('order B jadi paid', refreshData.payment_status === 'paid', refreshData.payment_status);

  section('F. Kunci lunas: pesanan online tidak bisa ditandai manual');
  await User.create({
    name: 'Kasir Kunci',
    username: 'kasir.kunci',
    password: 'rahasia-kunci-1',
    role: 'cashier',
  });
  const loginRes = await req('POST', '/api/auth/login', {
    body: { username: 'kasir.kunci', password: 'rahasia-kunci-1' },
  });
  const kasirCookie = parseCookieHeader(loginRes.setCookie);
  check('login kasir uji → 200 + cookie sesi', loginRes.status === 200 && Boolean(kasirCookie), `${loginRes.status} ${loginRes.text}`);

  const orderD = await createQrisOrder('Pelanggan Kunci D');
  const snapD = await req('POST', '/api/payments/snap', { body: { order_code: orderD.code } });
  check('transaksi Snap D dibuat', snapD.status === 201, `${snapD.status} ${snapD.text}`);

  const manualQris = await req('PATCH', `/api/orders/${orderD.id}/payment`, {
    body: { payment_status: 'paid' },
    cookie: kasirCookie,
  });
  check(
    'kasir PATCH payment pada pesanan qris → 403 ONLINE_PAYMENT_PROVIDER_ONLY',
    manualQris.status === 403 && errorCodeOf(manualQris) === 'ONLINE_PAYMENT_PROVIDER_ONLY',
    `${manualQris.status} ${manualQris.text}`
  );
  const dAfterManual = await getOrderRow(orderD.code);
  check('penolakan itu tidak menulis lunas', dAfterManual.payment_status !== 'paid', dAfterManual.payment_status);

  const methodNoAuth = await req('PATCH', `/api/orders/${orderD.id}/payment-method`, {
    body: { payment_method: 'cash' },
  });
  check('ganti metode tanpa login → 401', methodNoAuth.status === 401, `${methodNoAuth.status} ${methodNoAuth.text}`);

  const methodBadValue = await req('PATCH', `/api/orders/${orderD.id}/payment-method`, {
    body: { payment_method: 'debit' },
    cookie: kasirCookie,
  });
  check('hanya pemindahan ke tunai yang dilayani → 400', methodBadValue.status === 400 && errorCodeOf(methodBadValue) === 'VALIDATION_ERROR', `${methodBadValue.status} ${methodBadValue.text}`);

  const toCash = await req('PATCH', `/api/orders/${orderD.id}/payment-method`, {
    body: { payment_method: 'cash' },
    cookie: kasirCookie,
  });
  check('qris → tunai → 200', toCash.status === 200, `${toCash.status} ${toCash.text}`);
  const dAfterSwitch = await getOrderRow(orderD.code);
  check('payment_method tersimpan cash di basis data', dAfterSwitch.payment_method === 'cash', dAfterSwitch.payment_method);

  const manualCash = await req('PATCH', `/api/orders/${orderD.id}/payment`, {
    body: { payment_status: 'paid' },
    cookie: kasirCookie,
  });
  const dRowPaid = await getOrderRow(orderD.code);
  check(
    'pesanan tunai boleh ditandai lunas oleh kasir',
    manualCash.status === 200 && dRowPaid.payment_status === 'paid',
    `${manualCash.status} ${manualCash.text}`
  );
  check('paid_at + closed_by terisi dari sesi kasir', Boolean(dRowPaid.paid_at && dRowPaid.closed_by), `${dRowPaid.paid_at}/${dRowPaid.closed_by}`);

  const switchPaid = await req('PATCH', `/api/orders/${orderA.id}/payment-method`, {
    body: { payment_method: 'cash' },
    cookie: kasirCookie,
  });
  check('pesanan online yang sudah lunas tidak dipindahkan lagi → 400 ALREADY_PAID', switchPaid.status === 400 && errorCodeOf(switchPaid) === 'ALREADY_PAID', `${switchPaid.status} ${switchPaid.text}`);

  section('G. Kunci dua arah: provider tidak membatalkan lunas');
  // Order D kini tunai + lunas, sementara baris `payments`-nya masih pending
  // (transaksi Snap yang tidak pernah selesai). Jalur provider tidak boleh
  // menyentuh pesanan semacam ini sama sekali.
  const refreshCash = await req('GET', '/api/payments/code/' + encodeURIComponent(orderD.code) + '/status');
  const refreshCashData = refreshCash.json && refreshCash.json.data ? refreshCash.json.data : {};
  check('pesanan tunai tidak ditanyakan ke provider (refreshed=false)', refreshCash.status === 200 && refreshCashData.refreshed === false, `${refreshCash.status} ${refreshCash.text}`);
  const dAfterRefresh = await getOrderRow(orderD.code);
  check('lunas catatan kasir bertahan setelah cek status', dAfterRefresh.payment_status === 'paid', dAfterRefresh.payment_status);

  const lateExpireA = await postWebhook({ ...basePayload, transaction_status: 'expire' });
  check('webhook expire terlambat pada order A → 200', lateExpireA.status === 200, `${lateExpireA.status} ${lateExpireA.text}`);
  const aAfterExpire = await getOrderRow(orderA.code);
  check('order A tetap paid setelah webhook expire', aAfterExpire.payment_status === 'paid', aAfterExpire.payment_status);

  // Keadaan berikut tidak bisa lagi dihasilkan lewat API (justru karena kunci
  // §F), jadi disusun lewat SQL: pesanan online sudah lunas padahal baris
  // `payments` masih pending. Diuji lewat webhook HTTP sungguhan.
  const orderE = await createQrisOrder('Pelanggan Kunci E');
  const snapE = await req('POST', '/api/payments/snap', { body: { order_code: orderE.code } });
  const payE = snapE.json && snapE.json.data ? snapE.json.data.payment : null;
  check('transaksi Snap E dibuat', snapE.status === 201 && Boolean(payE), `${snapE.status} ${snapE.text}`);
  await runSql("UPDATE orders SET payment_status = 'paid', paid_at = datetime('now', '+7 hours') WHERE id = ?", [orderE.id]);
  const totalE = String(Math.round(await getOrderTotal(orderE.code)));
  const expireE = await postWebhook({
    order_id: payE.reference,
    status_code: '200',
    gross_amount: totalE + '.00',
    transaction_status: 'expire',
    transaction_id: 'trx-late-expire-E',
    currency: 'IDR',
  });
  check('webhook expire pada pesanan lunas → 200', expireE.status === 200, `${expireE.status} ${expireE.text}`);
  const eAfterExpire = await getOrderRow(orderE.code);
  check('payment_status pesanan E tetap paid', eAfterExpire.payment_status === 'paid', eAfterExpire.payment_status);
  const ePayAfter = await Payment.findByOrder(orderE.id);
  check('baris payments tetap mencatat kenyataan provider (expired)', ePayAfter.status === 'expired', ePayAfter.status);

  // Pesanan yang sudah lunas tidak boleh diberi transaksi Snap baru lagi.
  const snapCountBefore = snapRequests.length;
  const snapOnPaid = await req('POST', '/api/payments/snap', { body: { order_code: orderE.code } });
  check(
    'POST snap pada pesanan lunas tidak membuat transaksi baru',
    snapRequests.length === snapCountBefore && snapOnPaid.status === 200,
    `${snapOnPaid.status} transaksiBaru=${snapRequests.length - snapCountBefore} ${snapOnPaid.text}`
  );

  console.log('');
  console.log(`PASS: ${passed}   FAIL: ${failed}`);
  if (failed) {
    console.log('Gagal pada:');
    failures.forEach((f) => console.log('  - ' + f));
  }

  await new Promise((r) => upstream.close(r));
  db.close(() => {
    for (const suffix of ['', '-wal', '-shm']) {
      const f = TEST_DB_PATH + suffix;
      if (fs.existsSync(f)) fs.unlinkSync(f);
    }
    console.log('Database uji dibersihkan.');
    process.exit(failed ? 1 : 0);
  });
})().catch((err) => {
  console.error('UJI GAGAL:', err);
  upstream.close();
  process.exit(1);
});
