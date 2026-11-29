// Router utama. Semua sub-route di-mount di sini agar server.js tetap rapi.

const express = require('express');
const router = express.Router();
const healthController = require('../controllers/health.controller');
const { attachUser, originGuard } = require('../middleware/auth');

// Phase 1 — sesi dibaca sekali per request (req.user) dan request mutasi
// dicek Origin/Referer-nya. Keduanya tidak mengganggu endpoint publik:
// tanpa cookie, req.user tetap null dan route publik tidak memakainya.
router.use(attachUser);
router.use(originGuard);

// GET /api/health — pemeriksaan publik
router.get('/health', healthController.getHealth);

// Identitas situs (publik): merek, kontak, palet, font untuk frontend.
// Sumbernya backend/config/site.config.json — satu file per instalasi klien.
router.use('/site', require('./site.routes'));

// Phase 1 — Autentikasi (login/logout/me)
router.use('/auth', require('./auth.routes'));

// V2 — Category & Product API
router.use('/categories', require('./categories.routes'));
router.use('/products', require('./products.routes'));

// V5 — Order API
router.use('/orders', require('./orders.routes'));

// V7 — Payment / QRIS API
router.use('/payments', require('./payments.routes'));

// V8 — Table management (kasir)
router.use('/tables', require('./tables.routes'));

// V8 — Restaurant settings (kasir, bersama antar-perangkat)
router.use('/settings', require('./settings.routes'));

// V8 — Cashier shifts (Phase 1: satu shift per kasir)
router.use('/shifts', require('./shift.routes'));

// Panel admin — akun karyawan & kinerja per akun (khusus role admin).
router.use('/users', require('./users.routes'));

module.exports = router;
