// Parser & serializer cookie minimal — sengaja tidak memakai dependency
// (cookie-parser) karena kebutuhan proyek hanya membaca satu cookie sesi.

function parseCookies(header) {
  const out = {};
  if (!header || typeof header !== 'string') return out;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq < 1) continue;
    const name = part.slice(0, eq).trim();
    if (!name) continue;
    let value = part.slice(eq + 1).trim();
    if (value.startsWith('"') && value.endsWith('"') && value.length > 1) {
      value = value.slice(1, -1);
    }
    try {
      out[name] = decodeURIComponent(value);
    } catch (_) {
      out[name] = value;
    }
  }
  return out;
}

function serializeCookie(name, value, options = {}) {
  const pieces = [`${name}=${encodeURIComponent(value)}`];
  if (options.maxAge != null) pieces.push(`Max-Age=${Math.floor(options.maxAge)}`);
  pieces.push(`Path=${options.path || '/'}`);
  if (options.expires) pieces.push(`Expires=${options.expires.toUTCString()}`);
  pieces.push(`SameSite=${options.sameSite || 'Strict'}`);
  if (options.httpOnly !== false) pieces.push('HttpOnly');
  if (options.secure) pieces.push('Secure');
  return pieces.join('; ');
}

// Cookie dihapus dengan Max-Age=0 + tanggal kedaluwarsa lampau.
function clearCookie(name, options = {}) {
  return serializeCookie(name, '', {
    ...options,
    maxAge: 0,
    expires: new Date(0),
  });
}

module.exports = { parseCookies, serializeCookie, clearCookie };
