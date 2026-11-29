// Route Shift — sesi kerja kasir (V8 spec §18–§19; Phase 1: per kasir).
// Semua endpoint butuh sesi. Pemilik shift ditentukan backend dari sesi,
// bukan dari nama yang dikirim browser.

const express = require('express');
const router = express.Router();
const controller = require('../controllers/shift.controller');
const { requireAuth, requirePermission } = require('../middleware/auth');

router.use(requireAuth);

router.get('/active', requirePermission('shift.manage'), controller.getActiveShift);
router.post('/start', requirePermission('shift.manage'), controller.startShift);
router.get('/preview-close', requirePermission('shift.manage'), controller.previewCloseShift);
router.post('/close', requirePermission('shift.manage'), controller.closeShift);
router.get('/history', requirePermission('shift.history'), controller.getShiftHistory);

module.exports = router;
