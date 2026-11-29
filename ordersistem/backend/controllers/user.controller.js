// Controller panel admin — akun karyawan & kinerja per akun.
//
// Keamanan:
//  - Seluruh route dijaga requirePermission('users.view'/'users.manage') dan
//    hanya role admin yang memegang izin tersebut (lihat utils/roles.js).
//  - Password HANYA bisa di-set/reset; hash tidak pernah dikembalikan ke
//    browser, tidak pernah masuk audit, dan tidak pernah dicatat ke log.
//  - Pengaman akun: admin tidak bisa menonaktifkan/menurunkan dirinya sendiri,
//    dan sistem selalu menyisakan minimal satu admin aktif.
//  - Kinerja dihitung dari data aktual (orders, shift_sessions, audit_logs)
//    dengan filter tanggal di SQL — bukan perkiraan frontend.

const asyncHandler = require('../utils/asyncHandler');
const User = require('../models/user.model');
const Session = require('../models/session.model');
const { validatePasswordStrength } = require('../utils/password');
const { isValidRole } = require('../utils/roles');
const { logAudit } = require('../utils/auditLogger');
const { actorLabel } = require('../middleware/auth');

const ROLE_ORDER = { admin: 0, cashier: 1, kitchen: 2, waiter: 3 };
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_RANGE_DAYS = 366;

function fail(res, status, message, code) {
  return res.status(status).json({
    success: false,
    message,
    error: { code: code || 'VALIDATION_ERROR' },
  });
}

function parseId(raw) {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function wibToday() {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function addDays(dateStr, days) {
  const d = new Date(dateStr + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function daysBetween(from, to) {
  const a = Date.parse(from + 'T00:00:00Z');
  const b = Date.parse(to + 'T00:00:00Z');
  return Math.round((b - a) / 86400000);
}

function isRealDate(dateStr) {
  const parsed = new Date(dateStr + 'T00:00:00Z');
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === dateStr;
}

function readRange(query) {
  const today = wibToday();
  const from = String((query && query.from) || addDays(today, -6)).trim();
  const to = String((query && query.to) || today).trim();

  if (!DATE_RE.test(from) || !DATE_RE.test(to)) {
    return { error: 'Format tanggal harus YYYY-MM-DD.' };
  }
  if (!isRealDate(from) || !isRealDate(to)) {
    return { error: 'Tanggal tidak valid.' };
  }
  if (from > to) return { error: 'Tanggal awal tidak boleh setelah tanggal akhir.' };
  if (daysBetween(from, to) > MAX_RANGE_DAYS - 1) {
    return { error: `Rentang maksimal ${MAX_RANGE_DAYS} hari.` };
  }
  return { from, to };
}

function readName(value) {
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name) return { error: 'Nama tampilan wajib diisi.' };
  if (name.length > 80) return { error: 'Nama tampilan maksimal 80 karakter.' };
  return { name };
}

function readUsername(value) {
  const username = typeof value === 'string' ? value.trim() : '';
  if (!User.isValidUsername(username)) {
    return { error: 'Username tidak valid (3-32 karakter; huruf, angka, titik, strip, underscore).' };
  }
  return { username };
}

function readActive(value) {
  if (value === true || value === 1 || value === '1' || value === 'true') return { active: 1 };
  if (value === false || value === 0 || value === '0' || value === 'false') return { active: 0 };
  return { error: 'Status aktif harus 0 atau 1.' };
}

// GET /api/users — daftar akun (tanpa hash password).
const listUsers = asyncHandler(async (req, res) => {
  const users = await User.list();
  return res.json({ success: true, data: users });
});

// POST /api/users — buat akun karyawan baru.
const createUser = asyncHandler(async (req, res) => {
  const body = req.body || {};

  const nameRead = readName(body.name);
  if (nameRead.error) return fail(res, 400, nameRead.error);

  const usernameRead = readUsername(body.username);
  if (usernameRead.error) return fail(res, 400, usernameRead.error);

  const role = typeof body.role === 'string' ? body.role.trim() : '';
  if (!isValidRole(role)) return fail(res, 400, 'Role akun tidak valid.');

  const password = typeof body.password === 'string' ? body.password : '';
  const passwordProblem = validatePasswordStrength(password, usernameRead.username);
  if (passwordProblem) return fail(res, 400, passwordProblem);

  const existing = await User.findByUsername(usernameRead.username);
  if (existing) {
    return fail(res, 409, 'Username sudah dipakai akun lain.', 'USERNAME_TAKEN');
  }

  const created = await User.create({
    name: nameRead.name,
    username: usernameRead.username,
    password,
    role,
    is_active: 1,
  });

  // metadata saja — password/hash tidak pernah masuk audit
  await logAudit({
    action: 'user.created',
    entity_type: 'user',
    entity_id: created.id,
    actor: actorLabel(req, 'admin'),
    meta: { username: created.username, name: created.name, role: created.role },
  });

  return res.status(201).json({
    success: true,
    message: `Akun ${created.username} (${created.name}) berhasil dibuat.`,
    data: User.publicUser(created),
  });
});

// PATCH /api/users/:id — ubah nama, username, role, dan/atau status aktif.
const updateUser = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return fail(res, 400, 'ID akun tidak valid.');

  const target = await User.findById(id);
  if (!target) return fail(res, 404, 'Akun tidak ditemukan.', 'USER_NOT_FOUND');

  const body = req.body || {};
  const self = id === req.user.user_id;
  const changes = {};
  let name = target.name;
  let username = target.username;
  let role = target.role;
  let isActive = Number(target.is_active);

  if (body.name !== undefined) {
    const read = readName(body.name);
    if (read.error) return fail(res, 400, read.error);
    if (read.name !== target.name) changes.name = { from: target.name, to: read.name };
    name = read.name;
  }

  if (body.username !== undefined) {
    const read = readUsername(body.username);
    if (read.error) return fail(res, 400, read.error);
    if (read.username.toLowerCase() !== String(target.username).toLowerCase()) {
      const existing = await User.findByUsername(read.username);
      if (existing && existing.id !== id) {
        return fail(res, 409, 'Username sudah dipakai akun lain.', 'USERNAME_TAKEN');
      }
      changes.username = { from: target.username, to: read.username };
    }
    username = read.username;
  }

  if (body.role !== undefined) {
    const nextRole = typeof body.role === 'string' ? body.role.trim() : '';
    if (!isValidRole(nextRole)) return fail(res, 400, 'Role akun tidak valid.');
    if (self && nextRole !== target.role) {
      return fail(
        res,
        400,
        'Anda tidak dapat mengubah role akun sendiri. Minta admin lain melakukannya.',
        'SELF_ROLE_CHANGE'
      );
    }
    if (nextRole !== target.role) changes.role = { from: target.role, to: nextRole };
    role = nextRole;
  }

  if (body.is_active !== undefined) {
    const read = readActive(body.is_active);
    if (read.error) return fail(res, 400, read.error);
    if (self && read.active === 0) {
      return fail(res, 400, 'Anda tidak dapat menonaktifkan akun sendiri.', 'SELF_DEACTIVATE');
    }
    if (read.active !== Number(target.is_active)) {
      changes.is_active = { from: Number(target.is_active) === 1, to: read.active === 1 };
    }
    isActive = read.active;
  }

  // Pengaman terakhir: jangan sampai sistem kehilangan admin aktif terakhir.
  const losingAdmin = target.role === 'admin' && (role !== 'admin' || isActive !== 1);
  if (losingAdmin) {
    const otherAdmins = await User.countActiveAdmins(id);
    if (otherAdmins < 1) {
      return fail(
        res,
        400,
        'Ini satu-satunya admin aktif. Angkat admin lain sebelum menurunkan/menonaktifkan akun ini.',
        'LAST_ADMIN'
      );
    }
  }

  if (!Object.keys(changes).length) {
    return fail(res, 400, 'Tidak ada perubahan yang dikirim.', 'NO_CHANGES');
  }

  if (changes.name || changes.username) {
    await User.updateProfile(id, { name, username });
  }
  if (changes.role) await User.updateRole(id, role);
  if (changes.is_active) await User.setActive(id, isActive);

  // Menonaktifkan akun langsung memutus sesi yang masih berjalan.
  if (changes.is_active && isActive === 0) {
    await Session.revokeAllForUser(id);
  }

  await logAudit({
    action: 'user.updated',
    entity_type: 'user',
    entity_id: id,
    actor: actorLabel(req, 'admin'),
    meta: { username, name, changes },
  });

  const updated = await User.findById(id);
  return res.json({
    success: true,
    message: `Akun ${updated.username} diperbarui.`,
    data: User.publicUser(updated),
  });
});

// POST /api/users/:id/password — set password baru (bukan menampilkan yang lama).
const resetPassword = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return fail(res, 400, 'ID akun tidak valid.');

  const target = await User.findById(id);
  if (!target) return fail(res, 404, 'Akun tidak ditemukan.', 'USER_NOT_FOUND');

  const password = req.body && typeof req.body.password === 'string' ? req.body.password : '';
  const problem = validatePasswordStrength(password, target.username);
  if (problem) return fail(res, 400, problem);

  await User.setPassword(id, password);
  const revoked = await Session.revokeAllForUser(id);

  await logAudit({
    action: 'user.password_reset',
    entity_type: 'user',
    entity_id: id,
    actor: actorLabel(req, 'admin'),
    meta: { username: target.username, sessions_revoked: revoked },
  });

  const self = id === req.user.user_id;
  return res.json({
    success: true,
    message: self
      ? 'Password Anda diperbarui. Silakan masuk kembali.'
      : `Password ${target.username} diperbarui. ${revoked} sesi akun tersebut dicabut.`,
    data: { id, username: target.username, sessions_revoked: revoked, self },
  });
});

// GET /api/users/performance?from=YYYY-MM-DD&to=YYYY-MM-DD
// Sumber: orders (handled_by/closed_by), shift_sessions (user_id), audit_logs (actor).
const getPerformance = asyncHandler(async (req, res) => {
  const range = readRange(req.query);
  if (range.error) return fail(res, 400, range.error);

  const users = await User.list();
  const [handledRows, closedRows, shiftRows, auditRows, waiterRows] = await Promise.all([
    User.orderTotalsByName(range.from, range.to),
    User.closedTotalsByName(range.from, range.to),
    User.shiftTotalsByUserId(range.from, range.to),
    User.auditTotalsByName(range.from, range.to),
    User.waiterTotalsByName(range.from, range.to),
  ]);

  const nameCounts = new Map();
  for (const u of users) {
    nameCounts.set(u.name, (nameCounts.get(u.name) || 0) + 1);
  }
  const handled = new Map(handledRows.map((r) => [r.name, Number(r.orders) || 0]));
  const closed = new Map(closedRows.map((r) => [r.name, r]));
  const shifts = new Map(shiftRows.map((r) => [r.user_id, r]));
  const audits = new Map(auditRows.map((r) => [r.name, Number(r.actions) || 0]));
  const waiterActivity = new Map(waiterRows.map((r) => [r.name, r]));

  const rows = users
    .map((u) => {
      const closedRow = closed.get(u.name) || {};
      const shiftRow = shifts.get(u.id) || {};
      const waiterRow = waiterActivity.get(u.name) || {};
      return {
        id: u.id,
        name: u.name,
        username: u.username,
        role: u.role,
        is_active: Number(u.is_active) === 1,
        duplicate_name: (nameCounts.get(u.name) || 0) > 1,
        orders_handled: handled.get(u.name) || 0,
        orders_closed: Number(closedRow.orders) || 0,
        revenue_closed: Number(closedRow.revenue) || 0,
        shifts: Number(shiftRow.shifts) || 0,
        active_shifts: Number(shiftRow.active_shifts) || 0,
        shift_minutes: Number(shiftRow.minutes) || 0,
        audit_actions: audits.get(u.name) || 0,
        orders_served: Number(waiterRow.served) || 0,
        bills_confirmed: Number(waiterRow.bills) || 0,
        active_days: Number(waiterRow.active_days) || 0,
      };
    })
    .sort((a, b) => {
      const byRole = (ROLE_ORDER[a.role] ?? 9) - (ROLE_ORDER[b.role] ?? 9);
      return byRole !== 0 ? byRole : a.name.localeCompare(b.name, 'id');
    });

  const totals = rows.reduce(
    (acc, r) => {
      acc.orders_handled += r.orders_handled;
      acc.orders_closed += r.orders_closed;
      acc.revenue_closed += r.revenue_closed;
      acc.shifts += r.shifts;
      acc.shift_minutes += r.shift_minutes;
      acc.audit_actions += r.audit_actions;
      return acc;
    },
    {
      orders_handled: 0,
      orders_closed: 0,
      revenue_closed: 0,
      shifts: 0,
      shift_minutes: 0,
      audit_actions: 0,
      orders_served: 0,
      bills_confirmed: 0,
      active_waiters: 0,
    }
  );

  // Metrik pramusaji dihitung unik per nama agar nama tampilan ganda tidak
  // menggandakan angka; UI menandai nama duplikat itu.
  const seenWaiterNames = new Set();
  for (const r of rows) {
    if (r.role !== 'waiter' || seenWaiterNames.has(r.name)) continue;
    seenWaiterNames.add(r.name);
    totals.orders_served += r.orders_served;
    totals.bills_confirmed += r.bills_confirmed;
    if (r.orders_served > 0 || r.bills_confirmed > 0) totals.active_waiters += 1;
  }

  return res.json({
    success: true,
    data: {
      range,
      users: rows,
      totals,
      notes: {
        attribution:
          'Pesanan, antaran, konfirmasi tagihan & audit dihitung dari nama pelaku yang dicatat server saat aksi terjadi. Shift dihitung dari kepemilikan akun. Hari aktif pramusaji = hari dengan setidaknya satu antaran atau konfirmasi tagihan.',
        duplicate_names: rows.filter((r) => r.duplicate_name).map((r) => r.name),
      },
    },
  });
});

module.exports = {
  listUsers,
  createUser,
  updateUser,
  resetPassword,
  getPerformance,
};
