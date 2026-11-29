// Controller Tables — validasi input + format response untuk manajemen meja.
// Aturan penting (spec §4/§37):
//  - Meja TIDAK boleh dijadikan 'available' selama masih punya order aktif
//    yang belum selesai, kecuali dikirim flag force (tindakan khusus yang
//    di frontend selalu lewat konfirmasi dulu).
//  - Meja dengan order aktif tidak boleh dihapus (selesaikan order dulu).
// Info order aktif selalu berasal dari data order aktual (lihat table.model).

const asyncHandler = require('../utils/asyncHandler');
const Table = require('../models/table.model');

const STATUSES = ['available', 'occupied', 'reserved', 'cleaning'];
const TABLE_NUMBER_MAX = 12;

function isValidStatus(s) {
  return STATUSES.includes(s);
}

function normalizeTableNumber(raw) {
  if (raw == null) return '';
  return String(raw).trim();
}

// Nomor meja: huruf/angka/tanda sambung, panjang wajar. Bukan teks bebas.
function isValidTableNumber(num) {
  return num.length > 0 && num.length <= TABLE_NUMBER_MAX && /^[A-Za-z0-9\-]+$/.test(num);
}

function fail(res, status, message, code) {
  return res.status(status).json({
    success: false,
    message,
    error: code ? { code } : undefined,
  });
}

// GET /api/tables
const listTables = asyncHandler(async (req, res) => {
  const tables = await Table.findAll();
  res.json({ success: true, data: tables });
});

// GET /api/tables/:id
const getTable = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return fail(res, 404, 'Meja tidak ditemukan.', 'TABLE_NOT_FOUND');
  const table = await Table.findById(id);
  if (!table) return fail(res, 404, 'Meja tidak ditemukan.', 'TABLE_NOT_FOUND');
  res.json({ success: true, data: table });
});

// GET /api/tables/number/:number  — dipakai validasi nomor meja (QR/checkout)
const getTableByNumber = asyncHandler(async (req, res) => {
  const number = normalizeTableNumber(req.params.number);
  if (!number) return fail(res, 400, 'Nomor meja tidak valid.', 'VALIDATION_ERROR');
  const table = await Table.findByNumber(number);
  if (!table) return fail(res, 404, 'Meja tidak ditemukan.', 'TABLE_NOT_FOUND');
  res.json({ success: true, data: table });
});

// POST /api/tables  body: { table_number, status? }
const createTable = asyncHandler(async (req, res) => {
  const tableNumber = normalizeTableNumber(req.body && req.body.table_number);
  const status = (req.body && req.body.status) || 'available';

  if (!isValidTableNumber(tableNumber)) {
    return fail(res, 400, 'Nomor meja tidak valid (maks 12 karakter, huruf/angka/-).', 'VALIDATION_ERROR');
  }
  if (!isValidStatus(status)) {
    return fail(res, 400, 'Status meja tidak valid.', 'VALIDATION_ERROR');
  }

  const existing = await Table.findByNumber(tableNumber);
  if (existing) return fail(res, 409, `Meja ${tableNumber} sudah ada.`, 'TABLE_NUMBER_EXISTS');

  const id = await Table.create({ table_number: tableNumber, status });
  const table = await Table.findById(id);
  res.status(201).json({ success: true, message: 'Meja ditambahkan.', data: table });
});

// PATCH /api/tables/:id/status  body: { status, force? }
const updateTableStatus = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return fail(res, 404, 'Meja tidak ditemukan.', 'TABLE_NOT_FOUND');

  const status = req.body && req.body.status;
  const force = Boolean(req.body && req.body.force);
  if (!isValidStatus(status)) return fail(res, 400, 'Status meja tidak valid.', 'VALIDATION_ERROR');

  const table = await Table.findById(id);
  if (!table) return fail(res, 404, 'Meja tidak ditemukan.', 'TABLE_NOT_FOUND');

  // §4 — jangan biarkan meja 'available' padahal masih ada order aktif,
  // kecuali tindakan khusus (force) yang di UI selalu lewat konfirmasi.
  if (status === 'available' && table.has_active_order && !force) {
    return fail(
      res,
      409,
      'Meja masih memiliki pesanan aktif yang belum selesai. Selesaikan pesanan dulu, atau gunakan tindakan khusus untuk menandai tersedia.',
      'TABLE_HAS_ACTIVE_ORDER'
    );
  }

  await Table.updateStatus(id, status);
  const updated = await Table.findById(id);
  res.json({ success: true, message: 'Status meja diperbarui.', data: updated });
});

// PUT /api/tables/:id  body: { table_number?, qr_code?, status? }
const updateTable = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return fail(res, 404, 'Meja tidak ditemukan.', 'TABLE_NOT_FOUND');

  const table = await Table.findById(id);
  if (!table) return fail(res, 404, 'Meja tidak ditemukan.', 'TABLE_NOT_FOUND');

  const body = req.body || {};
  const nextNumber =
    body.table_number !== undefined ? normalizeTableNumber(body.table_number) : table.table_number;
  const nextStatus = body.status !== undefined ? body.status : table.status;
  const nextQr = body.qr_code !== undefined ? String(body.qr_code).trim() : table.qr_code;

  if (!isValidTableNumber(nextNumber)) {
    return fail(res, 400, 'Nomor meja tidak valid (maks 12 karakter, huruf/angka/-).', 'VALIDATION_ERROR');
  }
  if (!isValidStatus(nextStatus)) return fail(res, 400, 'Status meja tidak valid.', 'VALIDATION_ERROR');

  // Cegah duplikat nomor meja (kecuali tetap sama dengan miliknya sendiri).
  if (nextNumber !== table.table_number) {
    const clash = await Table.findByNumber(nextNumber);
    if (clash) return fail(res, 409, `Meja ${nextNumber} sudah ada.`, 'TABLE_NUMBER_EXISTS');
  }

  // §4 — sama seperti updateTableStatus bila mencoba mengubah ke available.
  if (nextStatus === 'available' && table.has_active_order && !body.force) {
    return fail(
      res,
      409,
      'Meja masih memiliki pesanan aktif yang belum selesai.',
      'TABLE_HAS_ACTIVE_ORDER'
    );
  }

  await Table.update(id, {
    table_number: nextNumber,
    qr_code: nextQr || `/order?table=${nextNumber}`,
    status: nextStatus,
  });
  const updated = await Table.findById(id);
  res.json({ success: true, message: 'Meja diperbarui.', data: updated });
});

// DELETE /api/tables/:id
const deleteTable = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return fail(res, 404, 'Meja tidak ditemukan.', 'TABLE_NOT_FOUND');

  const table = await Table.findById(id);
  if (!table) return fail(res, 404, 'Meja tidak ditemukan.', 'TABLE_NOT_FOUND');
  if (table.has_active_order) {
    return fail(
      res,
      409,
      'Meja masih memiliki pesanan aktif. Selesaikan atau batalkan pesanan sebelum menghapus meja.',
      'TABLE_HAS_ACTIVE_ORDER'
    );
  }

  await Table.delete(id);
  res.json({ success: true, message: 'Meja dihapus.' });
});

module.exports = {
  listTables,
  getTable,
  getTableByNumber,
  createTable,
  updateTableStatus,
  updateTable,
  deleteTable,
};
