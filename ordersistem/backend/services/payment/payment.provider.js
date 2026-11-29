// PaymentProvider — kontrak antarmuka untuk provider pembayaran (V7).
// Provider konkret (mis. QRIS) meng-extend kelas ini. Struktur ini memisahkan
// logika bisnis pembayaran dari detail vendor, sehingga provider resmi dapat
// dihubungkan nanti hanya dengan mengisi implementasi + kredensial env.
//
// PENTING: kredensial (API key / secret) hanya boleh dibaca dari environment
// backend, tidak pernah dari frontend.

class PaymentProvider {
  constructor(config = {}) {
    this.config = config;
  }

  // Nama provider, mis. 'qris'.
  get name() {
    throw new Error('PaymentProvider.name belum diimplementasikan.');
  }

  /**
   * Buat transaksi pembayaran.
   * @param {object} tx - { orderId, orderCode, amount, currency, customerName }
   * @returns {Promise<{reference:string, providerReference?:string|null, status:string,
   *                    qrString?:string|null, raw?:object}>}
   *   - qrString HANYA boleh berasal dari provider resmi (mode live).
   *   - Demo tidak boleh memalsukan QR atau mengklaim status 'paid'.
   */
  async createTransaction(tx) {
    throw new Error('PaymentProvider.createTransaction belum diimplementasikan.');
  }

  /**
   * Verifikasi tanda tangan webhook. Wajib menolak jika tidak valid.
   * @param {Buffer|string} rawBody - body mentah webhook
   * @param {object} headers - header request
   * @returns {boolean}
   */
  verifyWebhookSignature(rawBody, headers) {
    throw new Error('PaymentProvider.verifyWebhookSignature belum diimplementasikan.');
  }

  /**
   * Parse payload webhook menjadi bentuk normal.
   * @returns {{reference:string, status:'paid'|'failed'|'pending', amount:number,
   *            currency:string, providerReference?:string|null}}
   */
  parseWebhook(rawBody) {
    throw new Error('PaymentProvider.parseWebhook belum diimplementasikan.');
  }

  // Apakah provider ini sudah dikonfigurasi dengan kredensial untuk mode live.
  isConfiguredForLive() {
    return false;
  }
}

module.exports = PaymentProvider;
