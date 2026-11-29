// Middleware error handler global.
// Dipanggil otomatis oleh Express ketika ada error yang dilempar dari route/controller.
function errorHandler(err, req, res, next) {
  console.error('❌ Error:', err.message);

  const status = err.status || 500;
  // Detail error internal (SQLITE_BUSY, TypeError, dst.) hanya untuk log server.
  const message =
    status >= 500 ? 'Terjadi kesalahan pada server.' : err.message || 'Terjadi kesalahan pada server';

  res.status(status).json({
    success: false,
    message,
  });
}

module.exports = errorHandler;
