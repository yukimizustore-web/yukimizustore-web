// Middleware 404: dipanggil ketika tidak ada route yang cocok.
function notFoundHandler(req, res, next) {
  res.status(404).json({
    success: false,
    message: `Endpoint tidak ditemukan: ${req.method} ${req.originalUrl}`,
  });
}

module.exports = notFoundHandler;
