// Uji alur Waiter → Kitchen → Kasir (status 'served' + sistem bill).
//
// KESELAMATAN DATA: sama seperti tests/phase1-auth.test.js — suite ini HANYA
// berjalan pada database uji yang dibuang (waiter.test.db) dan file-nya
// dihapus saat selesai. Database mizu.db aktif tidak dibaca maupun ditulis.
//
// Jalankan dari folder backend/:  node tests/waiter-flow.test.js

const fs = require('fs');
const path = require('path');

const TEST_DB_NAME = 'waiter.test.db';
const DB_DIR = path.join(__dirname, '..', 'database');
const TEST_DB_PATH = path.join(DB_DIR, TEST_DB_NAME);

if (TEST_DB_NAME === 'mizu.db') {
  console.error('DITOLAK: uji regresi tidak boleh memakai database produksi.');
  process.exit(1);
}

process.env.DB_FILE = './database/' + TEST_DB_NAME;
process.env.PORT = process.env.TEST_PORT || '5098';
process.env.NODE_ENV = 'test';
process.env.SESSION_TTL_HOURS = '1';

const BASE = `http://127.0.0.1:${process.env.PORT}`;

// Mesin uji bisa memproses satu PATCH sampai belasan detik, jadi batas tunggu
// event Socket.IO dibuat longgar — bukan berarti event-nya opsional.
const BATAS_SOCKET = 30000;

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
  const headers = { Referer: BASE + '/kasir/index.html' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;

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

let db = null;

function q(sql, params = []) {
  return new Promise((resolve, reject) =>
    db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows)))
  );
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
  await new Promise((r) => setTimeout(r, 500));

  const User = require('../models/user.model');
  const { can, isValidRole, permissionsFor } = require('../utils/roles');

  // ===== Fixture =====
  const admin = await User.create({ name: 'Admin Uji', username: 'admin.w', password: 'rahasia-w-1', role: 'admin' });
  const cashier = await User.create({ name: 'Kasir Uji', username: 'kasir.w', password: 'rahasia-w-2', role: 'cashier' });
  const cook = await User.create({ name: 'Dapur Uji', username: 'dapur.w', password: 'rahasia-w-3', role: 'kitchen' });
  const waiter = await User.create({ name: 'Rani Pramusaji', username: 'pramusaji.w', password: 'rahasia-w-4', role: 'waiter' });

  await new Promise((resolve, reject) => {
    db.run("INSERT INTO categories (name, description) VALUES ('Makanan', 'Fixture waiter')", function (err) {
      if (err) return reject(err);
      db.run(
        'INSERT INTO products (category_id, name, description, price, stock, is_available) VALUES (?, ?, ?, 10000, 20, 1)',
        [this.lastID, 'Nasi Uji Waiter'],
        function (pErr) {
          if (pErr) return reject(pErr);
          db.run(
            "INSERT INTO tables (table_number, status) VALUES ('07', 'available'), ('08', 'available')",
            (tErr) => (tErr ? reject(tErr) : resolve())
          );
        }
      );
    });
  });

  const productId = (await q('SELECT id FROM products WHERE name = ?', ['Nasi Uji Waiter']))[0].id;

  async function login(username, password) {
    const res = await req('POST', '/api/auth/login', { body: { username, password } });
    const sc = parseSetCookie(res.setCookie);
    return sc ? `${sc.name}=${sc.value}` : null;
  }

  const adminCookie = await login('admin.w', 'rahasia-w-1');
  const cashierCookie = await login('kasir.w', 'rahasia-w-2');
  const cookCookie = await login('dapur.w', 'rahasia-w-3');
  const waiterCookie = await login('pramusaji.w', 'rahasia-w-4');

  async function buatOrder(table) {
    const res = await req('POST', '/api/orders', {
      body: {
        customer_name: 'Tamu Uji',
        customer_phone: '081234567890',
        order_type: 'dine_in',
        table_number: table,
        payment_method: 'cash',
        items: [{ product_id: productId, quantity: 2 }],
      },
    });
    return res.json && res.json.data ? res.json.data : null;
  }

  async function jalurHinggaReady(table) {
    const created = await buatOrder(table);
    const id = created.order_id;
    await req('PATCH', `/api/orders/${id}/status`, { cookie: cashierCookie, body: { status: 'confirmed' } });
    await req('PATCH', `/api/orders/${id}/status`, { cookie: cookCookie, body: { status: 'preparing' } });
    const ready = await req('PATCH', `/api/orders/${id}/status`, { cookie: cookCookie, body: { status: 'ready' } });
    return { id, code: created.order_code, ready };
  }

  // =========================================================
  section('A. Peran & matriks izin');
  // =========================================================
  check("users: enum model mengenal 'waiter'", User.ROLES.includes('waiter'), User.ROLES.join(','));
  check('roles: waiter valid', isValidRole('waiter'));
  check(
    'roles: waiter = baca pesanan + catat pesanan + antar + bill + baca meja',
    JSON.stringify(permissionsFor('waiter').slice().sort()) ===
      JSON.stringify(['bill.request', 'orders.create', 'orders.serve', 'orders.view', 'tables.view']),
    permissionsFor('waiter').join(',')
  );
  check('roles: waiter tidak berhak mengubah status', !can('waiter', 'orders.status'));
  check('roles: waiter tidak berhak mencatat pembayaran', !can('waiter', 'orders.payment'));
  check('roles: waiter tidak berhak membersihkan daftar', !can('waiter', 'orders.clear'));
  check('roles: waiter tetap tidak bisa menulis data (produk/meja/pengaturan/dapur)',
    !can('waiter', 'kitchen.view') && !can('waiter', 'products.manage') &&
    !can('waiter', 'tables.status') && !can('waiter', 'tables.manage') && !can('waiter', 'settings.view'));
  check('roles: kasir TIDAK otomatis dapat orders.serve', !can('cashier', 'orders.serve'));
  check('roles: admin tetap memegang orders.serve + bill.request', can('admin', 'orders.serve') && can('admin', 'bill.request'));
  check('roles: kasir/dapur lama tidak kehilangan haknya',
    can('cashier', 'orders.status') && can('kitchen', 'kitchen.advance') && can('cashier', 'orders.payment'));

  // =========================================================
  section('B. Sesi & penolakan otoritas');
  // =========================================================
  const me = await req('GET', '/api/auth/me', { cookie: waiterCookie });
  check('login pramusaji → /api/auth/me role waiter', me.status === 200 && me.json.data.user.role === 'waiter', JSON.stringify(me.json));
  check('akun waiter benar-benar tersimpan dengan peran waiter', (await q('SELECT role FROM users WHERE id=?', [waiter.id]))[0].role === 'waiter');

  const jalur07 = await jalurHinggaReady('07');
  const order07 = jalur07.id;

  const anonimServe = await req('PATCH', `/api/orders/${order07}/serve`, { body: {} });
  check('serve tanpa sesi → 401', anonimServe.status === 401, `dapat ${anonimServe.status}`);

  const kasirServe = await req('PATCH', `/api/orders/${order07}/serve`, { cookie: cashierCookie, body: {} });
  check('kasir tidak boleh menandai diantar → 403', kasirServe.status === 403, `dapat ${kasirServe.status} ${kasirServe.text}`);

  const dapurServe = await req('PATCH', `/api/orders/${order07}/serve`, { cookie: cookCookie, body: {} });
  check('dapur tidak boleh menandai diantar → 403', dapurServe.status === 403, `dapat ${dapurServe.status}`);

  const waiterBill = await req('POST', `/api/orders/${order07}/bill-request`, { cookie: waiterCookie, body: {} });
  check('pramusaji boleh minta bill → 200', waiterBill.status === 200, `dapat ${waiterBill.status} ${waiterBill.text}`);

  const kasirBill = await req('POST', `/api/orders/${order07}/bill-request`, { cookie: cashierCookie, body: {} });
  check('kasir tanpa hak bill.request → 403', kasirBill.status === 403, `dapat ${kasirBill.status}`);

  const waiterStatus = await req('PATCH', `/api/orders/${order07}/status`, { cookie: waiterCookie, body: { status: 'completed' } });
  check('pramusaji tidak bisa mengubah status lewat /status → 403', waiterStatus.status === 403, `dapat ${waiterStatus.status}`);

  const waiterPayment = await req('PATCH', `/api/orders/${order07}/payment`, { cookie: waiterCookie, body: { payment_status: 'paid' } });
  check('pramusaji tidak bisa mencatat pembayaran → 403', waiterPayment.status === 403, `dapat ${waiterPayment.status}`);

  const waiterClearAll = await req('POST', '/api/orders/clear-finished', { cookie: waiterCookie, body: {} });
  check('pramusaji tidak bisa membersihkan daftar aktif → 403', waiterClearAll.status === 403, `dapat ${waiterClearAll.status}`);

  const waiterKitchen = await req('GET', '/api/orders/kitchen', { cookie: waiterCookie });
  check('pramusaji tidak punya hak papan dapur → 403', waiterKitchen.status === 403, `dapat ${waiterKitchen.status}`);

  const waiterHistory = await req('GET', '/api/orders/history', { cookie: waiterCookie });
  check('pramusaji tidak punya hak Riwayat/Statistik → 403',
    waiterHistory.status === 403 && (await req('GET', '/api/orders/stats', { cookie: waiterCookie })).status === 403);

  const waiterList = await req('GET', '/api/orders', { cookie: waiterCookie });
  check('pramusaji boleh membaca daftar pesanan (orders.view)', waiterList.status === 200 && Array.isArray(waiterList.json.data));

  // =========================================================
  section('C. Alur lengkap: siap → diantar → bill → lunas → selesai');
  // =========================================================
  const served = await req('PATCH', `/api/orders/${order07}/serve`, { cookie: waiterCookie, body: {} });
  check('serve pada pesanan ready → 200 status served', served.status === 200 && served.json.data.status === 'served', `dapat ${served.status} ${served.text}`);
  const baris07 = (await q('SELECT status, served_at, served_by, bill_requested_at, bill_requested_by FROM orders WHERE id=?', [order07]))[0];
  check("status tersimpan 'served' di database", baris07.status === 'served', JSON.stringify(baris07));
  check('served_at terisi waktu server (WIB)', Boolean(baris07.served_at), String(baris07.served_at));
  check('served_by diambil dari sesi, bukan body', baris07.served_by === 'Rani Pramusaji', String(baris07.served_by));
  check('bill_requested_by terisi dari sesi', baris07.bill_requested_by === 'Rani Pramusaji', String(baris07.bill_requested_by));

  const serveLagi = await req('PATCH', `/api/orders/${order07}/serve`, { cookie: adminCookie, body: {} });
  check('serve ulang (bukan ready lagi) → 400 INVALID_TRANSITION',
    serveLagi.status === 400 && serveLagi.json.error.code === 'INVALID_TRANSITION', `dapat ${serveLagi.status} ${serveLagi.text}`);

  const lewatiServe = await req('PATCH', `/api/orders/${order07}/status`, { cookie: adminCookie, body: { status: 'served' } });
  check('PATCH /status dengan target served ditolak → USE_SERVE_ENDPOINT',
    lewatiServe.status === 400 && lewatiServe.json.error.code === 'USE_SERVE_ENDPOINT', `dapat ${lewatiServe.status} ${lewatiServe.text}`);

  const waktuBillPertama = baris07.bill_requested_at;
  await new Promise((r) => setTimeout(r, 1100));
  const billUlang = await req('POST', `/api/orders/${order07}/bill-request`, { cookie: adminCookie, body: {} });
  const baris07b = (await q('SELECT bill_requested_at, bill_requested_by FROM orders WHERE id=?', [order07]))[0];
  check('minta bill ulang tetap 200 (tidak error)', billUlang.status === 200, `dapat ${billUlang.status} ${billUlang.text}`);
  check('waktu permintaan bill pertama tidak ditimpa', baris07b.bill_requested_at === waktuBillPertama, `${waktuBillPertama} -> ${baris07b.bill_requested_at}`);
  check('pelaku permintaan bill pertama tidak berubah', baris07b.bill_requested_by === 'Rani Pramusaji', String(baris07b.bill_requested_by));

  const daftarBill = await req('GET', '/api/orders?bill=pending', { cookie: cashierCookie });
  const adaBill = (daftarBill.json.data || []).some((o) => o.id === order07);
  check('filter bill=pending menampilkan tagihan yang belum lunas', daftarBill.status === 200 && adaBill, JSON.stringify(daftarBill.json.data));
  const billSalah = await req('GET', '/api/orders?bill=semua', { cookie: cashierCookie });
  check('filter bill nilai asing → 400', billSalah.status === 400, `dapat ${billSalah.status}`);
  const kolomList = daftarBill.json.data && daftarBill.json.data[0] ? daftarBill.json.data[0] : {};
  check('daftar order ikut mengirim kolom alur (served_at/bill_requested_at/paid_at/closed_by)',
    ['served_at', 'served_by', 'bill_requested_at', 'bill_requested_by', 'paid_at', 'closed_by', 'handled_by'].every((k) => k in kolomList),
    Object.keys(kolomList).join(','));

  const lunas = await req('PATCH', `/api/orders/${order07}/payment`, { cookie: cashierCookie, body: { payment_status: 'paid' } });
  check('kasir mencatat tunai lunas → 200', lunas.status === 200 && lunas.json.data.payment_status === 'paid', `dapat ${lunas.status} ${lunas.text}`);
  const baris07c = (await q('SELECT paid_at, closed_by, bill_requested_at FROM orders WHERE id=?', [order07]))[0];
  check('paid_at terisi saat lunas dicatat', Boolean(baris07c.paid_at), String(baris07c.paid_at));
  check('closed_by terisi dari sesi kasir', baris07c.closed_by === 'Kasir Uji', String(baris07c.closed_by));
  check('riwayat waktu bill TIDAK dihapus saat lunas', baris07c.bill_requested_at === waktuBillPertama, String(baris07c.bill_requested_at));
  const daftarBillSetelahLunas = await req('GET', '/api/orders?bill=pending', { cookie: cashierCookie });
  check('tagihan lunas hilang dari filter bill=pending', !(daftarBillSetelahLunas.json.data || []).some((o) => o.id === order07));

  const billSudahLunas = await req('POST', `/api/orders/${order07}/bill-request`, { cookie: waiterCookie, body: {} });
  check('minta bill pada pesanan lunas → 400 ALREADY_PAID',
    billSudahLunas.status === 400 && billSudahLunas.json.error.code === 'ALREADY_PAID', `dapat ${billSudahLunas.status} ${billSudahLunas.text}`);

  const selesai = await req('PATCH', `/api/orders/${order07}/status`, { cookie: cashierCookie, body: { status: 'completed' } });
  check('served → completed boleh dilakukan kasir', selesai.status === 200 && selesai.json.data.status === 'completed', `dapat ${selesai.status} ${selesai.text}`);
  const item07 = await q('SELECT COUNT(*) n FROM order_items WHERE order_id=?', [order07]);
  check('menutup transaksi tidak menghapus item', item07[0].n === 1, JSON.stringify(item07[0]));
  const meja07 = (await q("SELECT status FROM tables WHERE table_number='07'"))[0];
  check('meja dilepaskan/dibersihkan setelah pesanan final', ['available', 'cleaning'].includes(meja07.status), JSON.stringify(meja07));

  const stats = await req('GET', '/api/orders/stats', { cookie: cashierCookie });
  check('stats punya ember served (tidak ada status yang hilang dari hitungan)',
    stats.status === 200 && 'served' in stats.json.data.status, JSON.stringify(stats.json.data.status));

  // =========================================================
  section('D. Aturan tambahan & penolakan alur');
  // =========================================================
  const ambil = await req('POST', '/api/orders', {
    body: {
      customer_name: 'Tamu Bawa Pulang',
      customer_phone: '081234567891',
      order_type: 'takeaway',
      payment_method: 'cash',
      items: [{ product_id: productId, quantity: 1 }],
    },
  });
  const takeId = ambil.json.data.order_id;
  const billTakeaway = await req('POST', `/api/orders/${takeId}/bill-request`, { cookie: waiterCookie, body: {} });
  check('bill untuk takeaway → 400 NOT_DINE_IN',
    billTakeaway.status === 400 && billTakeaway.json.error.code === 'NOT_DINE_IN', `dapat ${billTakeaway.status} ${billTakeaway.text}`);

  const servePending = await req('PATCH', `/api/orders/${takeId}/serve`, { cookie: waiterCookie, body: {} });
  check('serve pesanan pending → 400 INVALID_TRANSITION',
    servePending.status === 400 && servePending.json.error.code === 'INVALID_TRANSITION', `dapat ${servePending.status} ${servePending.text}`);

  const billPending = await req('POST', `/api/orders/${takeId}/bill-request`, { cookie: adminCookie, body: {} });
  check('bill takeaway (admin) → 400 NOT_DINE_IN, tipe diperiksa lebih dulu',
    billPending.status === 400 && billPending.json.error.code === 'NOT_DINE_IN', `dapat ${billPending.status} ${billPending.text}`);

  const dine2 = await buatOrder('08');
  await req('PATCH', `/api/orders/${dine2.order_id}/status`, { cookie: cashierCookie, body: { status: 'confirmed' } });
  const billConfirmed = await req('POST', `/api/orders/${dine2.order_id}/bill-request`, { cookie: waiterCookie, body: {} });
  check('bill saat baru dikonfirmasi kasir → 200 (tamu boleh minta lebih awal)',
    billConfirmed.status === 200 && Boolean(billConfirmed.json.data.bill_requested_at),
    `dapat ${billConfirmed.status} ${billConfirmed.text}`);
  const barisDine2 = (await q('SELECT bill_requested_at, bill_requested_by FROM orders WHERE id=?', [dine2.order_id]))[0];
  check('permintaan awal tercatat dengan waktu & pelaku dari server',
    Boolean(barisDine2.bill_requested_at) && barisDine2.bill_requested_by === 'Rani Pramusaji',
    JSON.stringify(barisDine2));
  const serveConfirmed = await req('PATCH', `/api/orders/${dine2.order_id}/serve`, { cookie: waiterCookie, body: {} });
  check('serve saat confirmed → 400', serveConfirmed.status === 400, `dapat ${serveConfirmed.status}`);

  const orderTidakAda = await req('PATCH', '/api/orders/999999/serve', { cookie: waiterCookie, body: {} });
  check('serve id tak dikenal → 404', orderTidakAda.status === 404, `dapat ${orderTidakAda.status}`);
  const billTidakAda = await req('POST', '/api/orders/999999/bill-request', { cookie: waiterCookie, body: {} });
  check('bill id tak dikenal → 404', billTidakAda.status === 404, `dapat ${billTidakAda.status}`);

  // =========================================================
  section('E. Realtime: room waiter & notifikasi kasir');
  // =========================================================
  const { io: ioClient } = require('socket.io-client');

  function openSocket(cookie) {
    return ioClient(BASE, {
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
      timeout: 5000,
      extraHeaders: cookie ? { Cookie: cookie } : undefined,
    });
  }
  async function connected(sock) {
    await new Promise((resolve) => {
      const timer = setTimeout(resolve, BATAS_SOCKET);
      sock.once('connect', () => {
        clearTimeout(timer);
        resolve();
      });
    });
  }
  function ask(sock, event, payload, timeoutMs = BATAS_SOCKET) {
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
  function listen(sock, event, timeoutMs = BATAS_SOCKET) {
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

  const wSock = openSocket(waiterCookie);
  await connected(wSock);
  const cSock = openSocket(cashierCookie);
  await connected(cSock);

  const wKeKasir = await ask(wSock, 'kasir:watch', {});
  check('socket: pramusaji ditolak di room kasir', wKeKasir.ok === false && wKeKasir.reason === 'FORBIDDEN', JSON.stringify(wKeKasir));
  const wKeWaiter = await ask(wSock, 'waiter:watch', {});
  check('socket: pramusaji masuk room waiter', wKeWaiter.ok === true && wKeWaiter.role === 'waiter', JSON.stringify(wKeWaiter));
  const cKeWaiter = await ask(cSock, 'waiter:watch', {});
  check('socket: kasir ditolak di room waiter', cKeWaiter.ok === false && cKeWaiter.reason === 'FORBIDDEN', JSON.stringify(cKeWaiter));

  // Kasir harus bergabung ke room 'kasir' lebih dulu agar bisa menerima
  // notifikasi bill/antar. Ini juga menguji gerbang izin room yang baru.
  const cJoinKasir = await ask(cSock, 'kasir:watch', {});
  check('socket: kasir tetap diterima di room kasir dengan gerbang izin baru',
    cJoinKasir.ok === true && cJoinKasir.role === 'cashier', JSON.stringify(cJoinKasir));
  const dapurSock = openSocket(cookCookie);
  await connected(dapurSock);
  const dapurJoin = await ask(dapurSock, 'kasir:watch', {});
  check('socket: dapur tetap diterima di room kasir (regresi gerbang baru)', dapurJoin.ok === true, JSON.stringify(dapurJoin));

  const anonimSock = openSocket(null);
  await connected(anonimSock);
  const anonWaiter = await ask(anonimSock, 'waiter:watch', {});
  check('socket: tanpa sesi tidak bisa masuk room waiter', anonWaiter.ok === false && anonWaiter.reason === 'UNAUTHORIZED', JSON.stringify(anonWaiter));
  const dipalsukan = await ask(anonimSock, 'waiter:watch', { role: 'admin', user_id: admin.id });
  check('socket: role kiriman klien tidak dipercaya', dipalsukan.ok === false, JSON.stringify(dipalsukan));

  // Listener dipasang SEBELUM aksinya, karena event Socket.IO tidak disimpan.
  const siapDiantar = listen(wSock, 'order:ready');

  // Pesanan baru dibuat lalu dapur menandainya siap.
  const order08 = await jalurHinggaReady('08');
  const gotReady = await siapDiantar;
  check('socket: pramusaji menerima order:ready saat dapur menandai siap',
    Boolean(gotReady) && gotReady.id === order08.id && gotReady.status === 'ready', JSON.stringify(gotReady));

  const nantikanBill = listen(cSock, 'bill:requested');
  const tagihan = await req('POST', `/api/orders/${order08.id}/bill-request`, { cookie: waiterCookie, body: {} });
  const gotBill = await nantikanBill;
  check('socket: kasir menerima bill:requested', Boolean(gotBill) && gotBill.id === order08.id, JSON.stringify(gotBill));
  check('bill:requested memuat meja & total', Boolean(gotBill) && gotBill.table_number === '08' && Number(gotBill.total) > 0, JSON.stringify(gotBill));
  check('payload realtime tidak membocorkan nomor telepon',
    Boolean(gotBill) && !JSON.stringify(gotBill).includes('081234567890'), JSON.stringify(gotBill));

  const nantikanDiantar = listen(cSock, 'order:served');
  const diantar = await req('PATCH', `/api/orders/${order08.id}/serve`, { cookie: waiterCookie, body: {} });
  const gotServed = await nantikanDiantar;
  check('socket: kasir menerima order:served', Boolean(gotServed) && gotServed.status === 'served', JSON.stringify(gotServed));
  check('order:served memuat waktu & pelaku antar dari sesi',
    Boolean(gotServed) && gotServed.served_by === 'Rani Pramusaji' && Boolean(gotServed.served_at), JSON.stringify(gotServed));

  const nantikanSelesai = listen(wSock, 'order:status-updated');
  const bayar = await req('PATCH', `/api/orders/${order08.id}/payment`, { cookie: cashierCookie, body: { payment_status: 'paid' } });
  const selesai08 = await req('PATCH', `/api/orders/${order08.id}/status`, { cookie: cashierCookie, body: { status: 'completed' } });
  const gotStatusWaiter = await nantikanSelesai;
  check('pramusaji menerima order:status-updated di room-nya (served -> completed)',
    Boolean(gotStatusWaiter) && gotStatusWaiter.status === 'completed', JSON.stringify(gotStatusWaiter));

  // Pelanggan melihat status served di halaman lacaknya
  const watchPub = await ask(anonimSock, 'order:watch', { code: order08.code });
  check('socket publik: join dengan kode order', watchPub.ok === true, JSON.stringify(watchPub));
  const nantikanPub = listen(anonimSock, 'order:payment-updated', BATAS_SOCKET);
  const lunasPub = await req('PATCH', `/api/orders/${order08.id}/payment`, { cookie: cashierCookie, body: { payment_status: 'paid' } });
  const gotPayment = await nantikanPub;
  check('pelanggan tetap menerima update pembayaran (regresi)', Boolean(gotPayment) && gotPayment.payment_status === 'paid', JSON.stringify(gotPayment));

  check('sisa alur order08 konsisten',
    diantar.status === 200 && tagihan.status === 200 && selesai08.status === 200 && bayar.status === 200 && lunasPub.status === 200,
    `${diantar.status}/${tagihan.status}/${selesai08.status}/${bayar.status}/${lunasPub.status}`);

  const baris08 = (await q('SELECT status, served_at, paid_at, closed_by, bill_requested_at FROM orders WHERE id=?', [order08.id]))[0];
  check('served lalu completed: waktu antar tetap tersimpan',
    baris08.status === 'completed' && Boolean(baris08.served_at) && Boolean(baris08.bill_requested_at), JSON.stringify(baris08));

  wSock.close();
  cSock.close();
  dapurSock.close();
  anonimSock.close();

  // =========================================================
  section('F. Audit trail');
  // =========================================================
  const auditServed = await q("SELECT action, actor, meta FROM audit_logs WHERE action='order.served' ORDER BY id DESC LIMIT 1");
  check('audit order.served tercatat dengan pelaku pramusaji',
    auditServed.length === 1 && auditServed[0].actor === 'Rani Pramusaji' && /"to":"served"/.test(auditServed[0].meta || ''),
    JSON.stringify(auditServed[0] || {}));
  const auditBill = await q("SELECT action, actor, meta FROM audit_logs WHERE action='bill.requested' ORDER BY id DESC LIMIT 1");
  check('audit bill.requested tercatat', auditBill.length === 1 && auditBill[0].actor === 'Rani Pramusaji', JSON.stringify(auditBill[0] || {}));
  const semuaMeta = await q("SELECT meta FROM audit_logs WHERE action IN ('order.served','bill.requested')");
  const gabung = semuaMeta.map((m) => m.meta || '').join(' ');
  check('audit tidak memuat token/password/telepon', !/token|mizu_sid|rahasia-w|081234567890/i.test(gabung), gabung.slice(0, 160));

  const bayarLagi = await req('PATCH', `/api/orders/${dine2.order_id}/payment`, { cookie: cashierCookie, body: { payment_status: 'paid' } });
  const auditBayar = await q("SELECT meta FROM audit_logs WHERE action='order.payment_changed' ORDER BY id DESC LIMIT 1");
  check('pencatatan lunas tetap teraudit seperti sebelumnya',
    bayarLagi.status === 200 && /"to":"paid"/.test(auditBayar[0].meta || ''), JSON.stringify(auditBayar[0] || {}));
  const dine2Baris = (await q('SELECT paid_at, closed_by FROM orders WHERE id=?', [dine2.order_id]))[0];
  check('pesanan non-dine-in pun tercatat paid_at/closed_by', dine2Baris.paid_at && dine2Baris.closed_by === 'Kasir Uji', JSON.stringify(dine2Baris));

  const pesananTanpaAlur = await q("SELECT COUNT(*) n FROM orders WHERE status NOT IN ('pending','confirmed','preparing','ready','served','completed','cancelled')");
  check('tidak ada status asing di database uji', pesananTanpaAlur[0].n === 0, JSON.stringify(pesananTanpaAlur[0]));

  // =========================================================
  section('G. Pencatatan pesanan dari web pramusaji (POST /api/orders/staff)');
  // =========================================================
  async function staffOrder(body) {
    return req('POST', '/api/orders/staff', { cookie: waiterCookie, body });
  }
  const basisOrder = {
    customer_name: 'Tamu Meja 08',
    customer_phone: '081234567891',
    order_type: 'dine_in',
    table_number: '08',
    payment_method: 'cash',
    items: [{ product_id: productId, quantity: 2 }],
  };

  const anonimStaff = await req('POST', '/api/orders/staff', { body: basisOrder });
  check('catat pesanan tanpa sesi → 401', anonimStaff.status === 401, `dapat ${anonimStaff.status}`);

  const dapurStaff = await req('POST', '/api/orders/staff', { cookie: cookCookie, body: basisOrder });
  check('dapur tidak berhak mencatat pesanan → 403', dapurStaff.status === 403, `dapat ${dapurStaff.status}`);

  // Body sengaja disisipi identitas & harga palsu: keduanya harus diabaikan.
  const dipaksakan = await staffOrder({
    ...basisOrder,
    handled_by: 'Maling Data',
    role: 'admin',
    user_id: admin.id,
    status: 'completed',
    total: 1,
    items: [{ product_id: productId, quantity: 2, price: 1, unit_price: 1 }],
  });
  check('pramusaji bisa mencatat pesanan → 201',
    dipaksakan.status === 201 && Boolean(dipaksakan.json && dipaksakan.json.data && dipaksakan.json.data.order_code),
    `dapat ${dipaksakan.status} ${dipaksakan.text.slice(0, 120)}`);

  const idStaff = dipaksakan.json && dipaksakan.json.data ? dipaksakan.json.data.order_id : null;
  const barisStaff = idStaff ? (await q('SELECT * FROM orders WHERE id=?', [idStaff]))[0] : null;
  check('handled_by diisi dari sesi, bukan dari body',
    barisStaff && barisStaff.handled_by === 'Rani Pramusaji', JSON.stringify(barisStaff && barisStaff.handled_by));
  check('pesanan catatan staf memulai dari pending/unpaid (status kiriman klien diabaikan)',
    barisStaff && barisStaff.status === 'pending' && barisStaff.payment_status === 'unpaid',
    JSON.stringify(barisStaff && { s: barisStaff.status, p: barisStaff.payment_status }));
  check('harga dihitung ulang di server (harga kiriman klien dibuang)',
    barisStaff && Number(barisStaff.subtotal) === 20000 && Number(barisStaff.total) === 22000,
    JSON.stringify(barisStaff && { sub: barisStaff.subtotal, tot: barisStaff.total }));
  const itemStaff = idStaff ? (await q('SELECT product_name, unit_price, quantity FROM order_items WHERE order_id=?', [idStaff])) : [];
  check('item tersimpan dengan snapshot harga database',
    itemStaff.length === 1 && itemStaff[0].product_name === 'Nasi Uji Waiter' &&
    Number(itemStaff[0].unit_price) === 10000 && Number(itemStaff[0].quantity) === 2,
    JSON.stringify(itemStaff[0] || {}));

  const mejaAsing = await staffOrder({ ...basisOrder, table_number: '99' });
  check('nomor meja tidak dikenal → 400 INVALID_TABLE',
    mejaAsing.status === 400 && mejaAsing.json && mejaAsing.json.error && mejaAsing.json.error.code === 'INVALID_TABLE',
    `dapat ${mejaAsing.status} ${mejaAsing.text.slice(0, 120)}`);

  const tanpaMeja = await staffOrder({ ...basisOrder, table_number: null });
  check('dine-in tanpa meja → 400 VALIDATION_ERROR',
    tanpaMeja.status === 400 && tanpaMeja.json.error.code === 'VALIDATION_ERROR', `dapat ${tanpaMeja.status}`);

  const teleponSalah = await staffOrder({ ...basisOrder, customer_phone: '12345' });
  check('nomor telepon tetap divalidasi → 400', teleponSalah.status === 400, `dapat ${teleponSalah.status}`);

  const kosongItem = await staffOrder({ ...basisOrder, items: [] });
  check('keranjang kosong ditolak → 400', kosongItem.status === 400, `dapat ${kosongItem.status}`);

  // Kategori diambil dari produk fixture agar tidak bergantung ke ID bawaan.
  const kategoriUji = (await q('SELECT category_id AS c FROM products WHERE id=?', [productId]))[0].c;
  await new Promise((resolve, reject) => {
    db.run('INSERT INTO products (category_id, name, price, stock, is_available) VALUES (?, ?, 9000, 5, 0)',
      [kategoriUji, 'Menu Habis Uji'], function (err) {
        if (err) return reject(err);
        resolve();
      });
  });
  const produkHabis = (await q('SELECT id FROM products WHERE name = ?', ['Menu Habis Uji']))[0].id;
  const tidakTersedia = await staffOrder({ ...basisOrder, items: [{ product_id: produkHabis, quantity: 1 }] });
  check('produk tidak tersedia ditolak → 400 PRODUCT_UNAVAILABLE',
    tidakTersedia.status === 400 && tidakTersedia.json.error.code === 'PRODUCT_UNAVAILABLE',
    `dapat ${tidakTersedia.status} ${tidakTersedia.text.slice(0, 120)}`);

  const daftarPending = await req('GET', '/api/orders?status=pending', { cookie: cashierCookie });
  const diDaftarKasir = (daftarPending.json.data || []).find((o) => o.id === idStaff);
  check('pesanan catatan pramusaji langsung tampak di antrean kasir',
    daftarPending.status === 200 && Boolean(diDaftarKasir), `dapat ${daftarPending.status}`);
  check('daftar kasir membawa handled_by sehingga jelas siapa mencatat pesanan',
    Boolean(diDaftarKasir) && diDaftarKasir.handled_by === 'Rani Pramusaji', JSON.stringify(diDaftarKasir && diDaftarKasir.handled_by));

  const lanjutStaff = await req('PATCH', `/api/orders/${idStaff}/status`, { cookie: cashierCookie, body: { status: 'confirmed' } });
  check('pesanan catatan staf berjalan normal (pending → confirmed oleh kasir)',
    lanjutStaff.status === 200, `dapat ${lanjutStaff.status} ${lanjutStaff.text.slice(0, 120)}`);

  const publikLama = await req('POST', '/api/orders', { body: basisOrder });
  const idPublik = publikLama.json && publikLama.json.data ? publikLama.json.data.order_id : null;
  const barisPublik = idPublik ? (await q('SELECT handled_by, status FROM orders WHERE id=?', [idPublik]))[0] : null;
  check('jalur checkout pelanggan tetap berfungsi & handled_by tetap kosong (regresi)',
    publikLama.status === 201 && barisPublik && barisPublik.handled_by === null && barisPublik.status === 'pending',
    `dapat ${publikLama.status} ${JSON.stringify(barisPublik || {})}`);

  const auditStaff = await q("SELECT action, actor, meta FROM audit_logs WHERE action='order.created' ORDER BY id DESC LIMIT 2");
  check('audit order.created mencatat nama pramusaji untuk jalur staf',
    auditStaff.some((a) => a.actor === 'Rani Pramusaji' && /web staf/.test(a.meta || '')),
    JSON.stringify(auditStaff.map((a) => a.actor)));
  check('audit jalur pelanggan tetap menyebut pelanggan, bukan staf',
    auditStaff.some((a) => a.actor === 'Tamu Meja 08' && /pelanggan/.test(a.meta || '')),
    JSON.stringify(auditStaff.map((a) => ({ actor: a.actor, meta: a.meta }))));

  // =========================================================
  section('H. Revisi alur tagihan: tamu minta, pramusaji konfirmasi');
  // =========================================================
  // Pesanan baru yang bersih: dipakai untuk menguji jalur publik by-code.
  const jalurTamu = await jalurHinggaReady('07');
  const barisAwal = (await q('SELECT bill_requested_at, bill_confirmed_at, bill_confirmed_by FROM orders WHERE id=?', [jalurTamu.id]))[0];
  check('kolom tagihan pesanan baru kosong (migrasi tidak mengarang data)',
    barisAwal.bill_requested_at === null && barisAwal.bill_confirmed_at === null && barisAwal.bill_confirmed_by === null,
    JSON.stringify(barisAwal));

  const kodeAsing = await req('POST', '/api/orders/code/MZ-TIDAK-ADA/bill-request', { body: {} });
  check('minta tagihan dengan kode palsu → 404',
    kodeAsing.status === 404 && kodeAsing.json.error.code === 'ORDER_NOT_FOUND', `dapat ${kodeAsing.status} ${kodeAsing.text.slice(0, 120)}`);

  const tamuMinta = await req('POST', `/api/orders/code/${encodeURIComponent(jalurTamu.code)}/bill-request`, { body: {} });
  check('tamu (tanpa sesi) boleh minta tagihan dengan kode order → 200',
    tamuMinta.status === 200, `dapat ${tamuMinta.status} ${tamuMinta.text.slice(0, 160)}`);
  const barisTamu = (await q('SELECT bill_requested_at, bill_requested_by, bill_confirmed_at FROM orders WHERE id=?', [jalurTamu.id]))[0];
  check('pencatat permintaan jelas berasal dari tamu, bukan staf',
    barisTamu.bill_requested_by === 'tamu (QR)', String(barisTamu.bill_requested_by));
  check('waktu permintaan terisi oleh server', Boolean(barisTamu.bill_requested_at), String(barisTamu.bill_requested_at));
  check('minta tagihan belum otomatis terkonfirmasi', barisTamu.bill_confirmed_at === null, String(barisTamu.bill_confirmed_at));

  const waktuMintaTamu = barisTamu.bill_requested_at;
  await new Promise((r) => setTimeout(r, 1100));
  const tamuMintaUlang = await req('POST', `/api/orders/code/${encodeURIComponent(jalurTamu.code)}/bill-request`, { body: {} });
  const barisTamuUlang = (await q('SELECT bill_requested_at FROM orders WHERE id=?', [jalurTamu.id]))[0];
  check('tamu menekan dua kali tetap 200 (idempoten)', tamuMintaUlang.status === 200, `dapat ${tamuMintaUlang.status}`);
  check('waktu permintaan pertama tidak ditimpa penekanan kedua',
    barisTamuUlang.bill_requested_at === waktuMintaTamu, `${waktuMintaTamu} -> ${barisTamuUlang.bill_requested_at}`);

  const tamuTakeaway = await req('POST', '/api/orders', {
    body: {
      customer_name: 'Tamu Bawa Pulang 2',
      customer_phone: '081234567892',
      order_type: 'takeaway',
      payment_method: 'cash',
      items: [{ product_id: productId, quantity: 1 }],
    },
  });
  const kodeTakeaway = tamuTakeaway.json.data.order_code;
  const mintaTakeaway = await req('POST', `/api/orders/code/${encodeURIComponent(kodeTakeaway)}/bill-request`, { body: {} });
  check('jalur publik tetap menolak takeaway → 400 NOT_DINE_IN',
    mintaTakeaway.status === 400 && mintaTakeaway.json.error.code === 'NOT_DINE_IN',
    `dapat ${mintaTakeaway.status} ${mintaTakeaway.text.slice(0, 120)}`);

  const dine3 = await buatOrder('08');
  const mintaBelumKonfirmasi = await req('POST', `/api/orders/code/${encodeURIComponent(dine3.order_code)}/bill-request`, { body: {} });
  check('jalur publik menolak pesanan yang belum dikonfirmasi kasir → 400 INVALID_TRANSITION',
    mintaBelumKonfirmasi.status === 400 && mintaBelumKonfirmasi.json.error.code === 'INVALID_TRANSITION',
    `dapat ${mintaBelumKonfirmasi.status} ${mintaBelumKonfirmasi.text.slice(0, 120)}`);

  // Revisi 2026-10-28: begitu kasir menerima pesanan, tamu sudah boleh minta
  // tagihan tanpa menunggu dapur selesai.
  const dineAwal = await buatOrder('07');
  await req('PATCH', `/api/orders/${dineAwal.order_id}/status`, { cookie: cashierCookie, body: { status: 'confirmed' } });
  const mintaLebihAwal = await req('POST', `/api/orders/code/${encodeURIComponent(dineAwal.order_code)}/bill-request`, { body: {} });
  check('tamu boleh minta tagihan begitu pesanan dikonfirmasi kasir → 200',
    mintaLebihAwal.status === 200 && Boolean(mintaLebihAwal.json.data.bill_requested_at),
    `dapat ${mintaLebihAwal.status} ${mintaLebihAwal.text.slice(0, 160)}`);

  await req('PATCH', `/api/orders/${dine3.order_id}/status`, { cookie: cashierCookie, body: { status: 'confirmed' } });

  // ----- Konfirmasi oleh pramusaji -----
  const konfirmasiAnonim = await req('POST', `/api/orders/${jalurTamu.id}/bill-confirm`, { body: {} });
  check('konfirmasi tagihan tanpa sesi → 401', konfirmasiAnonim.status === 401, `dapat ${konfirmasiAnonim.status}`);

  const konfirmasiKasir = await req('POST', `/api/orders/${jalurTamu.id}/bill-confirm`, { cookie: cashierCookie, body: {} });
  check('kasir tanpa hak bill.request tidak bisa mengonfirmasi → 403', konfirmasiKasir.status === 403, `dapat ${konfirmasiKasir.status}`);

  const konfirmasiTanpaPermintaan = await req('POST', `/api/orders/${dine3.order_id}/bill-confirm`, { cookie: waiterCookie, body: {} });
  check('konfirmasi tanpa permintaan tamu → 400 BILL_NOT_REQUESTED',
    konfirmasiTanpaPermintaan.status === 400 && konfirmasiTanpaPermintaan.json.error.code === 'BILL_NOT_REQUESTED',
    `dapat ${konfirmasiTanpaPermintaan.status} ${konfirmasiTanpaPermintaan.text.slice(0, 120)}`);

  const antreanSebelum = await req('GET', '/api/orders?bill=pending', { cookie: waiterCookie });
  check('antrean tagihan pramusaji (bill=pending) memuat tagihan yang baru diminta',
    antreanSebelum.status === 200 && (antreanSebelum.json.data || []).some((o) => o.id === jalurTamu.id),
    `dapat ${antreanSebelum.status}`);
  const kolomAntrean = (antreanSebelum.json.data || [])[0] || {};
  check('daftar mengirim kolom konfirmasi tagihan tanpa kolom laporan bayar yang dibatalkan',
    ['bill_confirmed_at', 'bill_confirmed_by'].every((k) => k in kolomAntrean) &&
      !('payment_notice_at' in kolomAntrean) && !('payment_notice_by' in kolomAntrean),
    Object.keys(kolomAntrean).join(','));
  const billSalahLagi = await req('GET', '/api/orders?bill=entah', { cookie: cashierCookie });
  check('filter bill nilai asing tetap → 400', billSalahLagi.status === 400, `dapat ${billSalahLagi.status}`);

  const konfirmasi = await req('POST', `/api/orders/${jalurTamu.id}/bill-confirm`, { cookie: waiterCookie, body: {} });
  check('pramusaji mengonfirmasi pengiriman tagihan → 200', konfirmasi.status === 200, `dapat ${konfirmasi.status} ${konfirmasi.text.slice(0, 160)}`);
  const barisKonfirmasi = (await q('SELECT bill_confirmed_at, bill_confirmed_by, bill_requested_by, status FROM orders WHERE id=?', [jalurTamu.id]))[0];
  check('bill_confirmed_by diambil dari sesi, bukan body',
    barisKonfirmasi.bill_confirmed_by === 'Rani Pramusaji', String(barisKonfirmasi.bill_confirmed_by));
  check('waktu konfirmasi terisi', Boolean(barisKonfirmasi.bill_confirmed_at), String(barisKonfirmasi.bill_confirmed_at));
  check('konfirmasi tidak menimpa catatan siapa yang meminta',
    barisKonfirmasi.bill_requested_by === 'tamu (QR)', String(barisKonfirmasi.bill_requested_by));
  check('konfirmasi tagihan BUKAN pembayaran dan tidak mengubah status pesanan',
    barisKonfirmasi.status === 'ready', String(barisKonfirmasi.status));

  const waktuKonfirmasi = barisKonfirmasi.bill_confirmed_at;
  await new Promise((r) => setTimeout(r, 1100));
  const konfirmasiUlang = await req('POST', `/api/orders/${jalurTamu.id}/bill-confirm`, { cookie: adminCookie, body: {} });
  const barisKonfirmasiUlang = (await q('SELECT bill_confirmed_at, bill_confirmed_by FROM orders WHERE id=?', [jalurTamu.id]))[0];
  check('konfirmasi ulang tetap 200', konfirmasiUlang.status === 200, `dapat ${konfirmasiUlang.status}`);
  check('waktu & pelaku konfirmasi pertama dipertahankan',
    barisKonfirmasiUlang.bill_confirmed_at === waktuKonfirmasi && barisKonfirmasiUlang.bill_confirmed_by === 'Rani Pramusaji',
    JSON.stringify(barisKonfirmasiUlang));

  const antreanSesudah = await req('GET', '/api/orders?bill=pending', { cookie: waiterCookie });
  check('tagihan yang sudah dikonfirmasi TETAP di antrean pramusaji sampai kasir menandai lunas',
    (antreanSesudah.json.data || []).some((o) => o.id === jalurTamu.id),
    JSON.stringify((antreanSesudah.json.data || []).map((o) => o.id)));
  const antreanKasir = await req('GET', '/api/orders?bill=pending', { cookie: cashierCookie });
  check('tagihan tetap di antrean kasir sampai benar-benar dibayar',
    (antreanKasir.json.data || []).some((o) => o.id === jalurTamu.id), JSON.stringify((antreanKasir.json.data || []).map((o) => o.id)));

  const lunasTamu = await req('PATCH', `/api/orders/${jalurTamu.id}/payment`, { cookie: cashierCookie, body: { payment_status: 'paid' } });
  check('kasir menerima tunai di meja → 200', lunasTamu.status === 200, `dapat ${lunasTamu.status}`);
  const konfirmasiSetelahLunas = await req('POST', `/api/orders/${jalurTamu.id}/bill-confirm`, { cookie: waiterCookie, body: {} });
  check('konfirmasi tagihan pesanan lunas → 400 ALREADY_PAID',
    konfirmasiSetelahLunas.status === 400 && konfirmasiSetelahLunas.json.error.code === 'ALREADY_PAID',
    `dapat ${konfirmasiSetelahLunas.status} ${konfirmasiSetelahLunas.text.slice(0, 120)}`);
  const mintaSetelahLunas = await req('POST', `/api/orders/code/${encodeURIComponent(jalurTamu.code)}/bill-request`, { body: {} });
  check('tamu minta tagihan setelah lunas → 400 ALREADY_PAID',
    mintaSetelahLunas.status === 400 && mintaSetelahLunas.json.error.code === 'ALREADY_PAID',
    `dapat ${mintaSetelahLunas.status}`);

  const auditKonfirmasi = await q("SELECT action, actor, meta FROM audit_logs WHERE action='bill.confirmed' ORDER BY id DESC LIMIT 2");
  check('audit bill.confirmed tercatat dengan pelaku dari sesi',
    auditKonfirmasi.length >= 1 && auditKonfirmasi.some((a) => a.actor === 'Rani Pramusaji'),
    JSON.stringify(auditKonfirmasi.map((a) => a.actor)));
  const auditTamu = await q("SELECT actor FROM audit_logs WHERE action='bill.requested' AND actor='tamu (QR)'");
  check('audit membedakan permintaan tamu dari permintaan staf', auditTamu.length >= 1, JSON.stringify(auditTamu));

  // ----- Realtime jalur baru -----
  const jalurTamu2 = await jalurHinggaReady('07');
  const wSock2 = openSocket(waiterCookie);
  await connected(wSock2);
  check('socket: pramusaji masuk room waiter (sesi kedua)', (await ask(wSock2, 'waiter:watch', {})).ok === true);
  const cSock2 = openSocket(cashierCookie);
  await connected(cSock2);
  await ask(cSock2, 'kasir:watch', {});

  const nantikanBillPramusaji = listen(wSock2, 'bill:requested');
  const mintaTamu2 = await req('POST', `/api/orders/code/${encodeURIComponent(jalurTamu2.code)}/bill-request`, { body: {} });
  const gotBillWaiter = await nantikanBillPramusaji;
  check('socket: pramusaji menerima bill:requested dari permintaan tamu',
    Boolean(gotBillWaiter) && gotBillWaiter.id === jalurTamu2.id, JSON.stringify(gotBillWaiter));
  check('payload bill:requested tidak membocorkan telepon tamu',
    Boolean(gotBillWaiter) && !JSON.stringify(gotBillWaiter).includes('081234567890'), JSON.stringify(gotBillWaiter));

  const nantikanKonfirmasiKasir = listen(cSock2, 'bill:confirmed');
  const konfirmasi2 = await req('POST', `/api/orders/${jalurTamu2.id}/bill-confirm`, { cookie: waiterCookie, body: {} });
  const gotConfirmed = await nantikanKonfirmasiKasir;
  check('socket: kasir menerima bill:confirmed saat pramusaji konfirmasi',
    Boolean(gotConfirmed) && gotConfirmed.id === jalurTamu2.id && Boolean(gotConfirmed.bill_confirmed_at), JSON.stringify(gotConfirmed));
  check('rangkaian realtime jalur baru berjalan tanpa error HTTP',
    mintaTamu2.status === 200 && konfirmasi2.status === 200, `${mintaTamu2.status}/${konfirmasi2.status}`);

  wSock2.close();
  cSock2.close();

  // =========================================================
  section('I. Pesanan sampai ke meja → kasir menutup status akhir');
  // =========================================================
  // Revisi 2026-10-28: laporan pembayaran pramusaji dibatalkan karena uang
  // tunai diserahkan langsung ke kasir. Pramusaji memakai aksi antar yang sudah
  // ada untuk menandai "pesanan sudah sampai ke meja" (PATCH /:id/serve),
  // kasir menerima order:served, melunasi, lalu menutup status akhir
  // (served → completed). Endpoint laporan bayar harus benar-benar hilang.
  const jalurSampai = await jalurHinggaReady('07');
  const mintaSampai = await req('POST', `/api/orders/code/${encodeURIComponent(jalurSampai.code)}/bill-request`, { body: {} });
  const konfirmasiSampai = await req('POST', `/api/orders/${jalurSampai.id}/bill-confirm`, { cookie: waiterCookie, body: {} });
  check('persiapan: tagihan diminta tamu lalu dikonfirmasi pramusaji',
    mintaSampai.status === 200 && konfirmasiSampai.status === 200,
    `${mintaSampai.status}/${konfirmasiSampai.status}`);

  const laporLama = await req('POST', `/api/orders/${jalurSampai.id}/payment-notice`, { cookie: waiterCookie, body: {} });
  check('endpoint laporan pembayaran pramusaji sudah dihapus → 404', laporLama.status === 404, `dapat ${laporLama.status}`);

  // ----- Realtime: kasir, pramusaji lain, dan tamu di room order -----
  const wSock3 = openSocket(waiterCookie);
  await connected(wSock3);
  await ask(wSock3, 'waiter:watch', {});
  const cSock3 = openSocket(cashierCookie);
  await connected(cSock3);
  await ask(cSock3, 'kasir:watch', {});
  const pSock = openSocket(null);
  await connected(pSock);
  const watchPub3 = await ask(pSock, 'order:watch', { code: jalurSampai.code });
  check('socket: tamu bergabung ke room pesanan untuk memantau kedatangan', watchPub3.ok === true, JSON.stringify(watchPub3));

  const nWaiterSampai = listen(wSock3, 'order:status-updated');
  const nKasirSampai = listen(cSock3, 'order:served');
  const nPublikSampai = listen(pSock, 'order:status-updated');

  const sampai = await req('PATCH', `/api/orders/${jalurSampai.id}/serve`, { cookie: waiterCookie, body: {} });
  const gotWaiterSampai = await nWaiterSampai;
  const gotKasirSampai = await nKasirSampai;
  const gotPublikSampai = await nPublikSampai;

  check('pramusaji menandai pesanan sudah sampai ke meja → 200 served',
    sampai.status === 200 && sampai.json.data.status === 'served',
    `dapat ${sampai.status} ${sampai.text.slice(0, 160)}`);
  check('socket: kasir menerima order:served sebagai penanda pesanan sampai',
    Boolean(gotKasirSampai) && gotKasirSampai.id === jalurSampai.id && gotKasirSampai.status === 'served',
    JSON.stringify(gotKasirSampai));
  check('order:served membawa meja, pelaku, dan status pembayaran untuk layar kasir',
    Boolean(gotKasirSampai) && gotKasirSampai.table_number === '07' &&
      gotKasirSampai.served_by === 'Rani Pramusaji' && gotKasirSampai.payment_status === 'unpaid',
    JSON.stringify(gotKasirSampai));
  check('payload order:served tidak membocorkan nomor telepon',
    Boolean(gotKasirSampai) && !JSON.stringify(gotKasirSampai).includes('081234567890'), JSON.stringify(gotKasirSampai));
  check('socket: pramusaji & tamu menerima status served saat pesanan sampai',
    Boolean(gotWaiterSampai) && gotWaiterSampai.status === 'served' &&
      Boolean(gotPublikSampai) && gotPublikSampai.status === 'served',
    JSON.stringify({ waiter: gotWaiterSampai && gotWaiterSampai.status, publik: gotPublikSampai && gotPublikSampai.status }));

  const barisSampai = (await q(
    'SELECT status, served_at, served_by, payment_status, paid_at, closed_by, bill_confirmed_at FROM orders WHERE id=?',
    [jalurSampai.id]
  ))[0];
  check('status tersimpan served dengan waktu & pelaku dari sesi',
    barisSampai.status === 'served' && Boolean(barisSampai.served_at) && barisSampai.served_by === 'Rani Pramusaji',
    JSON.stringify(barisSampai));
  check('sampai ke meja TIDAK mencatat pembayaran apa pun',
    barisSampai.payment_status === 'unpaid' && barisSampai.paid_at === null && barisSampai.closed_by === null,
    JSON.stringify(barisSampai));

  const detailSampai = await req('GET', `/api/orders/${jalurSampai.id}`, { cookie: cashierCookie });
  check('detail pesanan membawa served_at/by untuk layar kasir',
    detailSampai.status === 200 && Boolean(detailSampai.json.data.served_at) &&
      detailSampai.json.data.served_by === 'Rani Pramusaji',
    JSON.stringify(detailSampai.json && detailSampai.json.data));
  check('kolom laporan bayar lama tetap kosong (tidak dikarang server)',
    detailSampai.json.data.payment_notice_at === null && detailSampai.json.data.payment_notice_by === null,
    JSON.stringify({ at: detailSampai.json.data.payment_notice_at, by: detailSampai.json.data.payment_notice_by }));

  const antreanSampai = await req('GET', '/api/orders?bill=pending', { cookie: waiterCookie });
  const barisAntreanSampai = (antreanSampai.json.data || []).find((o) => o.id === jalurSampai.id);
  check('tagihan tetap tampil sampai kasir menandai lunas',
    Boolean(barisAntreanSampai), JSON.stringify((antreanSampai.json.data || []).map((o) => o.id)));
  check('antrean tidak lagi membawa kolom laporan bayar',
    Boolean(barisAntreanSampai) && !('payment_notice_at' in barisAntreanSampai) && !('payment_notice_by' in barisAntreanSampai),
    Object.keys(barisAntreanSampai || {}).join(','));

  const lunasSampai = await req('PATCH', `/api/orders/${jalurSampai.id}/payment`, { cookie: cashierCookie, body: { payment_status: 'paid' } });
  const selesaiSampai = await req('PATCH', `/api/orders/${jalurSampai.id}/status`, { cookie: cashierCookie, body: { status: 'completed' } });
  check('kasir melunasi lalu menyelesaikan status akhir dari served → completed',
    lunasSampai.status === 200 && lunasSampai.json.data.payment_status === 'paid' &&
      selesaiSampai.status === 200 && selesaiSampai.json.data.status === 'completed',
    `${lunasSampai.status}/${selesaiSampai.status} ${selesaiSampai.text.slice(0, 120)}`);

  const barisSelesaiSampai = (await q(
    'SELECT status, served_at, payment_status, paid_at, closed_by FROM orders WHERE id=?',
    [jalurSampai.id]
  ))[0];
  check('status akhir tersimpan dan jejak sampai ke meja tidak hilang',
    barisSelesaiSampai.status === 'completed' && Boolean(barisSelesaiSampai.served_at) &&
      barisSelesaiSampai.payment_status === 'paid' && Boolean(barisSelesaiSampai.paid_at) &&
      barisSelesaiSampai.closed_by === 'Kasir Uji', JSON.stringify(barisSelesaiSampai));

  const auditSampai = await q("SELECT action, actor, meta FROM audit_logs WHERE action='order.served' AND actor='Rani Pramusaji' ORDER BY id DESC LIMIT 1");
  check('audit order.served mencatat pesanan yang sampai ke meja',
    auditSampai.length === 1 && /"to":"served"/.test(auditSampai[0].meta || ''), JSON.stringify(auditSampai));
  const auditLaporLama = await q("SELECT COUNT(*) n FROM audit_logs WHERE action='payment.noticed'");
  check('tidak ada lagi audit laporan pembayaran pramusaji', auditLaporLama[0].n === 0, JSON.stringify(auditLaporLama));

  wSock3.close();
  cSock3.close();
  pSock.close();

  console.log('\n============================================');
  console.log(`PASS: ${passed}   FAIL: ${failed}`);
  console.log('============================================');
  if (failed) {
    console.log('Rincian gagal:');
    failures.forEach((f) => console.log(' - ' + f));
  }

  // Database uji ditutup lebih dulu agar file-nya bisa dihapus pada Windows.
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
