// Pembatas percobaan login (in-memory).
// Sengaja sederhana: cukup untuk menahan tebak-tebak password dari satu
// sumber tanpa menambah dependency atau storage eksternal. Kunci bucket
// adalah IP + username, dan isinya tidak pernah menyimpan password.

const WINDOW_MS = Number(process.env.LOGIN_WINDOW_MS || 15 * 60 * 1000);
const MAX_ATTEMPTS = Number(process.env.LOGIN_MAX_ATTEMPTS || 8);

const buckets = new Map();

function prune(now) {
  if (buckets.size < 512) return;
  for (const [key, bucket] of buckets) {
    if (now - bucket.firstAt > WINDOW_MS) buckets.delete(key);
  }
}

function keyFor(req) {
  const ip = req.ip || (req.socket && req.socket.remoteAddress) || 'unknown';
  const raw = req.body && typeof req.body.username === 'string' ? req.body.username.trim().toLowerCase() : '';
  return `${ip}|${raw}`;
}

function registerFailedAttempt(req) {
  const now = Date.now();
  prune(now);
  const key = keyFor(req);
  const bucket = buckets.get(key);
  if (!bucket || now - bucket.firstAt > WINDOW_MS) {
    buckets.set(key, { firstAt: now, count: 1 });
    return 1;
  }
  bucket.count += 1;
  return bucket.count;
}

function clearAttempts(req) {
  buckets.delete(keyFor(req));
}

function loginLimiter(req, res, next) {
  const now = Date.now();
  const bucket = buckets.get(keyFor(req));
  if (bucket && now - bucket.firstAt <= WINDOW_MS && bucket.count >= MAX_ATTEMPTS) {
    const waitMinutes = Math.max(1, Math.ceil((bucket.firstAt + WINDOW_MS - now) / 60000));
    return res.status(429).json({
      success: false,
      message: `Terlalu banyak percobaan login. Coba lagi dalam ${waitMinutes} menit.`,
      error: { code: 'TOO_MANY_ATTEMPTS' },
    });
  }
  return next();
}

module.exports = { loginLimiter, registerFailedAttempt, clearAttempts, MAX_ATTEMPTS, WINDOW_MS };
