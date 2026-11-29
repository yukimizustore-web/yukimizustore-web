// Realtime layer (Socket.IO) — V7, diperketat pada Phase 1.
// Menyediakan kanal push untuk update status & pembayaran pesanan agar
// customer tidak perlu refresh. Payload sengaja minimal (tidak memuat
// data sensitif seperti nomor WhatsApp penuh / detail pembayaran).
//
// Akses room:
//  - room order:<id>  → publik, tetapi hanya bisa dimasuki dengan kode order
//    yang benar-benar ada (divalidasi server-side).
//  - room kasir       → INTERNAL. Sejak Phase 1 membutuhkan sesi login yang
//    sah (cookie handshake). Syaratnya hak kerja ruang kasir/dapur:
//    orders.status (kasir/admin) atau kitchen.advance (dapur/admin).
//    Klien anonim tidak bisa masuk hanya dengan mengirim event.
//  - room waiter      → INTERNAL, sejak alur Waiter → Kitchen → Kasir.
//    Syaratnya izin orders.serve (pramusaji/admin). Room ini membawa kabar
//    yang perlu dibaca pramusaji: pesanan siap diantar, permintaan tagihan
//    dari tamu, konfirmasi sesama rekan, dan perubahan pembayaran (agar
//    antrean tagihannya tidak menampilkan pesanan yang sudah lunas).
// Semua identitas & role dibaca dari sesi di cookie handshake, BUKAN dari
// payload kiriman klien.

const { Server } = require('socket.io');
const Order = require('./models/order.model');
const { userFromCookieHeader } = require('./middleware/auth');
const { canAny, can } = require('./utils/roles');

let io = null;

function failAck(ack, reason) {
  if (typeof ack === 'function') ack({ ok: false, reason });
}

function initRealtime(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: '*' },
    // websocket dulu, fallback polling ditangani otomatis oleh socket.io.
    transports: ['websocket', 'polling'],
  });

  io.on('connection', (socket) => {
    // Customer meminta dipantau untuk satu order. Kode divalidasi server-side;
    // tanpa order yang benar-benar ada, socket tidak bergabung ke room apa pun.
    socket.on('order:watch', async (payload, ack) => {
      try {
        const code =
          payload && typeof payload === 'object' ? String(payload.code || '').trim() : '';
        if (!code) return failAck(ack, 'NO_CODE');

        const order = await Order.getOrderByCode(code);
        if (!order) return failAck(ack, 'NOT_FOUND');

        await socket.join('order:' + order.id);
        if (typeof ack === 'function') ack({ ok: true, orderId: order.id });
      } catch {
        failAck(ack, 'ERROR');
      }
    });

    // Staff (kasir/dapur/admin) bergabung ke room broadcast internal.
    // Identitas & role dibaca dari sesi di cookie handshake — BUKAN dari
    // payload kiriman klien, jadi user_id/role tidak bisa dipalsukan.
    // Syaratnya hak kerja ruang kasir/dapur: kasir/admin (orders.status)
    // maupun dapur (kitchen.advance) boleh, pramusaji dan tanpa sesi tidak.
    socket.on('kasir:watch', async (payload, ack) => {
      try {
        const user = await userFromCookieHeader(socket.handshake.headers.cookie);
        if (!user) return failAck(ack, 'UNAUTHORIZED');
        if (!canAny(user.role, ['orders.status', 'kitchen.advance'])) return failAck(ack, 'FORBIDDEN');

        socket.data.user = { id: user.user_id, role: user.role };
        await socket.join('kasir');
        if (typeof ack === 'function') ack({ ok: true, role: user.role });
      } catch {
        failAck(ack, 'ERROR');
      }
    });

    // Pramusaji/admin bergabung ke room 'waiter' untuk menerima pesanan yang
    // sudah siap diantar serta permintaan tagihan dari tamu.
    socket.on('waiter:watch', async (payload, ack) => {
      try {
        const user = await userFromCookieHeader(socket.handshake.headers.cookie);
        if (!user) return failAck(ack, 'UNAUTHORIZED');
        if (!can(user.role, 'orders.serve')) return failAck(ack, 'FORBIDDEN');

        socket.data.user = { id: user.user_id, role: user.role };
        await socket.join('waiter');
        if (typeof ack === 'function') ack({ ok: true, role: user.role });
      } catch {
        failAck(ack, 'ERROR');
      }
    });
  });

  return io;
}

function getIo() {
  return io;
}

function minimal(order, extra) {
  const base = {
    id: order.id,
    order_code: order.order_code,
    status: order.status,
    payment_status: order.payment_status,
    updated_at: order.updated_at,
  };
  return Object.assign(base, extra || {});
}

// Dipanggil setelah status order berubah di DB.
// Room 'waiter' ikut menerima perubahan status (mereka perlu tahu pesanan
// mana yang siap diantar); pesanan yang baru jadi 'ready' juga dikirim
// sebagai 'order:ready' agar layar pramusaji bisa menampilkan notifikasi
// khusus.
function emitOrderStatus(order) {
  if (!io || !order) return;
  const payload = minimal(order);
  io.to('order:' + order.id).emit('order:status-updated', payload);
  io.to('kasir').emit('order:status-updated', payload);
  io.to('waiter').emit('order:status-updated', payload);
  if (order.status === 'ready') io.to('waiter').emit('order:ready', payload);
}

// Dipanggil setelah pramusaji menandai pesanan sudah sampai ke meja.
// Pelanggan tetap menerima status 'served' di halaman lacak pesannya.
// Room 'kasir' berisi kasir DAN dapur, jadi 'order:status-updated' dikirim ke
// room itu agar tiket di layar dapur hilang begitu pesanan sampai; event
// 'order:served' khusus dipakai kasir untuk memberi tahu bahwa pesanan sudah
// di meja dan tinggal menunggu pelunasan sebelum status akhir ditutup.
function emitOrderServed(order) {
  if (!io || !order) return;
  const payload = minimal(order, {
    table_number: order.table_number,
    total: order.total,
    payment_status: order.payment_status,
    served_at: order.served_at,
    served_by: order.served_by,
  });
  io.to('order:' + order.id).emit('order:status-updated', payload);
  io.to('waiter').emit('order:status-updated', payload);
  io.to('kasir').emit('order:status-updated', payload);
  io.to('kasir').emit('order:served', payload);
}

// Dipanggil setelah tagihan diminta (tamu lewat halaman status, atau staf
// mencatat permintaannya). Tiga pihak perlu tahu: kasir (ia yang mencetak),
// pramusaji (ia yang harus mengonfirmasi dan mengantar), dan tamu itu sendiri
// agar tombolnya tidak terlihat diam.
function emitBillRequested(order) {
  if (!io || !order) return;
  const payload = minimal(order, {
    order_type: order.order_type,
    table_number: order.table_number,
    total: order.total,
    bill_requested_at: order.bill_requested_at,
    bill_requested_by: order.bill_requested_by,
    bill_confirmed_at: order.bill_confirmed_at,
    bill_confirmed_by: order.bill_confirmed_by,
  });
  io.to('kasir').emit('bill:requested', payload);
  io.to('waiter').emit('bill:requested', payload);
  io.to('order:' + order.id).emit('bill:requested', payload);
}

// Dipanggil setelah pramusaji mengonfirmasi pengiriman tagihan. Kasir jadi
// tahu ada yang akan mengambil cetakannya, rekan pramusaji lain tahu antrean
// itu sudah diambil, dan pelanggan melihat tagihannya sedang dibawa.
function emitBillConfirmed(order) {
  if (!io || !order) return;
  const payload = minimal(order, {
    order_type: order.order_type,
    table_number: order.table_number,
    total: order.total,
    bill_requested_at: order.bill_requested_at,
    bill_requested_by: order.bill_requested_by,
    bill_confirmed_at: order.bill_confirmed_at,
    bill_confirmed_by: order.bill_confirmed_by,
  });
  io.to('kasir').emit('bill:confirmed', payload);
  io.to('waiter').emit('bill:confirmed', payload);
  io.to('order:' + order.id).emit('bill:confirmed', payload);
}

// Dipanggil setelah status pembayaran berubah di DB. Room 'waiter' ikut
// menerima supaya antrean tagihan pramusaji tidak menampilkan pesanan yang
// baru saja dilunasi kasir.
function emitOrderPayment(order) {
  if (!io || !order) return;
  const payload = minimal(order);
  io.to('order:' + order.id).emit('order:payment-updated', payload);
  io.to('kasir').emit('order:payment-updated', payload);
  io.to('waiter').emit('order:payment-updated', payload);
}

// Dipanggil setelah order baru dibuat — hanya ke room kasir agar pesanan
// langsung muncul tanpa refresh. Tidak dibroadcast ke publik.
function emitOrderCreated(order) {
  if (!io || !order) return;
  io.to('kasir').emit('order:created', minimal(order));
}

// Dipanggil setelah pesanan final dibersihkan dari daftar aktif dashboard.
// Isinya hanya penanda (siapa/berapa), BUKAN data pelanggan, dan hanya ke
// room internal kasir — supaya dashboard kasir lain ikut memperbarui daftar.
function emitDashboardCleared(payload) {
  if (!io || !payload) return;
  io.to('kasir').emit('order:cleared', payload);
}

module.exports = {
  initRealtime,
  getIo,
  emitOrderStatus,
  emitOrderServed,
  emitBillRequested,
  emitBillConfirmed,
  emitOrderPayment,
  emitOrderCreated,
  emitDashboardCleared,
};
