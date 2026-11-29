// Route Product — memetakan HTTP method + path ke controller.
// Phase 1: pembacaan tetap publik (dipakai menu pelanggan), penulisan butuh
// sesi dengan izin products.manage — hanya admin. Kasir hanya dapat melihat
// daftar menu; UI kasir menyembunyikan tombol tambah/edit/hapusnya.

const express = require('express');
const router = express.Router();
const controller = require('../controllers/products.controller');
const { requireAuth, requirePermission } = require('../middleware/auth');

router.get('/', controller.getAll);
router.get('/:id', controller.getById);
router.post('/', requireAuth, requirePermission('products.manage'), controller.create);
router.put('/:id', requireAuth, requirePermission('products.manage'), controller.update);
router.patch(
  '/:id/availability',
  requireAuth,
  requirePermission('products.manage'),
  controller.updateAvailability
);
router.delete('/:id', requireAuth, requirePermission('products.manage'), controller.remove);

module.exports = router;
