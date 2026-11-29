// Route publik: identitas situs untuk frontend (merek, kontak, palet, font).
const express = require('express');
const controller = require('../controllers/site.controller');

const router = express.Router();

router.get('/', controller.getSite);

module.exports = router;
