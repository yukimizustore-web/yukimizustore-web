// API helper — satu tempat untuk semua komunikasi ke backend.
// Base URL bisa diubah saat deployment tanpa menyentuh file lain.

const API_BASE_URL = window.location.origin + '/api';

const api = {
  async request(endpoint, options = {}) {
    const url = API_BASE_URL + endpoint;
    try {
      const res = await fetch(url, {
        // Cookie sesi HttpOnly hanya dikirim ke origin yang sama.
        // Token TIDAK pernah disimpan di localStorage/sessionStorage.
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        ...options,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        const err = new Error(data.message || 'Request failed');
        // Kode error server (mis. TABLE_HAS_ACTIVE_ORDER) dipakai UI untuk
        // memutuskan tindakan lanjutan (contoh: tawarkan konfirmasi force).
        if (data.error && data.error.code) err.code = data.error.code;
        err.status = res.status;
        // Halaman internal memuat auth-guard.js yang menyediakan hook ini.
        // Halaman customer tidak memuatnya, jadi alur publik tak pernah
        // ter-redirect oleh sesi kasir yang berakhir.
        if (res.status === 401 && window.MizuAuth && window.MizuAuth.handleUnauthorized) {
          window.MizuAuth.handleUnauthorized(err);
        }
        throw err;
      }
      return data.data;
    } catch (err) {
      if (err.message === 'Failed to fetch') {
        throw new Error('Tidak dapat terhubung ke server');
      }
      throw err;
    }
  },

  // ===== Phase 1 — Autentikasi =====

  login(username, password) {
    return this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  },

  logout() {
    return this.request('/auth/logout', { method: 'POST' });
  },

  me() {
    return this.request('/auth/me');
  },

  getCategories() {
    return this.request('/categories');
  },

  getProducts(filters = {}) {
    const params = new URLSearchParams();
    if (filters.category) params.set('category', filters.category);
    if (filters.search) params.set('search', filters.search);
    const query = params.toString();
    return this.request('/products' + (query ? '?' + query : ''));
  },

  getProduct(id) {
    return this.request('/products/' + id);
  },

  // ===== V7 — Manajemen menu (kasir) =====

  createProduct(payload) {
    return this.request('/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateProduct(id, payload) {
    return this.request('/products/' + id, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  updateProductAvailability(id, is_available) {
    return this.request('/products/' + id + '/availability', {
      method: 'PATCH',
      body: JSON.stringify({ is_available }),
    });
  },

  deleteProduct(id) {
    return this.request('/products/' + id, { method: 'DELETE' });
  },

  createOrder(payload) {
    return this.request('/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getOrder(id) {
    return this.request('/orders/' + id);
  },

  getOrderByCode(code) {
    return this.request('/orders/code/' + encodeURIComponent(code));
  },

  // ===== V6 — Kasir / POS =====

  getOrders(filters = {}) {
    const params = new URLSearchParams();
    if (filters.status) params.set('status', filters.status);
    if (filters.order_type) params.set('order_type', filters.order_type);
    if (filters.search) params.set('search', filters.search);
    // Alur tagihan: 'pending' = tagihan sudah diminta & belum lunas, dipakai
    // antrean kasir maupun pramusaji. Penyaringannya dikerjakan server, bukan
    // di browser.
    if (filters.bill) params.set('bill', filters.bill);
    const query = params.toString();
    return this.request('/orders' + (query ? '?' + query : ''));
  },

  // V8 §32 — Kitchen Display: order aktif lengkap dengan item.
  getKitchenOrders() {
    return this.request('/orders/kitchen');
  },

  getKitchenFinalOrders() {
    return this.request('/orders/kitchen/final');
  },

  updateOrderStatus(id, status) {
    return this.request('/orders/' + id + '/status', {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  updatePaymentStatus(id, payment_status) {
    return this.request('/orders/' + id + '/payment', {
      method: 'PATCH',
      body: JSON.stringify({ payment_status }),
    });
  },

  // Memindahkan pesanan online ke pencatatan tunai. Hanya arah ini yang
  // dilayani server, dan hanya selama pesanan belum lunas.
  updatePaymentMethod(id, payment_method) {
    return this.request('/orders/' + id + '/payment-method', {
      method: 'PATCH',
      body: JSON.stringify({ payment_method }),
    });
  },

  createStaffOrder(payload) {
    return this.request('/orders/staff', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // ===== V9 — Alur pramusaji =====
  // Keduanya hanya mengirim id pesanan: waktu dan pelaku diambil server dari
  // cookie sesi, jadi UI tidak pernah mengklaim identitas sendiri.

  serveOrder(id) {
    return this.request('/orders/' + id + '/serve', { method: 'PATCH' });
  },

  requestBill(id) {
    return this.request('/orders/' + id + '/bill-request', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  // Jalur publik tamu: halaman status pesanan mengirim kode order saja,
  // persis seperti pelacakan pesanan dan halaman QRIS.
  requestBillByCode(code) {
    return this.request('/orders/code/' + encodeURIComponent(code) + '/bill-request', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  // Pramusaji mengonfirmasi bahwa ia mengambil cetakan tagihan di kasir dan
  // mengantarkannya ke meja. Nama pramusaji diambil server dari cookie sesi.
  confirmBill(id) {
    return this.request('/orders/' + id + '/bill-confirm', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  // Keluarkan pesanan final (completed/cancelled) dari daftar aktif dashboard.
  // Bukan penghapusan — pesanan tetap ada di halaman Riwayat.
  clearOrderFromDashboard(id) {
    return this.request('/orders/' + id + '/clear', { method: 'PATCH' });
  },

  clearFinishedFromDashboard() {
    return this.request('/orders/clear-finished', { method: 'POST', body: JSON.stringify({}) });
  },

  // ===== V7 — Pembayaran online (QRIS / Snap) =====

  getPaymentConfig() {
    return this.request('/payments/config');
  },

  // Buat/ambil transaksi pembayaran online untuk sebuah order (idempoten).
  // Mode live Midtrans mengembalikan redirect_url halaman Snap.
  createQrisPayment({ order_id, order_code }) {
    return this.request('/payments/snap', {
      method: 'POST',
      body: JSON.stringify(order_id ? { order_id } : { order_code }),
    });
  },

  getPaymentByOrder(orderId) {
    return this.request('/payments/order/' + orderId);
  },

  getPaymentByCode(orderCode) {
    return this.request('/payments/code/' + encodeURIComponent(orderCode));
  },

  // Cek status langsung ke provider (server-ke-server). Hanya mengubah status
  // dari respons provider resmi, bukan dari browser.
  refreshPaymentStatus(orderCode) {
    return this.request('/payments/code/' + encodeURIComponent(orderCode) + '/status');
  },

  // ===== V8 — Meja (kasir) =====

  getTables() {
    return this.request('/tables');
  },

  getTable(id) {
    return this.request('/tables/' + id);
  },

  getTableByNumber(number) {
    return this.request('/tables/number/' + encodeURIComponent(number));
  },

  createTable(payload) {
    return this.request('/tables', { method: 'POST', body: JSON.stringify(payload) });
  },

  // force=true dipakai setelah kasir mengonfirmasi tindakan khusus
  // menandai meja tersedia walau masih ada order aktif (spec §4).
  updateTableStatus(id, status, force) {
    return this.request('/tables/' + id + '/status', {
      method: 'PATCH',
      body: JSON.stringify(force ? { status, force: true } : { status }),
    });
  },

  updateTable(id, payload) {
    return this.request('/tables/' + id, { method: 'PUT', body: JSON.stringify(payload) });
  },

  deleteTable(id) {
    return this.request('/tables/' + id, { method: 'DELETE' });
  },

  // ===== V8 — Pengaturan restoran (kasir) =====

  getSettings() {
    return this.request('/settings');
  },

  updateSettings(payload) {
    return this.request('/settings', { method: 'PATCH', body: JSON.stringify(payload) });
  },

  // ===== V8 — Riwayat order (kasir) =====

  getHistory(filters = {}) {
    const params = new URLSearchParams();
    if (filters.status) params.set('status', filters.status);
    if (filters.order_type) params.set('order_type', filters.order_type);
    if (filters.payment_status) params.set('payment_status', filters.payment_status);
    if (filters.from) params.set('from', filters.from);
    if (filters.to) params.set('to', filters.to);
    if (filters.search) params.set('search', filters.search);
    if (filters.page) params.set('page', String(filters.page));
    if (filters.page_size) params.set('page_size', String(filters.page_size));
    const query = params.toString();
    return this.request('/orders/history' + (query ? '?' + query : ''));
  },

  // ===== V8 — Statistik Penjualan & Operasional (kasir) =====

  getDashboardStats(date = null) {
    return this.request('/orders/stats' + (date ? '?date=' + encodeURIComponent(date) : ''));
  },

  // ===== V8 — Sesi Shift Kasir =====

  getActiveShift() {
    return this.request('/shifts/active');
  },

  startShift(payload) {
    return this.request('/shifts/start', {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    });
  },

  previewCloseShift() {
    return this.request('/shifts/preview-close');
  },

  closeShift(payload) {
    return this.request('/shifts/close', {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    });
  },

  getShiftHistory() {
    return this.request('/shifts/history');
  },

  // ===== Panel admin — akun karyawan & kinerja =====
  // Password hanya dikirim untuk di-set ulang; server tidak pernah
  // mengembalikan hash maupun password lama.

  getUsers() {
    return this.request('/users');
  },

  createUser(payload) {
    return this.request('/users', { method: 'POST', body: JSON.stringify(payload) });
  },

  updateUser(id, payload) {
    return this.request('/users/' + id, { method: 'PATCH', body: JSON.stringify(payload) });
  },

  resetUserPassword(id, password) {
    return this.request('/users/' + id + '/password', {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
  },

  getUserPerformance(filters = {}) {
    const params = new URLSearchParams();
    if (filters.from) params.set('from', filters.from);
    if (filters.to) params.set('to', filters.to);
    const query = params.toString();
    return this.request('/users/performance' + (query ? '?' + query : ''));
  },
};
