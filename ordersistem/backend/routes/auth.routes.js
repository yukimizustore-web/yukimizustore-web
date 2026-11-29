// Route Auth (Phase 1). Login dibatasi jumlah percobaannya; logout idempoten.

const express = require('express');
const router = express.Router();
const controller = require('../controllers/auth.controller');
const { loginLimiter } = require('../middleware/loginLimiter');
const { requireAuth } = require('../middleware/auth');

router.post('/login', loginLimiter, controller.login);
router.post('/logout', controller.logout);
router.get('/me', requireAuth, controller.me);

module.exports = router;
