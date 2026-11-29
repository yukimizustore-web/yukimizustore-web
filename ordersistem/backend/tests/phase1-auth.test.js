// Uji regresi Phase 1 — autentikasi, otorisasi role, shift per kasir,
// proteksi Socket.IO, dan regressi alur pelanggan.
//
// KESELAMATAN DATA: pengujian ini hanya boleh berjalan pada database uji
// yang bisa dibuang. Baris di bawah menolak eksekusi bila DB_FILE menunjuk
// ke mizu.db, dan file uji selalu dihapus saat selesai. Tidak ada pesanan,
// produk, pembayaran, atau riwayat shift nyata yang dibaca/diubah.
//
// Jalankan dari folder backend/:  node tests/phase1-auth.test.js

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const TEST_DB_NAME = 'phase1.test.db';
const DB_DIR = path.join(__dirname, '..', 'database');
const TEST_DB_PATH = path.join(DB_DIR, TEST_DB_NAME);

if (fs.existsSync(path.join(DB_DIR, 'mizu.db')) && TEST_DB_NAME === 'mizu.db') {
  console.error('DITOLAK: uji regresi tidak boleh memakai database produksi.');
  process.exit(1);
}

process.env.DB_FILE = './database/' + TEST_DB_NAME;
process.env.PORT = process.env.TEST_PORT || '5099';
process.env.NODE_ENV = 'test';
process.env.SESSION_TTL_HOURS = '1';
// Ambang percobaan login diturunkan supaya uji rate limit tidak berat.
process.env.LOGIN_MAX_ATTEMPTS = '3';
process.env.LOGIN_WINDOW_MS = String(5 * 60 * 1000);

const BASE = `http://127.0.0.1:${process.env.PORT}`;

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

function parseSetCookie(headerValue) {
  if (!headerValue) return null;
  const first = Array.isArray(headerValue) ? headerValue[0] : headerValue;
  const pair = String(first).split(';')[0];
  const eq = pair.indexOf('=');
  if (eq < 0) return null;
  return { name: pair.slice(0, eq).trim(), value: pair.slice(eq + 1).trim(), raw: first };
}

async function req(method, urlPath, { cookie, body, origin } = {}) {
  const headers = { Referer: BASE + '/kasir/index.html' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  if (origin) headers.Origin = origin;

  // Di mesin lambat, koneksi keep-alive bisa ditutup server saat tes menyela
  // untuk query DB. Itu bukan kegagalan aplikasi: ulangi sekali dengan koneksi
  // baru, lalu biarkan galat asli muncul bila memang server mati.
  const kirim = () =>
    fetch(BASE + urlPath, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  let res;
  try {
    res = await kirim();
  } catch (err) {
    if (err && err.cause && err.cause.code === 'ECONNRESET') {
      await new Promise((r) => setTimeout(r, 300));
      res = await kirim();
    } else {
      throw err;
    }
  }
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch (_) {
    json = null;
  }
  return { status: res.status, json, text, setCookie: res.headers.get('set-cookie') };
}

async function main() {
  for (const suffix of ['', '-wal', '-shm']) {
    const f = TEST_DB_PATH + suffix;
    if (fs.existsSync(f)) fs.rmSync(f);
  }
  console.log(`Database uji (dibuang saat selesai): ${TEST_DB_PATH}`);

  const db = require('../database/database');
  await db.ready;
  require('../server');
  await new Promise((r) => setTimeout(r, 500));

  const User = require('../models/user.model');
  const Session = require('../models/session.model');

  // ===== Fixture akun & data dasar =====
  const admin = await User.create({ name: 'Admin Uji', username: 'admin.uji', password: 'rahasia-uji-1', role: 'admin' });
  const cashierA = await User.create({ name: 'Kasir A', username: 'kasir.a', password: 'rahasia-uji-2', role: 'cashier' });
  const cashierB = await User.create({ name: 'Kasir B', username: 'kasir.b', password: 'rahasia-uji-3', role: 'cashier' });
  const cook = await User.create({ name: 'Dapur Uji', username: 'dapur.uji', password: 'rahasia-uji-4', role: 'kitchen' });
  const failUser = await User.create({ name: 'Gagal Uji', username: 'gagal.uji', password: 'rahasia-uji-6', role: 'cashier' });
  const dormant = await User.create({ name: 'Nonaktif', username: 'nonaktif.uji', password: 'rahasia-uji-5', role: 'cashier' });
  await User.setActive(dormant.id, 0);

  await new Promise((resolve, reject) => {
    db.run("INSERT INTO categories (name, description) VALUES ('Makanan', 'Fixture uji')", function (err) {
      if (err) return reject(err);
      db.run(
        'INSERT INTO products (category_id, name, description, price, stock, is_available) VALUES (?, ?, ?, 10000, 10, 1)',
        [this.lastID, 'Nasi Uji'],
        function (pErr) {
          if (pErr) return reject(pErr);
          db.run("INSERT INTO tables (table_number, status) VALUES ('01', 'available')", (tErr) => {
            if (tErr) return reject(tErr);
            resolve();
          });
        }
      );
    });
  });

  async function login(username, password) {
    const res = await req('POST', '/api/auth/login', { body: { username, password }, origin: BASE });
    const sc = parseSetCookie(res.setCookie);
    return { res, sc, cookie: sc ? `${sc.name}=${sc.value}` : null };
  }

  // =========================================================
  section('A. Autentikasi');
  // =========================================================

  const goodLogin = await login('admin.uji', 'rahasia-uji-1');
  check('login benar → 200', goodLogin.res.status === 200, `dapat ${goodLogin.res.status} ${goodLogin.res.text}`);
  const adminCookie = goodLogin.cookie;

  check('Set-Cookie memuat cookie sesi', Boolean(goodLogin.sc), 'tidak ada Set-Cookie');
  const cookieFlags = goodLogin.sc ? goodLogin.sc.raw : '';
  check('cookie HttpOnly', /HttpOnly/i.test(cookieFlags), cookieFlags);
  check('cookie SameSite=Strict', /SameSite=Strict/i.test(cookieFlags), cookieFlags);
  check('cookie punya Max-Age/Expires (TTL)', /Max-Age=|Expires=/i.test(cookieFlags), cookieFlags);

  const loginBody = JSON.stringify(goodLogin.res.json);
  check('body login tidak memuat password/hash', !/rahasia-uji|scrypt|password/i.test(loginBody), loginBody);
  check(
    'body login memuat username & role',
    Boolean(goodLogin.res.json && goodLogin.res.json.data.user.username === 'admin.uji' && goodLogin.res.json.data.user.role === 'admin'),
    loginBody
  );

  const meOk = await req('GET', '/api/auth/me', { cookie: adminCookie });
  const meData = (meOk.json && meOk.json.data) || {};
  check('GET /auth/me dengan cookie → 200 + identitas', meOk.status === 200 && meData.user && meData.user.role === 'admin', `dapat ${meOk.status} ${meOk.text}`);
  const meAnon = await req('GET', '/api/auth/me');
  check('GET /auth/me tanpa cookie → 401', meAnon.status === 401, `dapat ${meAnon.status}`);
  check('format error 401 memakai code UNAUTHORIZED', Boolean(meAnon.json && meAnon.json.error && meAnon.json.error.code === 'UNAUTHORIZED'), meAnon.text);

  const badPassword = await login('gagal.uji', 'password-salah');
  const unknownUser = await login('tidak.ada', 'apa-apa');
  const inactive = await login('nonaktif.uji', 'rahasia-uji-5');

  check('login password salah → 401', badPassword.res.status === 401, `dapat ${badPassword.res.status}`);
  check('login username tak dikenal → 401', unknownUser.res.status === 401, `dapat ${unknownUser.res.status}`);
  check('login akun nonaktif → 401', inactive.res.status === 401, `dapat ${inactive.res.status}`);
  check(
    'pesan gagal generik — tidak menyebut username atau password yang salah',
    Boolean(badPassword.res.json && badPassword.res.json.message === unknownUser.res.json.message && badPassword.res.json.message === inactive.res.json.message),
    JSON.stringify([badPassword.res.json && badPassword.res.json.message, unknownUser.res.json && unknownUser.res.json.message])
  );
  check('kode error INVALID_CREDENTIALS', Boolean(badPassword.res.json && badPassword.res.json.error.code === 'INVALID_CREDENTIALS'), badPassword.text);

  let limited = null;
  for (let i = 0; i < 3 && !limited; i += 1) {
    const attempt = await login('nonaktif.uji', 'salah-lagi');
    if (attempt.res.status === 429) limited = attempt.res;
  }
  check('percobaan login berlebih → 429 TOO_MANY_ATTEMPTS', Boolean(limited), 'tidak pernah kena 429');
  check('respons 429 tidak membocorkan rahasia', !limited || !/rahasia|token|scrypt/i.test(limited.text), limited && limited.text);

  const adminToken = goodLogin.sc.value;
  const rawTokenInDb = await new Promise((resolve) => {
    db.get('SELECT id FROM sessions WHERE token_hash = ?', [adminToken], (e, r) => resolve(r || null));
  });
  const storedHash = await new Promise((resolve) => {
    db.get('SELECT token_hash FROM sessions ORDER BY id DESC LIMIT 1', (e, r) => resolve(r ? r.token_hash : null));
  });
  check('token mentah TIDAK tersimpan di database', rawTokenInDb === null);
  check('yang tersimpan adalah hash SHA-256 (64 karakter hex)', Boolean(storedHash) && /^[0-9a-f]{64}$/.test(storedHash), storedHash);

  const bLogin = await login('kasir.b', 'rahasia-uji-3');
  const bCookie = bLogin.cookie;
  check('login kasir B → 200', bLogin.res.status === 200, bLogin.res.text);
  const outRes = await req('POST', '/api/auth/logout', { cookie: bCookie, origin: BASE });
  check('POST /auth/logout → 200', outRes.status === 200, `dapat ${outRes.status} ${outRes.text}`);
  check('logout membersihkan cookie (Max-Age=0)', /Max-Age=0/i.test(outRes.setCookie || ''), outRes.setCookie);
  const afterLogout = await req('GET', '/api/auth/me', { cookie: bCookie });
  check('sesi yang dicabut ditolak → 401', afterLogout.status === 401, `dapat ${afterLogout.status}`);
  const doubleLogout = await req('POST', '/api/auth/logout', { cookie: bCookie, origin: BASE });
  check('logout kedua idempoten (tidak error 500)', doubleLogout.status < 500, `dapat ${doubleLogout.status}`);

  // =========================================================
  section('B. Otorisasi per role');
  // =========================================================

  const anonList = await req('GET', '/api/orders');
  check('tanpa sesi: GET /api/orders → 401', anonList.status === 401, `dapat ${anonList.status}`);
  const anonTables = await req('GET', '/api/tables');
  check('tanpa sesi: GET /api/tables → 401', anonTables.status === 401, `dapat ${anonTables.status}`);
  const anonShift = await req('GET', '/api/shifts/active');
  check('tanpa sesi: GET /api/shifts/active → 401', anonShift.status === 401, `dapat ${anonShift.status}`);
  const anonProduct = await req('POST', '/api/products', { body: { name: 'X', price: 1 }, origin: BASE });
  check('tanpa sesi: POST /api/products → 401', anonProduct.status === 401, `dapat ${anonProduct.status}`);
  const anonHistory = await req('GET', '/api/orders/history');
  check('tanpa sesi: GET /api/orders/history → 401', anonHistory.status === 401, `dapat ${anonHistory.status}`);

  const cookSession = await login('dapur.uji', 'rahasia-uji-4');
  check('login role kitchen → 200', cookSession.res.status === 200, cookSession.res.text);
  const cookCookie = cookSession.cookie;

  const cookKitchen = await req('GET', '/api/orders/kitchen', { cookie: cookCookie });
  check('kitchen: GET /api/orders/kitchen → 200', cookKitchen.status === 200, `dapat ${cookKitchen.status}`);
  const cookDashboard = await req('GET', '/api/orders', { cookie: cookCookie });
  check('kitchen: GET /api/orders → 403 (bukan hak dapur)', cookDashboard.status === 403, `dapat ${cookDashboard.status}`);
  const cookShift = await req('POST', '/api/shifts/start', { body: {}, cookie: cookCookie, origin: BASE });
  check('kitchen: POST /api/shifts/start → 403', cookShift.status === 403, `dapat ${cookShift.status}`);
  const cookPayment = await req('PATCH', '/api/orders/1/payment', { body: { payment_status: 'paid' }, cookie: cookCookie, origin: BASE });
  check('kitchen: PATCH pembayaran → 403', cookPayment.status === 403, `dapat ${cookPayment.status}`);
  const cookProduct = await req('POST', '/api/products', { body: { name: 'Produk Dapur', price: 5000 }, cookie: cookCookie, origin: BASE });
  check('kitchen: POST /api/products → 403', cookProduct.status === 403, `dapat ${cookProduct.status}`);
  const cookSettings = await req('PATCH', '/api/settings', { body: { restaurant_name: 'Mizu Dapur' }, cookie: cookCookie, origin: BASE });
  check('kitchen: PATCH /api/settings → 403', cookSettings.status === 403, `dapat ${cookSettings.status}`);

  const cashierSession = await login('kasir.a', 'rahasia-uji-2');
  check('login role cashier → 200', cashierSession.res.status === 200, cashierSession.res.text);
  const cashierCookie = cashierSession.cookie;
  const cashierOrders = await req('GET', '/api/orders', { cookie: cashierCookie });
  check('cashier: GET /api/orders → 200', cashierOrders.status === 200, `dapat ${cashierOrders.status}`);
  const cashierCategories = await req('POST', '/api/categories', { body: { name: 'Kategori Kasir' }, cookie: cashierCookie, origin: BASE });
  check('cashier: POST /api/categories → 403 (khusus admin)', cashierCategories.status === 403, `dapat ${cashierCategories.status}`);

  // Produk & meja: kasir hanya boleh melihat; admin pemegang perubahan.
  const fixtureProduct = await new Promise((resolve) => {
    db.get("SELECT id FROM products WHERE name = 'Nasi Uji'", (e, r) => resolve(r || null));
  });
  const fixtureTable = await new Promise((resolve) => {
    db.get("SELECT id FROM tables WHERE table_number = '01'", (e, r) => resolve(r || null));
  });
  const fixtureCategory = await new Promise((resolve) => {
    db.get('SELECT id FROM categories ORDER BY id LIMIT 1', (e, r) => resolve(r || null));
  });
  const pid = fixtureProduct ? fixtureProduct.id : 1;
  const tid = fixtureTable ? fixtureTable.id : 1;
  const cid = fixtureCategory ? fixtureCategory.id : 1;

  const cashierListProducts = await req('GET', '/api/products', { cookie: cashierCookie });
  check('cashier: GET /api/products → 200 (boleh melihat menu)', cashierListProducts.status === 200, `dapat ${cashierListProducts.status}`);
  const cashierListTables = await req('GET', '/api/tables', { cookie: cashierCookie });
  check('cashier: GET /api/tables → 200 (boleh melihat meja)', cashierListTables.status === 200, `dapat ${cashierListTables.status}`);

  const cashierProductCreate = await req('POST', '/api/products', { body: { category_id: 1, name: 'Produk Kasir', price: 5000 }, cookie: cashierCookie, origin: BASE });
  check('cashier: POST /api/products → 403 (khusus admin)', cashierProductCreate.status === 403, `dapat ${cashierProductCreate.status}`);
  const cashierProductUpdate = await req('PUT', `/api/products/${pid}`, { body: { name: 'Nasi Uji X' }, cookie: cashierCookie, origin: BASE });
  check('cashier: PUT /api/products/:id → 403 (khusus admin)', cashierProductUpdate.status === 403, `dapat ${cashierProductUpdate.status}`);
  const cashierAvailability = await req('PATCH', `/api/products/${pid}/availability`, { body: { is_available: false }, cookie: cashierCookie, origin: BASE });
  check('cashier: PATCH ketersediaan produk → 403 (khusus admin)', cashierAvailability.status === 403, `dapat ${cashierAvailability.status}`);

  const cashierTableCreate = await req('POST', '/api/tables', { body: { table_number: '99' }, cookie: cashierCookie, origin: BASE });
  check('cashier: POST /api/tables → 403 (khusus admin)', cashierTableCreate.status === 403, `dapat ${cashierTableCreate.status}`);
  const cashierTableStatus = await req('PATCH', `/api/tables/${tid}/status`, { body: { status: 'cleaning' }, cookie: cashierCookie, origin: BASE });
  check('cashier: PATCH status meja → 403 (khusus admin)', cashierTableStatus.status === 403, `dapat ${cashierTableStatus.status}`);
  const cashierTableUpdate = await req('PUT', `/api/tables/${tid}`, { body: { table_number: '02' }, cookie: cashierCookie, origin: BASE });
  check('cashier: PUT /api/tables/:id → 403 (khusus admin)', cashierTableUpdate.status === 403, `dapat ${cashierTableUpdate.status}`);
  const cashierTableDelete = await req('DELETE', `/api/tables/${tid}`, { cookie: cashierCookie, origin: BASE });
  check('cashier: DELETE /api/tables/:id → 403 (khusus admin)', cashierTableDelete.status === 403, `dapat ${cashierTableDelete.status}`);

  const adminProductCreate = await req('POST', '/api/products', { body: { category_id: cid, name: 'Produk Admin', price: 7000 }, cookie: adminCookie, origin: BASE });
  check('admin: POST /api/products → 201 (tetap boleh)', adminProductCreate.status === 201, `dapat ${adminProductCreate.status}`);
  const adminTableStatus = await req('PATCH', `/api/tables/${tid}/status`, { body: { status: 'cleaning' }, cookie: adminCookie, origin: BASE });
  check('admin: PATCH status meja → 200 (tetap boleh)', adminTableStatus.status === 200, `dapat ${adminTableStatus.status}`);
  await req('PATCH', `/api/tables/${tid}/status`, { body: { status: 'available' }, cookie: adminCookie, origin: BASE });

  // Pengaturan hanya untuk admin: kasir tidak boleh melihat maupun mengubah.
  const cashierSettings = await req('GET', '/api/settings', { cookie: cashierCookie });
  check('cashier: GET /api/settings → 403 (khusus admin)', cashierSettings.status === 403, `dapat ${cashierSettings.status}`);
  const cashierSettingsUpdate = await req('PATCH', '/api/settings', { body: { restaurant_name: 'Mizu Kasir' }, cookie: cashierCookie, origin: BASE });
  check('cashier: PATCH /api/settings → 403 (khusus admin)', cashierSettingsUpdate.status === 403, `dapat ${cashierSettingsUpdate.status}`);
  const adminSettings = await req('GET', '/api/settings', { cookie: adminCookie });
  check('admin: GET /api/settings → 200 (tetap boleh)', adminSettings.status === 200, `dapat ${adminSettings.status}`);

  // Area Dapur dipisah dari area Kasir: kasir tidak membaca papan dapur,
  // tetapi tetap bisa menggeser status order lewat izin orders.status.
  const cashierKitchen = await req('GET', '/api/orders/kitchen', { cookie: cashierCookie });
  check('cashier: GET /api/orders/kitchen → 403 (papan dapur khusus role dapur)', cashierKitchen.status === 403, `dapat ${cashierKitchen.status}`);
  const adminKitchen = await req('GET', '/api/orders/kitchen', { cookie: adminCookie });
  check('admin: GET /api/orders/kitchen → 200', adminKitchen.status === 200, `dapat ${adminKitchen.status}`);
  const kitchenOrders = await req('GET', '/api/orders', { cookie: cookCookie });
  check('kitchen: tetap tidak bisa daftar order kasir → 403', kitchenOrders.status === 403, `dapat ${kitchenOrders.status}`);

  // =========================================================
  section('C. Shift per kasir');
  // =========================================================

  const b2 = await login('kasir.b', 'rahasia-uji-3');
  const b2Cookie = b2.cookie;

  const startA = await req('POST', '/api/shifts/start', { body: { cashier_name: 'PENYUSUP' }, cookie: cashierCookie, origin: BASE });
  check('kasir A buka shift → 201', startA.status === 201, `dapat ${startA.status} ${startA.text}`);
  check(
    'pemilik shift diambil dari sesi, bukan dari body',
    Boolean(startA.json && startA.json.data && startA.json.data.cashier_name === 'Kasir A'),
    JSON.stringify(startA.json && startA.json.data)
  );
  check('shift menyimpan user_id milik A', Boolean(startA.json && startA.json.data && startA.json.data.user_id === cashierA.id), JSON.stringify(startA.json && startA.json.data && startA.json.data.user_id));

  const startAgain = await req('POST', '/api/shifts/start', { body: {}, cookie: cashierCookie, origin: BASE });
  check(
    'kasir A tidak bisa membuka shift kedua',
    startAgain.status >= 400 && /masih memiliki shift aktif/i.test((startAgain.json && startAgain.json.message) || ''),
    `dapat ${startAgain.status} ${startAgain.text}`
  );

  const startB = await req('POST', '/api/shifts/start', { body: {}, cookie: b2Cookie, origin: BASE });
  check('kasir B boleh punya shift aktif bersamaan', startB.status === 201, `dapat ${startB.status} ${startB.text}`);

  const activeA = await req('GET', '/api/shifts/active', { cookie: cashierCookie });
  const dataA = (activeA.json && activeA.json.data) || {};
  check('A hanya melihat shift miliknya', Boolean(dataA.active) && dataA.active.user_id === cashierA.id, JSON.stringify(dataA));
  const activeB = await req('GET', '/api/shifts/active', { cookie: b2Cookie });
  const dataB = (activeB.json && activeB.json.data) || {};
  check('B melihat shift miliknya sendiri', Boolean(dataB.active) && dataB.active.user_id === cashierB.id, JSON.stringify(dataB));

  const closeB = await req('POST', '/api/shifts/close', { body: { force: true }, cookie: b2Cookie, origin: BASE });
  check('B menutup shift B → 200', closeB.status === 200, `dapat ${closeB.status} ${closeB.text}`);
  const stillActiveA = await req('GET', '/api/shifts/active', { cookie: cashierCookie });
  const dataStill = (stillActiveA.json && stillActiveA.json.data) || {};
  check('shift A tidak ikut tertutup saat B menutup miliknya', Boolean(dataStill.active) && dataStill.active.id === startA.json.data.id, JSON.stringify(dataStill));

  const closeSteal = await req('POST', '/api/shifts/close', { body: { force: true, id: startA.json.data.id }, cookie: b2Cookie, origin: BASE });
  check('B tidak bisa menutup shift A lewat id di body', closeSteal.status !== 200, `dapat ${closeSteal.status} ${closeSteal.text}`);

  const histA = await req('GET', '/api/shifts/history', { cookie: cashierCookie });
  const rowsA = Array.isArray(histA.json.data) ? histA.json.data : [];
  check('riwayat shift A hanya berisi shift A', rowsA.length > 0 && rowsA.every((s) => s.user_id === cashierA.id), JSON.stringify(rowsA.map((s) => s.user_id)));

  const histAdmin = await req('GET', '/api/shifts/history', { cookie: adminCookie });
  const rowsAdmin = Array.isArray(histAdmin.json.data) ? histAdmin.json.data : [];
  check('admin melihat riwayat lintas kasir', rowsAdmin.some((s) => s.user_id === cashierB.id), `baris=${rowsAdmin.length}`);

  const closeA = await req('POST', '/api/shifts/close', { body: { force: true }, cookie: cashierCookie, origin: BASE });
  check('A menutup shift A → 200', closeA.status === 200, `dapat ${closeA.status} ${closeA.text}`);

  const noShift = await req('GET', '/api/shifts/active', { cookie: cashierCookie });
  check('setelah ditutup, /shifts/active aktif = false', Boolean(noShift.json) && noShift.json.data && !noShift.json.data.active, JSON.stringify(noShift.json && noShift.json.data));

  // =========================================================
  section('D. Alur pelanggan tetap publik');
  // =========================================================

  const health = await req('GET', '/api/health');
  check('GET /api/health → 200 tanpa sesi', health.status === 200, `dapat ${health.status}`);
  const listProducts = await req('GET', '/api/products');
  check('GET /api/products → 200 tanpa sesi', listProducts.status === 200, `dapat ${listProducts.status}`);
  const listCategories = await req('GET', '/api/categories');
  check('GET /api/categories → 200 tanpa sesi', listCategories.status === 200, `dapat ${listCategories.status}`);

  const created = await req('POST', '/api/orders', {
    body: {
      customer_name: 'Pelanggan Uji',
      customer_phone: '081200000000',
      order_type: 'dine_in',
      table_number: '01',
      payment_method: 'cash',
      items: [{ product_id: 1, quantity: 1 }],
    },
    origin: BASE,
  });
  check('POST /api/orders (checkout publik) → 201', created.status === 201, `dapat ${created.status} ${created.text}`);
  const orderData = created.json && created.json.data ? created.json.data : {};
  const orderCode = orderData.order_code;
  const orderId = orderData.order_id || orderData.id;
  check('order dibuat tanpa sesi dan dapat dilacak', Boolean(orderCode && orderId), JSON.stringify(orderData));

  const tracked = await req('GET', '/api/orders/code/' + encodeURIComponent(orderCode));
  check('GET /api/orders/code/:code → 200 tanpa sesi', tracked.status === 200, `dapat ${tracked.status}`);
  const payConfig = await req('GET', '/api/payments/config');
  check('GET /api/payments/config → 200 tanpa sesi', payConfig.status === 200, `dapat ${payConfig.status}`);
  // Order QRIS publik: endpoint pembayaran harus tetap terbuka tanpa sesi.
  const qrisOrder = await req('POST', '/api/orders', {
    body: {
      customer_name: 'Pelanggan QRIS',
      customer_phone: '081200000001',
      order_type: 'takeaway',
      payment_method: 'qris',
      items: [{ product_id: 1, quantity: 1 }],
    },
    origin: BASE,
  });
  check('POST /api/orders (metode QRIS) → 201', qrisOrder.status === 201, `dapat ${qrisOrder.status} ${qrisOrder.text}`);
  const qrisOrderData = qrisOrder.json && qrisOrder.json.data ? qrisOrder.json.data : {};
  const qrisCode = qrisOrderData.order_code;
  const qrisOrderId = qrisOrderData.order_id || qrisOrderData.id;
  const qris = await req('POST', '/api/payments/qris', { body: { order_code: qrisCode }, origin: BASE });
  check('POST /api/payments/qris tetap bisa diakses alur customer', qris.status < 400, `dapat ${qris.status} ${qris.text}`);
  const qrisStatus = await req('GET', `/api/payments/order/${qrisOrderId}`);
  check('GET /api/payments/order/:id terbuka untuk pelanggan', qrisStatus.status === 200, `dapat ${qrisStatus.status} ${qrisStatus.text}`);

  const badTable = await req('POST', '/api/orders', {
    body: {
      customer_name: 'Pelanggan Uji',
      customer_phone: '081200000000',
      order_type: 'dine_in',
      table_number: '99',
      payment_method: 'cash',
      items: [{ product_id: 1, quantity: 1 }],
    },
    origin: BASE,
  });
  check(
    'backend tetap memvalidasi nomor meja (99 → INVALID_TABLE)',
    badTable.status >= 400 && Boolean(badTable.json && badTable.json.error) && badTable.json.error.code === 'INVALID_TABLE',
    `dapat ${badTable.status} ${badTable.text}`
  );

  const foreignOrigin = await req('POST', '/api/orders', {
    body: { customer_name: 'X', customer_phone: '081200000000', order_type: 'takeaway', payment_method: 'cash', items: [{ product_id: 1, quantity: 1 }] },
    origin: 'http://malang.example',
  });
  check(
    'Origin asing pada mutasi → 403 ORIGIN_MISMATCH',
    foreignOrigin.status === 403 && Boolean(foreignOrigin.json.error) && foreignOrigin.json.error.code === 'ORIGIN_MISMATCH',
    `dapat ${foreignOrigin.status} ${foreignOrigin.text}`
  );

  const forged = await req('POST', '/api/orders', {
    body: {
      customer_name: 'Pelanggan Uji',
      customer_phone: '081200000000',
      order_type: 'takeaway',
      payment_method: 'cash',
      items: [{ product_id: 1, quantity: 1 }],
      cashier_name: 'Kasir A',
      role: 'admin',
      user_id: 1,
    },
    origin: BASE,
  });
  check('field identitas kiriman klien diabaikan (checkout tetap jalan)', forged.status === 201, `dapat ${forged.status} ${forged.text}`);

  // =========================================================
  section('E. Status pesanan & batasan role dapur');
  // =========================================================

  const confirm = await req('PATCH', `/api/orders/${orderId}/status`, { body: { status: 'confirmed' }, cookie: cashierCookie, origin: BASE });
  check('cashier: pending → confirmed → 200', confirm.status === 200, `dapat ${confirm.status} ${confirm.text}`);
  const preparing = await req('PATCH', `/api/orders/${orderId}/status`, { body: { status: 'preparing' }, cookie: cookCookie, origin: BASE });
  check('kitchen: confirmed → preparing → 200', preparing.status === 200, `dapat ${preparing.status} ${preparing.text}`);
  const ready = await req('PATCH', `/api/orders/${orderId}/status`, { body: { status: 'ready' }, cookie: cookCookie, origin: BASE });
  check('kitchen: preparing → ready → 200', ready.status === 200, `dapat ${ready.status} ${ready.text}`);
  const completeByCook = await req('PATCH', `/api/orders/${orderId}/status`, { body: { status: 'completed' }, cookie: cookCookie, origin: BASE });
  check('kitchen: ready → completed DITOLAK (403)', completeByCook.status === 403, `dapat ${completeByCook.status} ${completeByCook.text}`);
  const forgedId = forged.json && forged.json.data ? (forged.json.data.order_id || forged.json.data.id) : null;
  check('pesanan kedua (pending) terbentuk untuk uji wewenang batal', Boolean(forgedId), `dapat ${forged.status} ${forged.text}`);
  const cancelByCook = await req('PATCH', `/api/orders/${forgedId}/status`, { body: { status: 'cancelled' }, cookie: cookCookie, origin: BASE });
  check(
    'kitchen: tidak bisa membatalkan pesanan yang masih bisa dibatalkan (403, bukan 400)',
    cancelByCook.status === 403 && Boolean(cancelByCook.json.error) && cancelByCook.json.error.code === 'FORBIDDEN',
    `dapat ${cancelByCook.status} ${cancelByCook.text}`
  );
  const cancelByCashier = await req('PATCH', `/api/orders/${forgedId}/status`, { body: { status: 'cancelled' }, cookie: cashierCookie, origin: BASE });
  check('cashier: tetap boleh membatalkan pesanan pending', cancelByCashier.status === 200, `dapat ${cancelByCashier.status} ${cancelByCashier.text}`);
  const complete = await req('PATCH', `/api/orders/${orderId}/status`, { body: { status: 'completed' }, cookie: cashierCookie, origin: BASE });
  check('cashier: ready → completed → 200', complete.status === 200, `dapat ${complete.status} ${complete.text}`);
  const paid = await req('PATCH', `/api/orders/${orderId}/payment`, { body: { payment_status: 'paid' }, cookie: cashierCookie, origin: BASE });
  check('cashier: tandai lunas → 200', paid.status === 200, `dapat ${paid.status} ${paid.text}`);
  const illegal = await req('PATCH', `/api/orders/${orderId}/status`, { body: { status: 'completed' }, cookie: cashierCookie, origin: BASE });
  check('transisi ilegal dari status final ditolak', illegal.status === 400 && Boolean(illegal.json.error) && illegal.json.error.code === 'INVALID_TRANSITION', `dapat ${illegal.status} ${illegal.text}`);

  // =========================================================
  section('F. Audit log memakai identitas sesi');
  // =========================================================

  const auditRows = await new Promise((resolve) => {
    db.all('SELECT action, actor, meta FROM audit_logs ORDER BY id DESC LIMIT 40', (e, r) => resolve(r || []));
  });
  const loginAudits = auditRows.filter((r) => r.action === 'auth.login');
  check('audit auth.login tercatat', loginAudits.length > 0, JSON.stringify(auditRows.slice(0, 6).map((r) => r.action)));
  check(
    'actor audit = nama akun sesi (bukan label tetap "kasir")',
    loginAudits.some((r) => r.actor === 'Admin Uji') && loginAudits.some((r) => r.actor === 'Dapur Uji'),
    loginAudits.map((r) => r.actor).join(', ')
  );
  check(
    'actor sesi tidak pernah memakai nilai hardcoded "kasir"',
    loginAudits.every((r) => r.actor !== 'kasir'),
    loginAudits.map((r) => r.actor).join(', ')
  );
  check(
    'audit perubahan status memakai nama kasir',
    auditRows.some((r) => /order\./.test(r.action) && r.actor === 'Kasir A'),
    auditRows.slice(0, 12).map((r) => `${r.action}:${r.actor}`).join(', ')
  );
  check(
    'audit tidak memuat password/token/secret',
    !auditRows.some((r) => /rahasia-uji|[0-9a-f]{32,}/.test(`${r.actor || ''} ${r.meta || ''}`))
  );

  // =========================================================
  section('G. Lapisan validasi sesi untuk Socket.IO');
  // =========================================================

  const { userFromCookieHeader } = require('../middleware/auth');
  check('tanpa cookie → tidak ada pengguna', (await userFromCookieHeader(undefined)) == null);
  check('cookie token palsu → ditolak', (await userFromCookieHeader('mizu_sid=' + 'A'.repeat(64))) == null);
  const cookFromHeader = await userFromCookieHeader(cookCookie);
  check('cookie sesi dapur dikenali dengan role kitchen', Boolean(cookFromHeader) && cookFromHeader.role === 'kitchen', JSON.stringify(cookFromHeader));

  const expiredToken = Session.newToken();
  await new Promise((resolve, reject) => {
    db.run(
      'INSERT INTO sessions (token_hash, user_id, role, created_at, expires_at) VALUES (?, ?, ?, datetime("now", "+7 hours"), datetime("now", "+7 hours", "-1 hour"))',
      [crypto.createHash('sha256').update(expiredToken).digest('hex'), cook.id, 'kitchen'],
      (err) => (err ? reject(err) : resolve())
    );
  });
  check('sesi kedaluwarsa → ditolak', (await userFromCookieHeader('mizu_sid=' + expiredToken)) == null);

  // ===== Klien Socket.IO sungguhan (room & broadcast) =====
  const { io: ioClient } = require('socket.io-client');

  function openSocket(cookie) {
    const sock = ioClient(BASE, {
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
      timeout: 5000,
      extraHeaders: cookie ? { Cookie: cookie } : undefined,
    });
    return sock;
  }

  async function connected(sock) {
    await new Promise((resolve) => {
      const timer = setTimeout(resolve, 4000);
      sock.once('connect', () => {
        clearTimeout(timer);
        resolve();
      });
    });
  }

  function ask(sock, event, payload, timeoutMs = 4000) {
    return new Promise((resolve) => {
      let done = false;
      const finish = (v) => {
        if (done) return;
        done = true;
        resolve(v);
      };
      const timer = setTimeout(() => finish({ __timeout: true }), timeoutMs);
      sock.emit(event, payload, (res) => {
        clearTimeout(timer);
        finish(res || {});
      });
    });
  }

  function listen(sock, event, timeoutMs = 5000) {
    return new Promise((resolve) => {
      let done = false;
      const finish = (v) => {
        if (done) return;
        done = true;
        resolve(v);
      };
      const timer = setTimeout(() => finish(null), timeoutMs);
      sock.once(event, (data) => {
        clearTimeout(timer);
        finish(data || {});
      });
    });
  }

  const anonSock = openSocket(null);
  await connected(anonSock);
  const anonWatch = await ask(anonSock, 'kasir:watch', {});
  check(
    'socket: klien anonim kirim kasir:watch → UNAUTHORIZED (tanpa room kasir)',
    anonWatch.ok === false && anonWatch.reason === 'UNAUTHORIZED',
    JSON.stringify(anonWatch)
  );
  const forgedWatch = await ask(anonSock, 'kasir:watch', { role: 'admin', user_id: 1 });
  check(
    'socket: role/user_id kiriman klien tidak dipercaya',
    forgedWatch.ok === false && forgedWatch.reason === 'UNAUTHORIZED',
    JSON.stringify(forgedWatch)
  );
  const badCookieSock = openSocket('mizu_sid=' + 'B'.repeat(64));
  await connected(badCookieSock);
  const badWatch = await ask(badCookieSock, 'kasir:watch', {});
  check('socket: token tak dikenal → ditolak', badWatch.ok === false && badWatch.reason === 'UNAUTHORIZED', JSON.stringify(badWatch));

  const cookSock = openSocket(cookCookie);
  await connected(cookSock);
  const cookWatch = await ask(cookSock, 'kasir:watch', {});
  check('socket: dapur ber-sesi masuk room internal (role kitchen)', cookWatch.ok === true && cookWatch.role === 'kitchen', JSON.stringify(cookWatch));

  // Kasir tetap boleh menerima broadcast internal walau papan dapur dipisah.
  const kasirSock = openSocket(cashierCookie);
  await connected(kasirSock);
  const kasirWatch = await ask(kasirSock, 'kasir:watch', {});
  check('socket: kasir ber-sesi tetap masuk room internal (notifikasi order baru utuh)', kasirWatch.ok === true, JSON.stringify(kasirWatch));

  // Order baru dari checkout publik harus langsung sampai ke dapur ber-sesi.
  const createdEvt = listen(cookSock, 'order:created', 6000);
  const createdEvtKasir = listen(kasirSock, 'order:created', 6000);
  const orderForSocket = await req('POST', '/api/orders', {
    body: {
      customer_name: 'Pelanggan Socket',
      customer_phone: '081200000002',
      order_type: 'takeaway',
      payment_method: 'cash',
      items: [{ product_id: 1, quantity: 1 }],
    },
    origin: BASE,
  });
  const socketOrder = orderForSocket.json && orderForSocket.json.data ? orderForSocket.json.data : {};
  const gotCreated = await createdEvt;
  const gotCreatedKasir = await createdEvtKasir;
  check(
    'socket: dapur menerima order:created tanpa refresh',
    Boolean(gotCreated) && gotCreated.order_code === socketOrder.order_code,
    JSON.stringify(gotCreated)
  );
  check(
    'socket: kasir menerima order:created (dashboard tetap realtime)',
    Boolean(gotCreatedKasir) && gotCreatedKasir.order_code === socketOrder.order_code,
    JSON.stringify(gotCreatedKasir)
  );

  // Room order publik tetap berfungsi tanpa login.
  const custSock = openSocket(null);
  await connected(custSock);
  const noCode = await ask(custSock, 'order:watch', { code: '' });
  check('socket publik: tanpa kode order → NO_CODE', noCode.ok === false && noCode.reason === 'NO_CODE', JSON.stringify(noCode));
  const wrongCode = await ask(custSock, 'order:watch', { code: 'MZ-TIDAK-ADA' });
  check('socket publik: kode order tak dikenal → NOT_FOUND', wrongCode.ok === false && wrongCode.reason === 'NOT_FOUND', JSON.stringify(wrongCode));
  const watchPub = await ask(custSock, 'order:watch', { code: socketOrder.order_code });
  check('socket publik: kode order valid → bergabung', watchPub.ok === true, JSON.stringify(watchPub));

  const statusEvtCust = listen(custSock, 'order:status-updated', 6000);
  const statusEvtCook = listen(cookSock, 'order:status-updated', 6000);
  await req('PATCH', `/api/orders/${socketOrder.order_id || socketOrder.id}/status`, {
    body: { status: 'confirmed' },
    cookie: cashierCookie,
    origin: BASE,
  });
  const [custEvt, cookEvt] = await Promise.all([statusEvtCust, statusEvtCook]);
  check('socket publik menerima order:status-updated', Boolean(custEvt) && custEvt.status === 'confirmed', JSON.stringify(custEvt));
  check('room internal menerima order:status-updated', Boolean(cookEvt) && cookEvt.status === 'confirmed', JSON.stringify(cookEvt));

  // Sesi yang di-revoke (logout) tidak boleh diterima pada handshake baru.
  await Session.revokeAllForUser(cook.id);
  const revokedSock = openSocket(cookCookie);
  await connected(revokedSock);
  const revokedWatch = await ask(revokedSock, 'kasir:watch', {}, 3000);
  check('socket: sesi yang sudah logout ditolak ulang', revokedWatch.ok === false && revokedWatch.reason === 'UNAUTHORIZED', JSON.stringify(revokedWatch));

  [anonSock, badCookieSock, cookSock, kasirSock, custSock, revokedSock].forEach((s) => {
    try {
      s.close();
    } catch (_) {
      /* abaikan */
    }
  });

  // =========================================================
  section('H. Bersihkan daftar aktif — pesanan final pindah ke Riwayat');
  // =========================================================
  // Catatan penting: aksi ini TIDAK menghapus baris orders/order_items/payments.
  // Uji di bawah memastikan pesanan hilang dari daftar aktif dashboard tetapi
  // tetap utuh di Riwayat, pelacakan publik, dan database.

  // Pesanan final tambahan agar pembersihan oleh Dapur punya sasaran tanpa
  // mengganggu pemeriksaan pembersihan oleh kasir di bawah.
  const extraFinal = await req('POST', '/api/orders', {
    body: {
      customer_name: 'Pelanggan Dapur',
      customer_phone: '081200000001',
      order_type: 'takeaway',
      payment_method: 'cash',
      items: [{ product_id: 1, quantity: 1 }],
    },
    origin: BASE,
  });
  const extraFinalId = extraFinal.json && extraFinal.json.data ? (extraFinal.json.data.order_id || extraFinal.json.data.id) : null;
  const cancelExtra = await req('PATCH', `/api/orders/${extraFinalId}/status`, { body: { status: 'cancelled' }, cookie: cashierCookie, origin: BASE });
  check(
    'fixture: pesanan final tambahan terbentuk',
    Boolean(extraFinalId) && cancelExtra.status === 200,
    `dapat ${cancelExtra.status} ${cancelExtra.text}`
  );

  const noAuthClear = await req('POST', '/api/orders/clear-finished', { body: {}, origin: BASE });
  check('tanpa sesi: POST /api/orders/clear-finished → 401', noAuthClear.status === 401, `dapat ${noAuthClear.status}`);

  const noAuthFinal = await req('GET', '/api/orders/kitchen/final');
  check('tanpa sesi: GET /api/orders/kitchen/final → 401', noAuthFinal.status === 401, `dapat ${noAuthFinal.status}`);

  // Sesi dapur sengaja dibuat ulang (cookie cook sudah dicabut di bagian G).
  const cookRelogin = await login('dapur.uji', 'rahasia-uji-4');

  const cashierFinal = await req('GET', '/api/orders/kitchen/final', { cookie: cashierCookie });
  check(
    'cashier: GET /api/orders/kitchen/final → 403 (bukan area dapur)',
    cashierFinal.status === 403,
    `dapat ${cashierFinal.status} ${cashierFinal.text}`
  );

  const cookFinal = await req('GET', '/api/orders/kitchen/final', { cookie: cookRelogin.cookie });
  const cookFinalRows = cookFinal.json && cookFinal.json.data ? cookFinal.json.data.orders : [];
  check(
    'kitchen: GET /api/orders/kitchen/final → 200 dengan daftar & total',
    cookFinal.status === 200 && Array.isArray(cookFinalRows) && cookFinal.json.data.total >= 2,
    `dapat ${cookFinal.status} ${cookFinal.text}`
  );
  check(
    'daftar final dapur memuat pesanan completed dan cancelled',
    cookFinalRows.some((o) => o.id === orderId) && cookFinalRows.some((o) => o.id === extraFinalId),
    `id=${cookFinalRows.map((o) => o.id).join(',')}`
  );

  const kitchenClear = await req('PATCH', `/api/orders/${extraFinalId}/clear`, { cookie: cookRelogin.cookie, origin: BASE });
  check(
    'kitchen: boleh mengeluarkan pesanan final (izin kitchen.clear) → 200',
    kitchenClear.status === 200 && Boolean(kitchenClear.json.data) && kitchenClear.json.data.cleared === true,
    `dapat ${kitchenClear.status} ${kitchenClear.text}`
  );

  const cookFinalAfter = await req('GET', '/api/orders/kitchen/final', { cookie: cookRelogin.cookie });
  const rowsAfterKitchen = cookFinalAfter.json && cookFinalAfter.json.data ? cookFinalAfter.json.data.orders : [];
  check(
    'pesanan final yang dikeluarkan dapur hilang dari daftar dapur',
    !rowsAfterKitchen.some((o) => o.id === extraFinalId),
    `id=${rowsAfterKitchen.map((o) => o.id).join(',')}`
  );
  check(
    'pesanan final lain tetap tampil di daftar dapur',
    rowsAfterKitchen.some((o) => o.id === orderId),
    `id=${rowsAfterKitchen.map((o) => o.id).join(',')}`
  );

  const extraItems = await new Promise((resolve) => {
    db.get('SELECT COUNT(*) AS n FROM order_items WHERE order_id = ?', [extraFinalId], (e, r) => resolve(r ? r.n : -1));
  });
  check('pembersihan oleh dapur tidak menghapus item pesanan', extraItems > 0, `jumlah item=${extraItems}`);

  const cookHistory = await req('GET', '/api/orders/history?page_size=5', { cookie: cookRelogin.cookie });
  check(
    'izin kitchen.clear tidak membuka Riwayat kasir (403)',
    cookHistory.status === 403,
    `dapat ${cookHistory.status} ${cookHistory.text}`
  );

  const clearActive = await req('PATCH', `/api/orders/${socketOrder.order_id || socketOrder.id}/clear`, { cookie: cashierCookie, origin: BASE });
  check(
    'pesanan belum final (confirmed) → 400 ORDER_NOT_FINAL',
    clearActive.status === 400 && Boolean(clearActive.json.error) && clearActive.json.error.code === 'ORDER_NOT_FINAL',
    `dapat ${clearActive.status} ${clearActive.text}`
  );

  const clearOne = await req('PATCH', `/api/orders/${forgedId}/clear`, { cookie: cashierCookie, origin: BASE });
  check(
    'cashier: bersihkan satu pesanan cancelled → 200 cleared',
    clearOne.status === 200 && Boolean(clearOne.json.data) && clearOne.json.data.cleared === true,
    `dapat ${clearOne.status} ${clearOne.text}`
  );

  const listAfterOne = await req('GET', '/api/orders', { cookie: cashierCookie });
  const rowsAfterOne = listAfterOne.json && listAfterOne.json.data ? listAfterOne.json.data : [];
  check(
    'pesanan yang dibersihkan hilang dari daftar aktif',
    !rowsAfterOne.some((o) => o.id === forgedId),
    `id=${rowsAfterOne.map((o) => o.id).join(',')}`
  );
  check(
    'pesanan aktif lain tidak ikut tersembunyi',
    rowsAfterOne.some((o) => o.id === (socketOrder.order_id || socketOrder.id)),
    `id=${rowsAfterOne.map((o) => o.id).join(',')}`
  );

  const histAfterOne = await req('GET', '/api/orders/history?page_size=100', { cookie: cashierCookie });
  const histRows = histAfterOne.json && histAfterOne.json.data ? histAfterOne.json.data.orders : [];
  check(
    'Riwayat tetap memuat pesanan yang dibersihkan (data tidak dihapus)',
    histRows.some((o) => o.id === forgedId),
    `riwayat=${histRows.map((o) => o.id).join(',')}`
  );

  const trackCleared = await req('GET', '/api/orders/code/' + encodeURIComponent(clearOne.json.data.order_code));
  check('pelacakan publik kode pesanan yang dibersihkan tetap 200', trackCleared.status === 200, `dapat ${trackCleared.status}`);

  const itemsStillThere = await new Promise((resolve) => {
    db.get('SELECT COUNT(*) AS n FROM order_items WHERE order_id = ?', [forgedId], (e, r) => resolve(r ? r.n : -1));
  });
  check('baris order_items pesanan yang dibersihkan tetap ada', itemsStillThere > 0, `jumlah item=${itemsStillThere}`);

  const clearAll = await req('POST', '/api/orders/clear-finished', { body: {}, cookie: cashierCookie, origin: BASE });
  check(
    'cashier: hapus semua pesanan selesai → 200 dengan jumlah aktual',
    clearAll.status === 200 && Number.isInteger(clearAll.json.data.cleared) && clearAll.json.data.cleared >= 1,
    `dapat ${clearAll.status} ${clearAll.text}`
  );

  const listAfterAll = await req('GET', '/api/orders', { cookie: cashierCookie });
  const rowsAfterAll = listAfterAll.json && listAfterAll.json.data ? listAfterAll.json.data : [];
  check(
    'daftar aktif tidak lagi memuat status final',
    !rowsAfterAll.some((o) => o.status === 'completed' || o.status === 'cancelled'),
    rowsAfterAll.map((o) => o.status).join(',')
  );
  check(
    'status aktif (confirmed) tetap tampil setelah pembersihan massal',
    rowsAfterAll.some((o) => o.status === 'confirmed'),
    rowsAfterAll.map((o) => o.status).join(',')
  );

  const clearAgain = await req('POST', '/api/orders/clear-finished', { body: {}, cookie: cashierCookie, origin: BASE });
  check('dijalankan ulang tidak menghitung ulang (cleared = 0)', clearAgain.json.data.cleared === 0, `dapat ${clearAgain.text}`);

  const histAfterAll = await req('GET', '/api/orders/history?page_size=100', { cookie: cashierCookie });
  check(
    'Riwayat tetap memuat semua pesanan final setelah pembersihan massal',
    histAfterAll.json.data.orders.some((o) => o.id === orderId),
    `total=${histAfterAll.json.data.pagination.total}`
  );

  const clearAuditRows = await new Promise((resolve) => {
    db.all("SELECT action, actor, entity_id, meta FROM audit_logs WHERE action LIKE 'order.dashboard_cleared%' ORDER BY id ASC", (e, r) => resolve(r || []));
  });
  check(
    'audit pembersihan mencatat aktor sesi kasir dan dapur',
    clearAuditRows.length >= 3
      && new Set(clearAuditRows.map((r) => r.actor)).has('Kasir A')
      && new Set(clearAuditRows.map((r) => r.actor)).has('Dapur Uji'),
    clearAuditRows.map((r) => `${r.action}:${r.actor}`).join(', ')
  );
  check(
    'audit pembersihan tidak memuat data sensitif/token',
    !clearAuditRows.some((r) => /rahasia-uji|[0-9a-f]{32,}/.test(`${r.meta || ''}`)),
    clearAuditRows.map((r) => r.meta).join(' | ')
  );

  console.log('\n============================================');
  console.log(`PASS: ${passed}   FAIL: ${failed}`);
  if (failed) {
    console.log('Gagal pada:');
    failures.forEach((f) => console.log('  - ' + f));
  }
  console.log('============================================');

  await Session.revokeAllForUser(admin.id);

  db.close((err) => {
    if (err) console.error('Gagal menutup database uji:', err.message);
    for (const suffix of ['', '-wal', '-shm']) {
      const f = TEST_DB_PATH + suffix;
      if (fs.existsSync(f)) {
        try {
          fs.rmSync(f);
        } catch (rmErr) {
          console.warn(`File uji masih ada (hapus manual): ${path.basename(f)} — ${rmErr.message}`);
        }
      }
    }
    console.log('Database uji dibersihkan.');
    process.exit(failed ? 1 : 0);
  });
}

main().catch((err) => {
  console.error('\nUji berhenti karena error tak terduga:', err && err.stack ? err.stack : err);
  process.exit(1);
});
