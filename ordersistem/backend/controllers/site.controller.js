// Endpoint publik identitas situs (merek, kontak, palet, font).
// Isinya berasal dari backend/config/site.config.json — tanpa rahasia,
// sehingga aman dipanggil tanpa login oleh halaman pelanggan maupun POS.

const site = require('../config/site');

function getSite(req, res) {
  res.status(200).json({ success: true, data: site.toPublic() });
}

module.exports = { getSite };
