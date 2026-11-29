// Tata Meja (kasir) — V8 P1 (§2–§4).
// Grid meja yang mudah dipindai, status konsisten (available/occupied/
// reserved/cleaning), panel detail, dan tindakan khusus "tandai tersedia"
// yang lewat konfirmasi bila meja masih punya order aktif (§4/§37).
// Info pesanan aktif SELALU berasal dari data order aktual (lihat table.model).
// Semua nilai server dirender via textContent (aman dari XSS). Tanpa alert().

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const MONTHS_FULL = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const DAYS_FULL = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const POLL_INTERVAL = 5000;

const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  minimumFractionDigits: 0,
});

const TABLE_STATUS = {
  available: { label: 'Tersedia', cls: 't-available' },
  occupied: { label: 'Terisi', cls: 't-occupied' },
  reserved: { label: 'Direservasi', cls: 't-reserved' },
  cleaning: { label: 'Dibersihkan', cls: 't-cleaning' },
};

const ORDER_STATUS_LABEL = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  preparing: 'Preparing',
  ready: 'Ready',
  served: 'Served',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

const ORDER_TYPE_LABEL = {
  dine_in: 'Dine In',
  takeaway: 'Take Away',
  delivery: 'Delivery',
};

const state = {
  tables: [],
  search: '',
  status: 'all',
  loading: true,
  canManage: false,
  detailId: null,
  editingId: null,
  deletingId: null,
  forceId: null,
};

let searchTimer = null;
let clockTimer = null;
let realtimeTimer = null;
let pollTimer = null;
let socket = null;
let socketConnected = false;

// ===== Helpers DOM =====
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function showToast(message, type) {
  let toast = document.getElementById('pos-toast');
  if (!toast) {
    toast = el('div');
    toast.id = 'pos-toast';
    document.body.appendChild(toast);
  }
  toast.className = 'toast' + (type ? ' ' + type : '');
  toast.textContent = message;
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

// Timestamp server sudah WIB wall-clock ("YYYY-MM-DD HH:MM:SS"); format ulang
// tanpa menggeser zona waktu agar tidak salah jam.
function fmtDateTime(s) {
  if (!s) return '—';
  const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
  if (!m) return String(s);
  return `${m[3]} ${MONTHS_SHORT[Number(m[2]) - 1]} ${m[1]}, ${m[4]}.${m[5]}`;
}

function replaceTable(updated) {
  const idx = state.tables.findIndex((x) => x.id === updated.id);
  if (idx >= 0) state.tables[idx] = updated;
  else state.tables.push(updated);
}

function statusMeta(status) {
  return TABLE_STATUS[status] || TABLE_STATUS.available;
}

// ===== Filter =====
function visibleTables() {
  let list = state.tables.slice();
  if (state.search) {
    const q = state.search.toLowerCase();
    list = list.filter((t) => String(t.table_number || '').toLowerCase().includes(q));
  }
  if (state.status !== 'all') list = list.filter((t) => t.status === state.status);
  list.sort((a, b) => String(a.table_number).localeCompare(String(b.table_number), 'id', { numeric: true }));
  return list;
}

// ===== Statistik =====
function renderStats() {
  const counts = { available: 0, occupied: 0, reserved: 0, cleaning: 0 };
  state.tables.forEach((t) => { if (counts[t.status] != null) counts[t.status]++; });
  document.getElementById('stat-total').textContent = state.tables.length;
  document.getElementById('stat-available').textContent = counts.available;
  document.getElementById('stat-occupied').textContent = counts.occupied;
  document.getElementById('stat-reserved').textContent = counts.reserved;
  document.getElementById('stat-cleaning').textContent = counts.cleaning;
}

// ===== Render grid =====
function renderSkeleton() {
  const host = document.getElementById('table-grid');
  host.innerHTML = '';
  for (let i = 0; i < 8; i++) {
    const card = el('div', 'tcard t-skeleton');
    card.appendChild(el('div', 'sk sk-num'));
    card.appendChild(el('div', 'sk sk-line'));
    card.appendChild(el('div', 'sk sk-line sk-short'));
    host.appendChild(card);
  }
}

function renderEmpty() {
  const host = document.getElementById('table-grid');
  host.innerHTML = '';
  const box = el('div', 'pos-state');
  box.appendChild(el('h3', null, state.tables.length ? 'Tidak ada meja yang cocok' : 'Belum ada meja'));
  box.appendChild(el('p', null, state.tables.length
    ? 'Coba ubah kata kunci atau filter status.'
    : (state.canManage
      ? 'Tambahkan meja untuk mulai mengelola tata letak dine-in.'
      : 'Hubungi admin untuk menambahkan meja.')));
  if (!state.tables.length && state.canManage) {
    const btn = el('button', 'btn-pos btn-pos-primary', MizuSite.text('staff.tataMeja.tambahMeja', 'Tambah Meja'));
    btn.type = 'button';
    btn.addEventListener('click', () => openTableModal(null));
    box.appendChild(btn);
  }
  host.appendChild(box);
}

function renderError() {
  const host = document.getElementById('table-grid');
  host.innerHTML = '';
  const box = el('div', 'pos-state');
  box.appendChild(el('h3', null, MizuSite.text('staff.tataMeja.dataBelumDapatDimuat', 'Data belum dapat dimuat')));
  box.appendChild(el('p', null, MizuSite.text('staff.tataMeja.periksaKoneksiLaluCoba', 'Periksa koneksi lalu coba lagi.')));
  const btn = el('button', 'btn-pos btn-pos-primary', MizuSite.text('staff.tataMeja.cobaLagi', 'Coba Lagi'));
  btn.type = 'button';
  btn.addEventListener('click', () => load());
  box.appendChild(btn);
  host.appendChild(box);
}

function orderStatusBadge(status) {
  const b = el('span', 'badge badge-' + status);
  b.appendChild(el('span', 'bdot'));
  b.appendChild(document.createTextNode(ORDER_STATUS_LABEL[status] || status));
  return b;
}

function tableCard(t) {
  const meta = statusMeta(t.status);
  const card = el('article', 'tcard ' + meta.cls);
  card.tabIndex = 0;
  card.setAttribute('role', 'button');
  card.setAttribute('aria-label', `Meja ${t.table_number}, ${meta.label}`);

  const top = el('div', 'tcard-top');
  const num = el('div', 'tcard-num');
  num.appendChild(el('small', null, MizuSite.text('staff.tataMeja.meja', 'Meja')));
  num.appendChild(document.createTextNode(String(t.table_number)));
  top.appendChild(num);
  top.appendChild(el('span', 'badge-tbl ' + meta.cls, meta.label));
  card.appendChild(top);

  const body = el('div', 'tcard-body');
  const ao = t.active_order;
  if (ao) {
    body.appendChild(el('div', 'tcard-code', '#' + ao.order_code));
    body.appendChild(el('div', 'tcard-total', rupiah.format(Number(ao.total) || 0)));
    const mrow = el('div', 'tcard-meta');
    mrow.appendChild(orderStatusBadge(ao.status));
    mrow.appendChild(el('span', null, `${ao.item_count || 0} item`));
    body.appendChild(mrow);
  } else {
    let emptyText = 'Tidak ada pesanan aktif.';
    if (t.status === 'cleaning') emptyText = 'Sedang dibersihkan.';
    else if (t.status === 'reserved') emptyText = 'Direservasi, belum ada pesanan.';
    body.appendChild(el('div', 'tcard-empty', emptyText));
  }
  card.appendChild(body);

  const foot = el('div', 'tcard-foot');
  const link = el('a', 'btn-pos btn-pos-sm');
  if (ao) {
    link.href = 'order-detail.html?id=' + ao.id;
    link.textContent = MizuSite.text('staff.tataMeja.lihatPesanan', 'Lihat Pesanan');
  } else {
    // §20 — tombol benar-benar menuju fitur terkait (bukan dekoratif).
    link.href = '../customer/menu.html?table=' + encodeURIComponent(t.table_number);
    link.textContent = MizuSite.text('staff.tataMeja.bukaPesanan', 'Buka Pesanan');
  }
  link.addEventListener('click', (e) => e.stopPropagation());
  foot.appendChild(link);
  card.appendChild(foot);

  card.addEventListener('click', () => openDetail(t.id));
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(t.id); }
  });
  return card;
}

function renderGrid() {
  const host = document.getElementById('table-grid');
  if (state.loading) { renderSkeleton(); return; }

  const list = visibleTables();
  document.getElementById('ws-count').textContent = list.length;

  if (list.length === 0) { renderEmpty(); return; }

  host.innerHTML = '';
  list.forEach((t) => host.appendChild(tableCard(t)));
}

// ===== Panel detail (§4) =====
function infoItem(label, value) {
  const d = el('div', 'di');
  d.appendChild(el('dt', null, label));
  d.appendChild(el('dd', null, value));
  return d;
}

function openDetail(id) {
  const t = state.tables.find((x) => x.id === id);
  if (!t) return;
  state.detailId = id;

  const modal = document.getElementById('detail-modal');
  document.getElementById('detail-title').textContent = MizuSite.text('staff.tataMeja.meja', 'Meja') + " " + t.table_number;

  const body = document.getElementById('detail-body');
  body.innerHTML = '';

  const row = el('div', 'detail-status-row');
  Object.keys(TABLE_STATUS).forEach((key) => {
    const meta = TABLE_STATUS[key];
    const isCurrent = t.status === key;
    if (state.canManage) {
      const b = el('button', 'st-choice ' + meta.cls + (isCurrent ? ' active' : ''));
      b.type = 'button';
      b.appendChild(el('span', 'sc-dot'));
      b.appendChild(document.createTextNode(meta.label));
      if (isCurrent) b.disabled = true;
      else b.addEventListener('click', () => requestStatus(t, key));
      row.appendChild(b);
    } else if (isCurrent) {
      // Kasir hanya melihat status saat ini; perubahan status wewenang admin.
      const b = el('span', 'st-choice is-static ' + meta.cls + ' active');
      b.appendChild(el('span', 'sc-dot'));
      b.appendChild(document.createTextNode(meta.label));
      row.appendChild(b);
    }
  });
  body.appendChild(row);

  const ao = t.active_order;
  const info = el('div', 'detail-info');
  info.appendChild(infoItem('Status', statusMeta(t.status).label));
  info.appendChild(infoItem('Pesanan Aktif', ao ? '#' + ao.order_code : 'Tidak ada'));
  info.appendChild(infoItem('Customer', ao && ao.customer_name ? ao.customer_name : '—'));
  info.appendChild(infoItem('Tipe', ao ? (ORDER_TYPE_LABEL[ao.order_type] || ao.order_type) : '—'));
  info.appendChild(infoItem('Items', ao ? `${ao.item_count || 0} item` : '—'));
  info.appendChild(infoItem('Total', ao ? rupiah.format(Number(ao.total) || 0) : '—'));
  info.appendChild(infoItem('Waktu', ao ? fmtDateTime(ao.created_at) : '—'));
  body.appendChild(info);

  const actions = document.getElementById('detail-actions');
  actions.innerHTML = '';
  if (ao) {
    const view = el('a', 'btn-pos btn-pos-primary', MizuSite.text('staff.tataMeja.lihatOrder', 'Lihat Order'));
    view.href = 'order-detail.html?id=' + ao.id;
    actions.appendChild(view);
  }
  if (state.canManage && t.status !== 'available') {
    const avail = el('button', 'btn-pos', MizuSite.text('staff.tataMeja.tandaiTersedia', 'Tandai Tersedia'));
    avail.type = 'button';
    avail.addEventListener('click', () => requestStatus(t, 'available'));
    actions.appendChild(avail);
  }
  const qrBtn = el('button', 'btn-pos', MizuSite.text('staff.tataMeja.qrMeja', 'QR Meja'));
  qrBtn.type = 'button';
  qrBtn.addEventListener('click', () => { closeDetail(); openQrModal(t); });
  actions.appendChild(qrBtn);

  if (state.canManage) {
    const edit = el('button', 'btn-pos btn-pos-ghost', MizuSite.text('staff.tataMeja.edit', 'Edit'));
    edit.type = 'button';
    edit.addEventListener('click', () => { closeDetail(); openTableModal(t); });
    actions.appendChild(edit);
    const del = el('button', 'btn-pos btn-pos-danger', MizuSite.text('staff.tataMeja.hapus', 'Hapus'));
    del.type = 'button';
    del.addEventListener('click', () => { closeDetail(); openDeleteModal(t); });
    actions.appendChild(del);
  }

  if (!modal.open) modal.showModal();
}

function closeDetail() {
  const modal = document.getElementById('detail-modal');
  if (modal.open) modal.close();
  state.detailId = null;
}

// ===== Modal QR Code Meja (spec §5) =====
function openQrModal(t) {
  const modal = document.getElementById('qr-modal');
  if (!modal) return;
  document.getElementById('qr-modal-title').textContent = MizuSite.text('staff.tataMeja.qrCodeMeja', 'QR Code — Meja') + " " + t.table_number;
  // qr_code dari DB adalah sumber kebenaran target QR (§5); /order di-redirect ke menu customer.
  const qrPath = t.qr_code || '/order?table=' + encodeURIComponent(t.table_number);
  const targetUrl = window.location.origin + (qrPath.charAt(0) === '/' ? qrPath : '/' + qrPath);
  const qrImg = document.getElementById('qr-image');
  const qrUrlText = document.getElementById('qr-url-text');
  const dlBtn = document.getElementById('qr-download-btn');

  const qrSrc = 'https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=' + encodeURIComponent(targetUrl);
  if (qrImg) qrImg.src = qrSrc;
  if (qrUrlText) qrUrlText.textContent = targetUrl;
  if (dlBtn) {
    dlBtn.href = qrSrc;
    dlBtn.download = `meja-${t.table_number}-qr.png`;
  }

  const closeBtn = document.getElementById('qr-modal-close');
  if (closeBtn) {
    closeBtn.onclick = () => {
      if (modal.open) modal.close();
    };
  }

  if (!modal.open) modal.showModal();
}

// ===== Ubah status + tindakan khusus (§4) =====
async function requestStatus(t, status) {
  if (!state.canManage) return;
  try {
    const updated = await api.updateTableStatus(t.id, status, false);
    setConn(true);
    replaceTable(updated);
    renderStats();
    renderGrid();
    showToast(`Meja ${updated.table_number} → ${statusMeta(status).label}`, 'success');
    if (state.detailId === t.id && document.getElementById('detail-modal').open) openDetail(t.id);
  } catch (err) {
    if (err.code === 'TABLE_HAS_ACTIVE_ORDER' && status === 'available') {
      closeDetail();
      openForceModal(t);
    } else {
      setConn(false);
      showToast(err.message || 'Gagal memperbarui status meja.', 'error');
    }
  }
}

function openForceModal(t) {
  if (!state.canManage) return;
  state.forceId = t.id;
  const ao = t.active_order;
  document.getElementById('force-text').textContent = ao
    ? `Meja ${t.table_number} masih memiliki pesanan aktif #${ao.order_code}. Menandai tersedia TIDAK menyelesaikan pesanan tersebut. Lanjutkan hanya sebagai tindakan khusus.`
    : `Meja ${t.table_number} masih memiliki pesanan aktif. Menandai tersedia tidak menyelesaikan pesanan tersebut.`;
  const modal = document.getElementById('force-modal');
  if (!modal.open) modal.showModal();
}

function closeForce() {
  const modal = document.getElementById('force-modal');
  if (modal.open) modal.close();
  state.forceId = null;
}

async function confirmForce() {
  if (!state.canManage || state.forceId == null) return;
  const btn = document.getElementById('force-confirm');
  btn.disabled = true;
  const originalText = btn.textContent;
  btn.textContent = MizuSite.text('staff.tataMeja.memproses', 'Memproses…');
  const id = state.forceId;
  try {
    const updated = await api.updateTableStatus(id, 'available', true);
    setConn(true);
    replaceTable(updated);
    renderStats();
    renderGrid();
    closeForce();
    showToast('Meja ditandai tersedia (tindakan khusus).', 'success');
  } catch (err) {
    setConn(false);
    showToast(err.message || 'Gagal menandai meja tersedia.', 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = originalText;
  }
}

// ===== Modal tambah/edit =====
function clearNumberError() {
  const e = document.getElementById('err-number');
  const f = document.getElementById('f-number');
  if (e) { e.hidden = true; e.textContent = ''; }
  if (f) f.classList.remove('input-error');
}

function showNumberError(message) {
  const e = document.getElementById('err-number');
  const f = document.getElementById('f-number');
  if (e) { e.textContent = message; e.hidden = false; }
  if (f) f.classList.add('input-error');
}

function openTableModal(t) {
  if (!state.canManage) return;
  clearNumberError();
  const modal = document.getElementById('table-modal');
  const isEdit = !!t;
  state.editingId = isEdit ? t.id : null;
  document.getElementById('table-modal-title').textContent = isEdit ? 'Edit Meja' : 'Tambah Meja';
  document.getElementById('table-modal-sub').textContent = isEdit
    ? 'Perbarui nomor atau status meja.'
    : 'Nomor meja dipakai untuk QR dan pesanan dine-in.';
  document.getElementById('f-number').value = isEdit ? t.table_number : '';
  document.getElementById('f-status').value = isEdit ? t.status : 'available';
  if (!modal.open) modal.showModal();
}

function closeTableModal() {
  const modal = document.getElementById('table-modal');
  if (modal.open) modal.close();
  state.editingId = null;
}

async function submitTableForm(e) {
  e.preventDefault();
  if (!state.canManage) return;
  clearNumberError();

  const number = document.getElementById('f-number').value.trim();
  const status = document.getElementById('f-status').value;

  if (!number) { showNumberError('Nomor meja wajib diisi.'); return; }
  if (number.length > 12 || !/^[A-Za-z0-9\-]+$/.test(number)) {
    showNumberError('Maks 12 karakter; hanya huruf, angka, atau tanda sambung.');
    return;
  }

  const saveBtn = document.getElementById('table-save');
  saveBtn.disabled = true;
  const originalText = saveBtn.textContent;
  saveBtn.textContent = MizuSite.text('staff.tataMeja.menyimpan', 'Menyimpan…');

  try {
    if (state.editingId) {
      const updated = await api.updateTable(state.editingId, { table_number: number, status });
      replaceTable(updated);
      showToast('Meja diperbarui', 'success');
    } else {
      const created = await api.createTable({ table_number: number, status });
      state.tables.push(created);
      showToast('Meja ditambahkan', 'success');
    }
    setConn(true);
    closeTableModal();
    renderStats();
    renderGrid();
  } catch (err) {
    if (err.code === 'TABLE_NUMBER_EXISTS') {
      showNumberError(err.message || `Meja ${number} sudah ada.`);
    } else if (err.code === 'TABLE_HAS_ACTIVE_ORDER') {
      showToast(err.message || 'Meja masih memiliki pesanan aktif.', 'error');
    } else {
      setConn(false);
      showToast(err.message || 'Gagal menyimpan meja.', 'error');
    }
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = originalText;
  }
}

// ===== Modal hapus =====
function openDeleteModal(t) {
  if (!state.canManage) return;
  state.deletingId = t.id;
  document.getElementById('delete-text').textContent =
    `Meja ${t.table_number} akan dihapus dari daftar. Riwayat pesanan yang sudah ada tetap aman.`;
  const modal = document.getElementById('delete-modal');
  if (!modal.open) modal.showModal();
}

function closeDeleteModal() {
  const modal = document.getElementById('delete-modal');
  if (modal.open) modal.close();
  state.deletingId = null;
}

async function confirmDelete() {
  if (!state.canManage || state.deletingId == null) return;
  const btn = document.getElementById('delete-confirm');
  btn.disabled = true;
  const originalText = btn.textContent;
  btn.textContent = MizuSite.text('staff.tataMeja.menghapus', 'Menghapus…');
  const id = state.deletingId;
  try {
    await api.deleteTable(id);
    state.tables = state.tables.filter((x) => x.id !== id);
    setConn(true);
    closeDeleteModal();
    renderStats();
    renderGrid();
    showToast('Meja dihapus', 'success');
  } catch (err) {
    setConn(false);
    showToast(err.message || 'Gagal menghapus meja.', 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = originalText;
  }
}

// ===== Muat data =====
async function load() {
  state.loading = true;
  renderSkeleton();
  try {
    const tables = await api.getTables();
    state.tables = tables;
    setConn(true);
    state.loading = false;
    renderStats();
    renderGrid();
  } catch (err) {
    state.loading = false;
    setConn(false);
    renderError();
  }
}

// Refresh senyap (tanpa skeleton) untuk realtime; jaga panel detail tetap sinkron.
async function silentRefresh() {
  try {
    const tables = await api.getTables();
    state.tables = tables;
    setConn(true);
    renderStats();
    renderGrid();
    if (state.detailId != null && document.getElementById('detail-modal').open) {
      if (state.tables.some((x) => x.id === state.detailId)) openDetail(state.detailId);
      else closeDetail();
    }
  } catch (err) {
    setConn(false);
  }
}

// ===== Realtime (Socket.IO) — tanpa polling per detik (§35) =====
function scheduleRealtimeRefresh() {
  clearTimeout(realtimeTimer);
  realtimeTimer = setTimeout(() => {
    if (document.visibilityState === 'visible') silentRefresh();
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
  socket.on('disconnect', () => { socketConnected = false; });
  socket.on('connect_error', () => { socketConnected = false; });
  ['order:created', 'order:status-updated', 'order:payment-updated'].forEach((evt) => {
    socket.on(evt, scheduleRealtimeRefresh);
  });
}

// ===== Peran =====
// UI hanya menyesuaikan tampilan; backend tetap penentu akhir (kasir yang
// mencoba mengubah meja tetap ditolak 403). Bila sesi tak terjangkau,
// halaman memakai mode lihat-saja yang aman.
async function resolveCanManage() {
  if (!window.MizuAuth || !window.MizuAuth.ready) return false;
  try {
    const user = await window.MizuAuth.ready;
    return Boolean(user && user.role === 'admin');
  } catch (err) {
    return false;
  }
}

function applyRoleUi() {
  const addBtn = document.getElementById('btn-add');
  if (addBtn) addBtn.hidden = !state.canManage;
  const note = document.getElementById('readonly-note');
  if (note) note.hidden = state.canManage;
}

// ===== Init =====
document.addEventListener('DOMContentLoaded', async () => {
  await MizuSite.ready;
  tickClock();
  clockTimer = setInterval(tickClock, 1000);
  initRealtime();
  renderSkeleton();

  const input = document.getElementById('search-input');
  input.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.search = input.value.trim();
      renderGrid();
    }, 250);
  });

  document.getElementById('status-filter').addEventListener('change', (e) => {
    state.status = e.target.value;
    renderGrid();
  });

  document.getElementById('btn-add').addEventListener('click', () => openTableModal(null));
  const refreshBtn = document.getElementById('btn-refresh');
  refreshBtn.addEventListener('click', () => {
    refreshBtn.classList.add('spin');
    load().finally(() => refreshBtn.classList.remove('spin'));
  });

  // Modal detail
  const detailModal = document.getElementById('detail-modal');
  detailModal.addEventListener('click', (e) => { if (e.target === detailModal) closeDetail(); });
  detailModal.addEventListener('close', () => { state.detailId = null; });

  // Modal tambah/edit
  const tableModal = document.getElementById('table-modal');
  document.getElementById('table-cancel').addEventListener('click', closeTableModal);
  document.getElementById('table-form').addEventListener('submit', submitTableForm);
  tableModal.addEventListener('click', (e) => { if (e.target === tableModal) closeTableModal(); });

  // Modal hapus
  const deleteModal = document.getElementById('delete-modal');
  document.getElementById('delete-close').addEventListener('click', closeDeleteModal);
  document.getElementById('delete-confirm').addEventListener('click', confirmDelete);
  deleteModal.addEventListener('click', (e) => { if (e.target === deleteModal) closeDeleteModal(); });

  // Modal tindakan khusus (§4)
  const forceModal = document.getElementById('force-modal');
  document.getElementById('force-close').addEventListener('click', closeForce);
  document.getElementById('force-confirm').addEventListener('click', confirmForce);
  forceModal.addEventListener('click', (e) => { if (e.target === forceModal) closeForce(); });

  // Polling fallback — hanya saat socket tidak terhubung dan tab aktif (§35).
  pollTimer = setInterval(() => {
    if (!socketConnected && document.visibilityState === 'visible') silentRefresh();
  }, POLL_INTERVAL);

  resolveCanManage().then((canManage) => {
    state.canManage = canManage;
    applyRoleUi();
    load();
  });
});
