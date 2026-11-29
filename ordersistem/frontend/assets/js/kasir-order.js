// Detail pesanan untuk Kasir / POS (V6 — Redesign, V8 Print Receipt).
// Order Management Workspace: header, timeline status, panel customer/item/total,
// panel pembayaran (terpisah dari status), dan kontrol status (select + Update).
// Ambil order dari GET /api/orders/:id (?id=). Ubah status lewat PATCH
// /api/orders/:id/status (mengikuti alur transisi backend), ubah pembayaran lewat
// PATCH /api/orders/:id/payment, dan batalkan lewat modal konfirmasi.
// Backend tidak diubah. Semua nilai server dirender via textContent (aman XSS).
// V8: Cetak Struk (§21–22) — buildReceiptHtml + window.print().

const STATUS_LABEL = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  preparing: 'Preparing',
  ready: 'Ready',
  served: 'Served',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

const PAYMENT_LABEL = {
  unpaid: 'Belum Dibayar',
  pending: 'Menunggu Pembayaran',
  paid: 'Sudah Dibayar',
  failed: 'Pembayaran Gagal',
};

const PAYMENT_METHOD_LABEL = {
  cash: 'Tunai',
  cashier: 'Bayar di Kasir',
  qris: 'QRIS',
  debit: 'Debit',
  credit: 'Kredit',
};

// Nama merek di kepala struk — dari /api/site, bukan teks tetap di kode.
function receiptBrand() {
  const name = (window.MizuSite && window.MizuSite.name()) || 'Mizu Café';
  return name.toUpperCase();
}

// Label status transaksi QRIS (tabel payments) untuk tampilan kasir.
const QRIS_TX_LABEL = {
  pending: 'Menunggu',
  paid: 'Dibayar',
  failed: 'Gagal',
  expired: 'Kedaluwarsa',
};

const ORDER_TYPE_LABEL = {
  dine_in: 'Dine In',
  takeaway: 'Take Away',
  delivery: 'Delivery',
};

// Transisi maju yang ditawarkan di halaman KASIR (subset ALLOWED_TRANSITIONS backend).
// confirmed→preparing→ready adalah tugas Kitchen Display (KDS), BUKAN kasir, jadi
// sengaja tidak ditawarkan di sini. Kasir hanya: pending→confirmed & ready/served→completed.
// 'served' (diantar pramusaji) tidak bisa ditandai dari kasir — itu tugas pramusaji.
// Pembatalan ditangani tombol khusus (CANCELABLE), bukan lewat select.
const FORWARD = {
  pending: ['confirmed'],
  confirmed: [],
  preparing: [],
  ready: ['completed'],
  served: ['completed'],
  completed: [],
  cancelled: [],
};

// Label tombol aksi langsung untuk satu-satunya transisi maju tiap status.
// Siap → "Selesaikan Pesanan" (kasir yang menuntaskan ready → completed, spec §bug-fix).
const ACTION_LABEL = {
  confirmed: 'Terima Pesanan',
  preparing: 'Mulai Siapkan',
  ready: 'Tandai Siap',
  completed: 'Selesaikan Pesanan',
};

// Langkah timeline (urutan normal). 'served' hanya muncul untuk dine-in yang
// diantar pramusaji; statusnya tetap satu-satunya sumber, tidak dikarang UI.
const STEPS = ['pending', 'confirmed', 'preparing', 'ready', 'served', 'completed'];

// Pembatalan hanya boleh dari pending / confirmed.
const CANCELABLE = ['pending', 'confirmed'];

// Struk boleh dicetak sejak pesanan diterima kasir sampai selesai.
const CETAK_TERSEDIA = ['confirmed', 'preparing', 'ready', 'served', 'completed'];

const MONTHS_FULL = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const DAYS_FULL = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const METHOD_ICON = { cash: 'banknote', cashier: 'banknote', qris: 'qr', debit: 'card', credit: 'card' };

const ICONS = {
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  check: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="m9 11 3 3L22 4"/>',
  ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  banknote: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01"/><path d="M18 12h.01"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3z"/><path d="M20 14v6"/><path d="M14 20h3"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
};

const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  minimumFractionDigits: 0,
});

let currentOrder = null;
let clockTimer = null;
let socket = null;
let socketConnected = false;

// ===== Waktu WIB (timestamp backend sudah wall-clock WIB) =====
function parseWib(str) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(str || '');
  if (!m) return null;
  return { year: +m[1], month: +m[2], day: +m[3], hour: +m[4], min: +m[5] };
}

function formatTime(str) {
  const t = parseWib(str);
  if (!t) return '-';
  return `${String(t.hour).padStart(2, '0')}:${String(t.min).padStart(2, '0')}`;
}

function formatDateLong(str) {
  const t = parseWib(str);
  if (!t) return '-';
  return `${t.day} ${MONTHS_FULL[t.month - 1]} ${t.year}`;
}

// ===== Helper DOM =====
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

// Escape untuk nilai yang disisipkan ke innerHTML (struk cetak).
// product_name / table_number berasal dari input staff — wajib di-escape (anti XSS).
function esc(str) {
  return String(str == null ? '' : str).replace(/[&<>"']/g, (m) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]
  ));
}

function svgMarkup(name) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
}

function iconEl(name) {
  const s = document.createElement('span');
  s.innerHTML = svgMarkup(name);
  return s.firstChild;
}

function kv(k, v, extraClass) {
  const row = el('div', 'kv' + (extraClass ? ' ' + extraClass : ''));
  row.appendChild(el('span', 'k', k));
  row.appendChild(el('span', 'v' + (extraClass === 'mono' ? ' mono' : ''), v));
  return row;
}

function panelHead(text, right) {
  const h = el('div', 'panel-head');
  h.appendChild(el('span', null, text));
  if (right) h.appendChild(right);
  return h;
}

function statusBadge(status) {
  const b = el('span', 'badge badge-' + status);
  b.appendChild(el('span', 'bdot'));
  b.appendChild(el('span', null, STATUS_LABEL[status] || status));
  return b;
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

function tickClock() {
  const now = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const time = document.getElementById('clock-time');
  const date = document.getElementById('clock-date');
  if (time) time.textContent = `${String(now.getUTCHours()).padStart(2, '0')}:${String(now.getUTCMinutes()).padStart(2, '0')}:${String(now.getUTCSeconds()).padStart(2, '0')}`;
  if (date) date.textContent = `${DAYS_FULL[now.getUTCDay()]}, ${now.getUTCDate()} ${MONTHS_FULL[now.getUTCMonth()]} ${now.getUTCFullYear()}`;
}

// ===== Panel builder =====
function headerBlock(order) {
  const head = el('div', 'detail-head');
  const top = el('div', 'dh-top');
  const left = el('div');
  left.appendChild(el('div', 'dh-code', '#' + order.order_code));

  const meta = el('div', 'dh-meta');
  meta.appendChild(el('span', null, ORDER_TYPE_LABEL[order.order_type] || order.order_type));
  if (order.order_type === 'dine_in' && order.table_number) {
    meta.appendChild(el('span', 'sep'));
    meta.appendChild(el('span', null, MizuSite.text('staff.detailPesanan.meja', 'Meja') + " " + order.table_number));
  }
  meta.appendChild(el('span', 'sep'));
  meta.appendChild(el('span', null, `${formatDateLong(order.created_at)} · ${formatTime(order.created_at)}`));
  meta.appendChild(el('span', 'sep'));
  meta.appendChild(el('span', null, `${(order.items || []).length} item`));
  left.appendChild(meta);

  top.appendChild(left);
  top.appendChild(statusBadge(order.status));
  head.appendChild(top);
  return head;
}

function customerPanel(order) {
  const panel = el('section', 'panel');
  panel.appendChild(panelHead('Customer'));
  const body = el('div', 'panel-body');
  body.appendChild(kv('Nama', order.customer_name));
  body.appendChild(kv('No. WhatsApp', order.customer_phone || '-', 'mono'));
  body.appendChild(el('div', 'stat-label', MizuSite.text('staff.detailPesanan.catatanPelanggan', 'Catatan Pelanggan')));
  const note = el('div', 'note-box' + (order.customer_note ? '' : ' empty'), order.customer_note || 'Tidak ada catatan');
  body.appendChild(note);
  panel.appendChild(body);
  return panel;
}

function itemsPanel(order) {
  const panel = el('section', 'panel');
  panel.appendChild(panelHead('Item Pesanan', el('span', null, `${(order.items || []).length} item`)));

  const body = el('div', 'panel-body flush');
  const table = el('table', 'items-table');
  const thead = document.createElement('thead');
  thead.innerHTML = '<tr><th>' + MizuSite.text('staff.detailPesanan.item', 'Item') + '</th><th class="r">Qty</th><th class="r">' + MizuSite.text('staff.detailPesanan.jumlah', 'Jumlah') + '</th></tr>';
  table.appendChild(thead);
  const tbody = el('tbody');
  for (const item of order.items || []) {
    const tr = el('tr');
    const tdName = el('td');
    tdName.appendChild(el('div', 'it-name', item.product_name));
    tdName.appendChild(el('div', 'it-qty', `${rupiah.format(item.unit_price)} / item`));
    tr.appendChild(tdName);
    tr.appendChild(el('td', 'r it-qty', `×${item.quantity}`));
    tr.appendChild(el('td', 'r it-sum', rupiah.format(item.subtotal)));
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  body.appendChild(table);
  panel.appendChild(body);

  const totals = el('div', 'totals');
  const sub = el('div', 'trow'); sub.appendChild(el('span', null, MizuSite.text('staff.detailPesanan.subtotal', 'Subtotal'))); sub.appendChild(el('span', 'tv', rupiah.format(order.subtotal)));
  const svc = el('div', 'trow'); svc.appendChild(el('span', null, MizuSite.text('staff.detailPesanan.biayaLayanan', 'Biaya layanan'))); svc.appendChild(el('span', 'tv', rupiah.format(order.service_fee)));
  const grand = el('div', 'trow grand'); grand.appendChild(el('span', null, MizuSite.text('staff.detailPesanan.total', 'Total'))); grand.appendChild(el('span', 'tv', rupiah.format(order.total)));
  totals.appendChild(sub); totals.appendChild(svc); totals.appendChild(grand);
  panel.appendChild(totals);
  return panel;
}

function timelinePanel(order) {
  const panel = el('section', 'panel');
  panel.appendChild(panelHead('Progress Pesanan'));

  if (order.status === 'cancelled') {
    const cb = el('div', 'cancel-box');
    const ic = el('div', 'cb-ic');
    ic.appendChild(iconEl('ban'));
    cb.appendChild(ic);
    cb.appendChild(el('h3', null, MizuSite.text('staff.detailPesanan.orderDibatalkan', 'Order Dibatalkan')));
    cb.appendChild(el('p', null, MizuSite.text('staff.detailPesanan.pesananIniTelahDibatalkan', 'Pesanan ini telah dibatalkan.')));
    if (order.updated_at) cb.appendChild(el('p', 'tl-time', `Dibatalkan ${formatTime(order.updated_at)} · ${formatDateLong(order.updated_at)}`));
    panel.appendChild(cb);
    return panel;
  }

  const tl = el('div', 'timeline');
  const currentIdx = STEPS.indexOf(order.status);
  STEPS.forEach((key, idx) => {
    // Langkah 'served' hanya dianggap terjadi bila server punya served_at —
    // pesanan take away/delivery yang langsung ready → completed tidak boleh
    // menampilkan langkah antar sebagai selesai.
    const terlewat = key === 'served' && !order.served_at;
    const cls = terlewat ? '' : idx < currentIdx ? ' done' : idx === currentIdx ? ' current' : '';
    const step = el('div', 'tl-step' + cls);
    const rail = el('div', 'tl-rail');
    rail.appendChild(el('span', 'tl-dot'));
    if (idx < STEPS.length - 1) rail.appendChild(el('span', 'tl-line'));
    step.appendChild(rail);
    const bodyEl = el('div', 'tl-body');
    bodyEl.appendChild(el('div', 'tl-name', STATUS_LABEL[key]));
    let timeText = '';
    if (key === 'pending') timeText = formatTime(order.created_at);
    else if (key === 'served' && order.served_at) {
      timeText = 'Diantar ' + formatTime(order.served_at) + (order.served_by ? ' · ' + order.served_by : '');
    } else if (idx === currentIdx && order.updated_at) timeText = `Diperbarui ${formatTime(order.updated_at)}`;
    if (timeText) bodyEl.appendChild(el('div', 'tl-time', timeText));
    step.appendChild(bodyEl);
    tl.appendChild(step);
  });
  panel.appendChild(tl);
  return panel;
}

function statusPanel(order) {
  const panel = el('section', 'panel');
  panel.appendChild(panelHead('Status Pesanan'));
  const control = el('div', 'status-control');

  const current = el('div', 'sc-current');
  current.appendChild(el('span', null, MizuSite.text('staff.detailPesanan.statusSaatIni', 'Status saat ini')));
  current.appendChild(statusBadge(order.status));
  control.appendChild(current);

  // Pesanan dine-in yang sudah sampai ke meja: kasir perlu tahu bahwa tahap
  // akhir sudah bisa ditutup, biasanya setelah uang tunai diterima. Waktu &
  // nama pengantar berasal dari kolom served_at/served_by yang diisi server.
  if (order.status === 'served' && order.served_at) {
    const arrived = el('div', 'arrived-note');
    arrived.appendChild(el('div', 'an-title', MizuSite.text('staff.detailPesanan.pesananSudahSampaiKe', 'Pesanan sudah sampai ke meja')));
    arrived.appendChild(
      el(
        'div',
        'an-meta',
        `Diantar ${formatTime(order.served_at)} · ${formatDateLong(order.served_at)}` +
          (order.served_by ? ' · ' + order.served_by : '')
      )
    );
    arrived.appendChild(
      el(
        'div',
        'an-hint',
        order.payment_status === 'paid'
          ? 'Pembayaran sudah lunas — tekan Selesaikan Pesanan untuk menutup status akhir.'
          : 'Selesaikan Pesanan setelah pembayaran diterima.'
      )
    );
    control.appendChild(arrived);
  }

  const forward = FORWARD[order.status] || [];
  const cancelable = CANCELABLE.includes(order.status);
  if (forward.length || cancelable) {
    const actions = el('div', 'sc-actions');

    if (forward.length === 1) {
      // Tepat satu transisi maju milik kasir → tombol aksi langsung berlabel jelas
      // (mis. ready → "Selesaikan Pesanan"), bukan dropdown ambigu.
      const target = forward[0];
      const advance = el(
        'button',
        'btn-pos btn-pos-primary',
        ACTION_LABEL[target] || 'Update ke ' + STATUS_LABEL[target]
      );
      advance.type = 'button';
      advance.addEventListener('click', () => advanceStatusHandler(advance, order.id, target));
      actions.appendChild(advance);
    } else if (forward.length > 1) {
      // Lebih dari satu opsi (tidak terjadi pada alur kasir saat ini) → select generik.
      const row = el('div', 'sc-row');
      const select = el('select', 'field');
      select.setAttribute('aria-label', 'Pilih status baru');
      for (const s of forward) {
        const opt = el('option', null, STATUS_LABEL[s]);
        opt.value = s;
        select.appendChild(opt);
      }
      row.appendChild(select);
      control.appendChild(row);

      const update = el('button', 'btn-pos btn-pos-primary', MizuSite.text('staff.detailPesanan.updateStatus', 'Update Status'));
      update.type = 'button';
      update.addEventListener('click', () => updateStatusHandler(update, order.id, select));
      actions.appendChild(update);
    }

    if (cancelable) {
      const cancel = el('button', 'btn-pos btn-pos-danger', MizuSite.text('staff.detailPesanan.batalkan', 'Batalkan'));
      cancel.type = 'button';
      cancel.addEventListener('click', () => openCancelModal(order.id));
      actions.appendChild(cancel);
    }

    control.appendChild(actions);
  }

  // Cetak (§21–22 + §13.21 + revisi tagihan): satu tombol, lalu kasir memilih
  // jenis cetakan — Tagihan (belum lunas, untuk dibawa pramusaji ke meja) atau
  // Struk Selesai (bukti lunas). Jenis yang tidak jujur untuk keadaan pesanan
  // dimatikan, bukan disembunyikan, supaya kasir paham kenapa.
  if (CETAK_TERSEDIA.includes(order.status) || order.payment_status === 'paid') {
    const printWrap = el('div', 'sc-actions');
    printWrap.style.marginTop = '10px';
    const printBtn = el('button', 'btn-pos btn-pos-ghost btn-pos-block', MizuSite.text('staff.detailPesanan.cetak', 'Cetak'));
    printBtn.type = 'button';
    printBtn.addEventListener('click', () => openPrintModal(order));
    printWrap.appendChild(printBtn);
    control.appendChild(printWrap);
  }

  panel.appendChild(control);
  return panel;
}

// ===== Pilihan jenis cetakan =====
// Dua jenis yang benar-benar berbeda isinya:
//  - 'tagihan'  : belum lunas, memuat nominal yang harus dibayar di meja.
//  - 'selesai'  : bukti pembayaran lunas, memuat waktu bayar & kasir penutup.
// Keduanya memakai area cetak & isolasi print yang sama.
function openPrintModal(order) {
  const modal = document.getElementById('print-modal');
  if (!modal) return;

  const lunas = order.payment_status === 'paid';
  const btnTagihan = document.getElementById('print-bill');
  const btnStruk = document.getElementById('print-final');
  const hint = document.getElementById('print-hint');

  btnTagihan.disabled = lunas;
  btnStruk.disabled = !lunas;
  hint.textContent = lunas
    ? 'Pesanan ini sudah lunas, jadi yang relevan adalah struk selesai.'
    : 'Pesanan belum lunas. Struk selesai baru bisa dicetak setelah pembayaran ditandai lunas.';

  btnTagihan.onclick = () => {
    modal.close();
    printReceipt(order, 'tagihan');
  };
  btnStruk.onclick = () => {
    modal.close();
    printReceipt(order, 'selesai');
  };

  modal.showModal();
}

function printReceipt(order, jenis) {
  const tagihan = jenis === 'tagihan';
  let area = document.getElementById('receipt-print-area');
  if (!area) {
    area = el('div', 'receipt-print-area');
    area.id = 'receipt-print-area';
    document.body.appendChild(area);
  }

  const itemsHtml = (order.items || []).map(it => `
    <div class="receipt-item-row">
      <div class="receipt-item-name">${esc(it.product_name)} x${esc(it.quantity)}</div>
      <div class="receipt-item-price">${rupiah.format(it.subtotal)}</div>
    </div>
  `).join('');

  const tableInfo = order.order_type === 'dine_in' && order.table_number 
    ? `Dine In • Meja ${esc(order.table_number)}` 
    : esc(ORDER_TYPE_LABEL[order.order_type] || order.order_type);

  // Tanggal/waktu transaksi dari created_at asli (formatter yang sama dengan
  // header halaman). Dihilangkan bila backend tidak mengirim created_at.
  const when = order.created_at
    ? `${formatDateLong(order.created_at)} ${formatTime(order.created_at)}`
    : '';

  // Baris penutup berbeda per jenis: tagihan memuat nominal yang harus dibayar
  // dan kapan tagihan diminta; struk selesai memuat bukti lunas dari server.
  const penutup = tagihan
    ? `
      <div class="receipt-row receipt-bold">
        <span>Harus Dibayar</span>
        <span>${rupiah.format(order.total || 0)}</span>
      </div>
      <div class="receipt-divider"></div>
      <div class="receipt-row">
        <span>Status</span>
        <span>${PAYMENT_LABEL[order.payment_status] || order.payment_status}</span>
      </div>
      ${order.bill_requested_at ? `
      <div class="receipt-row">
        <span>Tagihan diminta</span>
        <span>${esc(formatTime(order.bill_requested_at))}</span>
      </div>` : ''}
      <div class="receipt-footer">Pembayaran dilayani di kasir. Terima kasih.</div>`
    : `
      <div class="receipt-row receipt-bold">
        <span>Total</span>
        <span>${rupiah.format(order.total || 0)}</span>
      </div>
      <div class="receipt-divider"></div>
      <div class="receipt-row">
        <span>Pembayaran</span>
        <span>${PAYMENT_METHOD_LABEL[order.payment_method] || order.payment_method} (${PAYMENT_LABEL[order.payment_status] || order.payment_status})</span>
      </div>
      ${order.paid_at ? `
      <div class="receipt-row">
        <span>Waktu bayar</span>
        <span>${esc(formatTime(order.paid_at))}</span>
      </div>` : ''}
      ${order.closed_by ? `
      <div class="receipt-row">
        <span>Kasir</span>
        <span>${esc(order.closed_by)}</span>
      </div>` : ''}
      <div class="receipt-footer">Terima kasih telah memesan.</div>`;

  area.innerHTML = `
    <div class="receipt-box">
      <div class="receipt-brand">${esc(receiptBrand())}</div>
      <div class="receipt-kind">${tagihan ? 'TAGIHAN — BELUM LUNAS' : 'STRUK PEMBAYARAN'}</div>
      <div class="receipt-meta">Order #${esc(order.order_code)}</div>
      ${when ? `<div class="receipt-meta">${esc(when)}</div>` : ''}
      <div class="receipt-meta">${tableInfo}</div>
      <div class="receipt-divider"></div>
      <div class="receipt-items">
        ${itemsHtml}
      </div>
      <div class="receipt-divider"></div>
      <div class="receipt-row">
        <span>${MizuSite.text('staff.detailPesanan.subtotal', 'Subtotal')}</span>
        <span>${rupiah.format(order.subtotal || 0)}</span>
      </div>
      ${order.service_fee ? `
      <div class="receipt-row">
        <span>Biaya Layanan</span>
        <span>${rupiah.format(order.service_fee)}</span>
      </div>` : ''}
      ${penutup}
    </div>
  `;

  document.body.classList.add('printing-receipt');
  window.print();
}

// Pernyataan status tagihan untuk pesanan dine-in. Tiga keadaan: belum
// diminta, diminta tapi pramusaji belum konfirmasi, dan sudah dikonfirmasi
// (cetakan tagihan diantar ke meja). Pramusaji tidak mencatat pembayaran —
// uang tunai diserahkan langsung ke kasir — jadi status lunas tetap milik kasir.
function billStatement(order) {
  const lunas = order.payment_status === 'paid';
  const diminta = !!order.bill_requested_at;
  const dikonfirmasi = !!order.bill_confirmed_at;

  const box = el('div', 'pay-bill' + (lunas ? ' is-settled' : diminta ? '' : ' is-idle'));

  if (!diminta) {
    box.appendChild(el('div', 'pb-title', MizuSite.text('staff.detailPesanan.tagihanBelumDiminta', 'Tagihan: belum diminta')));
    box.appendChild(
      el(
        'div',
        'pb-meta',
        lunas
          ? 'Pembayaran tercatat tanpa permintaan tagihan dari meja.'
          : 'Pelanggan belum menekan Minta Tagihan di halaman status pesanannya.'
      )
    );
    return box;
  }

  // Laporan pramusaji dihapus dari alur: tagihan yang sudah diantar langsung
  // disusul uang tunai ke kasir, jadi tidak ada sinyal tambahan yang perlu
  // ditampilkan di sini.
  box.appendChild(
    el('div', 'pb-title', lunas ? 'Tagihan: diminta, sudah dilunasi' : 'Tagihan: diminta')
  );
  box.appendChild(
    el(
      'div',
      'pb-meta',
      `Diminta ${formatTime(order.bill_requested_at)} · ${formatDateLong(order.bill_requested_at)}` +
        (order.bill_requested_by ? ' · oleh ' + order.bill_requested_by : '')
    )
  );
  box.appendChild(
    el(
      'div',
      'pb-meta',
      dikonfirmasi
        ? `Dikonfirmasi pramusaji ${formatTime(order.bill_confirmed_at)}` +
            (order.bill_confirmed_by ? ' · ' + order.bill_confirmed_by : '')
        : 'Belum dikonfirmasi pramusaji — cetakannya belum diambil.'
    )
  );
  return box;
}

function paymentPanel(order) {
  const panel = el('section', 'panel');
  const payBadge = el('span', 'badge pay-' + order.payment_status, PAYMENT_LABEL[order.payment_status] || order.payment_status);
  panel.appendChild(panelHead('Pembayaran', payBadge));

  const body = el('div', 'panel-body pad');
  const method = el('div', 'pay-method');
  const ic = el('div', 'pay-ic');
  ic.appendChild(iconEl(METHOD_ICON[order.payment_method] || 'banknote'));
  method.appendChild(ic);
  const info = el('div', 'pay-info');
  info.appendChild(el('div', 'pm-k', MizuSite.text('staff.detailPesanan.metodePembayaran2', 'Metode Pembayaran')));
  info.appendChild(el('div', 'pm-v', PAYMENT_METHOD_LABEL[order.payment_method] || order.payment_method));
  method.appendChild(info);
  body.appendChild(method);

  // Pernyataan tagihan meja — khusus dine-in, selalu tampil supaya kasir tidak
  // perlu menebak: entah "diminta pukul … oleh …" atau tegas "belum diminta".
  // Waktu & nama berasal dari kolom bill_requested_at/by dan bill_confirmed_at/by
  // yang diisi server dari sesi; tidak ada yang dikarang di browser.
  if (order.order_type === 'dine_in') {
    body.appendChild(billStatement(order));
  }

  if (order.payment_method === 'qris') {
    // Info transaksi QRIS (referensi, mode, status) diambil async dari backend.
    const qrisBox = el('div', 'qris-info');
    qrisBox.appendChild(el('p', 'sc-hint', MizuSite.text('staff.detailPesanan.memuatInfoTransaksiQris', 'Memuat info transaksi QRIS…')));
    body.appendChild(qrisBox);
    loadQrisInfo(qrisBox, order);
  }

  // Pelunasan. Dua aturan yang berbeda dan tidak boleh tertukar:
  //  - pesanan tunai: kasir yang mencatat, tombol "Tandai Sudah Dibayar";
  //  - pesanan online: lunas hanya dari Midtrans. Tidak ada tombol pelunasan
  //    di sini — yang ada jalan keluar yang jujur, memindahkan metode ke
  //    tunai bila pelanggan jadi membayar di kasir.
  if (order.payment_method === 'qris') {
    if (order.payment_status !== 'paid') {
      body.appendChild(
        el('p', 'sc-hint', MizuSite.text(
          'staff.detailPesanan.lunasTercatatOtomatis',
          'Lunas tercatat otomatis begitu Midtrans mengonfirmasi pembayaran. Kasir tidak dapat menandainya manual.'
        ))
      );
      const wrap = el('div', 'sc-actions');
      wrap.style.marginTop = '12px';
      const toCash = el('button', 'btn-pos btn-pos-ghost btn-pos-block', MizuSite.text('staff.detailPesanan.ubahKeBayarDiKasir', 'Ubah ke Bayar di Kasir'));
      toCash.type = 'button';
      toCash.addEventListener('click', () => openPayMethodModal(order));
      wrap.appendChild(toCash);
      body.appendChild(wrap);
    }
  } else if (order.payment_status !== 'paid') {
    const wrap = el('div', 'sc-actions');
    wrap.style.marginTop = '12px';
    const markPaid = el('button', 'btn-pos btn-pos-primary btn-pos-block', MizuSite.text('staff.detailPesanan.tandaiSudahDibayar', 'Tandai Sudah Dibayar'));
    markPaid.type = 'button';
    markPaid.addEventListener('click', () => markPaidHandler(markPaid, order.id));
    wrap.appendChild(markPaid);
    body.appendChild(wrap);
  }

  panel.appendChild(body);
  return panel;
}

// Ambil & tampilkan info transaksi QRIS untuk panel kasir (V7 #6).
// Menampilkan referensi, mode (demo/live penanda), dan status transaksi.
async function loadQrisInfo(box, order) {
  let data;
  try {
    data = await api.getPaymentByOrder(order.id);
  } catch {
    box.innerHTML = '';
    box.appendChild(el('p', 'sc-hint', MizuSite.text('staff.detailPesanan.infoTransaksiQrisBelum', 'Info transaksi QRIS belum tersedia.')));
    return;
  }

  box.innerHTML = '';
  const payment = data && data.payment;
  if (!payment) {
    box.appendChild(el('p', 'sc-hint', MizuSite.text('staff.detailPesanan.transaksiQrisBelumDibuat', 'Transaksi QRIS belum dibuat untuk pesanan ini.')));
    return;
  }

  const isDemo = payment.mode !== 'live';
  const modeBadge = el('span', 'badge ' + (isDemo ? 'pay-demo-badge' : 'pay-live-badge'), isDemo ? 'Mode Demo' : 'Mode Live');
  const head = el('div', 'qris-head');
  head.appendChild(el('span', 'qris-title', MizuSite.text('staff.detailPesanan.transaksiQris', 'Transaksi QRIS')));
  head.appendChild(modeBadge);
  box.appendChild(head);

  if (isDemo) {
    box.appendChild(el('p', 'sc-hint', MizuSite.text('staff.detailPesanan.qrisBelumTerhubungKe', 'QRIS belum terhubung ke provider resmi. Tidak ada pembayaran otomatis; verifikasi dilakukan manual oleh kasir.')));
  } else {
    box.appendChild(el('p', 'sc-hint', MizuSite.text('staff.detailPesanan.statusPembayaranDiperbaruiOtomatis', 'Status pembayaran diperbarui otomatis dari provider QRIS resmi.')));
  }

  box.appendChild(qrisRow('Referensi', payment.reference || '-'));
  if (payment.provider_reference) box.appendChild(qrisRow('Ref. Provider', payment.provider_reference));
  box.appendChild(qrisRow('Nominal', rupiah.format(payment.amount)));
  box.appendChild(qrisRow('Status Transaksi', QRIS_TX_LABEL[payment.status] || payment.status));
}

function qrisRow(label, value) {
  const row = el('div', 'qris-row');
  row.appendChild(el('span', 'qris-k', label));
  row.appendChild(el('span', 'qris-v', value));
  return row;
}

// ===== Render utama =====
function renderOrder(order) {
  const root = document.getElementById('detail-root');
  root.innerHTML = '';
  root.appendChild(headerBlock(order));

  const grid = el('div', 'detail-grid');
  const leftCol = el('div');
  leftCol.appendChild(customerPanel(order));
  leftCol.appendChild(itemsPanel(order));

  const rightCol = el('div');
  rightCol.appendChild(timelinePanel(order));
  rightCol.appendChild(statusPanel(order));
  rightCol.appendChild(paymentPanel(order));

  grid.appendChild(leftCol);
  grid.appendChild(rightCol);
  root.appendChild(grid);
}

function renderState(kind) {
  const root = document.getElementById('detail-root');
  root.innerHTML = '';
  const box = el('div', 'pos-state');
  const ic = el('div', 'state-ic');
  if (kind === 'loading') {
    ic.appendChild(iconEl('clock'));
    box.appendChild(ic);
    box.appendChild(el('h3', null, MizuSite.text('staff.detailPesanan.memuatPesanan', 'Memuat pesanan…')));
    box.appendChild(el('p', null, MizuSite.text('staff.detailPesanan.mengambilDataPesananDari', 'Mengambil data pesanan dari server.')));
  } else if (kind === 'notfound') {
    ic.appendChild(iconEl('inbox'));
    box.appendChild(ic);
    box.appendChild(el('h3', null, MizuSite.text('staff.detailPesanan.pesananTidakDitemukan', 'Pesanan tidak ditemukan.')));
    box.appendChild(el('p', null, MizuSite.text('staff.detailPesanan.idPesananTidakValid', 'ID pesanan tidak valid atau sudah dihapus.')));
    const back = el('a', 'btn-pos btn-pos-primary', MizuSite.text('staff.detailPesanan.kembaliKePesanan', 'Kembali ke Pesanan'));
    back.href = 'index.html#pesanan';
    box.appendChild(back);
  } else {
    ic.appendChild(iconEl('alert'));
    box.appendChild(ic);
    box.appendChild(el('h3', null, MizuSite.text('staff.detailPesanan.dataPesananBelumDapat', 'Data pesanan belum dapat dimuat.')));
    box.appendChild(el('p', null, MizuSite.text('staff.detailPesanan.periksaKoneksiDanCoba', 'Periksa koneksi dan coba lagi.')));
    const retry = el('button', 'btn-pos btn-pos-primary', MizuSite.text('staff.detailPesanan.cobaLagi', 'Coba Lagi'));
    retry.type = 'button';
    retry.addEventListener('click', () => loadOrder());
    box.appendChild(retry);
  }
  root.appendChild(box);
}

// ===== Aksi =====
async function loadOrder() {
  const id = new URLSearchParams(window.location.search).get('id');
  if (!id || !/^\d+$/.test(id)) {
    renderState('notfound');
    return;
  }
  renderState('loading');
  try {
    currentOrder = await api.getOrder(id);
    setConn(true);
    renderOrder(currentOrder);
    watchCurrentOrder();
  } catch (err) {
    if (err.message === 'Order tidak ditemukan.') {
      setConn(true);
      renderState('notfound');
    } else {
      setConn(false);
      renderState('error');
    }
  }
}

// ===== Realtime (Socket.IO) =====
// Pantau order yang sedang dibuka; saat status/pembayaran berubah (mis. dari
// perangkat kasir lain atau webhook), muat ulang detail tanpa refresh manual.
function initRealtime() {
  if (typeof io === 'undefined') return;
  socket = io({ transports: ['websocket', 'polling'] });
  socket.on('connect', () => {
    socketConnected = true;
    setConn(true);
    watchCurrentOrder();
  });
  socket.on('disconnect', () => { socketConnected = false; });
  socket.on('connect_error', () => { socketConnected = false; });

  const onChange = (p) => {
    if (!currentOrder) return;
    if (p && (p.id === currentOrder.id || p.order_code === currentOrder.order_code)) {
      loadOrder();
    }
  };
  socket.on('order:status-updated', onChange);
  socket.on('order:payment-updated', onChange);
  socket.on('bill:requested', onChange);
  socket.on('bill:confirmed', onChange);
}

function watchCurrentOrder() {
  if (!socket || !socketConnected || !currentOrder) return;
  socket.emit('order:watch', { code: currentOrder.order_code });
}

async function updateStatusHandler(btn, id, select) {
  const to = select.value;
  if (!to) return;
  btn.disabled = true;
  const original = btn.textContent;
  btn.textContent = MizuSite.text('staff.detailPesanan.memproses', 'Memproses…');
  try {
    await api.updateOrderStatus(id, to);
    showToast('Status pesanan diperbarui.', 'success');
    await loadOrder();
  } catch (err) {
    showToast(err.message || 'Gagal memperbarui status.', 'error');
    btn.disabled = false;
    btn.textContent = original;
  }
}

// Transisi maju langsung (satu target) — dipakai tombol aksi berlabel jelas
// seperti "Selesaikan Pesanan" (ready → completed). Endpoint & realtime sama.
async function advanceStatusHandler(btn, id, to) {
  if (!to) return;
  btn.disabled = true;
  const original = btn.textContent;
  btn.textContent = MizuSite.text('staff.detailPesanan.memproses', 'Memproses…');
  try {
    await api.updateOrderStatus(id, to);
    showToast('Status pesanan diperbarui.', 'success');
    await loadOrder();
  } catch (err) {
    showToast(err.message || 'Gagal memperbarui status.', 'error');
    btn.disabled = false;
    btn.textContent = original;
  }
}

async function markPaidHandler(btn, id) {
  btn.disabled = true;
  btn.textContent = MizuSite.text('staff.detailPesanan.memproses', 'Memproses…');
  try {
    await api.updatePaymentStatus(id, 'paid');
    showToast('Pembayaran ditandai lunas.', 'success');
    await loadOrder();
  } catch (err) {
    showToast(err.message || 'Gagal memperbarui pembayaran.', 'error');
    btn.disabled = false;
    btn.textContent = MizuSite.text('staff.detailPesanan.tandaiSudahDibayar', 'Tandai Sudah Dibayar');
  }
}

// Dialog pemindahan metode pembayaran online ke tunai. Dipakai untuk kasus
// transaksi Snap kedaluwarsa atau gagal lalu pelanggan jadi membayar di
// kasir; sesudah berpindah, pesanan mengikuti pencatatan kasir.
function openPayMethodModal(order) {
  const modal = document.getElementById('pay-method-modal');
  if (!modal) return;
  const confirmBtn = document.getElementById('pay-method-confirm');
  const clone = confirmBtn.cloneNode(true);
  confirmBtn.replaceWith(clone);
  clone.addEventListener('click', async () => {
    clone.disabled = true;
    clone.textContent = MizuSite.text('staff.detailPesanan.memproses', 'Memproses…');
    try {
      await api.updatePaymentMethod(order.id, 'cash');
      modal.close();
      showToast('Metode pembayaran dipindahkan ke kasir.', 'success');
      await loadOrder();
    } catch (err) {
      showToast(err.message || 'Gagal memindahkan metode pembayaran.', 'error');
      clone.disabled = false;
      clone.textContent = MizuSite.text('staff.detailPesanan.pindahkanKeTunai', 'Pindahkan ke Bayar di Kasir');
    }
  });
  const closeBtn = document.getElementById('pay-method-close');
  if (closeBtn) closeBtn.onclick = () => modal.close();
  modal.showModal();
}

function openCancelModal(id) {
  const modal = document.getElementById('cancel-modal');
  const confirmBtn = document.getElementById('cancel-confirm');
  const clone = confirmBtn.cloneNode(true);
  confirmBtn.replaceWith(clone);
  clone.addEventListener('click', async () => {
    clone.disabled = true;
    clone.textContent = MizuSite.text('staff.detailPesanan.membatalkan', 'Membatalkan…');
    try {
      await api.updateOrderStatus(id, 'cancelled');
      modal.close();
      showToast('Pesanan berhasil dibatalkan.', 'success');
      await loadOrder();
    } catch (err) {
      showToast(err.message || 'Gagal membatalkan pesanan.', 'error');
      clone.disabled = false;
      clone.textContent = MizuSite.text('staff.detailPesanan.batalkanPesanan', 'Batalkan Pesanan');
    }
  });
  if (typeof modal.showModal === 'function') modal.showModal();
  else modal.setAttribute('open', '');
}

document.addEventListener('DOMContentLoaded', async () => {
  await MizuSite.ready;
  tickClock();
  clockTimer = setInterval(tickClock, 1000);
  initRealtime();

  // Class isolasi struk harus dilepas begitu cetak selesai agar layar normal lagi.
  // matchMedia('print') jadi cadangan bila afterprint tidak dikirim browser.
  const clearPrintMode = () => document.body.classList.remove('printing-receipt');
  window.addEventListener('afterprint', clearPrintMode);
  const printMql = window.matchMedia('print');
  if (typeof printMql.addEventListener === 'function') {
    printMql.addEventListener('change', (e) => { if (!e.matches) clearPrintMode(); });
  }

  const modal = document.getElementById('cancel-modal');
  document.getElementById('cancel-close').addEventListener('click', () => modal.close());
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.close();
  });

  const printModal = document.getElementById('print-modal');
  if (printModal) {
    document.getElementById('print-close').addEventListener('click', () => printModal.close());
    printModal.addEventListener('click', (e) => {
      if (e.target === printModal) printModal.close();
    });
  }
  loadOrder();
});
