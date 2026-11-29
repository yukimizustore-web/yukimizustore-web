// Dashboard Kasir / POS (V6 — Redesign).
// Menampilkan daftar order dari GET /api/orders sebagai workspace tabel,
// statistik compact, filter status/tipe/tanggal, pencarian (debounce),
// polling sederhana, indikator pesanan baru, dan aksi cepat terima pesanan.
// Daftar aktif hanya menampilkan pesanan yang belum "dibersihkan"; pesanan
// final yang sudah dibersihkan tetap tampil penuh di Riwayat.
// Semua nilai dari server dirender via textContent (aman dari XSS).

const STATUS_LABEL = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  preparing: 'Preparing',
  ready: 'Ready',
  served: 'Served',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

// Tagihan menunggu = pramusaji sudah menekan Minta Bill dan pesanan belum lunas.
// bill_requested_at tidak pernah dihapus server, jadi pelunasan yang menentukan.
function isBillPending(o) {
  return Boolean(o.bill_requested_at) && o.payment_status !== 'paid';
}

// Status final — boleh dikeluarkan dari daftar aktif.
const FINAL_STATUSES = ['completed', 'cancelled'];

const PAYMENT_LABEL = {
  unpaid: 'Belum Dibayar',
  pending: 'Menunggu Pembayaran',
  paid: 'Sudah Dibayar',
  failed: 'Pembayaran Gagal',
};

const ORDER_TYPE_LABEL = {
  dine_in: 'Dine In',
  takeaway: 'Take Away',
  delivery: 'Delivery',
};

// Warna titik tab memakai token status, bukan literal, supaya ikut tema.
const FILTERS = [
  { key: 'all', label: 'Semua' },
  { key: 'pending', label: 'Pending', color: 'var(--st-pending)' },
  { key: 'confirmed', label: 'Confirmed', color: 'var(--st-confirmed)' },
  { key: 'preparing', label: 'Preparing', color: 'var(--st-preparing)' },
  { key: 'ready', label: 'Ready', color: 'var(--st-ready)' },
  { key: 'served', label: 'Served', color: 'var(--st-served)' },
  // Bukan status, melainkan antrean bayar: pesanan yang tagihannya sudah
  // diminta pramusaji dan belum lunas (status apa pun).
  { key: 'bill', label: 'Tagihan', color: 'var(--st-served)' },
  { key: 'completed', label: 'Completed', color: 'var(--st-completed)' },
  { key: 'cancelled', label: 'Cancelled', color: 'var(--st-cancelled)' },
];

// Icon inline SVG (Lucide-style) — satu sistem icon, tanpa emoji.
const ICONS = {
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  check: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="m9 11 3 3L22 4"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M10 11v6"/><path d="M14 11v6"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
};

function svgMarkup(name) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
}

function iconEl(name) {
  const s = document.createElement('span');
  s.innerHTML = svgMarkup(name);
  return s.firstChild;
}

const MONTHS_FULL = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const DAYS_FULL = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const POLL_INTERVAL = 5000;

const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  minimumFractionDigits: 0,
});

const state = {
  status: 'all',
  type: 'all',
  date: 'all',
  search: '',
  firstLoad: true,
  maxId: 0,
  loading: true,
  // Semua order yang belum dibersihkan (tanpa filter) — dipakai untuk
  // menghitung jumlah pada konfirmasi "Hapus pesanan yang sudah selesai".
  allOrders: [],
};

const tabRefs = {};
let pollTimer = null;
let searchTimer = null;
let clockTimer = null;
let socket = null;
let socketConnected = false;
let realtimeTimer = null;

// ===== Waktu WIB =====
// Timestamp backend sudah wall-clock WIB ("YYYY-MM-DD HH:MM:SS").
// Diparse manual agar tidak digeser lagi oleh timezone browser.
function parseWib(str) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(str || '');
  if (!m) return null;
  return { year: +m[1], month: +m[2], day: +m[3], hour: +m[4], min: +m[5], sec: +m[6] };
}

function formatTime(str) {
  const t = parseWib(str);
  if (!t) return '-';
  return `${String(t.hour).padStart(2, '0')}:${String(t.min).padStart(2, '0')}`;
}

function wibDateKey(str) {
  const t = parseWib(str);
  if (!t) return '';
  return `${t.year}-${String(t.month).padStart(2, '0')}-${String(t.day).padStart(2, '0')}`;
}

function todayWibKey() {
  const now = new Date(Date.now() + 7 * 60 * 60 * 1000);
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-${String(now.getUTCDate()).padStart(2, '0')}`;
}

function timeAgo(str) {
  const t = parseWib(str);
  if (!t) return '-';
  const then = Date.UTC(t.year, t.month - 1, t.day, t.hour, t.min, t.sec);
  const nowWib = Date.now() + 7 * 60 * 60 * 1000;
  let diff = Math.floor((nowWib - then) / 1000);
  if (diff < 0) diff = 0;
  if (diff < 60) return 'baru saja';
  const mins = Math.floor(diff / 60);
  if (mins < 60) return `${mins} menit lalu`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} jam lalu`;
  return `${Math.floor(hrs / 24)} hari lalu`;
}

// ===== Helper DOM =====
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function showToast(message, type) {
  let toast = document.getElementById('pos-toast');
  if (!toast) {
    toast = el('div', 'toast');
    toast.id = 'pos-toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    document.body.appendChild(toast);
  }
  toast.className = 'toast' + (type ? ' ' + type : '');
  toast.innerHTML = '';
  toast.appendChild(iconEl(type === 'error' ? 'alert' : 'check'));
  toast.appendChild(el('span', null, message));
  toast.classList.remove('show');
  void toast.offsetWidth;
  toast.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove('show'), 2800);
}

function setConn(online) {
  const conn = document.getElementById('conn');
  const text = document.getElementById('conn-text');
  if (conn) conn.classList.toggle('offline', !online);
  if (text) text.textContent = online ? 'Online' : 'Offline';
}

// ===== Jam WIB live =====
function tickClock() {
  const now = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const time = document.getElementById('clock-time');
  const date = document.getElementById('clock-date');
  if (time) {
    time.textContent = `${String(now.getUTCHours()).padStart(2, '0')}:${String(now.getUTCMinutes()).padStart(2, '0')}:${String(now.getUTCSeconds()).padStart(2, '0')}`;
  }
  if (date) {
    date.textContent = `${DAYS_FULL[now.getUTCDay()]}, ${now.getUTCDate()} ${MONTHS_FULL[now.getUTCMonth()]} ${now.getUTCFullYear()}`;
  }
}

// ===== Filter konteks (untuk hitungan tab) =====
function passDate(o) {
  return state.date === 'today' ? wibDateKey(o.created_at) === todayWibKey() : true;
}

function matchCtx(o) {
  if (state.type !== 'all' && o.order_type !== state.type) return false;
  if (!passDate(o)) return false;
  if (state.search) {
    const q = state.search.toLowerCase();
    const hay = [o.order_code, o.customer_name, o.table_number].filter(Boolean).join(' ').toLowerCase();
    if (!hay.includes(q)) return false;
  }
  return true;
}

// ===== Statistik =====
function renderStats(all) {
  let pending = 0, process = 0, ready = 0, done = 0, cancel = 0;
  for (const o of all) {
    if (o.status === 'pending') pending += 1;
    else if (o.status === 'confirmed' || o.status === 'preparing') process += 1;
    // 'served' (sudah diantar pramusaji) masih menunggu pembayaran, jadi ikut
    // dihitung pada kolom Ready agar jumlah semua tab tetap sama dengan total.
    else if (o.status === 'ready' || o.status === 'served') ready += 1;
    else if (o.status === 'completed') done += 1;
    else if (o.status === 'cancelled') cancel += 1;
  }
  document.getElementById('stat-total').textContent = all.length;
  document.getElementById('stat-pending').textContent = pending;
  document.getElementById('stat-process').textContent = process;
  document.getElementById('stat-ready').textContent = ready;
  document.getElementById('stat-done').textContent = done;
  document.getElementById('stat-cancel').textContent = cancel;

  const nav = document.getElementById('nav-pending');
  if (nav) {
    nav.textContent = pending;
    nav.hidden = pending === 0;
  }
}

// ===== Tab status =====
function renderTabs() {
  const wrap = document.getElementById('status-tabs');
  wrap.innerHTML = '';
  for (const f of FILTERS) {
    const btn = el('button', 'tab' + (state.status === f.key ? ' active' : ''));
    btn.type = 'button';
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', state.status === f.key ? 'true' : 'false');
    if (f.color) {
      const dot = el('span', 'tab-dot');
      dot.style.background = f.color;
      btn.appendChild(dot);
    }
    btn.appendChild(el('span', null, f.label));
    const n = el('span', 'tab-n', '0');
    btn.appendChild(n);
    btn.addEventListener('click', () => {
      if (state.status === f.key) return;
      state.status = f.key;
      setActiveTab(f.key);
      state.loading = true;
      refresh();
    });
    wrap.appendChild(btn);
    tabRefs[f.key] = { btn, n };
  }
}

function setActiveTab(key) {
  for (const k of Object.keys(tabRefs)) {
    const active = k === key;
    tabRefs[k].btn.classList.toggle('active', active);
    tabRefs[k].btn.setAttribute('aria-selected', active ? 'true' : 'false');
  }
}

function renderTabCounts(all) {
  const scoped = all.filter(matchCtx);
  for (const f of FILTERS) {
    const ref = tabRefs[f.key];
    if (!ref) continue;
    if (f.key === 'all') ref.n.textContent = scoped.length;
    else if (f.key === 'bill') ref.n.textContent = scoped.filter(isBillPending).length;
    else ref.n.textContent = scoped.filter((o) => o.status === f.key).length;
  }
}

// ===== Baris order =====
function statusBadge(status) {
  const b = el('span', 'badge badge-' + status);
  b.appendChild(el('span', 'bdot'));
  b.appendChild(el('span', null, STATUS_LABEL[status] || status));
  return b;
}

function orderRow(o, newIds) {
  const tr = el('tr', 's-' + o.status + (newIds.has(o.id) ? ' is-new' : ''));

  const tdCode = el('td', 'col-code');
  tdCode.setAttribute('data-label', 'Order');
  tdCode.appendChild(el('div', 'oc-code', '#' + o.order_code));
  tdCode.appendChild(el('div', 'oc-sub', timeAgo(o.created_at)));
  tr.appendChild(tdCode);

  const tdCust = el('td', 'col-customer');
  tdCust.setAttribute('data-label', 'Customer');
  tdCust.appendChild(el('div', 'oc-customer', o.customer_name));
  if (o.customer_phone) tdCust.appendChild(el('div', 'oc-phone', o.customer_phone));
  tr.appendChild(tdCust);

  const tdType = el('td', 'col-type');
  tdType.setAttribute('data-label', 'Tipe');
  const typeWrap = el('span', 'oc-type');
  typeWrap.appendChild(el('span', null, ORDER_TYPE_LABEL[o.order_type] || o.order_type));
  if (o.order_type === 'dine_in' && o.table_number) typeWrap.appendChild(el('span', 'tbl', MizuSite.text('staff.dasborKasir.meja', 'Meja') + " " + o.table_number));
  if (isBillPending(o)) typeWrap.appendChild(el('span', 'bill-flag', MizuSite.text('staff.dasborKasir.tagihanDiminta', 'Tagihan diminta') + " " + formatTime(o.bill_requested_at)));
  tdType.appendChild(typeWrap);
  tr.appendChild(tdType);

  const tdItems = el('td', 'col-items');
  tdItems.setAttribute('data-label', 'Item');
  tdItems.appendChild(el('span', 'oc-items', `${o.item_count} item`));
  tr.appendChild(tdItems);

  const tdTotal = el('td', 'col-total');
  tdTotal.setAttribute('data-label', 'Total');
  tdTotal.appendChild(el('span', 'oc-total-val', rupiah.format(o.total)));
  tr.appendChild(tdTotal);

  const tdStatus = el('td', 'col-status');
  tdStatus.setAttribute('data-label', 'Status');
  tdStatus.appendChild(statusBadge(o.status));
  tr.appendChild(tdStatus);

  const tdTime = el('td', 'col-time');
  tdTime.setAttribute('data-label', 'Waktu');
  tdTime.appendChild(el('span', 'oc-time', formatTime(o.created_at)));
  tr.appendChild(tdTime);

  const tdAction = el('td', 'col-action');
  const act = el('div', 'act-row');
  if (o.status === 'pending') {
    const accept = el('button', 'btn-pos btn-pos-primary', MizuSite.text('staff.dasborKasir.terima', 'Terima'));
    accept.type = 'button';
    accept.addEventListener('click', () => quickAccept(accept, o.id));
    act.appendChild(accept);
  }
  const detail = el('a', 'btn-pos btn-detail');
  detail.href = 'order-detail.html?id=' + o.id;
  detail.title = 'Lihat detail pesanan';
  detail.setAttribute('aria-label', `Detail pesanan ${o.order_code}`);
  detail.appendChild(iconEl('eye'));
  detail.appendChild(el('span', 'btn-txt', MizuSite.text('staff.dasborKasir.detail', 'Detail')));
  act.appendChild(detail);
  if (FINAL_STATUSES.includes(o.status)) {
    const clearBtn = el('button', 'btn-pos btn-pos-ghost btn-clear');
    clearBtn.type = 'button';
    clearBtn.title = 'Keluarkan pesanan ini dari daftar aktif. Datanya tetap ada di Riwayat.';
    clearBtn.setAttribute('aria-label', `Hapus pesanan ${o.order_code} dari daftar aktif`);
    clearBtn.appendChild(iconEl('trash'));
    clearBtn.appendChild(el('span', 'btn-txt', MizuSite.text('staff.dasborKasir.hapusDariDaftar', 'Hapus dari daftar')));
    clearBtn.addEventListener('click', () => openClearModal({ mode: 'single', order: o }));
    act.appendChild(clearBtn);
  }
  tdAction.appendChild(act);
  tr.appendChild(tdAction);

  return tr;
}

async function quickAccept(btn, id) {
  btn.disabled = true;
  btn.textContent = MizuSite.text('staff.dasborKasir.memproses', 'Memproses…');
  try {
    await api.updateOrderStatus(id, 'confirmed');
    showToast('Pesanan berhasil dikonfirmasi.', 'success');
    await refresh();
  } catch (err) {
    showToast(err.message || 'Gagal mengonfirmasi pesanan.', 'error');
    btn.disabled = false;
    btn.textContent = MizuSite.text('staff.dasborKasir.terima', 'Terima');
  }
}

// ===== Keluarkan pesanan final dari daftar aktif =====
// "Hapus pesanan yang sudah selesai" TIDAK menghapus data: pesanan
// Completed/Cancelled hanya dikeluarkan dari daftar aktif dashboard dan
// tetap tampil penuh di halaman Riwayat. Angka pada konfirmasi selalu
// dihitung dari data server yang sedang dimuat.
function finishedOnBoard() {
  return state.allOrders.filter((o) => FINAL_STATUSES.includes(o.status));
}

function openClearModal({ mode, order }) {
  const modal = document.getElementById('clear-modal');
  const title = document.getElementById('clear-modal-title');
  const content = document.getElementById('clear-modal-content');
  const actions = document.getElementById('clear-modal-actions');
  if (!modal || !title || !content || !actions) return;

  const targets = mode === 'single' && order ? [order] : finishedOnBoard();
  title.textContent = mode === 'single' ? 'Hapus pesanan dari daftar' : 'Hapus pesanan yang sudah selesai';
  actions.innerHTML = '';
  content.innerHTML = '';

  if (!targets.length) {
    content.innerHTML =
      '<p>' + MizuSite.text('staff.dasborKasir.belumAdaPesanan', 'Belum ada pesanan') + ' <em>' + MizuSite.text('staff.dasborKasir.completed', 'Completed') + '</em> ' + MizuSite.text('staff.dasborKasir.atau', 'atau') + ' <em>' + MizuSite.text('staff.dasborKasir.cancelled', 'Cancelled') + '</em> di daftar aktif. ' +
      'Semua pesanan selesai sudah ada di <a href="history.html">' + MizuSite.text('staff.dasborKasir.riwayat2', 'Riwayat') + '</a>.</p>';
    const okBtn = el('button', 'btn-pos', MizuSite.text('staff.dasborKasir.tutup', 'Tutup'));
    okBtn.type = 'button';
    okBtn.onclick = () => modal.close();
    actions.appendChild(okBtn);
    if (!modal.open) modal.showModal();
    return;
  }

  const doneCount = targets.filter((o) => o.status === 'completed').length;
  const cancelCount = targets.filter((o) => o.status === 'cancelled').length;
  const scopeLabel =
    mode === 'single'
      ? `Pesanan <strong>#${escapeHtml(targets[0].order_code)}</strong> (${STATUS_LABEL[targets[0].status] || targets[0].status})`
      : `<strong>${targets.length} pesanan</strong> yang sudah selesai/dibatalkan`;

  content.innerHTML = `
    <p>${scopeLabel} akan dikeluarkan dari daftar aktif ini.</p>
    <div style="background:var(--pos-bg); border:1px solid var(--pos-border); border-radius:8px; padding:12px 14px; font-size:0.84rem; line-height:1.8; margin-bottom:14px;">
      <div>${MizuSite.text('staff.dasborKasir.completed2', 'Completed:')} <strong>${doneCount}</strong></div>
      <div>${MizuSite.text('staff.dasborKasir.cancelled2', 'Cancelled:')} <strong>${cancelCount}</strong></div>
    </div>
    <p style="margin:0;">Data pesanan tidak dihapus — item, pembayaran, dan omzet tetap utuh
    serta bisa dibuka kapan saja lewat menu <a href="history.html">${MizuSite.text('staff.dasborKasir.riwayat2', 'Riwayat')}</a>.</p>
  `;

  const cancelBtn = el('button', 'btn-pos', MizuSite.text('staff.dasborKasir.batal', 'Batal'));
  cancelBtn.type = 'button';
  cancelBtn.onclick = () => modal.close();
  actions.appendChild(cancelBtn);

  const confirmLabel = mode === 'single' ? 'Hapus dari daftar' : `Hapus ${targets.length} pesanan`;
  const confirmBtn = el('button', 'btn-pos btn-pos-danger', confirmLabel);
  confirmBtn.type = 'button';
  confirmBtn.addEventListener('click', async () => {
    confirmBtn.disabled = true;
    confirmBtn.textContent = MizuSite.text('staff.dasborKasir.memproses', 'Memproses…');
    try {
      if (mode === 'single') {
        await api.clearOrderFromDashboard(order.id);
        showToast(`Pesanan #${order.order_code} dipindah ke Riwayat.`, 'success');
      } else {
        const result = await api.clearFinishedFromDashboard();
        const cleared = result && typeof result.cleared === 'number' ? result.cleared : targets.length;
        showToast(
          cleared ? `${cleared} pesanan dipindah ke Riwayat.` : 'Tidak ada pesanan yang perlu dibersihkan.',
          'success'
        );
      }
      modal.close();
      await refresh();
    } catch (err) {
      showToast(err.message || 'Gagal membersihkan daftar pesanan.', 'error');
      confirmBtn.disabled = false;
      confirmBtn.textContent = confirmLabel;
    }
  });
  actions.appendChild(confirmBtn);

  if (!modal.open) modal.showModal();
}

// ===== State list =====
function renderSkeleton() {
  const wrap = document.getElementById('order-list');
  wrap.innerHTML = '';
  const table = el('table', 'order-table');
  const tbody = el('tbody');
  const widths = ['70%', '55%', '45%', '40%', '60%', '50%'];
  for (let i = 0; i < 5; i += 1) {
    const tr = el('tr', 'sk-row');
    for (let c = 0; c < 6; c += 1) {
      const td = el('td');
      const sk = el('div', 'sk');
      sk.style.width = widths[c];
      td.appendChild(sk);
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  wrap.appendChild(table);
}

function renderEmpty() {
  const wrap = document.getElementById('order-list');
  wrap.innerHTML = '';
  const filtered = state.status !== 'all' || state.search || state.type !== 'all' || state.date !== 'all';
  const box = el('div', 'pos-state');
  const ic = el('div', 'state-ic');
  ic.appendChild(iconEl('inbox'));
  box.appendChild(ic);
  box.appendChild(el('h3', null, filtered ? 'Tidak ada pesanan yang cocok' : 'Belum ada pesanan'));
  box.appendChild(el('p', null, filtered ? 'Coba ubah filter atau kosongkan pencarian.' : 'Pesanan pelanggan yang masuk akan muncul di sini.'));
  wrap.appendChild(box);
}

function renderError() {
  const wrap = document.getElementById('order-list');
  wrap.innerHTML = '';
  const box = el('div', 'pos-state');
  const ic = el('div', 'state-ic');
  ic.appendChild(iconEl('alert'));
  box.appendChild(ic);
  box.appendChild(el('h3', null, MizuSite.text('staff.dasborKasir.dataPesananBelumDapat', 'Data pesanan belum dapat dimuat.')));
  box.appendChild(el('p', null, MizuSite.text('staff.dasborKasir.periksaKoneksiDanCoba', 'Periksa koneksi dan coba lagi.')));
  const retry = el('button', 'btn-pos btn-pos-primary', MizuSite.text('staff.dasborKasir.cobaLagi', 'Coba Lagi'));
  retry.type = 'button';
  retry.addEventListener('click', () => {
    state.loading = true;
    refresh();
  });
  box.appendChild(retry);
  wrap.appendChild(box);
}

function renderList(orders, newIds) {
  const wrap = document.getElementById('order-list');
  wrap.innerHTML = '';
  document.getElementById('ws-count').textContent = orders.length;
  if (!orders.length) {
    renderEmpty();
    return;
  }
  const table = el('table', 'order-table');
  const thead = document.createElement('thead');
  thead.innerHTML =
    '<tr>' +
    '<th class="col-code">' + MizuSite.text('staff.dasborKasir.order', 'Order') + '</th>' +
    '<th class="col-customer">' + MizuSite.text('staff.dasborKasir.customer', 'Customer') + '</th>' +
    '<th class="col-type">' + MizuSite.text('staff.dasborKasir.tipe', 'Tipe') + '</th>' +
    '<th class="col-items">' + MizuSite.text('staff.dasborKasir.item', 'Item') + '</th>' +
    '<th class="col-total">' + MizuSite.text('staff.dasborKasir.total', 'Total') + '</th>' +
    '<th class="col-status">' + MizuSite.text('staff.dasborKasir.status', 'Status') + '</th>' +
    '<th class="col-time">' + MizuSite.text('staff.dasborKasir.waktu', 'Waktu') + '</th>' +
    '<th class="col-action">' + MizuSite.text('staff.dasborKasir.aksi', 'Aksi') + '</th>' +
    '</tr>';
  table.appendChild(thead);
  const tbody = el('tbody');
  const frag = document.createDocumentFragment();
  for (const o of orders) frag.appendChild(orderRow(o, newIds));
  tbody.appendChild(frag);
  table.appendChild(tbody);
  wrap.appendChild(table);
}

// ===== Deteksi pesanan baru =====
function detectNewOrders(all) {
  const currentMax = all.reduce((max, o) => (o.id > max ? o.id : max), 0);
  const newIds = new Set();
  if (state.firstLoad) {
    state.firstLoad = false;
    state.maxId = currentMax;
    return newIds;
  }
  if (currentMax > state.maxId) {
    for (const o of all) if (o.id > state.maxId) newIds.add(o.id);
    state.maxId = currentMax;
  }
  return newIds;
}

// ===== Web Audio Chime Synthesizer (V8 spec §15) =====
function playChime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.6);
  } catch (_) {}
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);
}

// ===== V8 — Shift Management UI (spec §18–§19) =====
let currentShift = null;

async function updateShiftBadge() {
  try {
    const res = await api.getActiveShift();
    const btn = document.getElementById('btn-shift');
    const text = document.getElementById('shift-text');
    if (!btn || !text) return;

    // api.getActiveShift() sudah mengembalikan data.data = { active, metrics }.
    // Warna titik shift diatur CSS (.shift-indicator.closed .si-dot) supaya
    // ikut tema; jangan ditimpa warna literal dari sini.
    if (res && res.active) {
      currentShift = res.active;
      btn.classList.remove('closed');
      const timeStr = formatTime(currentShift.started_at);
      text.textContent = `Shift: Aktif (${timeStr})`;
    } else {
      currentShift = null;
      btn.classList.add('closed');
      text.textContent = MizuSite.text('staff.dasborKasir.shiftBelumBuka', 'Shift: Belum Buka');
    }
  } catch (err) {
    console.warn('Gagal memuat status shift:', err);
  }
}

async function openShiftModal() {
  const modal = document.getElementById('shift-modal');
  const title = document.getElementById('shift-modal-title');
  const content = document.getElementById('shift-modal-content');
  const actions = document.getElementById('shift-modal-actions');
  if (!modal || !content || !actions) return;

  content.innerHTML = '';
  actions.innerHTML = '';

  if (currentShift) {
    title.textContent = MizuSite.text('staff.dasborKasir.kelolaShiftKasirSedang', 'Kelola Shift Kasir (Sedang Aktif)');
    content.innerHTML = '<p style="color:var(--pos-muted); font-size:0.85rem;">' + MizuSite.text('staff.dasborKasir.memuatMetrikPenjualanShift', 'Memuat metrik penjualan shift terkini…') + '</p>';
    if (!modal.open) modal.showModal();

    try {
      const prev = await api.previewCloseShift();
      // api.previewCloseShift() sudah mengembalikan data.data = { shift, metrics, warnings }.
      const m = prev.metrics;
      const w = prev.warnings;

      content.innerHTML = `
        <div style="background:var(--pos-bg); padding:14px; border-radius:8px; margin-bottom:12px; font-size:0.86rem; line-height:1.6;">
          <div><strong>${MizuSite.text('staff.dasborKasir.kasir', 'Kasir:')}</strong> ${escapeHtml(currentShift.cashier_name || 'Kasir')}</div>
          <div><strong>${MizuSite.text('staff.dasborKasir.mulai', 'Mulai:')}</strong> ${formatTime(currentShift.started_at)} WIB</div>
          <hr style="border:none; border-top:1px solid var(--pos-border); margin:8px 0;" />
          <div><strong>${MizuSite.text('staff.dasborKasir.totalPesanan2', 'Total Pesanan:')}</strong> ${m.total_orders}</div>
          <div><strong>${MizuSite.text('staff.dasborKasir.pesananSelesai', 'Pesanan Selesai:')}</strong> ${m.completed}</div>
          <div><strong>${MizuSite.text('staff.dasborKasir.pesananBatal', 'Pesanan Batal:')}</strong> ${m.cancelled}</div>
          <div><strong>${MizuSite.text('staff.dasborKasir.totalOmzet', 'Total Omzet:')}</strong> ${rupiah.format(m.total_revenue)}</div>
          <div style="font-size:0.78rem; color:var(--pos-muted);">• QRIS: ${rupiah.format(m.qris_revenue)} | Tunai: ${rupiah.format(m.cash_revenue)}</div>
        </div>
        ${w.has_warnings ? `
          <div style="background:#FEF3C7; border:1px solid #FCD34D; color:#92400E; padding:12px; border-radius:8px; font-size:0.82rem; margin-bottom:12px;">
            <strong>⚠️ Perhatian Sebelum Menutup Shift:</strong><br/>
            ${w.in_process > 0 ? `• Ada <strong>${w.in_process}</strong> pesanan masih dalam proses dapur.<br/>` : ''}
            ${w.unpaid_orders > 0 ? `• Ada <strong>${w.unpaid_orders}</strong> pesanan belum ditandai lunas.<br/>` : ''}
            Apakah Anda tetap ingin menutup shift kasir saat ini?
          </div>
        ` : '<p style="font-size:0.84rem; color:var(--pos-muted);">Semua pesanan selesai dan siap untuk tutup shift.</p>'}
      `;

      const cancelBtn = el('button', 'btn-pos', MizuSite.text('staff.dasborKasir.batal', 'Batal'));
      cancelBtn.type = 'button';
      cancelBtn.onclick = () => modal.close();
      actions.appendChild(cancelBtn);

      const closeBtn = el('button', 'btn-pos btn-pos-danger', MizuSite.text('staff.dasborKasir.konfirmasiTutupShift', 'Konfirmasi Tutup Shift'));
      closeBtn.type = 'button';
      closeBtn.onclick = async () => {
        closeBtn.disabled = true;
        closeBtn.textContent = MizuSite.text('staff.dasborKasir.menutup', 'Menutup…');
        try {
          await api.closeShift({ force: true });
          showToast('Shift kasir berhasil ditutup.', 'success');
          modal.close();
          await updateShiftBadge();
          await refresh();
        } catch (err) {
          showToast(err.message || 'Gagal menutup shift.', 'error');
          closeBtn.disabled = false;
        }
      };
      actions.appendChild(closeBtn);
    } catch (err) {
      content.innerHTML = `<p style="color:var(--pos-danger);">${escapeHtml(err.message || 'Gagal memuat info shift.')}</p>`;
      const cancelBtn = el('button', 'btn-pos', MizuSite.text('staff.dasborKasir.tutup', 'Tutup'));
      cancelBtn.onclick = () => modal.close();
      actions.appendChild(cancelBtn);
    }
  } else {
    // Phase 1: pemilik shift ditentukan dari sesi login, bukan dari isian nama.
    const actor = window.MizuAuth && window.MizuAuth.user
      ? window.MizuAuth.user.name || window.MizuAuth.user.username
      : null;
    title.textContent = MizuSite.text('staff.dasborKasir.mulaiSesiShiftKasir', 'Mulai Sesi Shift Kasir');
    content.innerHTML = `
      <p style="font-size:0.85rem; color:var(--pos-muted); margin-bottom:4px;">${MizuSite.text('staff.dasborKasir.bukaSesiShiftBaru', 'Buka sesi shift baru untuk mencatat transaksi dan omzet hari ini.')}</p>
      <p style="font-size:0.85rem; color:var(--pos-muted);">Shift akan tercatat atas nama akun yang sedang masuk${actor ? ` — <strong>${escapeHtml(actor)}</strong>` : ''}.</p>
    `;

    const cancelBtn = el('button', 'btn-pos', MizuSite.text('staff.dasborKasir.batal', 'Batal'));
    cancelBtn.onclick = () => modal.close();
    actions.appendChild(cancelBtn);

    const startBtn = el('button', 'btn-pos btn-pos-primary', MizuSite.text('staff.dasborKasir.mulaiShift', 'Mulai Shift'));
    startBtn.onclick = async () => {
      startBtn.disabled = true;
      startBtn.textContent = MizuSite.text('staff.dasborKasir.membuka', 'Membuka…');
      try {
        const started = await api.startShift();
        const owner = started && started.cashier_name ? started.cashier_name : 'akun Anda';
        showToast(`Shift untuk ${owner} berhasil dimulai.`, 'success');
        modal.close();
        await updateShiftBadge();
        await refresh();
      } catch (err) {
        showToast(err.message || 'Gagal memulai shift.', 'error');
        startBtn.disabled = false;
      }
    };
    actions.appendChild(startBtn);

    if (!modal.open) modal.showModal();
  }
}

// ===== V8 — Render Widgets Operasional & Penjualan (spec §11–§13) =====
// api.getDashboardStats() sudah mengembalikan data.data (objek stats langsung).
function renderDashboardWidgets(s) {
  if (!s) return;

  const elRev = document.getElementById('op-revenue');
  const elPaySplit = document.getElementById('op-payment-split');
  const elTotal = document.getElementById('op-total');
  const elTypeSplit = document.getElementById('op-type-split');
  const elProcess = document.getElementById('op-process');
  const elProcSplit = document.getElementById('op-process-split');
  const elReady = document.getElementById('op-ready');
  const elCompleted = document.getElementById('op-completed');
  const elCancel = document.getElementById('op-cancel-sub');

  if (elRev) elRev.textContent = rupiah.format(s.revenue || 0);
  if (elPaySplit) elPaySplit.textContent = `QRIS: ${rupiah.format(s.payments.qris_revenue || 0)} • Tunai: ${rupiah.format(s.payments.cash_revenue || 0)}`;
  if (elTotal) elTotal.textContent = s.total_orders || 0;
  if (elTypeSplit) elTypeSplit.textContent = `Dine In: ${s.types.dine_in || 0} • Takeaway: ${s.types.takeaway || 0}`;
  if (elProcess) elProcess.textContent = (s.status.pending || 0) + (s.status.preparing || 0);
  if (elProcSplit) elProcSplit.textContent = `Pending: ${s.status.pending || 0} • Preparing: ${s.status.preparing || 0}`;
  // Kartu ini berarti "sudah siap diambil/diselesaikan" sesuai labelnya, jadi
  // pesanan yang sudah diantar pramusaji (served) ikut dihitung.
  if (elReady) elReady.textContent = (s.status.ready || 0) + (s.status.served || 0);
  if (elCompleted) elCompleted.textContent = s.status.completed || 0;
  if (elCancel) elCancel.textContent = `Batal: ${s.status.cancelled || 0}`;

  // Hourly Bar Chart (spec §12)
  const chartBars = document.getElementById('hourly-chart-bars');
  if (chartBars && Array.isArray(s.hourly)) {
    chartBars.innerHTML = '';
    const maxOrders = Math.max(1, ...s.hourly.map((h) => h.orders || 0));
    s.hourly.forEach((h) => {
      const col = el('div', 'bar-col');
      const bar = el('div', 'bar-fill');
      const pct = Math.max(6, Math.round(((h.orders || 0) / maxOrders) * 100));
      bar.style.height = pct + '%';
      bar.title = `${h.hour} WIB: ${h.orders} pesanan (${rupiah.format(h.revenue || 0)})`;
      if (h.orders > 0) {
        bar.style.background = 'linear-gradient(180deg, var(--pos-primary), var(--pos-primary-dark))';
      }
      const label = el('span', 'bar-label', h.hour.split(':')[0]);
      col.appendChild(bar);
      col.appendChild(label);
      chartBars.appendChild(col);
    });
  }

  // Top Items Widget (spec §13)
  const topBox = document.getElementById('top-items-container');
  if (topBox) {
    topBox.innerHTML = '';
    if (!s.top_items || s.top_items.length === 0) {
      const emptyP = el('p', null, MizuSite.text('staff.dasborKasir.belumAdaDataPenjualan', 'Belum ada data penjualan yang cukup.'));
      emptyP.style.cssText = 'font-size:0.8rem; color:var(--pos-muted); padding:8px 0;';
      topBox.appendChild(emptyP);
    } else {
      s.top_items.forEach((item, idx) => {
        const row = el('div', 'top-item-row');
        const nameSpan = el('span', 'top-item-name', `${idx + 1}. ${item.product_name}`);
        const countSpan = el('span', 'top-item-count', `${item.sold_count} terjual`);
        row.appendChild(nameSpan);
        row.appendChild(countSpan);
        topBox.appendChild(row);
      });
    }
  }
}

// ===== Blok rupa (harmoni/profesional) =====
// Angkanya diambil dari stats + daftar pesanan yang sudah dimuat refresh();
// tidak ada permintaan tambahan dan tidak ada nilai karangan.
function muatBlokGaya(s) {
  if (!window.MizuGaya) return;
  const meja = new Set(state.allOrders.map((o) => o.table_number).filter(Boolean));
  const jam = (s && Array.isArray(s.hourly) ? s.hourly : [])
    .filter((h) => (h.orders || 0) > 0)
    .sort((a, b) => b.orders - a.orders)[0];
  const terjual = ((s && s.top_items) || []).reduce((t, i) => t + (i.sold_count || 0), 0);
  const rata = s && s.total_orders ? (s.revenue || 0) / s.total_orders : 0;
  MizuGaya.blok('kasir', [
    { nama: 'meja', label: 'Meja terpakai hari ini', nilai: meja.size ? MizuGaya.angka(meja.size) : null },
    { nama: 'jamSibuk', label: 'Jam tersibuk', nilai: jam ? jam.hour + ' · ' + MizuGaya.angka(jam.orders) + ' pesanan' : null },
    { nama: 'terjual', label: 'Porsi terjual', nilai: terjual ? MizuGaya.angka(terjual) : null },
    { nama: 'rata', label: 'Nilai rata-rata pesanan', nilai: rata ? MizuGaya.rupiah(rata) : null },
  ]);
}

// ===== Refresh utama =====
async function refresh(manual) {
  if (state.loading) renderSkeleton();

  const params = {};
  // Tab 'Tagihan' disaring server lewat bill=pending (bukan lewat status),
  // karena status bisa 'ready' atau 'served'.
  if (state.status === 'bill') params.bill = 'pending';
  else if (state.status !== 'all') params.status = state.status;
  if (state.search) params.search = state.search;
  if (state.type !== 'all') params.order_type = state.type;

  try {
    const [orders, all, statsRes] = await Promise.all([
      api.getOrders(params),
      api.getOrders(),
      api.getDashboardStats().catch(() => null),
    ]);
    setConn(true);
    state.allOrders = all;
    const newIds = detectNewOrders(all);
    renderStats(all);
    renderTabCounts(all);
    if (statsRes) renderDashboardWidgets(statsRes);
    muatBlokGaya(statsRes);
    updateShiftBadge();

    const visible = orders.filter(passDate);
    renderList(visible, newIds);
    if (newIds.size) showToast('Pesanan baru masuk', 'success');
  } catch (err) {
    setConn(false);
    if (state.loading) renderError();
    else showToast('Gagal memuat data pesanan.', 'error');
  } finally {
    state.loading = false;
    if (manual) {
      const btn = document.getElementById('btn-refresh');
      if (btn) btn.classList.remove('spin');
    }
  }
}

// ===== Realtime (Socket.IO) =====
function scheduleRealtimeRefresh() {
  clearTimeout(realtimeTimer);
  realtimeTimer = setTimeout(() => {
    if (document.visibilityState === 'visible') refresh();
  }, 250);
}

function initRealtime() {
  if (typeof io === 'undefined') return;
  socket = io({ transports: ['websocket', 'polling'] });

  socket.on('connect', () => {
    socketConnected = true;
    setConn(true);
    socket.emit('kasir:watch');
  });

  socket.on('disconnect', () => {
    socketConnected = false;
  });

  socket.on('connect_error', () => {
    socketConnected = false;
  });

  // Notifikasi order baru secara realtime (spec §14, §15)
  socket.on('order:created', (payload) => {
    if (localStorage.getItem('mizu_pref_notify_sound') === 'true') {
      playChime();
    }
    if (localStorage.getItem('mizu_pref_notify_order') !== 'false' && payload) {
      showToast(`Pesanan Baru: #${payload.order_code} (${rupiah.format(payload.total || 0)})`, 'success');
    }
    scheduleRealtimeRefresh();
  });

  ['order:status-updated', 'order:cleared'].forEach((evt) => {
    socket.on(evt, scheduleRealtimeRefresh);
  });

  // Pembayaran online lunas (webhook/cek status Midtrans atau aksi kasir):
  // beri tahu kasir langsung, tanpa perlu membuka detail pesanan.
  socket.on('order:payment-updated', (payload) => {
    if (payload && payload.payment_status === 'paid' &&
        localStorage.getItem('mizu_pref_notify_order') !== 'false') {
      showToast('Pembayaran diterima untuk #' + payload.order_code, 'success');
      if (localStorage.getItem('mizu_pref_notify_sound') === 'true') playChime();
    }
    scheduleRealtimeRefresh();
  });

  // Tagihan diminta tamu dari halaman statusnya: kasir yang harus menyiapkan
  // cetakan, jadi beri notifikasi langsung. Pref notifikasi pesanan yang sama
  // dipakai agar pengguna tetap bisa menonaktifkannya dari halaman Pengaturan.
  socket.on('bill:requested', (payload) => {
    if (localStorage.getItem('mizu_pref_notify_order') !== 'false' && payload) {
      const meja = payload.table_number ? 'Meja ' + payload.table_number : '#' + payload.order_code;
      showToast('Tagihan diminta: ' + meja + ' (' + rupiah.format(payload.total || 0) + ')', 'success');
    }
    scheduleRealtimeRefresh();
  });

  // Pramusaji sudah mengonfirmasi akan mengantar tagihan — dia akan datang ke
  // kasir untuk mengambil cetakannya.
  socket.on('bill:confirmed', (payload) => {
    if (localStorage.getItem('mizu_pref_notify_order') !== 'false' && payload) {
      const meja = payload.table_number ? 'Meja ' + payload.table_number : '#' + payload.order_code;
      showToast('Pramusaji siap mengantar tagihan ' + meja + ' — siapkan cetakan.', 'success');
    }
    scheduleRealtimeRefresh();
  });

  // Pramusaji menandai pesanan sudah sampai ke meja. Kasir perlu tahu supaya
  // bisa menyelesaikan status akhir setelah pembayaran diterima; pramusaji
  // sendiri membawa uang tunai langsung ke kasir (tanpa laporan terpisah).
  socket.on('order:served', (payload) => {
    if (localStorage.getItem('mizu_pref_notify_order') !== 'false' && payload) {
      const meja = payload.table_number ? 'Meja ' + payload.table_number : '#' + payload.order_code;
      showToast('Pesanan ' + meja + ' sudah sampai ke meja — selesaikan setelah pembayaran.', 'success');
    }
    scheduleRealtimeRefresh();
  });
}

// ===== Init =====
document.addEventListener('DOMContentLoaded', async () => {
  await MizuSite.ready;
  renderTabs();
  tickClock();
  clockTimer = setInterval(tickClock, 1000);
  initRealtime();
  updateShiftBadge();
  refresh();

  const shiftBtn = document.getElementById('btn-shift');
  if (shiftBtn) shiftBtn.addEventListener('click', openShiftModal);

  const input = document.getElementById('search-input');
  input.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.search = input.value.trim();
      state.loading = true;
      refresh();
    }, 300);
  });

  const typeFilter = document.getElementById('type-filter');
  typeFilter.addEventListener('change', () => {
    state.type = typeFilter.value;
    state.loading = true;
    refresh();
  });

  const dateFilter = document.getElementById('date-filter');
  dateFilter.addEventListener('change', () => {
    state.date = dateFilter.value;
    state.loading = true;
    refresh();
  });

  const refreshBtn = document.getElementById('btn-refresh');
  refreshBtn.addEventListener('click', () => {
    refreshBtn.classList.add('spin');
    refresh(true);
  });

  const clearFinishedBtn = document.getElementById('btn-clear-finished');
  if (clearFinishedBtn) {
    clearFinishedBtn.addEventListener('click', () => openClearModal({ mode: 'all' }));
  }

  // Polling fallback
  pollTimer = setInterval(() => {
    if (!socketConnected && document.visibilityState === 'visible') refresh();
  }, POLL_INTERVAL);
});
