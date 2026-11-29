// Hash & verifikasi password memakai scrypt bawaan Node — TANPA dependency baru.
// Format tersimpan: scrypt$<salt hex>$<hash hex>. Password plaintext tidak pernah
// disimpan, dikirim ke client, atau ditulis ke log.

const crypto = require('crypto');

const KEYLEN = 64;
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const PREFIX = 'scrypt';

function hashPassword(plain) {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16);
    crypto.scrypt(String(plain), salt, KEYLEN, SCRYPT_OPTIONS, (err, derived) => {
      if (err) return reject(err);
      resolve(`${PREFIX}$${salt.toString('hex')}$${derived.toString('hex')}`);
    });
  });
}

// Selalu resolve(true/false) — tidak pernah melempar, agar kegagalan verifikasi
// tidak berubah menjadi error 500 yang membocorkan detail internal.
function verifyPassword(plain, stored) {
  return new Promise((resolve) => {
    const parts = String(stored || '').split('$');
    if (parts.length !== 3 || parts[0] !== PREFIX) return resolve(false);

    const salt = Buffer.from(parts[1], 'hex');
    const expected = Buffer.from(parts[2], 'hex');
    if (!salt.length || !expected.length) return resolve(false);

    crypto.scrypt(String(plain == null ? '' : plain), salt, expected.length, SCRYPT_OPTIONS, (err, derived) => {
      if (err) return resolve(false);
      // Perbandingan waktu-konstan agar tidak bocor lewat pengukuran waktu.
      resolve(derived.length === expected.length && crypto.timingSafeEqual(derived, expected));
    });
  });
}

function isHashed(value) {
  const parts = String(value || '').split('$');
  return parts.length === 3 && parts[0] === PREFIX && parts[1].length === 32;
}

// Aturan yang sama dengan CLI database/seed-users.js, dipakai juga oleh
// panel admin agar akun baru dari web tidak lebih lemah dari akun CLI.
const MIN_LENGTH = 8;
const MAX_LENGTH = 200;
const COMMON_PASSWORDS = /^(password|12345678|admin123|mizu1234)$/i;

function validatePasswordStrength(password, username) {
  if (typeof password !== 'string' || password.length < MIN_LENGTH) {
    return `Password minimal ${MIN_LENGTH} karakter.`;
  }
  if (password.length > MAX_LENGTH) {
    return `Password maksimal ${MAX_LENGTH} karakter.`;
  }
  if (password.trim().toLowerCase() === String(username || '').trim().toLowerCase()) {
    return 'Password tidak boleh sama dengan username.';
  }
  if (COMMON_PASSWORDS.test(password)) {
    return 'Password terlalu umum. Gunakan password yang tidak mudah ditebak.';
  }
  return null;
}

module.exports = {
  hashPassword,
  verifyPassword,
  isHashed,
  validatePasswordStrength,
  MIN_PASSWORD_LENGTH: MIN_LENGTH,
};
