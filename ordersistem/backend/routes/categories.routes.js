// Route Category — memetakan HTTP method + path ke controller.
// Phase 1: pembacaan tetap publik (dipakai menu pelanggan). Penulisan
// dibatasi admin — tidak ada UI kasir untuk mengelola kategori, sehingga
// tidak ada izin baru yang diberikan ke role lain.

const express = require('express');
const router = express.Router();
const controller = require('../controllers/categories.controller');
const { requireAuth, requirePermission } = require('../middleware/auth');

router.get('/', controller.getAll);
router.get('/:id', controller.getById);
router.post('/', requireAuth, requirePermission('categories.manage'), controller.create);
router.put('/:id', requireAuth, requirePermission('categories.manage'), controller.update);
router.delete('/:id', requireAuth, requirePermission('categories.manage'), controller.remove);

module.exports = router;
