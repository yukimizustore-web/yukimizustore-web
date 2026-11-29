// Halaman status pesanan customer (V7).
// Ambil order dari GET /api/orders/code/:code, tampilkan status ramah customer
// yang menyesuaikan tipe pesanan (dine-in vs take-away), timeline, ringkasan,
// dan pembaruan realtime via Socket.IO dengan fallback polling.
// Status internal backend tidak diubah; hanya pemetaan tampilan di sini.

// Nama pendek merek dari /api/site; teks status memakai {brand} agar tidak
// menulis nama toko langsung di kode.
function withBrand(text) {
  const short = (window.MizuSite && window.MizuSite.shortName()) || 'Mizu';
  return text.replace(/\{brand\}/g, short);
}

// labelKey + label: teks diambil saat dipakai, karena konstanta modul dievaluasi
// sebelum MizuSite.ready.
const STATUS_INFO = {
  pending: { labelKey: 'orderStatus.statusPending', label: 'Menunggu Konfirmasi', step: 0 },
  confirmed: { labelKey: 'orderStatus.statusConfirmed', label: 'Dikonfirmasi', step: 1 },
  preparing: { labelKey: 'orderStatus.statusPreparing', label: 'Sedang Disiapkan', step: 2 },
  ready: { labelKey: 'orderStatus.statusReady', label: 'Siap', step: 3 },
  // 'served' = pramusaji sudah mengantar ke meja. Titik timeline-nya tetap di
  // langkah 'Siap' (satu-duanya berarti makanan sudah sampai ke pelanggan);
  // langkah berikutnya baru 'Selesai'.
  served: { labelKey: 'orderStatus.statusServed', label: 'Sudah Diantar', step: 3 },
  completed: { labelKey: 'orderStatus.statusCompleted', label: 'Selesai', step: 4 },
  cancelled: { labelKey: 'orderStatus.statusCancelled', label: 'Dibatalkan', step: -1 },
};

function statusText(info) {
  return MizuSite.text(info.labelKey, info.label);
}

// Pesan ramah customer per status internal (spec V7 #2).
const FRIENDLY = {
  pending: {
    head: ['orderStatus.pendingHead', 'Pesanan sedang menunggu konfirmasi.'],
    sub: ['orderStatus.pendingSub', 'Kami akan segera memeriksa pesananmu.'],
  },
  confirmed: {
    head: ['orderStatus.confirmedHead', 'Pesanan telah dikonfirmasi.'],
    sub: ['orderStatus.confirmedSub', 'Pesananmu masuk ke antrean dapur.'],
  },
  preparing: {
    head: ['orderStatus.preparingHead', 'Pesanan sedang disiapkan.'],
    sub: ['orderStatus.preparingSub', 'Dapur sedang menyiapkan pesananmu.'],
  },
  ready: {
    dine_in: {
      head: ['orderStatus.readyHead', 'Pesanan sudah siap!'],
      sub: ['orderStatus.readyDineInSub', 'Silakan nikmati pesanan Anda. Pramusaji akan mengantarkannya ke meja, dan tagihan bisa Anda minta dari halaman ini bila sudah selesai.'],
    },
    takeaway: {
      head: ['orderStatus.readyTakeawayHead', 'Pesanan sudah siap diambil!'],
      sub: ['orderStatus.readyTakeawaySub', 'Silakan ambil pesanan Anda di kasir dengan menunjukkan kode pesanan berikut.'],
    },
    delivery: {
      head: ['orderStatus.readyHead', 'Pesanan sudah siap!'],
      sub: ['orderStatus.readyDeliverySub', 'Pesananmu siap untuk diantar.'],
    },
  },
  completed: {
    head: ['orderStatus.completedHead', 'Pesanan telah selesai.'],
    sub: ['orderStatus.completedSub', 'Terima kasih telah memesan di {brand}.'],
  },
  // Dine-in yang sudah diantar pramusaji. Pembayaran tunai tetap dilayani
  // kasir, tetapi tamu yang meminta tagihan: tombolnya ada di halaman ini.
  served: {
    head: ['orderStatus.servedHead', 'Pesanan sudah diantar ke meja Anda.'],
    sub: ['orderStatus.servedSub', 'Silakan nikmati. Kalau sudah selesai, tekan Minta Tagihan di bawah — pramusaji akan membawakan cetakannya dari kasir.'],
  },
  cancelled: { head: ['orderStatus.cancelledHead', 'Pesanan dibatalkan.'], sub: null },
};

function paymentStatusText(status) {
  if (status === 'unpaid') return MizuSite.text('orderStatus.payUnpaid', 'Belum Dibayar');
  if (status === 'pending') return MizuSite.text('orderStatus.payPending', 'Menunggu Pembayaran');
  if (status === 'paid') return MizuSite.text('orderStatus.payPaid', 'Sudah Dibayar');
  if (status === 'failed') return MizuSite.text('orderStatus.payFailed', 'Pembayaran Gagal');
  return status;
}

// Penjelasan "Bayar di Kasir" menyesuaikan tipe pesanan (spec revisi §1/§3).
function cashHint(type) {
  if (type === 'dine_in') {
    return MizuSite.text('orderStatus.cashDineIn', 'Bayar setelah pesanan sampai di meja.');
  }
  if (type === 'takeaway') {
    return MizuSite.text('orderStatus.cashTakeaway', 'Bayar saat mengambil pesanan di kasir.');
  }
  return '';
}

function orderTypeText(type) {
  if (type === 'dine_in') return MizuSite.text('orderStatus.typeDineIn', 'Makan di tempat');
  if (type === 'takeaway') return MizuSite.text('orderStatus.typeTakeaway', 'Bawa pulang');
  if (type === 'delivery') return MizuSite.text('orderStatus.typeDelivery', 'Delivery');
  return type;
}

const STATUS_STEPS = [
  ['orderStatus.stepReceived', 'Pesanan diterima'],
  ['orderStatus.stepProcessing', 'Sedang diproses'],
  ['orderStatus.stepPreparing', 'Sedang disiapkan'],
  ['orderStatus.stepReady', 'Siap'],
  ['orderStatus.stepCompleted', 'Selesai'],
];

const POLL_INTERVAL = 7000;

let currentOrder = null;
let currentCode = null;
let socket = null;
let pollTimer = null;
let socketConnected = false;
let billBusy = false;
let billError = null;

document.addEventListener('DOMContentLoaded', async () => {
  const root = document.getElementById('order-status-root');
  await MizuSite.ready;
  if (!root) return;
  loadOrderStatus();
});

async function loadOrderStatus() {
  const root = document.getElementById('order-status-root');
  const code = new URLSearchParams(window.location.search).get('code');

  if (!code) {
    stopPolling();
    renderNotFound(root);
    return;
  }
  currentCode = code;

  renderLoading(root);
  try {
    const order = await api.getOrderByCode(code);
    currentOrder = order;
    renderOrder(root, order);
    pruneFinishedRef(order);
    startRealtime(order);
  } catch (err) {
    stopPolling();
    if (err.message === 'Order tidak ditemukan.') {
      renderNotFound(root);
    } else {
      renderLoadError(root);
    }
  }
}

// ---- Helpers DOM ----
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function friendlyText(entry) {
  return entry ? MizuSite.text(entry[0], entry[1]) : '';
}

function getFriendly(order) {
  const f =
    order.status === 'ready'
      ? FRIENDLY.ready[order.order_type] || FRIENDLY.ready.dine_in
      : FRIENDLY[order.status] || FRIENDLY.pending;
  return { head: friendlyText(f.head), sub: friendlyText(f.sub) };
}

function renderLoading(root) {
  root.innerHTML = '';
  const box = el('div', 'state-box');
  box.appendChild(el('div', 'spinner'));
  box.appendChild(el('p', null, MizuSite.text('orderStatus.loading', 'Memuat pesanan...')));
  root.appendChild(box);
}

function renderNotFound(root) {
  root.innerHTML = '';
  const box = el('div', 'empty-cart');
  box.appendChild(el('h2', null, MizuSite.text('orderStatus.notFoundTitle', 'Pesanan tidak ditemukan.')));
  box.appendChild(el('p', null, MizuSite.text('orderStatus.notFoundText', 'Periksa kembali kode pesananmu, atau hubungi kasir jika butuh bantuan.')));
  const link = el('a', 'btn btn-primary', MizuSite.text('orderStatus.menuButton', 'Lihat Menu'));
  link.href = 'menu.html';
  box.appendChild(link);
  root.appendChild(box);
}

function renderLoadError(root) {
  root.innerHTML = '';
  const box = el('div', 'empty-cart');
  box.appendChild(el('h2', null, MizuSite.text('orderStatus.loadErrorTitle', 'Status pesanan belum bisa dimuat.')));
  box.appendChild(el('p', null, MizuSite.text('orderStatus.loadErrorText', 'Periksa koneksi lalu coba lagi.')));
  const btn = el('button', 'btn btn-primary', MizuSite.text('orderStatus.retryButton', 'Coba Lagi'));
  btn.addEventListener('click', loadOrderStatus);
  box.appendChild(btn);
  root.appendChild(box);
}

function renderOrder(root, order) {
  root.innerHTML = '';
  const info = STATUS_INFO[order.status] || STATUS_INFO.pending;
  const friendly = getFriendly(order);
  const isTakeaway = order.order_type === 'takeaway';
  const isDineIn = order.order_type === 'dine_in';

  const wrap = el('div', 'order-status');

  // Indikator koneksi realtime
  wrap.appendChild(connBar());

  // Header
  const header = el('header', 'page-header os-header');
  header.appendChild(el('h1', null, friendly.head));
  if (friendly.sub) header.appendChild(el('p', 'os-sub', withBrand(friendly.sub)));
  if (order.status === 'cancelled' && order.cancel_reason) {
    header.appendChild(el('p', 'os-sub', MizuSite.text('orderStatus.cancelReason', 'Alasan: {reason}', { reason: order.cancel_reason })));
  }
  header.appendChild(codeRow(order.order_code));
  wrap.appendChild(header);

  // Kartu status
  const card = el('section', 'status-card' + (order.status === 'ready' && isTakeaway ? ' os-ready' : ''));

  if (order.status !== 'cancelled') {
    const steps = el('ol', 'status-steps');
    STATUS_STEPS.forEach((step, i) => {
      const li = el('li', 'status-step');
      if (i < info.step) li.classList.add('done');
      if (i === info.step) li.classList.add('current');
      li.appendChild(el('span', 'status-dot'));
      li.appendChild(el('span', 'status-step-label', MizuSite.text(step[0], step[1])));
      steps.appendChild(li);
    });
    card.appendChild(steps);
  }

  const meta = el('div', 'os-meta');
  meta.appendChild(metaRow(MizuSite.text('orderStatus.metaStatus', 'Status Pesanan'), statusText(info)));
  meta.appendChild(metaRow(MizuSite.text('orderStatus.metaType', 'Tipe pesanan'), orderTypeText(order.order_type)));
  // Meja hanya untuk Dine In (takeaway tidak punya meja, meski data lama ada).
  if (isDineIn && order.table_number) meta.appendChild(metaRow(MizuSite.text('orderStatus.metaTable', 'Meja'), order.table_number));
  meta.appendChild(metaRow(MizuSite.text('orderStatus.metaTotal', 'Total'), formatRupiah(order.total)));
  card.appendChild(meta);
  wrap.appendChild(card);

  // Informasi pembayaran (metode + penjelasan sesuai tipe pesanan + status).
  wrap.appendChild(paymentSection(order));

  // Tagihan meja — hanya dine-in. Tamu yang meminta, pramusaji yang mengonfirmasi.
  if (isDineIn) wrap.appendChild(billSection(order));

  // Info pengambilan khusus Take Away (tidak pernah menampilkan nomor meja).
  if (isTakeaway) {
    const pickup = el('section', 'status-card os-pickup');
    pickup.appendChild(el('h2', 'summary-title', MizuSite.text('orderStatus.pickupTitle', 'Informasi Pengambilan')));
    pickup.appendChild(
      el(
        'p',
        'os-pickup-text',
        order.status === 'ready'
          ? MizuSite.text('orderStatus.pickupReady', 'Pesanan sudah siap diambil! Silakan ambil pesanan di kasir.')
          : MizuSite.text('orderStatus.pickupWaiting', 'Silakan ambil pesanan di kasir setelah pesanan siap.')
      )
    );
    pickup.appendChild(metaRow(MizuSite.text('orderStatus.metaPickupCode', 'Kode pesanan'), order.order_code));
    pickup.appendChild(metaRow(MizuSite.text('orderStatus.metaPickupTime', 'Waktu pesanan'), formatOrderTime(order.created_at)));
    pickup.appendChild(metaRow(MizuSite.text('orderStatus.metaPickupTotal', 'Total pembayaran'), formatRupiah(order.total)));
    wrap.appendChild(pickup);
  }

  // Detail pesanan
  const detail = el('section', 'status-card');
  detail.appendChild(el('h2', 'summary-title', MizuSite.text('orderStatus.detailTitle', 'Detail Pesanan')));

  const items = el('div', 'checkout-items');
  (order.items || []).forEach((item) => {
    const row = el('div', 'checkout-item');
    row.appendChild(el('span', 'checkout-item-name', MizuSite.text('orderStatus.itemLine', '{product} × {quantity}', { product: item.product_name, quantity: item.quantity })));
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

  // Aksi
  const actions = el('div', 'os-actions');
  const menuLink = el('a', 'btn btn-primary btn-lg', MizuSite.text('orderStatus.againButton', 'Lihat Menu Lagi'));
  menuLink.href = 'menu.html';
  const homeLink = el('a', 'btn btn-ghost btn-lg', MizuSite.text('orderStatus.homeButton', 'Kembali ke Beranda'));
  homeLink.href = 'index.html';
  actions.appendChild(menuLink);
  actions.appendChild(homeLink);
  wrap.appendChild(actions);

  root.appendChild(wrap);
}

// Informasi pembayaran: metode, penjelasan sesuai tipe pesanan, dan status.
// Takeaway tidak pernah menampilkan nomor meja (spec revisi §3).
function paymentSection(order) {
  const section = el('section', 'status-card os-payment');
  section.appendChild(el('h2', 'summary-title', MizuSite.text('orderStatus.paymentTitle', 'Pembayaran')));

  const method =
    order.payment_method === 'qris'
      ? MizuSite.text('orderStatus.qris', 'QRIS / E-Wallet / Transfer Bank')
      : MizuSite.text('orderStatus.cash', 'Bayar di Kasir');
  section.appendChild(el('p', 'os-pay-method', method));

  if (order.payment_method !== 'qris') {
    const copy = cashHint(order.order_type);
    if (copy) section.appendChild(el('p', 'os-pay-hint', copy));
  } else {
    section.appendChild(el('p', 'os-pay-hint', MizuSite.text('orderStatus.qrisHint', 'Bayar online melalui halaman pembayaran aman.')));
  }

  const meta = el('div', 'os-meta');
  meta.appendChild(metaRow(MizuSite.text('orderStatus.metaPaymentStatus', 'Status pembayaran'), paymentStatusText(order.payment_status)));
  section.appendChild(meta);
  return section;
}

// ===== Tagihan meja (dine-in) =====
// Tamulah yang meminta tagihan; pramusaji hanya mengonfirmasi pengantarannya.
// Semua keterangan yang tampil dibaca dari kolom bill_requested_at /
// bill_confirmed_at milik server, jadi status "sudah diminta" tidak pernah
// berupa klaim browser.

function billSection(order) {
  const section = el('section', 'status-card os-bill');
  section.appendChild(el('h2', 'summary-title', MizuSite.text('orderStatus.billTitle', 'Tagihan Meja')));

  if (order.payment_status === 'paid') {
    section.appendChild(el('p', 'os-bill-note', withBrand(MizuSite.text('orderStatus.billPaid', 'Pembayaran sudah diterima kasir. Terima kasih sudah memesan di {brand}.'))));
    return section;
  }

  // Sejak revisi 2026-10-28 tagihan boleh diminta begitu kasir menerima
  // pesanan (confirmed), tidak perlu menunggu dapur selesai.
  if (!['confirmed', 'preparing', 'ready', 'served'].includes(order.status)) {
    section.appendChild(el('p', 'os-bill-note', MizuSite.text('orderStatus.billTooEarly', 'Tagihan bisa diminta setelah kasir mengonfirmasi pesanan.')));
    return section;
  }

  if (order.bill_requested_at) {
    const diminta =
      MizuSite.text('orderStatus.billTime', 'Pukul {time}', { time: formatOrderTime(order.bill_requested_at) }) +
      (order.bill_requested_by
        ? MizuSite.text('orderStatus.billBy', ' oleh {who}', { who: order.bill_requested_by })
        : '');
    const meta = el('div', 'os-meta');
    if (order.bill_confirmed_at) {
      section.appendChild(el('p', 'os-bill-note', MizuSite.text('orderStatus.billConfirmed', 'Pramusaji sudah mengonfirmasi dan sedang membawa tagihannya ke meja Anda.')));
      meta.appendChild(metaRow(MizuSite.text('orderStatus.metaBillRequested', 'Tagihan diminta'), diminta));
      meta.appendChild(metaRow(
        MizuSite.text('orderStatus.metaBillConfirmed', 'Dikonfirmasi pramusaji'),
        MizuSite.text('orderStatus.billTime', 'Pukul {time}', { time: formatOrderTime(order.bill_confirmed_at) })
      ));
    } else {
      section.appendChild(el('p', 'os-bill-note', MizuSite.text('orderStatus.billRequested', 'Tagihan sudah diterima kasir. Pramusaji akan membawakan cetakannya ke meja Anda.')));
      meta.appendChild(metaRow(MizuSite.text('orderStatus.metaBillRequested', 'Tagihan diminta'), diminta));
      meta.appendChild(metaRow(MizuSite.text('orderStatus.metaBillStatus', 'Status'), MizuSite.text('orderStatus.billWaitingWaiter', 'Menunggu pramusaji')));
    }
    section.appendChild(meta);
    return section;
  }

  section.appendChild(
    el(
      'p',
      'os-bill-note',
      MizuSite.text('orderStatus.billAskHint', 'Butuh tagihan? Tekan tombol ini dan kasir akan menyiapkan tagihannya; pramusaji yang mengantarkan cetakannya ke meja.')
    )
  );

  const btn = el(
    'button',
    'btn btn-primary os-bill-btn',
    billBusy
      ? MizuSite.text('orderStatus.billBusy', 'Sedang mengirim...')
      : MizuSite.text('orderStatus.billButton', 'Minta Tagihan')
  );
  btn.type = 'button';
  btn.disabled = billBusy;
  btn.addEventListener('click', kirimPermintaanTagihan);
  section.appendChild(btn);

  if (billError) section.appendChild(el('p', 'os-bill-error', billError));
  return section;
}

async function kirimPermintaanTagihan() {
  if (billBusy || !currentOrder) return;
  const root = document.getElementById('order-status-root');
  billBusy = true;
  billError = null;
  renderOrder(root, currentOrder);

  let gagal = null;
  try {
    await api.requestBillByCode(currentOrder.order_code);
  } catch (err) {
    // Konflik status (mis. kasir baru saja melunasi) tidak perlu dikeluhkan:
    // cukup muat ulang supaya keadaan sebenarnya yang tampil.
    if (err.code !== 'STATUS_CONFLICT' && err.code !== 'ALREADY_PAID') {
      gagal = err.message || MizuSite.text('orderStatus.billFailed', 'Tagihan belum terkirim. Periksa koneksi lalu coba lagi.');
    }
  }

  billBusy = false;
  if (gagal) {
    billError = gagal;
    renderOrder(root, currentOrder);
    return;
  }
  await refreshOrder();
}

// Baris kode pesanan + tombol salin
function codeRow(code) {
  const row = el('div', 'os-code-row');
  row.appendChild(el('span', 'os-code', code));
  const copy = el('button', 'os-copy', MizuSite.text('orderStatus.copyCode', 'Salin Kode'));
  copy.type = 'button';
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(code);
      copy.textContent = MizuSite.text('orderStatus.copiedCode', 'Tersalin!');
      setTimeout(() => (copy.textContent = MizuSite.text('orderStatus.copyCode', 'Salin Kode')), 1500);
    } catch {
      copy.textContent = code;
    }
  });
  row.appendChild(copy);
  return row;
}

// Indikator koneksi realtime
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
  const dot = el('span', 'os-conn-dot ' + mode);
  bar.appendChild(dot);
  if (mode === 'online') {
    bar.appendChild(el('span', null, MizuSite.text('orderStatus.connOnline', 'Terhubung — status pesanan diperbarui otomatis.')));
  } else if (mode === 'connecting') {
    bar.appendChild(el('span', null, MizuSite.text('orderStatus.connConnecting', 'Menyambungkan kembali...')));
  } else {
    bar.appendChild(el(
      'span',
      null,
      MizuSite.text('orderStatus.connOffline', 'Status pesanan belum dapat diperbarui. Kami akan mencoba menghubungkan kembali secara otomatis.')
    ));
    const retry = el('button', 'os-conn-retry', MizuSite.text('orderStatus.connRetry', 'Coba Hubungkan Kembali'));
    retry.type = 'button';
    retry.addEventListener('click', () => startRealtime(currentOrder));
    bar.appendChild(retry);
  }
}

function metaRow(label, value) {
  const row = el('div', 'review-row');
  row.appendChild(el('span', 'review-label', label));
  row.appendChild(el('span', 'review-value', value));
  return row;
}

function summaryRow(label, amount) {
  const row = el('div', 'summary-row');
  row.appendChild(el('span', null, label));
  row.appendChild(el('span', null, formatRupiah(amount)));
  return row;
}

function formatOrderTime(str) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(str || '');
  if (!m) return '-';
  return `${m[4]}:${m[5]}`;
}

// ---- Realtime (Socket.IO) + fallback polling ----
function startRealtime(order) {
  stopPolling();
  if (socket) {
    try { socket.disconnect(); } catch {}
    socket = null;
  }
  socketConnected = false;

  if (typeof io === 'undefined') {
    // Library socket tidak tersedia -> polling saja.
    updateConnBar(null, 'offline');
    startPolling();
    return;
  }

  socket = io({ transports: ['websocket', 'polling'] });

  socket.on('connect', () => {
    socketConnected = true;
    stopPolling();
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
    refreshOrder();
  };
  socket.on('order:status-updated', onUpdated);
  socket.on('order:payment-updated', onUpdated);
  socket.on('bill:requested', onUpdated);
  socket.on('bill:confirmed', onUpdated);
}

async function refreshOrder() {
  if (!currentCode) return;
  try {
    const order = await api.getOrderByCode(currentCode);
    currentOrder = order;
    renderOrder(document.getElementById('order-status-root'), order);
    pruneFinishedRef(order);
  } catch {
    // biarkan; polling/indicator menangani kegagalan
  }
}

function startPolling() {
  if (pollTimer) return;
  pollTimer = setInterval(() => {
    if (document.visibilityState === 'visible' && !socketConnected) refreshOrder();
  }, POLL_INTERVAL);
}

function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

// Bersihkan referensi lokal pesanan yang sudah selesai (retensi wajar).
function pruneFinishedRef(order) {
  if (order.status !== 'completed' && order.status !== 'cancelled') return;
  try {
    const list = JSON.parse(localStorage.getItem('mizu_active_orders') || '[]');
    const next = list.filter((r) => r.code !== order.order_code);
    localStorage.setItem('mizu_active_orders', JSON.stringify(next));
  } catch {}
}
