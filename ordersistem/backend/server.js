// Entry point server Mizu Order System.
// Setup Express + static frontend + mounting route + error handling.
// Semua logic bisnis ada di controllers/models, bukan di sini.

require('dotenv').config();

const path = require('path');
const fs = require('fs');
const http = require('http');
const express = require('express');
const cors = require('cors');

// Inisialisasi koneksi SQLite (sekaligus menjalankan schema.sql)
const db = require('./database/database');

const routes = require('./routes');
const notFoundHandler = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const { initRealtime } = require('./realtime');
const site = require('./config/site');

const app = express();
const server = http.createServer(app);
const PORT = Number(process.env.PORT) || 3000;
// BACKEND_HOST=127.0.0.1 dipakai saat front-end berdiri sendiri di port 5000 dan
// meneruskan /api ke mari: backend tidak lagi terjangkau dari jaringan.
// Default tetap 0.0.0.0 karena instans klien melayani front-end dari proses ini
// juga, dan kasir/pramusaji membukanya dari HP satu WiFi.
const HOST = process.env.BACKEND_HOST || '0.0.0.0';
const FRONTEND_DIR = path.resolve(process.env.FRONTEND_DIR || path.join(__dirname, '..', 'frontend'));
const ADA_FRONTEND = fs.existsSync(path.join(FRONTEND_DIR, 'customer', 'index.html'));

// Realtime (Socket.IO) di-attach ke HTTP server yang sama dengan Express.
initRealtime(server);

// Middleware dasar
app.use(cors());

// Webhook provider harus dibaca sebagai raw Buffer SEBELUM express.json(),
// agar verifikasi tanda tangan dilakukan terhadap byte persis dari provider.
// - qris    : HMAC dari body mentah
// - midtrans: signature_key SHA512 (order_id + status_code + gross_amount + ServerKey)
app.use('/api/payments/webhook/qris', express.raw({ type: 'application/json' }));
app.use('/api/payments/webhook/midtrans', express.raw({ type: 'application/json' }));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

if (ADA_FRONTEND) {
  // Landing lama frontend/index.html belum ikut redesign, jadi alamat root
  // diarahkan ke halaman pelanggan premium sebelum static melayani index.html.
  app.get('/', (req, res) => {
    res.redirect('/customer/index.html');
  });

  // Serve frontend static files (V3)
  app.use(express.static(FRONTEND_DIR));

  // Alias QR meja (spec §5): kolom tables.qr_code menyimpan path /order?table=NN.
  // Redirect ke halaman menu customer agar path QR yang tercetak/tersimpan tetap valid.
  app.get('/order', (req, res) => {
    const q = req.url.indexOf('?');
    const qs = q >= 0 ? req.url.slice(q) : '';
    res.redirect('/customer/menu.html' + qs);
  });
}

// Semua endpoint API di-mount di /api
app.use('/api', routes);

// 404 + error handler (harus paling bawah)
app.use(notFoundHandler);
app.use(errorHandler);

// Server baru menerima trafik setelah schema + migrasi selesai, agar request
// pertama tidak mengenai tabel yang kolomnya belum ditambahkan.
db.ready.then(() => {
  server.listen(PORT, HOST, () => {
    console.log(`🚀 ${site.brand.name} (backend) berjalan di http://${HOST}:${PORT}`);
    console.log(`   API: http://localhost:${PORT}/api/health`);
    if (ADA_FRONTEND) console.log(`   Frontend: http://localhost:${PORT}/customer/index.html`);
    else console.log(`   Frontend dilayani proses terpisah (node _tools/serve-ordersistem.cjs, port 5000).`);
  });
});
