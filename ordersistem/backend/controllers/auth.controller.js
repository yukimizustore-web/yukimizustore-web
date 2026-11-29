// Controller Auth (Phase 1) — login, logout, me.
// Keamanan:
//  - Password diverifikasi terhadap hash scrypt; plaintext tidak pernah
//    disimpan, dikembalikan, atau dicatat ke log.
//  - Pesan gagal login SENGAJA generik: tidak dibocorkan apakah username
//    yang tidak dikenal atau password yang salah.
//  - Sesi berupa token acak; yang disimpan di DB hanya hash token, dan yang
//    dikirim ke browser hanya cookie HttpOnly (bukan localStorage).

const asyncHandler = require('../utils/asyncHandler');
const User = require('../models/user.model');
const Session = require('../models/session.model');
const { verifyPassword } = require('../utils/password');
const {
  setSessionCookie,
  clearSessionCookie,
  getRequestToken,
} = require('../middleware/auth');
const { registerFailedAttempt, clearAttempts } = require('../middleware/loginLimiter');
const { logAudit } = require('../utils/auditLogger');

const GENERIC_FAILURE = 'Username atau password salah.';

function failLogin(req, res) {
  registerFailedAttempt(req);
  return res.status(401).json({
    success: false,
    message: GENERIC_FAILURE,
    error: { code: 'INVALID_CREDENTIALS' },
  });
}

// POST /api/auth/login  body: { username, password }
const login = asyncHandler(async (req, res) => {
  const body = req.body || {};
  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!username || !password) {
    return res.status(400).json({
      success: false,
      message: 'Username dan password wajib diisi.',
      error: { code: 'VALIDATION_ERROR' },
    });
  }

  const user = await User.findByUsername(username);
  // Akun tidak dikenal, password salah, dan akun nonaktif semuanya menghasilkan
  // respons yang sama persis (jumlah percobaan juga tetap dihitung).
  if (!user) return failLogin(req, res);

  const passwordOk = await verifyPassword(password, user.password);
  if (!passwordOk) return failLogin(req, res);

  if (Number(user.is_active) !== 1) return failLogin(req, res);

  clearAttempts(req);

  const session = await Session.create({
    user,
    userAgent: req.headers['user-agent'] || null,
  });
  setSessionCookie(req, res, session.token, session.ttl_seconds);

  logAudit({
    action: 'auth.login',
    entity_type: 'user',
    entity_id: user.id,
    actor: user.name || user.username,
    meta: { username: user.username, role: user.role },
  });

  return res.json({
    success: true,
    message: 'Login berhasil.',
    data: {
      user: User.publicUser(user),
      session: { expires_at: session.expires_at },
    },
  });
});

// POST /api/auth/logout — cabut sesi di server + hapus cookie.
const logout = asyncHandler(async (req, res) => {
  const token = getRequestToken(req);
  const user = req.user || null;

  if (token) await Session.revoke(token);
  clearSessionCookie(req, res);

  if (user) {
    logAudit({
      action: 'auth.logout',
      entity_type: 'user',
      entity_id: user.user_id,
      actor: user.name || user.username,
      meta: { username: user.username },
    });
  }

  return res.json({ success: true, message: 'Anda sudah keluar.' });
});

// GET /api/auth/me — identitas dari sesi yang sah (401 ditangani requireAuth).
const me = asyncHandler(async (req, res) => {
  const { user_id, name, username, role, expires_at } = req.user;
  return res.json({
    success: true,
    data: {
      user: { id: user_id, name, username, role },
      session: { expires_at },
    },
  });
});

module.exports = { login, logout, me, GENERIC_FAILURE };
