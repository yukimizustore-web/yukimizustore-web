// Controller Payments — pembayaran online: QRIS demo + Midtrans Snap (§13.29).
// Menangani: pembuatan/pengambilan transaksi untuk sebuah order, pembacaan
// status pembayaran (polling/realtime), cek status server-ke-server,
// config publik, dan webhook provider.
//
// Keamanan:
//  - Status 'paid' hanya berasal dari webhook terverifikasi atau aksi manual
//    kasir yang sudah ada. Endpoint customer tidak pernah bisa menandai paid.
//  - Payload internal provider (secret, raw webhook) tidak dikirim ke client.
//  - Amount selalu diambil dari order di database, bukan dari request.

const asyncHandler = require('../utils/asyncHandler');
const Order = require('../models/order.model');
const PaymentService = require('../services/payment/payment.service');

function readPayload(payment) {
  if (!payment || !payment.payload) return null;
  try {
    return JSON.parse(payment.payload);
  } catch {
    return null;
  }
}

// Redirect Snap hanya boleh https; nilai lain tidak diteruskan ke browser.
function safeRedirectUrl(value) {
  if (!value || typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

// Hanya field non-sensitif yang boleh dilihat frontend.
function publicPayment(payment) {
  if (!payment) return null;
  const payload = readPayload(payment);
  return {
    reference: payment.reference,
    provider_reference: payment.provider_reference || null,
    provider: payment.provider || null,
    amount: Number(payment.amount),
    currency: payment.currency,
    status: payment.status,
    mode: payment.mode,
    // QR resmi hanya ada pada mode live; demo tidak pernah memalsukan QR.
    qr_string: payment.qr_string || null,
    // Halaman Snap dari Midtrans (mode live). Token bukan rahasia, tetapi
    // hanya redirect URL yang dipakai frontend.
    redirect_url: payload ? safeRedirectUrl(payload.redirect_url) : null,
    snap_token: payload && payload.token ? String(payload.token) : null,
    created_at: payment.created_at,
    updated_at: payment.updated_at,
  };
}

function sendError(res, err) {
  const map = {
    ORDER_NOT_FOUND: { status: 404, message: 'Order tidak ditemukan.' },
    NOT_QRIS: { status: 400, message: 'Metode pembayaran order ini bukan pembayaran online.' },
    PROVIDER_NOT_CONFIGURED: {
      status: 503,
      message: 'Pembayaran online live belum dikonfigurasi di server.',
    },
    PROVIDER_REQUEST_FAILED: {
      status: 502,
      message: 'Layanan pembayaran sedang tidak dapat dihubungi. Coba lagi sebentar.',
    },
    PROVIDER_INVALID_RESPONSE: {
      status: 502,
      message: 'Layanan pembayaran memberi respons tidak dikenal.',
    },
    INVALID_AMOUNT: { status: 400, message: 'Nominal pembayaran tidak valid.' },
    WEBHOOK_DISABLED: { status: 403, message: 'Webhook tidak aktif.' },
    INVALID_SIGNATURE: { status: 400, message: 'Tanda tangan tidak valid.' },
    INVALID_PAYLOAD: { status: 400, message: 'Payload tidak valid.' },
    PAYMENT_NOT_FOUND: { status: 404, message: 'Transaksi tidak dikenali.' },
    AMOUNT_MISMATCH: { status: 400, message: 'Nominal tidak sesuai.' },
    CURRENCY_MISMATCH: { status: 400, message: 'Mata uang tidak sesuai.' },
  };
  const info = map[err.code] || { status: 500, message: 'Gagal memproses pembayaran.' };
  return res.status(info.status).json({
    success: false,
    message: info.message,
    error: { code: err.code || 'PAYMENT_ERROR' },
  });
}

async function resolveOrder({ order_id, order_code }) {
  if (order_id) {
    const id = Number(order_id);
    if (Number.isInteger(id) && id > 0) return Order.getOrderById(id);
  }
  if (order_code && typeof order_code === 'string') {
    return Order.getOrderByCode(order_code.trim());
  }
  return null;
}

// GET /api/payments/config — info publik mode pembayaran (tanpa kredensial).
const getConfig = asyncHandler(async (req, res) => {
  return res.json({ success: true, data: PaymentService.publicConfig() });
});

// POST /api/payments/qris  body: { order_id } atau { order_code }
// Membuat (atau mengambil yang masih aktif) transaksi QRIS untuk sebuah order.
const createQris = asyncHandler(async (req, res) => {
  const body = req.body || {};
  const order = await resolveOrder(body);
  if (!order) {
    return res.status(404).json({
      success: false,
      message: 'Order tidak ditemukan.',
      error: { code: 'ORDER_NOT_FOUND' },
    });
  }

  try {
    const { payment, created } = await PaymentService.createPaymentForOrder(order);
    return res.status(created ? 201 : 200).json({
      success: true,
      message: created ? 'Transaksi QRIS dibuat.' : 'Transaksi QRIS aktif ditemukan.',
      data: {
        order_id: order.id,
        order_code: order.order_code,
        payment_status: order.payment_status,
        payment: publicPayment(payment),
      },
    });
  } catch (err) {
    return sendError(res, err);
  }
});

// GET /api/payments/order/:orderId — status pembayaran untuk sebuah order.
const getByOrder = asyncHandler(async (req, res) => {
  const id = Number(req.params.orderId);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(404).json({
      success: false,
      message: 'Order tidak ditemukan.',
      error: { code: 'ORDER_NOT_FOUND' },
    });
  }
  const order = await Order.getOrderById(id);
  if (!order) {
    return res.status(404).json({
      success: false,
      message: 'Order tidak ditemukan.',
      error: { code: 'ORDER_NOT_FOUND' },
    });
  }
  const payment = await PaymentService.getPaymentForOrder(id);
  return res.json({
    success: true,
    data: {
      order_id: order.id,
      order_code: order.order_code,
      payment_method: order.payment_method,
      payment_status: order.payment_status,
      payment: publicPayment(payment),
    },
  });
});

// GET /api/payments/code/:orderCode — sama seperti getByOrder, lewat kode order.
const getByCode = asyncHandler(async (req, res) => {
  const order = await Order.getOrderByCode(req.params.orderCode);
  if (!order) {
    return res.status(404).json({
      success: false,
      message: 'Order tidak ditemukan.',
      error: { code: 'ORDER_NOT_FOUND' },
    });
  }
  const payment = await PaymentService.getPaymentForOrder(order.id);
  return res.json({
    success: true,
    data: {
      order_id: order.id,
      order_code: order.order_code,
      payment_method: order.payment_method,
      payment_status: order.payment_status,
      payment: publicPayment(payment),
    },
  });
});

// GET /api/payments/code/:orderCode/status — tanyakan status terbaru ke
// Midtrans (server-ke-server) lalu simpan. Dipakai saat webhook belum
// dikonfigurasi; status lunas tetap berasal dari respons provider.
const refreshByCode = asyncHandler(async (req, res) => {
  const order = await Order.getOrderByCode(req.params.orderCode);
  if (!order) {
    return res.status(404).json({
      success: false,
      message: 'Order tidak ditemukan.',
      error: { code: 'ORDER_NOT_FOUND' },
    });
  }

  try {
    const result = await PaymentService.refreshStatusForOrder(order);
    const fresh = (await Order.getOrderById(order.id)) || order;
    return res.json({
      success: true,
      data: {
        order_id: order.id,
        order_code: order.order_code,
        payment_method: order.payment_method,
        payment_status: fresh.payment_status,
        payment: publicPayment(result.payment),
        refreshed: result.refreshed,
      },
    });
  } catch (err) {
    return sendError(res, err);
  }
});

// POST /api/payments/webhook/qris|midtrans — callback provider (mode live).
// Body dibaca sebagai raw Buffer (lihat server.js) agar tanda tangan bisa
// diverifikasi terhadap byte persis yang dikirim provider.
const webhook = asyncHandler(async (req, res) => {
  try {
    const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body || {}));
    await PaymentService.handleWebhook(rawBody, req.headers);
    return res.json({ success: true, message: 'Webhook diproses.' });
  } catch (err) {
    return sendError(res, err);
  }
});

module.exports = {
  getConfig,
  createQris,
  createSnap: createQris,
  getByOrder,
  getByCode,
  refreshByCode,
  webhook,
};
