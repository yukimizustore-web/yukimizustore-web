// Riwayat Pesanan (kasir) — V8 P1 (§6–§10).
// Hanya order completed/cancelled. Filter waktu/status/tipe/pembayaran +
// pencarian (debounce) SEMUA dijalankan server-side dengan paginasi, jadi
// seluruh database tidak pernah dikirim ke browser sekaligus (§9/§35).
// Export CSV mengikuti filter yang sedang aktif (§10) — diambil per-halaman
// secara terbatas, bukan dump seluruh tabel. Detail (§8) menampilkan alasan
// pembatalan HANYA bila database memang memilikinya (tidak dikarang).
// Semua nilai server dirender via textContent. Tanpa alert().

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const MONTHS_FULL = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const DAYS_FULL = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const PAGE_SIZE = 12;
const EXPORT_PAGE_SIZE = 200;
const EXPORT_MAX_PAGES = 50; // pagar pengaman: maks 10.000 baris per export

const rupiah = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 });

const STATUS_LABEL = { completed: 'Completed', cancelled: 'Cancelled' };
const ORDER_TYPE_LABEL = { dine_in: 'Dine In', takeaway: 'Take Away', delivery: 'Delivery' };
const PAYMENT_METHOD_LABEL = { cash: 'Bayar di Kasir', qris: 'QRIS' };
const PAYMENT_STATUS_LABEL = { unpaid: 'Belum Dibayar', pending: 'Menunggu', paid: 'Sudah Dibayar', failed: 'Gagal' };

const state = {
  rows: [],
  pagination: { total: 0, page: 1, page_size: PAGE_SIZE, total_pages: 1 },
  search: '',
  time: 'all',
  status: 'all',
  type: 'all',
  payment: 'all',
  from: '',
  to: '',
  page: 1,
  loading: true,
};

let searchTimer = null;
let clockTimer = null;

// ===== Helpers DOM =====
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function showToast(message, type) {
  let toast = document.getElementById('pos-toast');
  if (!toast) { toast = el('div'); toast.id = 'pos-toast'; document.body.appendChild(toast); }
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
  if (time) time.textContent = `${String(now.getUTCHours()).padStart(2, '0')}:${String(now.getUTCMinutes()).padStart(2, '0')}:${String(now.getUTCSeconds()).padStart(2, '0')}`;
  if (date) date.textContent = `${DAYS_FULL[now.getUTCDay()]}, ${now.getUTCDate()} ${MONTHS_FULL[now.getUTCMonth()]} ${now.getUTCFullYear()}`;
}

// Tanggal WIB (wall-clock) sebagai YYYY-MM-DD tanpa menggeser zona waktu.
function wibNow() { return new Date(Date.now() + 7 * 60 * 60 * 1000); }
function ymd(d) { return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`; }
function daysAgo(n) { const d = wibNow(); d.setUTCDate(d.getUTCDate() - n); return ymd(d); }

function fmtDateTime(s) {
  if (!s) return '—';
  const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
  if (!m) return String(s);
  return `${m[3]} ${MONTHS_SHORT[Number(m[2]) - 1]} ${m[1]}, ${m[4]}.${m[5]}`;
}

// ===== Filter → query param server =====
function buildFilters() {
  const f = { page: state.page, page_size: PAGE_SIZE };
  if (state.status !== 'all') f.status = state.status;
  if (state.type !== 'all') f.order_type = state.type;
  if (state.payment !== 'all') f.payment_status = state.payment;
  if (state.search) f.search = state.search;

  const today = ymd(wibNow());
  if (state.time === 'today') { f.from = today; f.to = today; }
  else if (state.time === 'yesterday') { const y = daysAgo(1); f.from = y; f.to = y; }
  else if (state.time === '7d') { f.from = daysAgo(6); f.to = today; }
  else if (state.time === '30d') { f.from = daysAgo(29); f.to = today; }
  else if (state.time === 'custom') { if (state.from) f.from = state.from; if (state.to) f.to = state.to; }
  return f;
}

// ===== Render tabel =====
function renderSkeleton() {
  const host = document.getElementById('history-list');
  host.innerHTML = '';
  const table = el('table', 'order-table');
  const tbody = el('tbody');
  for (let i = 0; i < 6; i++) {
    const tr = el('tr', 'sk-row');
    for (let c = 0; c < 8; c++) { const td = el('td'); td.appendChild(el('div', 'sk')); tr.appendChild(td); }
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  host.appendChild(table);
}

function renderEmpty() {
  const host = document.getElementById('history-list');
  host.innerHTML = '';
  const box = el('div', 'pos-state');
  box.appendChild(el('h3', null, MizuSite.text('staff.riwayatPos.belumAdaData', 'Belum ada data')));
  box.appendChild(el('p', null, MizuSite.text('staff.riwayatPos.tidakAdaPesananSelesai', 'Tidak ada pesanan selesai/batal yang cocok dengan filter ini.')));
  host.appendChild(box);
}

function renderError() {
  const host = document.getElementById('history-list');
  host.innerHTML = '';
  const box = el('div', 'pos-state');
  box.appendChild(el('h3', null, MizuSite.text('staff.riwayatPos.dataBelumDapatDimuat', 'Data belum dapat dimuat')));
  box.appendChild(el('p', null, MizuSite.text('staff.riwayatPos.periksaKoneksiLaluCoba', 'Periksa koneksi lalu coba lagi.')));
  const btn = el('button', 'btn-pos btn-pos-primary', MizuSite.text('staff.riwayatPos.cobaLagi', 'Coba Lagi'));
  btn.type = 'button';
  btn.addEventListener('click', () => load());
  box.appendChild(btn);
  host.appendChild(box);
}

function historyRow(o) {
  const tr = el('tr');
  tr.className = 's-' + o.status;

  const tdCode = el('td', 'col-code');
  tdCode.setAttribute('data-label', 'Kode');
  tdCode.appendChild(el('div', 'oc-code', '#' + o.order_code));
  tr.appendChild(tdCode);

  const tdCust = el('td', 'col-customer');
  tdCust.setAttribute('data-label', 'Customer');
  tdCust.appendChild(el('div', 'oc-customer', o.customer_name || '—'));
  const sub = o.customer_phone || (o.order_type === 'dine_in' && o.table_number ? 'Meja ' + o.table_number : '');
  if (sub) tdCust.appendChild(el('div', 'oc-phone', sub));
  tr.appendChild(tdCust);

  const tdType = el('td', 'col-type');
  tdType.setAttribute('data-label', 'Tipe');
  const typeWrap = el('span', 'oc-type');
  typeWrap.appendChild(el('span', null, ORDER_TYPE_LABEL[o.order_type] || o.order_type));
  if (o.order_type === 'dine_in' && o.table_number) typeWrap.appendChild(el('span', 'tbl', MizuSite.text('staff.riwayatPos.meja', 'Meja') + " " + o.table_number));
  tdType.appendChild(typeWrap);
  tr.appendChild(tdType);

  const tdItems = el('td', 'col-items');
  tdItems.setAttribute('data-label', 'Items');
  tdItems.appendChild(el('span', 'oc-items', `${o.item_count || 0} item`));
  tr.appendChild(tdItems);

  const tdTotal = el('td', 'col-total');
  tdTotal.setAttribute('data-label', 'Total');
  tdTotal.appendChild(el('span', 'oc-total-val', rupiah.format(Number(o.total) || 0)));
  tr.appendChild(tdTotal);

  const tdPay = el('td', 'col-pay');
  tdPay.setAttribute('data-label', 'Pembayaran');
  tdPay.appendChild(el('div', 'oc-pay', PAYMENT_METHOD_LABEL[o.payment_method] || o.payment_method || '—'));
  tdPay.appendChild(el('div', 'oc-paysub', PAYMENT_STATUS_LABEL[o.payment_status] || o.payment_status || '—'));
  tr.appendChild(tdPay);

  const tdStatus = el('td', 'col-status');
  tdStatus.setAttribute('data-label', 'Status');
  const badge = el('span', 'badge badge-' + o.status);
  badge.appendChild(el('span', 'bdot'));
  badge.appendChild(el('span', null, STATUS_LABEL[o.status] || o.status));
  tdStatus.appendChild(badge);
  tr.appendChild(tdStatus);

  const tdTime = el('td', 'col-time');
  tdTime.setAttribute('data-label', 'Dibuat');
  tdTime.appendChild(el('span', 'oc-time', fmtDateTime(o.created_at)));
  tr.appendChild(tdTime);

  const tdAction = el('td', 'col-action');
  tdAction.setAttribute('data-label', 'Aksi');
  const act = el('div', 'act-row');
  const view = el('button', 'btn-pos', MizuSite.text('staff.riwayatPos.lihat', 'Lihat'));
  view.type = 'button';
  view.addEventListener('click', () => openDetail(o.id));
  act.appendChild(view);
  tdAction.appendChild(act);
  tr.appendChild(tdAction);

  return tr;
}

function renderTable() {
  const host = document.getElementById('history-list');
  host.innerHTML = '';
  const table = el('table', 'order-table');
  const thead = document.createElement('thead');
  thead.innerHTML =
    '<tr>' +
    '<th class="col-code">' + MizuSite.text('staff.riwayatPos.kode', 'Kode') + '</th>' +
    '<th class="col-cust">' + MizuSite.text('staff.riwayatPos.customer', 'Customer') + '</th>' +
    '<th class="col-type">' + MizuSite.text('staff.riwayatPos.tipe', 'Tipe') + '</th>' +
    '<th class="col-items">' + MizuSite.text('staff.riwayatPos.items', 'Items') + '</th>' +
    '<th class="col-total">' + MizuSite.text('staff.riwayatPos.total', 'Total') + '</th>' +
    '<th class="col-pay">' + MizuSite.text('staff.riwayatPos.pembayaran', 'Pembayaran') + '</th>' +
    '<th class="col-status">' + MizuSite.text('staff.riwayatPos.status', 'Status') + '</th>' +
    '<th class="col-time">' + MizuSite.text('staff.riwayatPos.dibuat', 'Dibuat') + '</th>' +
    '<th class="col-action">' + MizuSite.text('staff.riwayatPos.aksi', 'Aksi') + '</th>' +
    '</tr>';
  table.appendChild(thead);
  const tbody = el('tbody');
  state.rows.forEach((o) => tbody.appendChild(historyRow(o)));
  table.appendChild(tbody);
  host.appendChild(table);
}

function renderPager() {
  const pager = document.getElementById('pager');
  pager.innerHTML = '';
  const { total, page, total_pages } = state.pagination;
  document.getElementById('ws-count').textContent = total;

  const info = el('span', 'pager-info', total
    ? `Halaman ${page} dari ${total_pages} • ${total} order`
    : 'Tidak ada order');

  if (total_pages <= 1) { pager.appendChild(info); return; }

  const prev = el('button', 'btn-pos', '‹');
  prev.type = 'button';
  prev.disabled = page <= 1;
  prev.addEventListener('click', () => { if (state.page > 1) { state.page--; load(); } });

  const next = el('button', 'btn-pos', '›');
  next.type = 'button';
  next.disabled = page >= total_pages;
  next.addEventListener('click', () => { if (state.page < total_pages) { state.page++; load(); } });

  pager.appendChild(prev);
  pager.appendChild(info);
  pager.appendChild(next);
}

function render() {
  if (state.loading) { renderSkeleton(); document.getElementById('pager').innerHTML = ''; return; }
  if (!state.rows.length) { renderEmpty(); renderPager(); return; }
  renderTable();
  renderPager();
}

// ===== Muat data (server-side) =====
async function load() {
  state.loading = true;
  render();
  try {
    const res = await api.getHistory(buildFilters());
    state.rows = res.orders || [];
    state.pagination = res.pagination || { total: 0, page: 1, page_size: PAGE_SIZE, total_pages: 1 };
    state.page = state.pagination.page || state.page;
    setConn(true);
    state.loading = false;
    render();
  } catch (err) {
    state.loading = false;
    setConn(false);
    renderError();
  }
}

// ===== Detail (§8) =====
function kvRow(k, v) {
  const row = el('div', 'kv');
  row.appendChild(el('span', 'k', k));
  row.appendChild(el('span', 'v', v));
  return row;
}

function closeDetail() {
  const modal = document.getElementById('detail-modal');
  if (modal.open) modal.close();
}

async function openDetail(id) {
  const modal = document.getElementById('detail-modal');
  const body = document.getElementById('detail-body');
  const openOrderBtn = document.getElementById('detail-open-order');
  openOrderBtn.hidden = true;
  body.innerHTML = '';
  body.appendChild(el('p', 'detail-loading', MizuSite.text('staff.riwayatPos.memuatDetail', 'Memuat detail…')));
  if (!modal.open) modal.showModal();

  let o;
  try {
    o = await api.getOrder(id);
    setConn(true);
  } catch (err) {
    setConn(false);
    body.innerHTML = '';
    body.appendChild(el('p', 'detail-error', err.message || 'Gagal memuat detail pesanan.'));
    return;
  }

  document.getElementById('detail-title').textContent = MizuSite.text('staff.riwayatPos.pesanan2', 'Pesanan #') + o.order_code;
  body.innerHTML = '';

  const head = el('div', 'hist-head');
  const badge = el('span', 'badge badge-' + o.status);
  badge.appendChild(el('span', 'bdot'));
  badge.appendChild(document.createTextNode(STATUS_LABEL[o.status] || o.status));
  head.appendChild(el('span', 'hist-code', '#' + o.order_code));
  head.appendChild(badge);
  body.appendChild(head);

  const list = el('div', 'hist-kv');
  list.appendChild(kvRow('Customer', o.customer_name || '—'));
  list.appendChild(kvRow('Telepon', o.customer_phone || '—'));
  list.appendChild(kvRow('Tipe', ORDER_TYPE_LABEL[o.order_type] || o.order_type));
  if (o.order_type === 'dine_in') list.appendChild(kvRow('Meja', o.table_number || '—'));
  list.appendChild(kvRow('Pembayaran', `${PAYMENT_METHOD_LABEL[o.payment_method] || o.payment_method || '—'} • ${PAYMENT_STATUS_LABEL[o.payment_status] || o.payment_status || '—'}`));
  list.appendChild(kvRow('Dibuat', fmtDateTime(o.created_at)));
  list.appendChild(kvRow('Terakhir Diperbarui', fmtDateTime(o.updated_at)));
  body.appendChild(list);

  if (o.customer_note) {
    const note = el('div', 'note-box', o.customer_note);
    body.appendChild(note);
  }

  // Items
  const items = Array.isArray(o.items) ? o.items : [];
  if (items.length) {
    const tbl = el('table', 'items-table');
    const thead = document.createElement('thead');
    thead.innerHTML = '<tr><th>' + MizuSite.text('staff.riwayatPos.item', 'Item') + '</th><th class="r">Qty</th><th class="r">' + MizuSite.text('staff.riwayatPos.subtotal', 'Subtotal') + '</th></tr>';
    tbl.appendChild(thead);
    const tbody = el('tbody');
    items.forEach((it) => {
      const tr = el('tr');
      tr.appendChild(el('td', 'it-name', it.product_name || '—'));
      tr.appendChild(el('td', 'it-qty r', `×${it.quantity}`));
      tr.appendChild(el('td', 'it-sum r', rupiah.format(Number(it.subtotal) || 0)));
      tbody.appendChild(tr);
    });
    tbl.appendChild(tbody);
    body.appendChild(tbl);
  }

  // Totals
  const totals = el('div', 'totals');
  const t1 = el('div', 'trow'); t1.appendChild(el('span', null, MizuSite.text('staff.riwayatPos.subtotal', 'Subtotal'))); t1.appendChild(el('span', 'tv', rupiah.format(Number(o.subtotal) || 0))); totals.appendChild(t1);
  const t2 = el('div', 'trow'); t2.appendChild(el('span', null, MizuSite.text('staff.riwayatPos.serviceFee', 'Service Fee'))); t2.appendChild(el('span', 'tv', rupiah.format(Number(o.service_fee) || 0))); totals.appendChild(t2);
  const t3 = el('div', 'trow grand'); t3.appendChild(el('span', null, MizuSite.text('staff.riwayatPos.total', 'Total'))); t3.appendChild(el('span', 'tv', rupiah.format(Number(o.total) || 0))); totals.appendChild(t3);
  body.appendChild(totals);

  // Alasan pembatalan — HANYA bila database memilikinya (§8). Tidak dikarang.
  if (o.status === 'cancelled' && o.cancel_reason && String(o.cancel_reason).trim()) {
    const box = el('div', 'cancel-box');
    const ic = el('div', 'cb-ic');
    ic.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"></path><path d="M12 9v4"></path><path d="M12 17h.01"></path></svg>';
    box.appendChild(ic);
    box.appendChild(el('h3', null, MizuSite.text('staff.riwayatPos.alasanPembatalan', 'Alasan Pembatalan')));
    box.appendChild(el('p', null, String(o.cancel_reason)));
    body.appendChild(box);
  }

  openOrderBtn.href = 'order-detail.html?id=' + o.id;
  openOrderBtn.hidden = false;
}

// ===== Export CSV (§10) — mengikuti filter aktif =====
function csvCell(v) {
  if (v == null) return '';
  const s = String(v);
  return /[",\n\r;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function toCSV(rows) {
  const head = ['Kode Order', 'Dibuat', 'Status', 'Customer', 'Telepon', 'Tipe', 'Meja', 'Jumlah Item', 'Subtotal', 'Service Fee', 'Total', 'Metode Pembayaran', 'Status Pembayaran'];
  const lines = [head.join(',')];
  rows.forEach((o) => {
    lines.push([
      o.order_code, o.created_at, STATUS_LABEL[o.status] || o.status,
      o.customer_name || '', o.customer_phone || '',
      ORDER_TYPE_LABEL[o.order_type] || o.order_type, o.table_number || '',
      o.item_count || 0, o.subtotal, o.service_fee, o.total,
      PAYMENT_METHOD_LABEL[o.payment_method] || o.payment_method || '',
      PAYMENT_STATUS_LABEL[o.payment_status] || o.payment_status || '',
    ].map(csvCell).join(','));
  });
  return '\uFEFF' + lines.join('\r\n'); // BOM agar Excel membaca UTF-8
}

function downloadCSV(csv, filename) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function exportCSV() {
  const btn = document.getElementById('btn-export');
  btn.disabled = true;
  const originalText = btn.textContent;
  btn.textContent = MizuSite.text('staff.riwayatPos.menyiapkan', 'Menyiapkan…');
  try {
    const base = buildFilters();
    delete base.page;
    delete base.page_size;
    let page = 1;
    let guard = 0;
    let all = [];
    while (guard++ < EXPORT_MAX_PAGES) {
      const res = await api.getHistory({ ...base, page, page_size: EXPORT_PAGE_SIZE });
      all = all.concat(res.orders || []);
      const tp = (res.pagination && res.pagination.total_pages) || 1;
      if (page >= tp) break;
      page++;
    }
    setConn(true);
    if (!all.length) { showToast('Tidak ada data untuk diekspor pada filter ini.', 'error'); return; }
    downloadCSV(toCSV(all), `riwayat-mizu-${ymd(wibNow())}.csv`);
    showToast(`${all.length} baris diekspor (sesuai filter aktif).`, 'success');
  } catch (err) {
    setConn(false);
    showToast(err.message || 'Gagal mengekspor data.', 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = originalText;
  }
}

// ===== Init =====
document.addEventListener('DOMContentLoaded', async () => {
  await MizuSite.ready;
  tickClock();
  clockTimer = setInterval(tickClock, 1000);
  load();

  const input = document.getElementById('search-input');
  input.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { state.search = input.value.trim(); state.page = 1; load(); }, 300);
  });

  const dateRange = document.getElementById('date-range');
  document.getElementById('time-filter').addEventListener('change', (e) => {
    state.time = e.target.value;
    state.page = 1;
    dateRange.hidden = state.time !== 'custom';
    if (state.time !== 'custom') { state.from = ''; state.to = ''; }
    load();
  });

  document.getElementById('status-filter').addEventListener('change', (e) => { state.status = e.target.value; state.page = 1; load(); });
  document.getElementById('type-filter').addEventListener('change', (e) => { state.type = e.target.value; state.page = 1; load(); });
  document.getElementById('payment-filter').addEventListener('change', (e) => { state.payment = e.target.value; state.page = 1; load(); });

  document.getElementById('date-apply').addEventListener('click', () => {
    state.from = document.getElementById('date-from').value || '';
    state.to = document.getElementById('date-to').value || '';
    if (state.from && state.to && state.from > state.to) {
      showToast('Tanggal awal tidak boleh setelah tanggal akhir.', 'error');
      return;
    }
    state.page = 1;
    load();
  });
  document.getElementById('date-clear').addEventListener('click', () => {
    document.getElementById('date-from').value = '';
    document.getElementById('date-to').value = '';
    state.from = ''; state.to = ''; state.page = 1;
    load();
  });

  document.getElementById('btn-export').addEventListener('click', exportCSV);
  document.getElementById('btn-print').addEventListener('click', () => window.print());
  const refreshBtn = document.getElementById('btn-refresh');
  refreshBtn.addEventListener('click', () => { refreshBtn.classList.add('spin'); load().finally(() => refreshBtn.classList.remove('spin')); });

  const detailModal = document.getElementById('detail-modal');
  document.getElementById('detail-close').addEventListener('click', closeDetail);
  detailModal.addEventListener('click', (e) => { if (e.target === detailModal) closeDetail(); });
});
