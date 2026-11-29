// PaymentService — orkestrasi pembayaran (V7; Midtrans Snap sejak §13.29).
// Memisahkan alur bisnis (validasi → simpan → buat transaksi provider →
// simpan referensi + status → webhook/status check) dari detail vendor.
//
// Pemilihan provider:
//  - PAYMENT_MODE=demo  → QrisProvider (tidak ada QR palsu, tidak klaim paid).
//  - PAYMENT_MODE=live  → MidtransProvider bila MIDTRANS_SERVER_KEY terisi;
//    bila tidak, tetap QrisProvider supaya skrip uji webhook lama bisa dipakai.
//
// Prinsip keamanan:
//  - Status 'paid' HANYA berasal dari webhook provider yang terverifikasi,
//    hasil cek status server-ke-server, atau aksi manual kasir yang sudah ada.
//    Tidak pernah dari browser customer.
//  - Amount selalu diambil dari order di database, bukan client.
//  - Kredensial hanya dari env backend.

const QrisProvider = require('./qris.provider');
const MidtransProvider = require('./midtrans.provider');
const Payment = require('../../models/payment.model');
const Order = require('../../models/order.model');
const realtime = require('../../realtime');

function buildConfig() {
  return {
    mode: (process.env.PAYMENT_MODE || 'demo').toLowerCase(),
    qris: {
      baseUrl: process.env.QRIS_BASE_URL || '',
      clientKey: process.env.QRIS_CLIENT_KEY || '',
      secretKey: process.env.QRIS_SECRET_KEY || '',
      merchantId: process.env.QRIS_MERCHANT_ID || '',
      webhookSecret: process.env.QRIS_WEBHOOK_SECRET || '',
    },
    midtrans: {
      serverKey: process.env.MIDTRANS_SERVER_KEY || '',
      clientKey: process.env.MIDTRANS_CLIENT_KEY || '',
      merchantId: process.env.MIDTRANS_MERCHANT_ID || '',
      isProduction: String(process.env.MIDTRANS_IS_PRODUCTION || '').toLowerCase() === 'true',
      snapBaseUrl: process.env.MIDTRANS_SNAP_BASE_URL || '',
      apiBaseUrl: process.env.MIDTRANS_API_BASE_URL || '',
      finishBaseUrl: process.env.PUBLIC_BASE_URL || '',
    },
  };
}

const config = buildConfig();
const qrisProvider = new QrisProvider({ mode: config.mode, ...config.qris });
const midtransProvider = new MidtransProvider(config.midtrans);
const provider =
  config.mode === 'live' && config.midtrans.serverKey ? midtransProvider : qrisProvider;

function orderPaymentStatus(status) {
  if (status === 'paid') return 'paid';
  if (status === 'failed' || status === 'expired') return 'failed';
  return 'pending';
}

const PaymentService = {
  getMode() {
    return config.mode;
  },

  getProviderName() {
    return provider.name;
  },

  isLiveConfigured() {
    return provider.isConfiguredForLive();
  },

  // Informasi publik (non-sensitif) untuk frontend.
  publicConfig() {
    return {
      mode: config.mode,
      provider: provider.name,
      liveConfigured: provider.isConfiguredForLive(),
    };
  },

  async getPaymentForOrder(orderId) {
    return Payment.findByOrder(orderId);
  },

  // Terapkan status hasil webhook / cek status. Idempoten dan tidak pernah
  // menurunkan pembayaran yang sudah 'paid'.
  async applyParsedStatus(payment, parsed) {
    if (!parsed || parsed.status === 'ignored') {
      return { payment, alreadyProcessed: true };
    }
    if (payment.status === parsed.status) {
      return { payment, alreadyProcessed: true };
    }
    if (payment.status === 'paid') {
      return { payment, alreadyProcessed: true };
    }

    await Payment.updateStatus(payment.id, parsed.status, {
      provider_reference: parsed.providerReference || undefined,
      payload: parsed.raw || undefined,
    });

    // Kunci dua arah. Baris `payments` di atas selalu mencatat kenyataan di
    // provider, tetapi orders.payment_status tidak boleh ditulis ulang bila
    // pesanan sudah lunas (mis. dicatat kasir) atau metodenya sudah pindah ke
    // tunai — tanpa guard ini, transaksi Snap yang kedaluwarsa membatalkan
    // pelunasan yang sudah sah.
    const target = await Order.getOrderHeader(payment.order_id);
    if (!target || target.payment_status === 'paid' || target.payment_method !== 'qris') {
      const unchanged = await Payment.findByOrder(payment.order_id);
      return { payment: unchanged, alreadyProcessed: true };
    }

    await Order.updatePaymentStatus(payment.order_id, orderPaymentStatus(parsed.status));
    const order = await Order.getOrderById(payment.order_id);
    if (order) realtime.emitOrderPayment(order);

    const updated = await Payment.findByOrder(payment.order_id);
    return { payment: updated, alreadyProcessed: false };
  },

  /**
   * Buat (atau ambil) transaksi pembayaran online untuk sebuah order.
   * Idempoten: order yang sama tidak membuat transaksi baru selama yang lama
   * masih aktif (pending). Amount selalu diambil dari order di DB.
   * Pada mode live, transaksi pending yang sudah kedaluwarsa diganti baru.
   */
  async createPaymentForOrder(order) {
    if (!order) throw new Error('ORDER_NOT_FOUND');
    if (order.payment_method !== 'qris') throw new Error('NOT_QRIS');

    // Mode live tanpa kredensial → gagal jelas, jangan diam-diam turun ke demo.
    if (provider.mode === 'live' && !provider.isConfiguredForLive()) {
      throw new Error('PROVIDER_NOT_CONFIGURED');
    }

    const existing = await Payment.findByOrder(order.id);
    if (existing && existing.status === 'paid') {
      return { payment: existing, created: false };
    }

    // Order yang sudah dinyatakan lunas (mis. dicatat kasir) tidak boleh
    // diberi transaksi baru, meskipun baris `payments`-nya masih pending.
    if (order.payment_status === 'paid') {
      return { payment: existing, created: false };
    }

    if (existing && existing.status === 'pending') {
      if (provider.name === 'midtrans') {
        // Cek keadaan sebenarnya di Midtrans; transaksi kedaluwarsa diganti.
        let status = null;
        try {
          status = await provider.fetchStatus(existing.reference);
        } catch {
          status = null; // jaringan/provider bermasalah → pakai transaksi yang ada
        }
        if (status) {
          const applied = await this.applyParsedStatus(existing, status);
          if (applied.payment.status === 'pending') {
            return { payment: applied.payment, created: false };
          }
          if (applied.payment.status === 'paid') {
            return { payment: applied.payment, created: false };
          }
        } else {
          return { payment: existing, created: false };
        }
      } else {
        return { payment: existing, created: false };
      }
    }

    const tx = await provider.createTransaction({
      orderId: order.id,
      orderCode: order.order_code,
      amount: Number(order.total),
      currency: 'IDR',
      customerName: order.customer_name,
    });

    const created = await Payment.create({
      order_id: order.id,
      provider: provider.name,
      mode: provider.mode,
      reference: tx.reference,
      provider_reference: tx.providerReference || null,
      amount: Math.round(Number(order.total)),
      currency: 'IDR',
      status: tx.status || 'pending',
      qr_string: tx.qrString || null,
      payload: tx.raw || null,
    });

    // Tandai order menunggu pembayaran (bukan 'paid').
    if (order.payment_status !== 'pending' && order.payment_status !== 'paid') {
      await Order.updatePaymentStatus(order.id, 'pending');
      const updated = await Order.getOrderById(order.id);
      realtime.emitOrderPayment(updated);
    }

    const payment = await Payment.findByOrder(order.id);
    return { payment, created: true, id: created.id };
  },

  /**
   * Tanyakan status langsung ke Midtrans (server-ke-server) untuk transaksi
   * yang masih pending. Dipakai saat webhook belum/tidak terkonfigurasi.
   */
  async refreshStatusForOrder(order) {
    if (!order) throw new Error('ORDER_NOT_FOUND');
    const payment = await Payment.findByOrder(order.id);
    if (!payment) return { payment: null, refreshed: false };

    if (
      provider.name !== 'midtrans' ||
      payment.status !== 'pending' ||
      order.payment_method !== 'qris'
    ) {
      // Order tunai tidak lagi ditanyakan ke provider; tidak ada yang berubah.
      return { payment, refreshed: false };
    }

    const parsed = await provider.fetchStatus(payment.reference);
    const result = await this.applyParsedStatus(payment, parsed);
    return { ...result, refreshed: true };
  },

  /**
   * Tangani webhook provider. Hanya aktif pada mode live.
   * Verifikasi tanda tangan → validasi amount/currency → idempoten → update.
   */
  async handleWebhook(rawBody, headers) {
    if (provider.mode !== 'live') {
      const err = new Error('Webhook hanya aktif pada mode live.');
      err.code = 'WEBHOOK_DISABLED';
      throw err;
    }

    if (!provider.verifyWebhookSignature(rawBody, headers)) {
      const err = new Error('Tanda tangan webhook tidak valid.');
      err.code = 'INVALID_SIGNATURE';
      throw err;
    }

    let parsed;
    try {
      parsed = provider.parseWebhook(rawBody);
    } catch {
      const err = new Error('Payload webhook tidak valid.');
      err.code = 'INVALID_PAYLOAD';
      throw err;
    }

    if (!parsed.reference) {
      const err = new Error('Referensi transaksi tidak ditemukan di payload.');
      err.code = 'INVALID_PAYLOAD';
      throw err;
    }

    const payment = await Payment.findByReference(parsed.reference);
    if (!payment) {
      const err = new Error('Transaksi tidak dikenali.');
      err.code = 'PAYMENT_NOT_FOUND';
      throw err;
    }

    // Validasi amount & currency terhadap catatan server (anti manipulasi).
    if (!Number.isNaN(parsed.amount) && Math.round(parsed.amount) !== Math.round(payment.amount)) {
      const err = new Error('Nominal tidak sesuai.');
      err.code = 'AMOUNT_MISMATCH';
      throw err;
    }
    if (parsed.currency && parsed.currency !== payment.currency) {
      const err = new Error('Mata uang tidak sesuai.');
      err.code = 'CURRENCY_MISMATCH';
      throw err;
    }

    return this.applyParsedStatus(payment, parsed);
  },
};

module.exports = PaymentService;
