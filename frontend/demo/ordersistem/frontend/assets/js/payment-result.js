// Halaman hasil pembayaran (sukses/gagal) — V7; §13.30.
//
// Prinsip:
//  - Status HANYA dibaca dari server (order + payments). Query string tidak
//    dipercaya dan halaman ini tidak pernah menandai pembayaran sebagai paid.
//  - Nominal selalu dari order di database, bukan dari URL.
//  - Mode demo tidak menampilkan klaim berhasil; status paid tetap bisa muncul
//    bila kasir sudah memverifikasi manual.
//  - Bila kembali dari Snap (live, masih pending), status dicek sekali ke
//    provider lewat endpoint server; hasilnya juga memicu notifikasi kasir.

const RESULT_KIND = document.body.dataset.result === 'success' ? 'success' : 'failed';

// Teks diambil saat dipakai, karena konstanta modul dievaluasi sebelum MizuSite.ready.
function payStatusText(status) {
  if (status === 'paid') return MizuSite.text('payment.payPaid', 'Pembayaran Diterima');
  if (status === 'pending') return MizuSite.text('payment.payPending', 'Menunggu Pembayaran');
  if (status === 'failed') return MizuSite.text('payment.payFailed', 'Pembayaran Gagal');
  if (status === 'expired') return MizuSite.text('payment.payExpired', 'Transaksi Kedaluwarsa');
  return status;
}

function orderPayText(status) {
  if (status === 'unpaid') return MizuSite.text('payment.orderUnpaid', 'Belum Dibayar');
  if (status === 'pending') return MizuSite.text('payment.payPending', 'Menunggu Pembayaran');
  if (status === 'paid') return MizuSite.text('payment.orderPaid', 'Sudah Dibayar');
  if (status === 'failed') return MizuSite.text('payment.payFailed', 'Pembayaran Gagal');
  return status;
}

let currentCode = null;
let currentOrder = null;
let currentPayment = null;
let socket = null;
let providerChecked = false;
let checking = false;

document.addEventListener('DOMContentLoaded', async () => {
  const root = document.getElementById('result-root');
  await MizuSite.ready;
  if (!root) return;
  loadResult();
});

async function loadResult(showLoading) {
  const root = document.getElementById('result-root');
  const code = new URLSearchParams(window.location.search).get('code');

  if (!code) {
    renderMissing(root);
    return;
  }
  currentCode = code;
  if (showLoading !== false) renderLoading(root);

  try {
    currentOrder = await api.getOrderByCode(code);
  } catch {
    renderMissing(root);
    return;
  }

  try {
    const res = await api.getPaymentByCode(code);
    currentPayment = res.payment;
  } catch {
    currentPayment = null;
  }

  render(root);
  startRealtime();

  if (!providerChecked && isLivePending()) {
    providerChecked = true;
    refreshFromProvider();
  }
}

function isLivePending() {
  if (!currentOrder || currentOrder.payment_status === 'paid') return false;
  return Boolean(currentPayment && currentPayment.mode === 'live' && currentPayment.status === 'pending');
}

async function refreshFromProvider() {
  if (!currentCode || checking) return;
  checking = true;
  render(document.getElementById('result-root'));
  try {
    const res = await api.refreshPaymentStatus(currentCode);
    currentPayment = res.payment;
    currentOrder = await api.getOrderByCode(currentCode);
  } catch {
    // Biarkan status terakhir; tombol cek bisa dicoba lagi.
  } finally {
    checking = false;
    render(document.getElementById('result-root'));
  }
}

// ---- Status efektif ----
function effectiveStatus() {
  const orderPaid = currentOrder && currentOrder.payment_status === 'paid';
  if (orderPaid) return 'paid';
  if (currentPayment && currentPayment.status) return currentPayment.status;
  if (currentOrder && currentOrder.payment_status === 'failed') return 'failed';
  return 'pending';
}

function isDemo() {
  return !currentPayment || currentPayment.mode !== 'live';
}

// ---- Helpers DOM ----
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function metaRow(label, value) {
  const row = el('div', 'review-row');
  row.appendChild(el('span', 'review-label', label));
  row.appendChild(el('span', 'review-value', value));
  return row;
}

function formatOrderTime(str) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(str || '');
  if (!m) return '-';
  return `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}`;
}

function paymentMethodLabel() {
  if (currentPayment && currentPayment.provider === 'midtrans') return MizuSite.text('paymentResult.methodMidtrans', 'Pembayaran Online (Midtrans)');
  if (currentOrder && currentOrder.payment_method === 'qris') return MizuSite.text('payment.qris', 'QRIS / E-Wallet / Transfer Bank');
  return MizuSite.text('payment.cash', 'Bayar di Kasir');
}

function iconSvg(state) {
  if (state === 'paid') {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>';
  }
  if (state === 'pending') {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  }
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>';
}

// ---- States ----
function renderLoading(root) {
  root.innerHTML = '';
  const box = el('div', 'state-box');
  box.appendChild(el('div', 'spinner'));
  box.appendChild(el('p', null, MizuSite.text('paymentResult.loading', 'Memeriksa pembayaran...')));
  root.appendChild(box);
}

function renderMissing(root) {
  root.innerHTML = '';
  const box = el('div', 'empty-cart');
  box.appendChild(el('h2', null, MizuSite.text('payment.notFoundTitle', 'Pesanan tidak ditemukan.')));
  box.appendChild(el('p', null, MizuSite.text('payment.notFoundText', 'Periksa kembali kode pesananmu, atau hubungi kasir jika butuh bantuan.')));
  const link = el('a', 'btn btn-primary', MizuSite.text('payment.menuButton', 'Lihat Menu'));
  link.href = 'menu.html';
  box.appendChild(link);
  root.appendChild(box);
}

function render(root) {
  if (!root) return;
  root.innerHTML = '';

  const state = effectiveStatus();
  const paid = state === 'paid';
  const failed = state === 'failed' || state === 'expired';
  const pending = !paid && !failed;

  const wrap = el('div', 'order-status payment-page pay-result');

  // Hero
  const hero = el('section', 'status-card pay-result-hero');
  const iconClass = paid ? 'is-paid' : failed ? 'is-failed' : 'is-pending';
  const icon = el('div', 'pay-result-icon ' + iconClass);
  icon.innerHTML = iconSvg(paid ? 'paid' : failed ? 'failed' : 'pending');
  hero.appendChild(icon);

  let title;
  let text;
  if (paid) {
    title = MizuSite.text('paymentResult.paidTitle', 'Pembayaran Berhasil');
    text = MizuSite.text('paymentResult.paidText', 'Pembayaran untuk pesanan {code} sudah diterima. Tunjukkan kode pesanan ini ke kasir bila diperlukan.', { code: currentOrder.order_code });
  } else if (failed) {
    title = MizuSite.text('paymentResult.failedHead', 'Pembayaran Tidak Berhasil');
    text = MizuSite.text('paymentResult.failedText', 'Transaksi tidak berhasil atau sudah kedaluwarsa. Tidak ada pembayaran yang tercatat untuk pesanan ini.');
  } else if (RESULT_KIND === 'success') {
    title = checking
      ? MizuSite.text('paymentResult.checkingTitle', 'Memeriksa Pembayaran...')
      : MizuSite.text('paymentResult.unconfirmedTitle', 'Pembayaran Belum Terkonfirmasi');
    text = checking
      ? MizuSite.text('paymentResult.checkingText', 'Kami sedang mencocokkan pembayaranmu dengan penyedia pembayaran.')
      : MizuSite.text('paymentResult.unconfirmedText', 'Kami belum menerima konfirmasi pembayaran. Bila kamu sudah membayar, tunggu beberapa detik lalu periksa lagi.');
  } else {
    title = MizuSite.text('paymentResult.pendingTitle', 'Pembayaran Belum Selesai');
    text = MizuSite.text('paymentResult.pendingText', 'Pembayaran belum diselesaikan atau dibatalkan di halaman pembayaran. Pesananmu tetap tersimpan dan bisa dibayar ulang.');
  }
  hero.appendChild(el('h1', 'pay-result-title', title));
  hero.appendChild(el('p', 'pay-result-text', text));
  hero.appendChild(el('p', 'pay-result-amount', formatRupiah(currentOrder.total)));
  hero.appendChild(el('span', 'pay-badge pay-' + (paid ? 'paid' : failed ? 'failed' : 'pending'),
    payStatusText(state) || MizuSite.text('payment.payPending', 'Menunggu Pembayaran')));
  wrap.appendChild(hero);

  // Mode demo — jujur, tanpa klaim pembayaran online nyata.
  if (isDemo()) {
    const demo = el('section', 'status-card pay-demo');
    demo.appendChild(el('h2', 'summary-title', MizuSite.text('payment.demoTitle', 'Mode Demo')));
    demo.appendChild(
      el('p', 'pay-demo-text',
        MizuSite.text('paymentResult.demoText', 'Pembayaran online (Midtrans) belum dihubungkan ke sistem ini. Status di atas berasal dari data pesanan di server; pembayaran online belum benar-benar diproses.'))
    );
    wrap.appendChild(demo);
  }

  // Detail dari server
  const detail = el('section', 'status-card');
  detail.appendChild(el('h2', 'summary-title', MizuSite.text('paymentResult.detailTitle', 'Rincian Pembayaran')));
  const meta = el('div', 'os-meta');
  meta.appendChild(metaRow(MizuSite.text('paymentResult.metaCode', 'Kode pesanan'), currentOrder.order_code));
  meta.appendChild(metaRow(MizuSite.text('paymentResult.metaAmount', 'Nominal'), formatRupiah(currentOrder.total)));
  meta.appendChild(metaRow(MizuSite.text('paymentResult.metaMethod', 'Metode'), paymentMethodLabel()));
  meta.appendChild(metaRow(MizuSite.text('paymentResult.metaReference', 'Referensi'), currentPayment && currentPayment.reference ? currentPayment.reference : '-'));
  meta.appendChild(metaRow(MizuSite.text('paymentResult.metaPayStatus', 'Status pembayaran'), orderPayText(currentOrder.payment_status)));
  meta.appendChild(metaRow(MizuSite.text('paymentResult.metaTime', 'Waktu pesanan'), formatOrderTime(currentOrder.created_at)));
  detail.appendChild(meta);
  wrap.appendChild(detail);

  // Aksi
  const actions = el('div', 'os-actions');

  if (paid) {
    const statusLink = el('a', 'btn btn-primary btn-lg', MizuSite.text('payment.statusLink', 'Lihat Status Pesanan'));
    statusLink.href = 'order-status.html?code=' + encodeURIComponent(currentOrder.order_code);
    const menuLink = el('a', 'btn btn-ghost btn-lg', MizuSite.text('common.backToMenu', 'Kembali ke Menu'));
    menuLink.href = 'menu.html';
    actions.appendChild(statusLink);
    actions.appendChild(menuLink);
  } else if (failed) {
    if (!isDemo()) {
      const retry = el('a', 'btn btn-primary btn-lg', MizuSite.text('paymentResult.retryPay', 'Coba Bayar Lagi'));
      retry.href = 'payment.html?code=' + encodeURIComponent(currentOrder.order_code);
      actions.appendChild(retry);
    }
    const statusLink = el('a', 'btn btn-ghost btn-lg', MizuSite.text('payment.statusLink', 'Lihat Status Pesanan'));
    statusLink.href = 'order-status.html?code=' + encodeURIComponent(currentOrder.order_code);
    actions.appendChild(statusLink);
  } else {
    if (!isDemo()) {
      const check = el(
        'button',
        'btn btn-primary btn-lg',
        checking
          ? MizuSite.text('payment.checkingButton', 'Memeriksa...')
          : MizuSite.text('payment.checkButton', 'Cek Status Pembayaran')
      );
      check.type = 'button';
      check.disabled = checking;
      check.addEventListener('click', refreshFromProvider);
      actions.appendChild(check);
    }
    const statusLink = el('a', 'btn btn-ghost btn-lg', MizuSite.text('payment.statusLink', 'Lihat Status Pesanan'));
    statusLink.href = 'order-status.html?code=' + encodeURIComponent(currentOrder.order_code);
    actions.appendChild(statusLink);
  }
  wrap.appendChild(actions);

  root.appendChild(wrap);
}

// ---- Realtime ringan: status berubah di server → halaman ikut segar ----
function startRealtime() {
  if (socket || typeof io === 'undefined') return;
  socket = io({ transports: ['websocket', 'polling'] });
  socket.on('connect', () => {
    socket.emit('order:watch', { code: currentCode }, () => {});
  });
  const onUpdated = (payload) => {
    if (!payload) return;
    if (payload.order_code && payload.order_code !== currentCode) return;
    loadResult(false);
  };
  socket.on('order:payment-updated', onUpdated);
  socket.on('order:status-updated', onUpdated);
}
