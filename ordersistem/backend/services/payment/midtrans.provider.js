// MidtransProvider — implementasi provider Midtrans lewat Snap (V7 lanjutan).
//
// Snap dipakai supaya pelanggan memilih metode (QRIS, e-wallet, VA, kartu
// kredit bila diaktifkan) di halaman Midtrans. Nomor kartu tidak pernah
// menyentuh server ini; 3DS ditangani Midtrans.
//
// Kredensial HANYA dari environment backend:
//   MIDTRANS_SERVER_KEY   - rahasia, untuk Basic Auth API & verifikasi signature
//   MIDTRANS_CLIENT_KEY   - publik (belum dipakai karena alur memakai redirect)
//   MIDTRANS_MERCHANT_ID  - catatan merchant
//   MIDTRANS_IS_PRODUCTION - 'false' (sandbox) atau 'true' (production)
//   MIDTRANS_SNAP_BASE_URL / MIDTRANS_API_BASE_URL - override hanya untuk uji
//   PUBLIC_BASE_URL       - URL publik untuk redirect kembali setelah bayar
//
// Status 'paid' tidak pernah ditentukan di sini; provider hanya mengembalikan
// status hasil verifikasi Snap/API. PaymentService yang menyimpannya.

const crypto = require('crypto');
const PaymentProvider = require('./payment.provider');

const SNAP_SANDBOX = 'https://app.sandbox.midtrans.com';
const SNAP_PRODUCTION = 'https://app.midtrans.com';
const API_SANDBOX = 'https://api.sandbox.midtrans.com';
const API_PRODUCTION = 'https://api.midtrans.com';

class MidtransProvider extends PaymentProvider {
  constructor(config = {}) {
    super(config);
    this.fetchImpl = config.fetchImpl || global.fetch;
  }

  get name() {
    return 'midtrans';
  }

  get mode() {
    return 'live';
  }

  get snapBaseUrl() {
    if (this.config.snapBaseUrl) return this.config.snapBaseUrl.replace(/\/$/, '');
    return this.config.isProduction ? SNAP_PRODUCTION : SNAP_SANDBOX;
  }

  get apiBaseUrl() {
    if (this.config.apiBaseUrl) return this.config.apiBaseUrl.replace(/\/$/, '');
    return this.config.isProduction ? API_PRODUCTION : API_SANDBOX;
  }

  isConfiguredForLive() {
    return Boolean(this.config.serverKey);
  }

  authHeader() {
    return 'Basic ' + Buffer.from(`${this.config.serverKey}:`).toString('base64');
  }

  // order_id Midtrans maksimal 50 karakter (huruf, angka, dash, underscore).
  // Suffix membuat percobaan baru tetap unik setelah transaksi kedaluwarsa.
  generateReference(orderCode) {
    const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
    const base = String(orderCode || 'ORDER').replace(/[^A-Za-z0-9_-]/g, '-');
    return `${base}-${suffix}`.slice(0, 50);
  }

  finishUrl(orderCode) {
    const base = String(this.config.finishBaseUrl || '').replace(/\/$/, '');
    if (!base) return null;
    return `${base}/customer/payment.html?code=${encodeURIComponent(orderCode)}`;
  }

  async createTransaction(tx) {
    if (!this.isConfiguredForLive()) throw new Error('PROVIDER_NOT_CONFIGURED');

    const amount = Math.round(Number(tx.amount));
    if (!Number.isFinite(amount) || amount <= 0) throw new Error('INVALID_AMOUNT');

    const reference = this.generateReference(tx.orderCode);
    const body = {
      transaction_details: { order_id: reference, gross_amount: amount },
      item_details: [
        {
          id: 'ORDER',
          price: amount,
          quantity: 1,
          name: `Pesanan ${tx.orderCode}`.slice(0, 50),
        },
      ],
      expiry: { unit: 'minutes', duration: 15 },
    };
    if (tx.customerName) body.customer_details = { first_name: String(tx.customerName).slice(0, 50) };
    const finish = this.finishUrl(tx.orderCode);
    if (finish) body.callbacks = { finish };

    const res = await this.fetchImpl(`${this.snapBaseUrl}/snap/v1/transactions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: this.authHeader(),
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) throw new Error('PROVIDER_REQUEST_FAILED');

    let data;
    try {
      data = await res.json();
    } catch {
      throw new Error('PROVIDER_INVALID_RESPONSE');
    }
    const redirectUrl = data && data.redirect_url ? String(data.redirect_url) : null;
    const token = data && data.token ? String(data.token) : null;
    if (!redirectUrl && !token) throw new Error('PROVIDER_INVALID_RESPONSE');

    // Simpan hanya yang dibutuhkan untuk menampilkan tombol bayar.
    return {
      reference,
      providerReference: token,
      status: 'pending',
      qrString: null,
      demo: false,
      raw: { token, redirect_url: redirectUrl },
    };
  }

  // Signature webhook Midtrans: SHA512(order_id + status_code + gross_amount + ServerKey).
  verifyWebhookSignature(rawBody, headers) {
    const serverKey = this.config.serverKey;
    if (!serverKey) return false;

    let data;
    try {
      const bodyStr = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody || '');
      data = JSON.parse(bodyStr);
    } catch {
      return false;
    }
    if (!data || !data.signature_key) return false;
    if (data.order_id === undefined || data.status_code === undefined || data.gross_amount === undefined) {
      return false;
    }

    const expected = crypto
      .createHash('sha512')
      .update(`${data.order_id}${data.status_code}${data.gross_amount}${serverKey}`)
      .digest('hex');
    const given = String(data.signature_key || '').trim().toLowerCase();
    const a = Buffer.from(expected);
    const b = Buffer.from(given);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  parseStatus(data) {
    const ts = String((data && data.transaction_status) || '').toLowerCase();
    const fraud = String((data && data.fraud_status) || '').toLowerCase();

    if (ts === 'settlement') return 'paid';
    if (ts === 'capture') {
      if (fraud === 'challenge') return 'pending';
      if (fraud === 'deny') return 'failed';
      return 'paid';
    }
    if (ts === 'pending' || ts === 'authorize') return 'pending';
    if (ts === 'expire') return 'expired';
    if (ts === 'deny' || ts === 'cancel' || ts === 'failure') return 'failed';
    // Refund belum didukung alur kasir; jangan turunkan status paid diam-diam.
    if (ts === 'refund' || ts === 'partial_refund') return 'ignored';
    return 'pending';
  }

  toParsed(data) {
    return {
      reference: data && data.order_id ? String(data.order_id) : null,
      providerReference: data && data.transaction_id ? String(data.transaction_id) : null,
      status: this.parseStatus(data),
      amount: Number(data && data.gross_amount !== undefined ? data.gross_amount : NaN),
      currency: String((data && data.currency) || 'IDR').toUpperCase(),
      // Payload mentah tidak disimpan ulang agar token/redirect Snap tetap utuh.
      raw: null,
    };
  }

  parseWebhook(rawBody) {
    const bodyStr = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody || '');
    return this.toParsed(JSON.parse(bodyStr));
  }

  async fetchStatus(reference) {
    if (!this.isConfiguredForLive()) throw new Error('PROVIDER_NOT_CONFIGURED');
    const res = await this.fetchImpl(
      `${this.apiBaseUrl}/v2/${encodeURIComponent(reference)}/status`,
      {
        method: 'GET',
        headers: { Accept: 'application/json', Authorization: this.authHeader() },
      }
    );
    if (!res.ok) throw new Error('PROVIDER_REQUEST_FAILED');
    const data = await res.json();
    if (!data || (data.status_code && String(data.status_code) !== '200')) {
      // 404 untuk transaksi tak dikenal → jangan dianggap lunas.
      throw new Error('PROVIDER_REQUEST_FAILED');
    }
    return this.toParsed(data);
  }
}

module.exports = MidtransProvider;
