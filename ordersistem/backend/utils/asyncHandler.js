// Membungkus controller async agar error otomatis diteruskan ke errorHandler.
// Tanpa ini, error dari async function tidak akan tertangkap Express.
module.exports = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
