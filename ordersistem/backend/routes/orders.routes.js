// Route Orders — V5 Order API + V6 Kasir/POS + Phase 1 (autentikasi).
// Route /code/:orderCode dideklarasikan sebelum /:id
// agar "code" tidak tertangkap sebagai parameter id.
//
// Pembagian akses:
//  - PUBLIK (dipakai alur pelanggan): POST / (checkout), GET /code/:orderCode
//    (pelacakan pesanan lewat kode).
//  - INTERNAL (butuh sesi): daftar order, riwayat, statistik, dapur, detail,
//    perubahan status, antar pesanan (orders.serve), minta bill
//    (bill.request), perubahan pembayaran, dan pembersihan daftar aktif.

const express = require('express');
const router = express.Router();
const controller = require('../controllers/orders.controller');
const { requireAuth, requirePermission } = require('../middleware/auth');

// POST /api/orders — buat order baru (transaction: orders + order_items).
// Tetap publik: inilah jalur checkout pelanggan dari QR menu.
router.post('/', controller.createOrder);

// POST /api/orders/staff — pramusaji/kasir/admin mencatat pesanan untuk tamu.
// Validasi dan kalkulasi harga identik dengan checkout pelanggan; bedanya
// jalur ini wajib sesi (izin orders.create) dan mengisi handled_by dari
// pemegang sesi, bukan dari body. Dideklarasikan sebelum /:id.
router.post(
  '/staff',
  requireAuth,
  requirePermission('orders.create'),
  controller.createStaffOrder
);

// GET /api/orders — daftar order untuk dashboard kasir (V6) + filter query
router.get('/', requireAuth, requirePermission('orders.view'), controller.listOrders);

// GET /api/orders/history — riwayat order selesai/batal (V8), paginasi server.
// Dideklarasikan sebelum /:id agar "history" tidak dianggap sebagai id.
router.get(
  '/history',
  requireAuth,
  requirePermission('orders.history'),
  controller.listHistory
);

// GET /api/orders/stats — ringkasan penjualan & operasional kasir (V8)
router.get('/stats', requireAuth, requirePermission('orders.stats'), controller.getDashboardStats);

// GET /api/orders/kitchen — order aktif untuk Kitchen Display (V8 §32).
// Dideklarasikan sebelum /:id agar "kitchen" tidak dianggap sebagai id.
router.get(
  '/kitchen',
  requireAuth,
  requirePermission('kitchen.view'),
  controller.listKitchenOrders
);

// Pesanan final yang belum dibersihkan untuk panel kerja Dapur.
router.get(
  '/kitchen/final',
  requireAuth,
  requirePermission('kitchen.view'),
  controller.listKitchenFinalOrders
);

// POST /api/orders/clear-finished — keluarkan semua pesanan final (completed/
// cancelled) dari daftar aktif dashboard. Tidak menghapus data: pesanan itu
// tetap tersimpan dan tetap tampil di GET /api/orders/history.
// Dideklarasikan sebelum /:id agar "clear-finished" tidak dianggap id.
router.post(
  '/clear-finished',
  requireAuth,
  requirePermission(['orders.clear', 'kitchen.clear']),
  controller.clearFinishedFromDashboard
);

// GET /api/orders/code/:orderCode — ambil order berdasarkan kode order.
// Tetap publik: dipakai halaman pelacakan pesanan pelanggan.
router.get('/code/:orderCode', controller.getOrderByCode);

// POST /api/orders/code/:orderCode/bill-request — PUBLIK: tamu menekan "Minta
// Tagihan" di halaman status pesanannya. Sama seperti halaman lacak dan QRIS,
// kepercayaan cukup pada kode order MZ-… yang benar; aturannya (dine-in,
// belum lunas, sudah dikonfirmasi kasir) ditegakkan server dan idempoten.
router.post('/code/:orderCode/bill-request', controller.requestBillByCode);

// PATCH /api/orders/:id/status — ubah status order.
// Kasir/admin: seluruh transisi yang diizinkan. Dapur: hanya transisi dapur.
router.patch(
  '/:id/status',
  requireAuth,
  requirePermission(['orders.status', 'kitchen.advance']),
  controller.updateStatus
);

// PATCH /api/orders/:id/payment — ubah status pembayaran (khusus kasir/admin).
// Untuk pesanan bermetode online, jalur ini sengaja ditolak controller:
// status lunasnya hanya boleh datang dari provider.
router.patch(
  '/:id/payment',
  requireAuth,
  requirePermission('orders.payment'),
  controller.updatePayment
);

// PATCH /api/orders/:id/payment-method — pindahkan pesanan online yang
// transaksinya kedaluwarsa/gagal menjadi "Bayar di Kasir", supaya kasir boleh
// mencatat pelunasan tunai. Izin yang sama dengan perubahan status pembayaran.
router.patch(
  '/:id/payment-method',
  requireAuth,
  requirePermission('orders.payment'),
  controller.updatePaymentMethod
);

// PATCH /api/orders/:id/serve — pramusaji/admin menandai pesanan ready
// sudah diantar ke meja. Waktu dan pelaku diambil dari sesi, bukan dari body.
router.patch(
  '/:id/serve',
  requireAuth,
  requirePermission('orders.serve'),
  controller.serveOrder
);

// POST /api/orders/:id/bill-request — staf mencatat permintaan tagihan tamu
// (mis. tamu memanggil pramusaji alih-alih memindai QR). Aturannya sama dengan
// jalur publik; yang berbeda hanya penemunya (id + sesi) dan siapa yang tercatat.
router.post(
  '/:id/bill-request',
  requireAuth,
  requirePermission('bill.request'),
  controller.requestBill
);

// POST /api/orders/:id/bill-confirm — pramusaji mengonfirmasi bahwa ia akan
// mengambil cetakan tagihan di kasir dan mengantarkannya ke meja. Nama
// pramusaji diambil dari sesi, bukan dari body.
router.post(
  '/:id/bill-confirm',
  requireAuth,
  requirePermission('bill.request'),
  controller.confirmBill
);

// PATCH /api/orders/:id/clear — keluarkan satu pesanan final dari daftar aktif.
// Status final dibaca ulang dari database, bukan dari body request.
router.patch(
  '/:id/clear',
  requireAuth,
  requirePermission(['orders.clear', 'kitchen.clear']),
  controller.clearFromDashboard
);

// GET /api/orders/:id — ambil order berdasarkan ID (internal)
router.get('/:id', requireAuth, requirePermission('orders.view'), controller.getOrderById);

module.exports = router;
