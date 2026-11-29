// Controller Settings — pengaturan restoran (spec §16-§17).
// Bagian pembayaran dilaporkan apa adanya dari PaymentService.publicConfig():
// tidak pernah mengklaim QRIS live sudah terhubung bila belum dikonfigurasi.

const asyncHandler = require('../utils/asyncHandler');
const Settings = require('../models/settings.model');
const PaymentService = require('../services/payment/payment.service');

// Status QRIS jujur berdasarkan mode + apakah kredensial live lengkap.
function buildPaymentInfo(settings) {
  const cfg = PaymentService.publicConfig();
  let qrisStatus;
  let qrisLabel;
  if (cfg.mode === 'live' && cfg.liveConfigured) {
    qrisStatus = 'active';
    qrisLabel = 'Aktif';
  } else if (cfg.mode === 'demo') {
    qrisStatus = 'demo';
    qrisLabel = 'Demo';
  } else {
    qrisStatus = 'not_configured';
    qrisLabel = 'Belum dikonfigurasi';
  }

  return {
    cashier_enabled: Boolean(settings.cashier_payment_enabled),
    qris_mode: cfg.mode,
    qris_live_configured: Boolean(cfg.liveConfigured),
    qris_status: qrisStatus,
    qris_label: qrisLabel,
  };
}

async function payload() {
  const settings = await Settings.getAll();
  return { settings, payment: buildPaymentInfo(settings) };
}

// GET /api/settings
const getSettings = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await payload() });
});

// PATCH /api/settings  body: subset key yang diizinkan
const updateSettings = asyncHandler(async (req, res) => {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ success: false, message: 'Body request tidak valid.' });
  }

  const known = Object.keys(body).filter((k) => Settings.ALLOWED_KEYS.includes(k));
  if (known.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Tidak ada pengaturan valid yang dikirim.',
      error: { code: 'VALIDATION_ERROR' },
    });
  }

  const patch = {};
  for (const k of known) patch[k] = body[k];
  await Settings.setMany(patch);

  res.json({ success: true, message: 'Pengaturan disimpan.', data: await payload() });
});

module.exports = { getSettings, updateSettings };
