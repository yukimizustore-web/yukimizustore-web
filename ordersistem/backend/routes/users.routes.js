// Route panel admin — akun karyawan & kinerja per akun.
// Seluruh endpoint hanya untuk role admin (izin users.view/users.manage).
// Otorisasi diputuskan backend dari sesi, bukan dari role di browser.

const express = require('express');
const router = express.Router();
const { requirePermission } = require('../middleware/auth');
const controller = require('../controllers/user.controller');

router.get('/', requirePermission('users.view'), controller.listUsers);
router.get('/performance', requirePermission('users.view'), controller.getPerformance);

router.post('/', requirePermission('users.manage'), controller.createUser);
router.patch('/:id', requirePermission('users.manage'), controller.updateUser);
router.post('/:id/password', requirePermission('users.manage'), controller.resetPassword);

module.exports = router;
