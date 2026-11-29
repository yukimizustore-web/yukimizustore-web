// QrisProvider — implementasi provider QRIS (V7).
//
// Dua mode:
//  - demo (default): TIDAK membuat QRIS palsu dan TIDAK mengklaim 'paid'.
//    Hanya mencatat transaksi sebagai 'pending' dengan referensi internal,
//    supaya alur UI tetap berjalan jujur sampai provider resmi dihubungkan.
//  - live: memanggil API provider QRIS resmi menggunakan kredensial dari env.
//    QR hanya diterima dari respons provider. Webhook diverifikasi dengan HMAC.
//
// Kredensial live (semua dari environment backend):
//   QRIS_BASE_URL        - base URL API provider
//   QRIS_CLIENT_KEY      - client key / API key
//   QRIS_SECRET_KEY      - secret key (untuk signature request & webhook)
//   QRIS_MERCHANT_ID     - merchant id
//   QRIS_WEBHOOK_SECRET  - secret khusus verifikasi webhook (opsional, fallback SECRET_KEY)
//
// Bagian live di bawah adalah STRUKTUR integrasi: endpoint, header, dan
// verifikasi tanda tangan sudah disiapkan, tetapi memerlukan akun/kredensial
// provider resmi untuk benar-benar berjalan.

const crypto = require('crypto');
const PaymentProvider = require('./payment.provider');

class QrisProvider extends PaymentProvider {
  get name() {
    return 'qris';
  }

  get mode() {
    return this.config.mode === 'live' ? 'live' : 'demo';
  }

  isConfiguredForLive() {
    const c = this.config;
    return Boolean(c.baseUrl && c.clientKey && c.secretKey && c.merchantId);
  }

  // Referensi transaksi internal (bukan dari provider) — aman, non-sensitif.
  generateReference(orderCode) {
    const rand = crypto.randomBytes(4).toString('hex').toUpperCase();
    return `QRIS-${orderCode}-${rand}`;
  }

  async createTransaction(tx) {
    const reference = this.generateReference(tx.orderCode);

    if (this.mode === 'demo') {
      // Demo: tidak ada QR, tidak ada klaim dibayar.
      return {
        reference,
        providerReference: null,
        status: 'pending',
        qrString: null,
        demo: true,
        raw: { mode: 'demo', note: 'Transaksi demo — provider QRIS resmi belum dihubungkan.' },
      };
    }

    // ===== Mode live: struktur pemanggilan provider resmi =====
    if (!this.isConfiguredForLive()) {
      throw new Error('PROVIDER_NOT_CONFIGURED');
    }

    const url = `${this.config.baseUrl.replace(/\/$/, '')}/qris/transactions`;
    const body = {
      merchant_id: this.config.merchantId,
      order_code: tx.orderCode,
      amount: Math.round(tx.amount),
      currency: tx.currency || 'IDR',
      customer_name: tx.customerName || undefined,
    };
    const payloadStr = JSON.stringify(body);
    const requestSignature = crypto
      .createHmac('sha256', this.config.secretKey)
      .update(payloadStr)
      .digest('hex');

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Client-Key': this.config.clientKey,
        'X-Signature': requestSignature,
      },
      body: payloadStr,
    });

    if (!res.ok) {
      // Jangan bocorkan detail internal provider ke client.
      throw new Error('PROVIDER_REQUEST_FAILED');
    }

    const data = await res.json();
    // QR HANYA diambil dari respons provider resmi.
    const qrString = data.qr_string || data.qr_url || data.qr || null;
    return {
      reference,
      providerReference: data.transaction_id || data.reference || null,
      status: 'pending',
      qrString,
      demo: false,
      raw: data,
    };
  }

  verifyWebhookSignature(rawBody, headers) {
    const secret = this.config.webhookSecret || this.config.secretKey;
    if (!secret) return false; // tanpa secret, tidak bisa memverifikasi → tolak
    const provided =
      headers['x-webhook-signature'] || headers['x-signature'] || headers['x-hub-signature'];
    if (!provided) return false;

    const bodyStr = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody || '');
    const expected = crypto.createHmac('sha256', secret).update(bodyStr).digest('hex');

    // Dukung format "sha256=<hex>" maupun "<hex>" polos.
    const candidates = [expected, `sha256=${expected}`];
    const given = String(provided).trim();
    // Perbandingan waktu-konstan untuk mencegah timing attack.
    return candidates.some((c) => {
      const a = Buffer.from(c);
      const b = Buffer.from(given);
      return a.length === b.length && crypto.timingSafeEqual(a, b);
    });
  }

  parseWebhook(rawBody) {
    const bodyStr = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody || '');
    const data = JSON.parse(bodyStr);
    const statusRaw = String(data.status || data.transaction_status || '').toLowerCase();
    let status = 'pending';
    if (['paid', 'settlement', 'success', 'completed'].includes(statusRaw)) status = 'paid';
    else if (['failed', 'failure', 'expired', 'void', 'cancelled'].includes(statusRaw)) status = 'failed';

    return {
      reference: data.reference || data.order_code || data.merchant_ref || null,
      providerReference: data.transaction_id || data.provider_reference || null,
      status,
      amount: Number(data.amount ?? data.gross_amount ?? NaN),
      currency: String(data.currency || 'IDR').toUpperCase(),
      raw: data,
    };
  }
}

module.exports = QrisProvider;
