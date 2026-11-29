// Route Payments — pembayaran online (V7; Midtrans Snap §13.29).
// Path webhook harus sama persis dengan raw-body parser di server.js agar
// tanda tangan bisa diverifikasi terhadap byte persis dari provider.

const express = require('express');
const router = express.Router();
const controller = require('../controllers/payments.controller');

// GET /api/payments/config — mode pembayaran publik (demo/live).
router.get('/config', controller.getConfig);

// POST /api/payments/qris — buat/ambil transaksi pembayaran online untuk
// sebuah order. Nama lama dipertahankan; respons live berisi redirect Snap.
router.post('/qris', controller.createQris);

// POST /api/payments/snap — sama, nama eksplisit untuk provider Midtrans Snap.
router.post('/snap', controller.createSnap);

// GET /api/payments/code/:orderCode — status pembayaran lewat kode order.
router.get('/code/:orderCode', controller.getByCode);

// GET /api/payments/code/:orderCode/status — cek status langsung ke Midtrans.
router.get('/code/:orderCode/status', controller.refreshByCode);

// GET /api/payments/order/:orderId — status pembayaran lewat ID order.
router.get('/order/:orderId', controller.getByOrder);

// POST /api/payments/webhook/qris — callback provider lama (mode live).
router.post('/webhook/qris', controller.webhook);

// POST /api/payments/webhook/midtrans — callback Midtrans (signature SHA512).
router.post('/webhook/midtrans', controller.webhook);

module.exports = router;
