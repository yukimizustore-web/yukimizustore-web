// Controller Shift — penanganan sesi shift kasir (V8 spec §18–§19).
// Phase 1: shift PER KASIR. Pemilik shift selalu diambil dari sesi
// autentikasi (req.user); field cashier_name dari browser DIABAIKAN agar
// tidak ada yang bisa mengambil alih identitas kasir lain.

const asyncHandler = require('../utils/asyncHandler');
const Shift = require('../models/shift.model');
const { logAudit } = require('../utils/auditLogger');
const { actorLabel } = require('../middleware/auth');

// Ringkasan shift yang dikirim ke frontend (tanpa data sensitif).
function publicShift(shift) {
  if (!shift) return null;
  return {
    id: shift.id,
    user_id: shift.user_id,
    cashier_name: shift.cashier_name,
    status: shift.status,
    started_at: shift.started_at,
    ended_at: shift.ended_at,
    notes: shift.notes,
    summary: shift.summary ? safeParse(shift.summary) : null,
  };
}

function safeParse(str) {
  try {
    return JSON.parse(str);
  } catch (_) {
    return null;
  }
}

function readNotes(req) {
  const notes = req.body && req.body.notes;
  return typeof notes === 'string' ? notes.trim().slice(0, 500) : '';
}

// GET /api/shifts/active — shift aktif milik pengguna yang sedang login.
const getActiveShift = asyncHandler(async (req, res) => {
  const active = await Shift.getActiveFor(req.user.user_id);
  if (!active) {
    return res.json({
      success: true,
      data: {
        active: null,
        metrics: null,
      },
    });
  }

  const metrics = await Shift.calculateShiftMetrics(active.started_at);
  return res.json({
    success: true,
    data: {
      active: publicShift(active),
      metrics,
    },
  });
});

// POST /api/shifts/start — buka shift untuk diri sendiri.
const startShift = asyncHandler(async (req, res) => {
  const notes = readNotes(req);
  const user = { id: req.user.user_id, name: req.user.name, username: req.user.username };

  try {
    const shift = await Shift.startShift(user, notes);
    await logAudit({
      action: 'shift.started',
      entity_type: 'shift',
      entity_id: shift.id,
      actor: actorLabel(req, 'Kasir'),
      meta: { user_id: user.id, started_at: shift.started_at },
    });

    return res.status(201).json({
      success: true,
      message: 'Shift berhasil dimulai.',
      data: publicShift(shift),
    });
  } catch (err) {
    return res.status(400).json({
      success: false,
      message: err.message,
      error: { code: 'SHIFT_START_FAILED' },
    });
  }
});

// GET /api/shifts/preview-close — hitung dulu, jangan langsung menutup.
const previewCloseShift = asyncHandler(async (req, res) => {
  const active = await Shift.getActiveFor(req.user.user_id);
  if (!active) {
    return res.status(404).json({
      success: false,
      message: 'Tidak ada shift yang sedang aktif.',
      error: { code: 'NO_ACTIVE_SHIFT' },
    });
  }

  const metrics = await Shift.calculateShiftMetrics(active.started_at);
  return res.json({
    success: true,
    data: {
      shift: publicShift(active),
      metrics,
      warnings: {
        in_process: metrics.in_process,
        unpaid_orders: metrics.unpaid_orders,
        has_warnings: metrics.in_process > 0 || metrics.unpaid_orders > 0,
      },
    },
  });
});

// POST /api/shifts/close — tutup shift milik sendiri (validasi pesanan tetap).
const closeShift = asyncHandler(async (req, res) => {
  const active = await Shift.getActiveFor(req.user.user_id);
  if (!active) {
    return res.status(404).json({
      success: false,
      message: 'Tidak ada shift yang sedang aktif.',
      error: { code: 'NO_ACTIVE_SHIFT' },
    });
  }

  const notes = readNotes(req);
  const force = Boolean(req.body && req.body.force);
  const metrics = await Shift.calculateShiftMetrics(active.started_at);

  // Jika ada pesanan belum selesai dan kasir belum konfirmasi force
  if (!force && (metrics.in_process > 0 || metrics.unpaid_orders > 0)) {
    return res.status(400).json({
      success: false,
      message: 'Masih ada pesanan belum selesai atau belum dibayar.',
      error: { code: 'UNFINISHED_ORDERS' },
      data: {
        in_process: metrics.in_process,
        unpaid_orders: metrics.unpaid_orders,
      },
    });
  }

  const closed = await Shift.closeShift(active.id, req.user.user_id, metrics, notes || null);
  if (!closed) {
    return res.status(403).json({
      success: false,
      message: 'Shift ini bukan milik Anda.',
      error: { code: 'FORBIDDEN' },
    });
  }

  await logAudit({
    action: 'shift.closed',
    entity_type: 'shift',
    entity_id: active.id,
    actor: actorLabel(req, 'Kasir'),
    meta: {
      user_id: req.user.user_id,
      started_at: active.started_at,
      ended_at: closed.ended_at,
      metrics,
    },
  });

  return res.json({
    success: true,
    message: 'Shift berhasil ditutup.',
    data: {
      shift: publicShift(closed),
      summary: metrics,
    },
  });
});

// GET /api/shifts/history — kasir melihat shift miliknya; admin melihat semua.
const getShiftHistory = asyncHandler(async (req, res) => {
  const seesAll = req.user.role === 'admin';
  const history = await Shift.getShiftHistory(15, seesAll ? null : req.user.user_id);
  return res.json({
    success: true,
    data: history.map(publicShift),
  });
});

module.exports = {
  getActiveShift,
  startShift,
  previewCloseShift,
  closeShift,
  getShiftHistory,
};
