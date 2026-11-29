// Route Tables — V8 manajemen meja (admin) + Phase 1 autentikasi.
// /number/:number dideklarasikan sebelum /:id agar "number" tidak
// tertangkap sebagai parameter id numerik.
//
// Kasir hanya boleh MELIHAT meja (tables.view). Perubahan status maupun
// tambah/ubah/hapus meja adalah wewenang admin; perpindahan status meja
// sehari-hari tetap terjadi otomatis dari alur pesanan di server.
//
// Seluruh route meja bersifat INTERNAL. Validasi nomor meja saat checkout
// pelanggan dilakukan server-side di orders.controller (Table.findByNumber),
// bukan lewat endpoint ini, sehingga alur pelanggan tidak terganggu.

const express = require('express');
const router = express.Router();
const controller = require('../controllers/tables.controller');
const { requireAuth, requirePermission } = require('../middleware/auth');

router.use(requireAuth);

router.get('/', requirePermission('tables.view'), controller.listTables);
router.get('/number/:number', requirePermission('tables.view'), controller.getTableByNumber);
router.post('/', requirePermission('tables.manage'), controller.createTable);
router.get('/:id', requirePermission('tables.view'), controller.getTable);
router.patch('/:id/status', requirePermission('tables.status'), controller.updateTableStatus);
router.put('/:id', requirePermission('tables.manage'), controller.updateTable);
router.delete('/:id', requirePermission('tables.manage'), controller.deleteTable);

module.exports = router;
