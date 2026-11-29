// Uji panel admin — akun karyawan & kinerja per akun.
//
// KESELAMATAN DATA: hanya memakai database uji terbuang (admin.test.db)
// yang dihapus saat selesai. Database mizu.db aktif tidak disentuh.
//
// Jalankan dari folder backend/:  node tests/admin-panel.test.js

const fs = require('fs');
const path = require('path');

const TEST_DB_NAME = 'admin.test.db';
const DB_DIR = path.join(__dirname, '..', 'database');
const TEST_DB_PATH = path.join(DB_DIR, TEST_DB_NAME);

if (TEST_DB_NAME === 'mizu.db') {
  console.error('DITOLAK: uji regresi tidak boleh memakai database produksi.');
  process.exit(1);
}

process.env.DB_FILE = './database/' + TEST_DB_NAME;
process.env.PORT = process.env.TEST_PORT || '5101';
process.env.NODE_ENV = 'test';
process.env.SESSION_TTL_HOURS = '1';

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
  return { name: pair.slice(0, eq).trim(), value: pair.slice(eq + 1).trim() };
}

async function req(method, urlPath, { cookie, body } = {}) {
  const headers = { Referer: BASE + '/admin/index.html' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;

  // Mesin lambat bisa menutup koneksi keep-alive saat tes menyela untuk
  // query DB; ulangi sekali dengan koneksi baru.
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

let db = null;

function q(sql, params = []) {
  return new Promise((resolve, reject) =>
    db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows)))
  );
}

function wibToday() {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

async function main() {
  for (const suffix of ['', '-wal', '-shm']) {
    const f = TEST_DB_PATH + suffix;
    if (fs.existsSync(f)) fs.rmSync(f);
  }
  console.log(`Database uji (dibuang saat selesai): ${TEST_DB_PATH}`);

  db = require('../database/database');
  await db.ready;
  require('../server');
  await new Promise((r) => setTimeout(r, 600));

  const User = require('../models/user.model');
  const { can, permissionsFor } = require('../utils/roles');

  // ===== Fixture akun & menu =====
  const admin = await User.create({ name: 'Admin Uji', username: 'admin.p', password: 'rahasia-p-1', role: 'admin' });
  const cashier = await User.create({ name: 'Kasir Uji', username: 'kasir.p', password: 'rahasia-p-2', role: 'cashier' });
  const cook = await User.create({ name: 'Dapur Uji', username: 'dapur.p', password: 'rahasia-p-3', role: 'kitchen' });
  const waiter = await User.create({ name: 'Rani Pramusaji', username: 'pramusaji.p', password: 'rahasia-p-4', role: 'waiter' });

  await new Promise((resolve, reject) => {
    db.run("INSERT INTO categories (name, description) VALUES ('Makanan', 'Fixture admin')", function (err) {
      if (err) return reject(err);
      db.run(
        'INSERT INTO products (category_id, name, description, price, stock, is_available) VALUES (?, ?, ?, 10000, 50, 1)',
        [this.lastID, 'Nasi Uji Admin'],
        function (pErr) {
          if (pErr) return reject(pErr);
          db.run("INSERT INTO tables (table_number, status) VALUES ('07', 'available')", (tErr) =>
            tErr ? reject(tErr) : resolve()
          );
        }
      );
    });
  });
  const productId = (await q('SELECT id FROM products WHERE name = ?', ['Nasi Uji Admin']))[0].id;

  async function login(username, password) {
    const res = await req('POST', '/api/auth/login', { body: { username, password } });
    const sc = parseSetCookie(res.setCookie);
    return { status: res.status, cookie: sc ? `${sc.name}=${sc.value}` : null };
  }

  const adminLogin = await login('admin.p', 'rahasia-p-1');
  const cashierLogin = await login('kasir.p', 'rahasia-p-2');
  const cookLogin = await login('dapur.p', 'rahasia-p-3');
  const waiterLogin = await login('pramusaji.p', 'rahasia-p-4');
  const adminCookie = adminLogin.cookie;
  const cashierCookie = cashierLogin.cookie;
  const cookCookie = cookLogin.cookie;
  const waiterCookie = waiterLogin.cookie;

  // =========================================================
  section('A. Izin: panel admin hanya untuk role admin');
  // =========================================================
  check('roles: admin memegang users.view + users.manage',
    can('admin', 'users.view') && can('admin', 'users.manage'));
  check('roles: kasir/dapur/pramusaji tidak memegang izin panel admin',
    !can('cashier', 'users.view') && !can('kitchen', 'users.view') && !can('waiter', 'users.view') &&
      !can('cashier', 'users.manage') && !can('kitchen', 'users.manage') && !can('waiter', 'users.manage'));
  check('roles: izin lama kasir tidak hilang',
    permissionsFor('cashier').includes('orders.payment') && permissionsFor('waiter').includes('orders.serve'));

  const listAnon = await req('GET', '/api/users');
  check('GET /api/users tanpa sesi → 401', listAnon.status === 401, `dapat ${listAnon.status}`);
  const listCashier = await req('GET', '/api/users', { cookie: cashierCookie });
  check('GET /api/users oleh kasir → 403', listCashier.status === 403, `dapat ${listCashier.status}`);
  const listCook = await req('GET', '/api/users', { cookie: cookCookie });
  check('GET /api/users oleh dapur → 403', listCook.status === 403, `dapat ${listCook.status}`);
  const listWaiter = await req('GET', '/api/users', { cookie: waiterCookie });
  check('GET /api/users oleh pramusaji → 403', listWaiter.status === 403, `dapat ${listWaiter.status}`);

  const listAdmin = await req('GET', '/api/users', { cookie: adminCookie });
  check('GET /api/users oleh admin → 200 dan memuat akun fixture',
    listAdmin.status === 200 && Array.isArray(listAdmin.json.data) &&
      listAdmin.json.data.some((u) => u.username === 'admin.p'),
    `dapat ${listAdmin.status}`);
  check('daftar akun tidak pernah memuat password/hash',
    Array.isArray(listAdmin.json.data) && listAdmin.json.data.every((u) => !('password' in u) && !('hash' in u)),
    JSON.stringify(listAdmin.json.data && listAdmin.json.data[0]));

  const perfCashier = await req('GET', '/api/users/performance', { cookie: cashierCookie });
  check('GET /api/users/performance oleh kasir → 403', perfCashier.status === 403, `dapat ${perfCashier.status}`);
  const perfAnon = await req('GET', '/api/users/performance');
  check('GET /api/users/performance tanpa sesi → 401', perfAnon.status === 401, `dapat ${perfAnon.status}`);

  const createAnon = await req('POST', '/api/users', {
    body: { name: 'X', username: 'x.p', role: 'waiter', password: 'rahasia-x-1' },
  });
  check('POST /api/users tanpa sesi → 401', createAnon.status === 401, `dapat ${createAnon.status}`);
  const createCashier = await req('POST', '/api/users', {
    cookie: cashierCookie,
    body: { name: 'X', username: 'x.p', role: 'waiter', password: 'rahasia-x-1' },
  });
  check('POST /api/users oleh kasir → 403', createCashier.status === 403, `dapat ${createCashier.status}`);

  // =========================================================
  section('B. Buat akun karyawan');
  // =========================================================
  const created = await req('POST', '/api/users', {
    cookie: adminCookie,
    body: { name: 'Budi Baru', username: 'budi.p', role: 'waiter', password: 'rahasia-budi-1' },
  });
  check('admin membuat akun baru → 201',
    created.status === 201 && created.json.data.username === 'budi.p' &&
      created.json.data.role === 'waiter' && created.json.data.is_active === 1,
    `dapat ${created.status} ${created.text.slice(0, 120)}`);
  check('respons pembuatan akun tidak memuat password/hash',
    !/rahasia-budi-1|scrypt\$/.test(created.text), created.text.slice(0, 160));

  const budiRow = (await q("SELECT * FROM users WHERE username='budi.p'"))[0];
  check('password tersimpan sebagai hash scrypt, bukan plaintext',
    budiRow && /^scrypt\$[0-9a-f]{32}\$[0-9a-f]+$/.test(budiRow.password) && budiRow.password !== 'rahasia-budi-1',
    budiRow && budiRow.password.slice(0, 20));

  const duplicate = await req('POST', '/api/users', {
    cookie: adminCookie,
    body: { name: 'Budi Lain', username: 'BUDI.P', role: 'cashier', password: 'rahasia-budi-2' },
  });
  check('username duplikat (beda kapital) → 409 USERNAME_TAKEN',
    duplicate.status === 409 && duplicate.json.error.code === 'USERNAME_TAKEN',
    `dapat ${duplicate.status} ${duplicate.text.slice(0, 120)}`);

  const roleSalah = await req('POST', '/api/users', {
    cookie: adminCookie,
    body: { name: 'Salah Role', username: 'salah.p', role: 'manajer', password: 'rahasia-salah-1' },
  });
  check('role tidak dikenal → 400', roleSalah.status === 400, `dapat ${roleSalah.status}`);

  const passwordPendek = await req('POST', '/api/users', {
    cookie: adminCookie,
    body: { name: 'Pendek', username: 'pendek.p', role: 'waiter', password: 'pendek1' },
  });
  check('password kurang dari 8 karakter → 400', passwordPendek.status === 400, `dapat ${passwordPendek.status}`);

  const passwordSama = await req('POST', '/api/users', {
    cookie: adminCookie,
    body: { name: 'Sama', username: 'sama.p', role: 'waiter', password: 'sama.p' },
  });
  check('password sama dengan username → 400', passwordSama.status === 400, `dapat ${passwordSama.status}`);

  const passwordUmum = await req('POST', '/api/users', {
    cookie: adminCookie,
    body: { name: 'Umum', username: 'umum.p', role: 'waiter', password: 'password' },
  });
  check('password terlalu umum → 400', passwordUmum.status === 400, `dapat ${passwordUmum.status}`);

  const usernameBuruk = await req('POST', '/api/users', {
    cookie: adminCookie,
    body: { name: 'Buruk', username: 'ab', role: 'waiter', password: 'rahasia-buruk-1' },
  });
  check('username tidak valid → 400', usernameBuruk.status === 400, `dapat ${usernameBuruk.status}`);

  const auditCreate = await q(
    "SELECT action, meta FROM audit_logs WHERE action='user.created' AND entity_id=?",
    [budiRow.id]
  );
  check('audit user.created tercatat tanpa password/hash',
    auditCreate.length === 1 && !/rahasia-budi|scrypt/i.test(auditCreate[0].meta || ''),
    JSON.stringify(auditCreate));

  // =========================================================
  section('C. Ubah akun & pengaman akun sendiri');
  // =========================================================
  const budiLogin = await login('budi.p', 'rahasia-budi-1');
  check('akun baru bisa login dengan password yang ditetapkan admin',
    budiLogin.status === 200 && Boolean(budiLogin.cookie), `dapat ${budiLogin.status}`);

  const ubah = await req('PATCH', `/api/users/${budiRow.id}`, {
    cookie: adminCookie,
    body: { name: 'Budi Santoso', username: 'budi.s' },
  });
  check('admin mengubah nama & username → 200',
    ubah.status === 200 && ubah.json.data.name === 'Budi Santoso' && ubah.json.data.username === 'budi.s',
    `dapat ${ubah.status} ${ubah.text.slice(0, 140)}`);

  const ubahRole = await req('PATCH', `/api/users/${budiRow.id}`, {
    cookie: adminCookie,
    body: { role: 'kitchen' },
  });
  check('admin mengubah role → 200', ubahRole.status === 200 && ubahRole.json.data.role === 'kitchen',
    `dapat ${ubahRole.status}`);

  const meSetelahRole = await req('GET', '/api/auth/me', { cookie: budiLogin.cookie });
  check('role baru langsung berlaku pada sesi yang sedang berjalan',
    meSetelahRole.status === 200 && meSetelahRole.json.data.user.role === 'kitchen',
    `dapat ${meSetelahRole.status} ${meSetelahRole.text.slice(0, 120)}`);

  const selfRole = await req('PATCH', `/api/users/${admin.id}`, {
    cookie: adminCookie,
    body: { role: 'cashier' },
  });
  check('admin tidak bisa mengubah role sendiri → 400 SELF_ROLE_CHANGE',
    selfRole.status === 400 && selfRole.json.error.code === 'SELF_ROLE_CHANGE',
    `dapat ${selfRole.status} ${selfRole.text.slice(0, 120)}`);

  const selfOff = await req('PATCH', `/api/users/${admin.id}`, {
    cookie: adminCookie,
    body: { is_active: 0 },
  });
  check('admin tidak bisa menonaktifkan diri sendiri → 400 SELF_DEACTIVATE',
    selfOff.status === 400 && selfOff.json.error.code === 'SELF_DEACTIVATE',
    `dapat ${selfOff.status} ${selfOff.text.slice(0, 120)}`);

  const kosong = await req('PATCH', `/api/users/${budiRow.id}`, { cookie: adminCookie, body: {} });
  check('PATCH tanpa perubahan → 400 NO_CHANGES', kosong.status === 400 && kosong.json.error.code === 'NO_CHANGES',
    `dapat ${kosong.status}`);

  const nonaktif = await req('PATCH', `/api/users/${budiRow.id}`, {
    cookie: adminCookie,
    body: { is_active: 0 },
  });
  check('admin menonaktifkan akun → 200', nonaktif.status === 200 && nonaktif.json.data.is_active === 0,
    `dapat ${nonaktif.status}`);

  const meNonaktif = await req('GET', '/api/auth/me', { cookie: budiLogin.cookie });
  check('sesi akun yang dinonaktifkan langsung ditolak → 401', meNonaktif.status === 401, `dapat ${meNonaktif.status}`);

  const loginNonaktif = await login('budi.s', 'rahasia-budi-1');
  check('akun nonaktif tidak bisa login lagi', loginNonaktif.status === 401, `dapat ${loginNonaktif.status}`);

  const aktifkan = await req('PATCH', `/api/users/${budiRow.id}`, {
    cookie: adminCookie,
    body: { is_active: 1 },
  });
  check('admin mengaktifkan kembali akun → 200', aktifkan.status === 200 && aktifkan.json.data.is_active === 1,
    `dapat ${aktifkan.status}`);

  // =========================================================
  section('D. Reset password (tanpa pernah menampilkan password lama)');
  // =========================================================
  const budiLogin2 = await login('budi.s', 'rahasia-budi-1');
  check('login setelah akun diaktifkan kembali → 200', budiLogin2.status === 200 && Boolean(budiLogin2.cookie),
    `dapat ${budiLogin2.status}`);

  const reset = await req('POST', `/api/users/${budiRow.id}/password`, {
    cookie: adminCookie,
    body: { password: 'rahasia-baru-9' },
  });
  check('admin mereset password → 200 dan sesi akun dicabut',
    reset.status === 200 && reset.json.data.sessions_revoked >= 1,
    `dapat ${reset.status} ${reset.text.slice(0, 160)}`);
  check('respons reset tidak memuat password/hash',
    !/rahasia-baru-9|scrypt\$/.test(reset.text), reset.text.slice(0, 160));

  const meReset = await req('GET', '/api/auth/me', { cookie: budiLogin2.cookie });
  check('sesi lama setelah reset password → 401', meReset.status === 401, `dapat ${meReset.status}`);

  const loginLama = await login('budi.s', 'rahasia-budi-1');
  check('password lama tidak berlaku lagi', loginLama.status === 401, `dapat ${loginLama.status}`);
  const loginBaru = await login('budi.s', 'rahasia-baru-9');
  check('password baru berlaku', loginBaru.status === 200 && Boolean(loginBaru.cookie), `dapat ${loginBaru.status}`);

  const resetLemah = await req('POST', `/api/users/${budiRow.id}/password`, {
    cookie: adminCookie,
    body: { password: '123' },
  });
  check('reset dengan password terlalu pendek → 400', resetLemah.status === 400, `dapat ${resetLemah.status}`);

  const auditReset = await q(
    "SELECT meta FROM audit_logs WHERE action='user.password_reset' AND entity_id=?",
    [budiRow.id]
  );
  check('audit user.password_reset tidak memuat password',
    auditReset.length === 1 && !/rahasia-baru-9|scrypt/i.test(auditReset[0].meta || ''),
    JSON.stringify(auditReset));

  // =========================================================
  section('E. Kinerja per akun dari data aktual');
  // =========================================================
  // Pesanan lengkap: dicatat pramusaji → dikonfirmasi kasir → dapur → antar →
  // dilunasi & ditutup kasir.
  const staffOrder = await req('POST', '/api/orders/staff', {
    cookie: waiterCookie,
    body: {
      customer_name: 'Tamu Kinerja',
      customer_phone: '081234567890',
      order_type: 'dine_in',
      table_number: '07',
      payment_method: 'cash',
      items: [{ product_id: productId, quantity: 2 }],
    },
  });
  const orderId = staffOrder.json && staffOrder.json.data ? staffOrder.json.data.order_id : null;
  check('fixture: pesanan pramusaji terbentuk → 201',
    staffOrder.status === 201 && orderId, `dapat ${staffOrder.status} ${staffOrder.text.slice(0, 120)}`);

  await req('PATCH', `/api/orders/${orderId}/status`, { cookie: cashierCookie, body: { status: 'confirmed' } });
  await req('PATCH', `/api/orders/${orderId}/status`, { cookie: cookCookie, body: { status: 'preparing' } });
  await req('PATCH', `/api/orders/${orderId}/status`, { cookie: cookCookie, body: { status: 'ready' } });
  const served = await req('PATCH', `/api/orders/${orderId}/serve`, { cookie: waiterCookie });
  const billCode = (await q('SELECT order_code FROM orders WHERE id=?', [orderId]))[0].order_code;
  const billRequest = await req('POST', `/api/orders/code/${encodeURIComponent(billCode)}/bill-request`, { body: {} });
  const billConfirm = await req('POST', `/api/orders/${orderId}/bill-confirm`, { cookie: waiterCookie });
  check('fixture: tagihan diminta tamu lalu dikonfirmasi pramusaji',
    billRequest.status === 200 && billConfirm.status === 200,
    `${billRequest.status}/${billConfirm.status}`);
  const paid = await req('PATCH', `/api/orders/${orderId}/payment`, {
    cookie: cashierCookie,
    body: { payment_status: 'paid' },
  });
  const completed = await req('PATCH', `/api/orders/${orderId}/status`, {
    cookie: cashierCookie,
    body: { status: 'completed' },
  });
  check('fixture: pesanan sampai ke meja, lunas, lalu selesai',
    served.status === 200 && paid.status === 200 && completed.status === 200,
    `${served.status}/${paid.status}/${completed.status}`);

  const orderRow = (await q('SELECT total, handled_by, closed_by FROM orders WHERE id=?', [orderId]))[0];
  const orderTotal = Number(orderRow.total);

  // Shift: satu shift nyata kasir + satu shift sintetis 90 menit agar
  // perhitungan durasi diuji dengan angka pasti.
  const shiftStart = await req('POST', '/api/shifts/start', { cookie: cashierCookie, body: {} });
  check('fixture: shift kasir dibuka', shiftStart.status === 201, `dapat ${shiftStart.status}`);
  await new Promise((resolve, reject) => {
    db.run(
      `INSERT INTO shift_sessions (user_id, cashier_name, status, started_at, ended_at)
       VALUES (?, 'Kasir Uji', 'closed',
               date('now','+7 hours') || ' 08:00:00',
               date('now','+7 hours') || ' 09:30:00')`,
      [cashier.id],
      (err) => (err ? reject(err) : resolve())
    );
  });

  // Pesanan lama (2020) tidak boleh ikut terhitung pada rentang hari ini.
  await new Promise((resolve, reject) => {
    db.run(
      `INSERT INTO orders
        (order_code, customer_name, customer_phone, order_type, payment_status, status,
         subtotal, total, created_at, updated_at, paid_at, closed_by)
       VALUES ('MZ-OLD-ADMIN-0001', 'Tamu Lama', '081234567890', 'dine_in', 'paid', 'completed',
               999999, 999999, '2020-01-01 10:00:00', '2020-01-01 10:00:00',
               '2020-01-01 10:00:00', 'Kasir Uji')`,
      (err) => (err ? reject(err) : resolve())
    );
  });

  // Nama tampilan duplikat: peringatan penggabungan angka.
  const duplikatNama = await req('POST', '/api/users', {
    cookie: adminCookie,
    body: { name: 'Rani Pramusaji', username: 'rani2.p', role: 'waiter', password: 'rahasia-rani-2' },
  });
  check('fixture: akun dengan nama tampilan sama dibuat', duplikatNama.status === 201,
    `dapat ${duplikatNama.status}`);

  const today = wibToday();
  const perf = await req('GET', `/api/users/performance?from=${today}&to=${today}`, { cookie: adminCookie });
  check('GET /api/users/performance oleh admin → 200',
    perf.status === 200 && Array.isArray(perf.json.data.users), `dapat ${perf.status} ${perf.text.slice(0, 120)}`);

  const rows = (perf.json.data && perf.json.data.users) || [];
  const waiterRow = rows.find((r) => r.username === 'pramusaji.p') || {};
  const cashierRow = rows.find((r) => r.username === 'kasir.p') || {};
  const adminRow = rows.find((r) => r.username === 'admin.p') || {};
  const totals = perf.json.data.totals || {};

  check('pramusaji: pesanan yang dicatat terhitung',
    waiterRow.orders_handled === 1, JSON.stringify(waiterRow));
  check('pramusaji: antaran pesanan & hari aktif terhitung',
    waiterRow.orders_served === 1 && waiterRow.active_days === 1, JSON.stringify(waiterRow));
  check('pramusaji: konfirmasi tagihan terhitung',
    waiterRow.bills_confirmed === 1, JSON.stringify(waiterRow));
  check('ringkasan pramusaji: 1 aktif, 1 antar, 1 tagihan',
    totals.active_waiters === 1 && totals.orders_served === 1 && totals.bills_confirmed === 1,
    JSON.stringify(totals));
  check('kasir tidak mewarisi angka antaran/tagihan pramusaji',
    cashierRow.orders_served === 0 && cashierRow.bills_confirmed === 0, JSON.stringify(cashierRow));
  check('kasir: pesanan yang dilunasi & omzetnya terhitung',
    cashierRow.orders_closed === 1 && Number(cashierRow.revenue_closed) === orderTotal,
    JSON.stringify(cashierRow));
  check('kasir: shift & durasi kerja terhitung (termasuk shift 90 menit)',
    cashierRow.shifts >= 2 && cashierRow.shift_minutes >= 90, JSON.stringify(cashierRow));
  check('admin: log aktivitas login terhitung',
    adminRow.audit_actions >= 1, JSON.stringify(adminRow));
  check('pesanan 2020 tidak bocor ke rentang hari ini',
    Number(cashierRow.revenue_closed) < 999999, String(cashierRow.revenue_closed));
  check('total omzet = jumlah omzet per akun',
    Number(totals.revenue_closed) === Number(cashierRow.revenue_closed),
    JSON.stringify(totals));
  check('nama tampilan duplikat ditandai agar angka tidak salah dibaca',
    Array.isArray(perf.json.data.notes.duplicate_names) &&
      perf.json.data.notes.duplicate_names.includes('Rani Pramusaji') &&
      rows.filter((r) => r.name === 'Rani Pramusaji').every((r) => r.duplicate_name === true),
    JSON.stringify(perf.json.data.notes));
  check('angka kinerja dikirim sebagai bilangan, bukan teks',
    typeof waiterRow.orders_handled === 'number' && typeof cashierRow.revenue_closed === 'number',
    typeof waiterRow.orders_handled + '/' + typeof cashierRow.revenue_closed);

  const perfDefault = await req('GET', '/api/users/performance', { cookie: adminCookie });
  check('tanpa parameter tanggal → memakai rentang 7 hari terakhir',
    perfDefault.status === 200 && /^\d{4}-\d{2}-\d{2}$/.test(perfDefault.json.data.range.from) &&
      perfDefault.json.data.range.to === today,
    `dapat ${perfDefault.status} ${JSON.stringify(perfDefault.json.data && perfDefault.json.data.range)}`);

  const tanggalPalsu = await req('GET', '/api/users/performance?from=2026-02-31&to=2026-03-01', {
    cookie: adminCookie,
  });
  check('tanggal kalender tidak valid → 400', tanggalPalsu.status === 400, `dapat ${tanggalPalsu.status}`);

  const rentangTerbalik = await req('GET', '/api/users/performance?from=2026-03-10&to=2026-03-01', {
    cookie: adminCookie,
  });
  check('tanggal awal setelah tanggal akhir → 400', rentangTerbalik.status === 400, `dapat ${rentangTerbalik.status}`);

  const rentangTerlaluPanjang = await req('GET', '/api/users/performance?from=2020-01-01&to=2026-10-29', {
    cookie: adminCookie,
  });
  check('rentang lebih dari 366 hari → 400', rentangTerlaluPanjang.status === 400, `dapat ${rentangTerlaluPanjang.status}`);

  // Tutup shift nyata agar data uji selesai rapi.
  const shiftClose = await req('POST', '/api/shifts/close', { cookie: cashierCookie, body: {} });
  check('shift kasir ditutup setelah pesanan selesai', shiftClose.status === 200,
    `dapat ${shiftClose.status} ${shiftClose.text.slice(0, 120)}`);

  console.log('\n============================================');
  console.log(`PASS: ${passed}   FAIL: ${failed}`);
  console.log('============================================');
  if (failed) {
    console.log('Rincian gagal:');
    failures.forEach((f) => console.log(' - ' + f));
  }

  if (db) await new Promise((resolve) => db.close(resolve));
  for (const suffix of ['', '-wal', '-shm']) {
    const f = TEST_DB_PATH + suffix;
    if (fs.existsSync(f)) {
      try {
        fs.rmSync(f);
      } catch (_) {
        /* masih terkunci; diabaikan */
      }
    }
  }
  console.log('Database uji dibersihkan.');

  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error('\nGAGAL:', err);
  process.exit(1);
});
