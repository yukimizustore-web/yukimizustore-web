// Middleware autentikasi & otorisasi (Phase 1).
// Sesi dibaca dari cookie HttpOnly `mizu_sid`; token asli tidak pernah
// disimpan di localStorage/sessionStorage dan tidak pernah dicatat ke log.
//
// Lapisan pertahanan CSRF:
//  1. Cookie SameSite=Strict (default) — browser tidak mengirim cookie pada
//     request lintas situs.
//  2. Pemeriksaan Origin/Referer untuk semua request mutasi (di bawah).
// Keduanya tidak mengubah alur pelanggan: endpoint publik tidak butuh sesi.

const { parseCookies, serializeCookie, clearCookie } = require('../utils/cookies');
const Session = require('../models/session.model');
const { canAny } = require('../utils/roles');

const SESSION_COOKIE = 'mizu_sid';
const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

function isSecureRequest(req) {
  if (req.secure) return true;
  const fwd = req.headers['x-forwarded-proxy'] || req.headers['x-forwarded-proto'];
  return typeof fwd === 'string' && fwd.split(',')[0].trim().toLowerCase() === 'https';
}

function getTokenFromCookieHeader(header) {
  const cookies = parseCookies(header);
  const token = cookies[SESSION_COOKIE];
  return token && typeof token === 'string' && token.length >= 32 ? token : null;
}

function getRequestToken(req) {
  return getTokenFromCookieHeader(req.headers.cookie);
}

function cookieOptions(req, maxAge) {
  return {
    path: '/',
    httpOnly: true,
    sameSite: 'Strict',
    secure: isSecureRequest(req),
    maxAge,
  };
}

function setSessionCookie(req, res, token, maxAgeSeconds) {
  res.setHeader(
    'Set-Cookie',
    serializeCookie(SESSION_COOKIE, token, cookieOptions(req, maxAgeSeconds))
  );
}

function clearSessionCookie(req, res) {
  res.setHeader('Set-Cookie', clearCookie(SESSION_COOKIE, cookieOptions(req, 0)));
}

function unauthorized(res, message = 'Sesi tidak valid atau sudah berakhir. Silakan masuk kembali.') {
  return res.status(401).json({
    success: false,
    message,
    error: { code: 'UNAUTHORIZED' },
  });
}

function forbidden(res, message = 'Anda tidak memiliki izin untuk mengakses bagian ini.') {
  return res.status(403).json({
    success: false,
    message,
    error: { code: 'FORBIDDEN' },
  });
}

// Ambil user dari header cookie mentah — dipakai juga oleh realtime.js
// untuk memvalidasi handshake Socket.IO.
async function userFromCookieHeader(header) {
  const token = getTokenFromCookieHeader(header);
  if (!token) return null;
  return Session.findValid(token);
}

// Pasang req.user bila ada sesi sah; tidak menolak bila tidak ada.
async function attachUser(req, res, next) {
  try {
    const user = await userFromCookieHeader(req.headers.cookie);
    if (user) req.user = user;
  } catch (_) {
    req.user = null;
  }
  next();
}

// Tolak request mutasi yang Origin/Referer-nya bukan host sendiri.
// Header absen (klien non-browser) dibiarkan — cookie SameSite=Strict sudah
// mencegah pengiriman cookie pada request lintas situs.
function originGuard(req, res, next) {
  if (SAFE_METHODS.includes(req.method)) return next();

  const raw = req.headers.origin || req.headers.referer;
  if (!raw) return next();

  let originHost = null;
  try {
    originHost = new URL(String(raw)).host;
  } catch (_) {
    return res.status(403).json({
      success: false,
      message: 'Origin request tidak valid.',
      error: { code: 'ORIGIN_MISMATCH' },
    });
  }

  if (originHost !== req.headers.host) {
    return res.status(403).json({
      success: false,
      message: 'Request lintas situs ditolak.',
      error: { code: 'ORIGIN_MISMATCH' },
    });
  }
  return next();
}

function requireAuth(req, res, next) {
  if (!req.user) return unauthorized(res);
  return next();
}

// requirePermission('orders.view') atau requirePermission(['orders.status','kitchen.advance'])
function requirePermission(actions) {
  return function guard(req, res, next) {
    if (!req.user) return unauthorized(res);
    if (!canAny(req.user.role, actions)) return forbidden(res);
    return next();
  };
}

// Label pelaku untuk audit_logs — diambil dari sesi, bukan dari kiriman browser.
function actorLabel(req, fallback = 'sistem') {
  if (req.user) return req.user.name || req.user.username || fallback;
  return fallback;
}

module.exports = {
  SESSION_COOKIE,
  isSecureRequest,
  getRequestToken,
  getTokenFromCookieHeader,
  userFromCookieHeader,
  setSessionCookie,
  clearSessionCookie,
  attachUser,
  originGuard,
  requireAuth,
  requirePermission,
  actorLabel,
  unauthorized,
  forbidden,
};
