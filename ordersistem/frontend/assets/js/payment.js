// Halaman pembayaran customer (V7; Midtrans Snap §13.29–§13.30).
//
// Prinsip:
//  - Kredensial provider hanya di backend; frontend tidak pernah melihat secret.
//  - Status 'paid' HANYA berasal dari webhook provider terverifikasi, cek status
//    server-ke-server, atau aksi manual kasir. Halaman ini TIDAK punya tombol
//    "saya sudah bayar" yang bisa mengubah status menjadi paid.
//  - Mode demo: TIDAK menampilkan QRIS palsu dan TIDAK mengklaim dibayar.
//  - Mode live: tombol mengarah ke halaman Snap resmi (redirect_url dari server);
//    QR mentah hanya ditampilkan bila provider mengirimkannya.
//  - Pembaruan status via Socket.IO dengan fallback polling + cek status.

// Teks diambil saat dipakai, karena konstanta modul dievaluasi sebelum MizuSite.ready.
function payStatusText(status) {
  if (status === 'pending') return MizuSite.text('payment.payPending', 'Menunggu Pembayaran');
  if (status === 'paid') return MizuSite.text('payment.payPaid', 'Pembayaran Diterima');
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

const POLL_INTERVAL = 7000;
// Jangan menanyakan status ke Midtrans terlalu sering; 15 detik cukup.
const STATUS_CHECK_INTERVAL = 15000;

let currentCode = null;
let currentOrder = null;
let currentPayment = null;
let socket = null;
let pollTimer = null;
let socketConnected = false;
let lastStatusCheck = 0;

document.addEventListener('DOMContentLoaded', async () => {
  const root = document.getElementById('payment-root');
  await MizuSite.ready;
  if (!root) return;
  loadPayment();
});

async function loadPayment() {
  const root = document.getElementById('payment-root');
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');

  if (!code) {
    stopPolling();
    renderNotFound(root);
    return;
  }
  currentCode = code;
  renderLoading(root);

  try {
    currentOrder = await api.getOrderByCode(code);
  } catch {
    stopPolling();
    renderNotFound(root);
    return;
  }

  // Buat (atau ambil yang masih aktif) transaksi QRIS. Idempoten di server.
  try {
    const res = await api.createQrisPayment({ order_code: code });
    currentPayment = res.payment;
    renderPayment(root);
    startRealtime();

    // Kembali dari halaman Snap: Midtrans menambahkan transaction_status/
    // status_code/order_id ke URL. Jangan percaya nilainya — minta server
    // mencocokkan langsung ke provider sekali; hasilnya juga memperbarui kasir.
    const backFromSnap = ['transaction_status', 'status_code', 'order_id'].some((key) => params.has(key));
    if (backFromSnap) refreshPayment(true);
  } catch (err) {
    stopPolling();
    renderCreateError(root, err);
  }
}

// ---- Helpers DOM ----
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function formatOrderTime(str) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(str || '');
  if (!m) return '-';
  return `${m[4]}:${m[5]}`;
}

function metaRow(label, value) {
  const row = el('div', 'review-row');
  row.appendChild(el('span', 'review-label', label));
  row.appendChild(el('span', 'review-value', value));
  return row;
}

function renderLoading(root) {
  root.innerHTML = '';
  const box = el('div', 'state-box');
  box.appendChild(el('div', 'spinner'));
  box.appendChild(el('p', null, MizuSite.text('payment.loading', 'Menyiapkan pembayaran...')));
  root.appendChild(box);
}

function renderNotFound(root) {
  root.innerHTML = '';
  const box = el('div', 'empty-cart');
  box.appendChild(el('h2', null, MizuSite.text('payment.notFoundTitle', 'Pesanan tidak ditemukan.')));
  box.appendChild(el('p', null, MizuSite.text('payment.notFoundText', 'Periksa kembali kode pesananmu, atau hubungi kasir jika butuh bantuan.')));
  const link = el('a', 'btn btn-primary', MizuSite.text('payment.menuButton', 'Lihat Menu'));
  link.href = 'menu.html';
  box.appendChild(link);
  root.appendChild(box);
}

function renderCreateError(root, err) {
  root.innerHTML = '';
  const box = el('div', 'empty-cart');
  box.appendChild(el('h2', null, MizuSite.text('payment.createErrorTitle', 'Pembayaran online belum bisa disiapkan.')));
  // Pesan server sudah aman (tanpa detail internal); tampilkan apa adanya.
  box.appendChild(el('p', null, err && err.message ? err.message : MizuSite.text('payment.createErrorFallback', 'Coba lagi sebentar atau hubungi kasir.')));
  const actions = el('div', 'os-actions');
  const retry = el('button', 'btn btn-primary', MizuSite.text('payment.retryButton', 'Coba Lagi'));
  retry.type = 'button';
  retry.addEventListener('click', loadPayment);
  const statusLink = el('a', 'btn btn-ghost', MizuSite.text('payment.statusLink', 'Lihat Status Pesanan'));
  statusLink.href = 'order-status.html?code=' + encodeURIComponent(currentCode);
  actions.appendChild(retry);
  actions.appendChild(statusLink);
  box.appendChild(actions);
  root.appendChild(box);
}

function renderPayment(root) {
  root.innerHTML = '';
  const order = currentOrder;
  const payment = currentPayment;
  const isDemo = !payment || payment.mode !== 'live';
  const isPaid = order.payment_status === 'paid' || (payment && payment.status === 'paid');

  const wrap = el('div', 'order-status payment-page');
  wrap.appendChild(connBar());

  // Header
  const header = el('header', 'page-header os-header');
  header.appendChild(el('h1', null, isPaid
    ? MizuSite.text('payment.payPaid', 'Pembayaran Diterima')
    : MizuSite.text('payment.liveTitle', 'Pembayaran Online')));
  header.appendChild(
    el('p', 'os-sub', isPaid
      ? MizuSite.text('payment.paidSub', 'Terima kasih, pembayaranmu sudah kami terima.')
      : MizuSite.text('payment.liveSub', 'Selesaikan pembayaran untuk pesanan berikut.'))
  );
  header.appendChild(codeRow(order.order_code));
  wrap.appendChild(header);

  // Banner mode demo — jujur, tanpa QR palsu, tanpa klaim dibayar.
  if (isDemo) {
    const demo = el('section', 'status-card pay-demo');
    demo.appendChild(el('h2', 'summary-title', MizuSite.text('payment.demoTitle', 'Mode Demo')));
    demo.appendChild(
      el('p', 'pay-demo-text',
        MizuSite.text('payment.demoTextOne', 'Pembayaran online (Midtrans) belum dihubungkan ke sistem ini. Pada mode demo tidak ada QR atau tautan bayar yang ditampilkan dan pembayaran belum benar-benar diproses.'))
    );
    demo.appendChild(
      el('p', 'pay-demo-text',
        MizuSite.text('payment.demoTextTwo', 'Untuk menyelesaikan pesanan, silakan bayar di kasir atau hubungi petugas. Status pesanan tetap berjalan normal.'))
    );
    wrap.appendChild(demo);
  }

  // Kartu pembayaran
  const card = el('section', 'status-card');
  // Status efektif: order yang sudah dibayar (mis. diverifikasi manual kasir)
  // dianggap paid walau catatan transaksi masih pending (relevan di mode demo).
  const effStatus = order.payment_status === 'paid'
    ? 'paid'
    : order.payment_status === 'failed'
      ? 'failed'
      : (payment ? payment.status : 'pending');
  const badge = el('span', 'pay-badge pay-' + effStatus,
    payStatusText(effStatus) || MizuSite.text('payment.payPending', 'Menunggu Pembayaran'));
  const cardHead = el('div', 'pay-card-head');
  cardHead.appendChild(el('h2', 'summary-title', MizuSite.text('payment.detailTitle', 'Detail Pembayaran')));
  cardHead.appendChild(badge);
  card.appendChild(cardHead);

  // Area bayar (mode live): halaman Snap resmi, atau QR bila provider lama
  // mengirimkan string QR. Tidak ada QR/link buatan sendiri. Setelah pesanan
  // dipindahkan ke tunai, tautan lama tidak ditawarkan lagi.
  if (!isDemo && !isPaid && order.payment_method === 'qris') {
    if (payment && payment.qr_string) card.appendChild(qrBlock(payment));
    else card.appendChild(snapBlock(payment));
  }

  const meta = el('div', 'os-meta');
  meta.appendChild(metaRow(MizuSite.text('payment.metaAmount', 'Nominal'), formatRupiah(payment ? payment.amount : order.total)));
  meta.appendChild(metaRow(MizuSite.text('payment.metaReference', 'Referensi Transaksi'), payment ? payment.reference : '-'));
  meta.appendChild(metaRow(MizuSite.text('payment.metaMethod', 'Metode'),
    payment && payment.provider === 'midtrans'
      ? MizuSite.text('payment.methodSnap', 'Pembayaran Online (Snap)')
      : (order.payment_method === 'qris'
        ? MizuSite.text('payment.qris', 'QRIS / E-Wallet / Transfer Bank')
        : MizuSite.text('payment.cash', 'Bayar di Kasir'))));
  meta.appendChild(metaRow(MizuSite.text('payment.metaOrderStatus', 'Status Pembayaran Order'), orderPayText(order.payment_status)));
  meta.appendChild(metaRow(MizuSite.text('payment.metaTime', 'Waktu pesanan'), formatOrderTime(order.created_at)));
  card.appendChild(meta);

  if (!isPaid && !isDemo) {
    card.appendChild(
      el('p', 'pay-hint',
        MizuSite.text('payment.autoHint', 'Setelah pembayaran berhasil diverifikasi provider, status di halaman ini akan diperbarui otomatis tanpa perlu memuat ulang.'))
    );
  }
  wrap.appendChild(card);

  // Ringkasan item
  const detail = el('section', 'status-card');
  detail.appendChild(el('h2', 'summary-title', MizuSite.text('cart.summaryTitle', 'Ringkasan Pesanan')));
  const items = el('div', 'checkout-items');
  (order.items || []).forEach((item) => {
    const row = el('div', 'checkout-item');
    row.appendChild(el('span', 'checkout-item-name', MizuSite.text('payment.itemLine', '{product} × {quantity}', { product: item.product_name, quantity: item.quantity })));
    row.appendChild(el('span', 'checkout-item-price', formatRupiah(item.subtotal)));
    items.appendChild(row);
  });
  detail.appendChild(items);
  detail.appendChild(summaryRow(MizuSite.text('cart.subtotal', 'Subtotal'), order.subtotal));
  detail.appendChild(summaryRow(MizuSite.text('cart.fee', 'Biaya layanan'), order.service_fee));
  const totalRow = summaryRow(MizuSite.text('cart.total', 'Total'), order.total);
  totalRow.classList.add('summary-total');
  detail.appendChild(totalRow);
  wrap.appendChild(detail);

  // Aksi — TANPA tombol "konfirmasi bayar" dari customer.
  const actions = el('div', 'os-actions');
  const statusLink = el('a', 'btn btn-primary btn-lg', MizuSite.text('payment.statusLink', 'Lihat Status Pesanan'));
  statusLink.href = 'order-status.html?code=' + encodeURIComponent(order.order_code);
  const menuLink = el('a', 'btn btn-ghost btn-lg', MizuSite.text('common.backToMenu', 'Kembali ke Menu'));
  menuLink.href = 'menu.html';
  actions.appendChild(statusLink);
  actions.appendChild(menuLink);
  wrap.appendChild(actions);

  root.appendChild(wrap);
}

// QR hanya dirender bila provider resmi mengirimkannya (mode live).
function qrBlock(payment) {
  const box = el('div', 'pay-qr');
  const qr = payment && payment.qr_string;
  if (!qr) {
    box.appendChild(
      el('p', 'pay-hint',
        MizuSite.text('payment.qrWaiting', 'Menunggu QR dari provider. Bila belum muncul, pastikan konfigurasi provider QRIS di server sudah benar.'))
    );
    return box;
  }
  // Jika provider mengirim URL gambar QR, tampilkan sebagai gambar.
  if (/^(https?:|data:image)/i.test(qr)) {
    const img = el('img', 'pay-qr-img');
    img.src = qr;
    img.alt = MizuSite.text('payment.qrAlt', 'QRIS pembayaran');
    box.appendChild(img);
  } else {
    // Payload QR mentah dari provider — tampilkan apa adanya, jangan dibuat sendiri.
    box.appendChild(el('p', 'pay-hint', MizuSite.text('payment.qrPayload', 'Payload QRIS dari provider:')));
    box.appendChild(el('code', 'pay-qr-code', qr));
  }
  box.appendChild(el('p', 'pay-hint', MizuSite.text('payment.qrScan', 'Pindai kode di atas menggunakan aplikasi m-banking atau e-wallet yang mendukung QRIS.')));
  return box;
}

// Tombol menuju halaman Snap resmi (redirect_url dari server). Frontend tidak
// pernah membentuk URL pembayaran sendiri.
function snapBlock(payment) {
  const box = el('div', 'pay-snap');
  const url = payment && payment.redirect_url;
  if (!url) {
    box.appendChild(
      el('p', 'pay-hint',
        MizuSite.text('payment.snapMissing', 'Halaman pembayaran belum tersedia. Coba muat ulang sebentar lagi atau hubungi kasir.'))
    );
    return box;
  }

  const pay = el('a', 'btn btn-primary btn-lg', MizuSite.text('payment.payButton', 'Bayar Sekarang'));
  pay.href = url;
  pay.rel = 'noopener';
  box.appendChild(pay);
  box.appendChild(
    el('p', 'pay-hint',
      MizuSite.text('payment.snapHint', 'Kamu akan diarahkan ke halaman pembayaran Midtrans (QRIS, SeaBank, e-wallet, atau kartu bila aktif). Setelah selesai, kembali ke halaman ini — status dicek otomatis.'))
  );

  const check = el('button', 'btn btn-ghost', MizuSite.text('payment.checkButton', 'Cek Status Pembayaran'));
  check.type = 'button';
  check.addEventListener('click', () => checkStatus(check));
  box.appendChild(check);
  return box;
}

async function checkStatus(button) {
  if (!currentCode) return;
  const original = button ? button.textContent : '';
  if (button) {
    button.disabled = true;
    button.textContent = MizuSite.text('payment.checkingButton', 'Memeriksa...');
  }
  try {
    await refreshPayment(true);
  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = original;
    }
  }
}

function summaryRow(label, amount) {
  const row = el('div', 'summary-row');
  row.appendChild(el('span', null, label));
  row.appendChild(el('span', null, formatRupiah(amount)));
  return row;
}

function codeRow(code) {
  const row = el('div', 'os-code-row');
  row.appendChild(el('span', 'os-code', code));
  const copy = el('button', 'os-copy', MizuSite.text('payment.copyCode', 'Salin Kode'));
  copy.type = 'button';
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(code);
      copy.textContent = MizuSite.text('payment.copiedCode', 'Tersalin!');
      setTimeout(() => (copy.textContent = MizuSite.text('payment.copyCode', 'Salin Kode')), 1500);
    } catch {
      copy.textContent = code;
    }
  });
  row.appendChild(copy);
  return row;
}

// ---- Indikator koneksi realtime ----
function connBar() {
  const bar = el('div', 'os-conn');
  bar.id = 'os-conn';
  updateConnBar(bar, socketConnected ? 'online' : 'connecting');
  return bar;
}

function updateConnBar(bar, mode) {
  if (!bar) bar = document.getElementById('os-conn');
  if (!bar) return;
  bar.innerHTML = '';
  bar.appendChild(el('span', 'os-conn-dot ' + mode));
  if (mode === 'online') {
    bar.appendChild(el('span', null, MizuSite.text('payment.connOnline', 'Terhubung — status pembayaran diperbarui otomatis.')));
  } else if (mode === 'connecting') {
    bar.appendChild(el('span', null, MizuSite.text('payment.connConnecting', 'Menyambungkan kembali...')));
  } else {
    bar.appendChild(el('span', null, MizuSite.text('payment.connOffline', 'Status pembayaran belum dapat diperbarui. Kami akan mencoba menghubungkan kembali secara otomatis.')));
    const retry = el('button', 'os-conn-retry', MizuSite.text('payment.connRetry', 'Coba Hubungkan Kembali'));
    retry.type = 'button';
    retry.addEventListener('click', startRealtime);
    bar.appendChild(retry);
  }
}

// ---- Realtime (Socket.IO) + fallback polling ----
function startRealtime() {
  stopPolling();
  if (socket) {
    try { socket.disconnect(); } catch {}
    socket = null;
  }
  socketConnected = false;

  if (typeof io === 'undefined') {
    updateConnBar(null, 'offline');
    startPolling();
    return;
  }

  socket = io({ transports: ['websocket', 'polling'] });

  socket.on('connect', () => {
    socketConnected = true;
    // Timer tetap hidup saat realtime tersambung: pelanggan tidak boleh
    // berhenti menjemput status ke provider kalau webhook tidak terpasang.
    startPolling();
    updateConnBar(null, 'online');
    socket.emit('order:watch', { code: currentCode }, (resp) => {
      if (!resp || !resp.ok) startPolling();
    });
  });

  socket.on('disconnect', () => {
    socketConnected = false;
    updateConnBar(null, 'connecting');
    startPolling();
  });

  socket.on('connect_error', () => {
    socketConnected = false;
    updateConnBar(null, 'connecting');
    startPolling();
  });

  const onUpdated = (payload) => {
    if (!payload) return;
    if (payload.order_code && payload.order_code !== currentCode) return;
    if (payload.id != null && currentOrder && payload.id !== currentOrder.id) return;
    refreshPayment();
  };
  socket.on('order:payment-updated', onUpdated);
  socket.on('order:status-updated', onUpdated);
}

async function refreshPayment(askProvider) {
  if (!currentCode) return;
  try {
    let res;
    const livePending =
      currentPayment && currentPayment.mode === 'live' && currentPayment.status === 'pending';
    if (askProvider && livePending) {
      lastStatusCheck = Date.now();
      res = await api.refreshPaymentStatus(currentCode);
    } else {
      res = await api.getPaymentByCode(currentCode);
    }
    currentOrder = await api.getOrderByCode(currentCode);
    currentPayment = res.payment;
    renderPayment(document.getElementById('payment-root'));
  } catch {
    // biarkan; polling/indikator menangani kegagalan
  }
}

function startPolling() {
  if (pollTimer) return;
  pollTimer = setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    const livePending =
      currentPayment && currentPayment.mode === 'live' && currentPayment.status === 'pending';
    const dueForProviderCheck = livePending && Date.now() - lastStatusCheck >= STATUS_CHECK_INTERVAL;
    // Saat realtime tersambung hanya cek ke provider yang tersisa; tanpa ini
    // halaman bisa diam di 'pending' kalau webhook tidak terpasang.
    if (socketConnected && !dueForProviderCheck) return;
    refreshPayment(dueForProviderCheck);
  }, POLL_INTERVAL);
}

function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}
