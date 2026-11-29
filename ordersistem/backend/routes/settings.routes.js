// Route Settings — V8 pengaturan restoran bersama + Phase 1 autentikasi.
// Pengaturan hanya untuk admin: kasir tidak memegang settings.view maupun
// settings.manage, sehingga GET/PATCH dijawab 403.

const express = require('express');
const router = express.Router();
const controller = require('../controllers/settings.controller');
const { requireAuth, requirePermission } = require('../middleware/auth');

router.get('/', requireAuth, requirePermission('settings.view'), controller.getSettings);
router.patch('/', requireAuth, requirePermission('settings.manage'), controller.updateSettings);

module.exports = router;
