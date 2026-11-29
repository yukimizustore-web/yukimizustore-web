'use strict';

/* ============================================
   Mizu POS — waiter.js
   Area pramusaji (V9): konfirmasi pengiriman tagihan, antar pesanan yang
   sudah selesai dimasak dapur, dan catat pesanan di meja.

   Prinsip yang dipegang di sini:
   - Server satu-satunya otoritas. Harga tidak pernah dipercaya dari kartu
     menu; yang dikirim hanya product_id + quantity, dan backend menghitung
     ulang harga serta biaya layanan.
   - Pramusaji tidak meminta tagihan. Permintaan tagihan datang dari tamu
     (halaman status pesanan); pramusaji hanya mengonfirmasi bahwa tagihan
     akan diantar, lalu mengambil cetakannya di kasir.
   - Identitas (siapa yang mencatat/mengantar/mengonfirmasi) tidak pernah
     dikirim dari browser. Kolom handled_by/served_by/bill_confirmed_by diisi
     server dari cookie sesi.
   - Daftar dipecah per antrean dan disaring di server
     (GET /api/orders?status=ready / ?bill=pending), jadi seluruh database
     tidak pernah dimuat ke HP.
   - Keranjang hanya hidup di memori halaman ini. Sengaja tidak disimpan ke
     localStorage: perangkat pramusaji dipakai bergantian, jadi draf pesanan
     tidak boleh tertinggal untuk orang berikutnya.
   ============================================ */


// Cermin nilai backend (orders.controller SERVICE_FEE). Hanya untuk
// perkiraan di layar — angka final selalu datang dari server.
const BIAYA_LAYANAN = 2000;

const LABEL_TIPE = { dine_in: 'Dine-in', takeaway: 'Bawa Pulang', delivery: 'Diantar' };

// Tombol antar memakai istilah yang sesuai bentuk pesanan: tamu dine-in
// diantar ke meja, bawa pulang diambil tamu, delivery diserahkan ke kurir.
// Untuk dine-in tombol ini juga menjadi penanda "pesanan sudah sampai ke meja"
// yang dibaca kasir untuk menutup status akhir setelah pembayaran.
const LABEL_ANTAR = {
  dine_in: 'Pesanan Sudah Sampai ke Meja',
  takeaway: 'Tandai Sudah Diambil',
  delivery: 'Tandai Sudah Diantar',
};

const IKON = {
  check: '<path d="M20 6 9 17l-5-5"/>',
  tray: '<path d="M3 9h18M5 9V6a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3M6 9v10M18 9v10"/>',
  receipt: '<path d="M5 3v18l2-1 2 1 2-1 2 1 2-1 2 1V3l-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11Z"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4M12 17h.01"/>',
};

const state = {
  menu: [],
  categories: [],
  category: '',
  menuSearch: '',
  menuLoading: true,
  tables: [],
  cart: new Map(),
  payment: 'cash',
  ready: [],
  bills: [],
  readySearch: '',
  billSearch: '',
  readyLoading: false,
  billLoading: false,
  busy: new Set(),
  submitting: false,
  socketConnected: false,
};

// ===== DOM & format =====
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function svg(path, className) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  node.setAttribute('viewBox', '0 0 24 24');
  node.setAttribute('aria-hidden', 'true');
  if (className) node.setAttribute('class', className);
  node.innerHTML = path;
  return node;
}

function byId(id) {
  return document.getElementById(id);
}

const rupiahFormat = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

function rupiah(nilai) {
  return rupiahFormat.format(Number(nilai) || 0);
}

// Timestamp backend sudah wall-clock WIB ("YYYY-MM-DD HH:MM:SS") — diparse
// manual supaya tidak digeser lagi oleh timezone browser (sama seperti kasir.js).
function parseWib(str) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(str || '');
  if (!m) return null;
  return { year: +m[1], month: +m[2], day: +m[3], hour: +m[4], min: +m[5], sec: +m[6] };
}

function formatJam(str) {
  const t = parseWib(str);
  if (!t) return '—';
  return `${String(t.hour).padStart(2, '0')}:${String(t.min).padStart(2, '0')}`;
}

function waktuLalu(str) {
  const t = parseWib(str);
  if (!t) return '—';
  const then = Date.UTC(t.year, t.month - 1, t.day, t.hour, t.min, t.sec);
  let selisih = Math.floor((Date.now() + 7 * 60 * 60 * 1000 - then) / 1000);
  if (selisih < 0) selisih = 0;
  if (selisih < 60) return 'baru saja';
  const menit = Math.floor(selisih / 60);
  if (menit < 60) return `${menit} menit lalu`;
  const jam = Math.floor(menit / 60);
  if (jam < 24) return `${jam} jam lalu`;
  return `${Math.floor(jam / 24)} hari lalu`;
}

function toast(pesan, jenis) {
  const region = byId('wt-toasts');
  if (!region) return;
  const node = el('div', 'wt-toast' + (jenis === 'error' ? ' err' : ''));
  node.appendChild(svg(jenis === 'error' ? IKON.alert : IKON.check));
  node.appendChild(el('span', null, pesan));
  region.appendChild(node);
  setTimeout(() => {
    node.classList.add('out');
    setTimeout(() => node.remove(), 260);
  }, 2800);
  while (region.children.length > 3) region.firstChild.remove();
}

function banner(pesan) {
  const node = byId('wt-banner');
  if (!node) return;
  node.textContent = pesan || '';
  node.hidden = !pesan;
}

function setKoneksi(online) {
  state.socketConnected = online;
  const dot = byId('wt-dot');
  const text = byId('wt-conn-text');
  if (dot) dot.classList.toggle('on', online);
  if (text) text.textContent = online ? 'Realtime aktif' : 'Offline — isi ulang otomatis';
}

function labelMeja(order) {
  if (order.order_type === 'dine_in') return order.table_number ? 'Meja ' + order.table_number : 'Meja —';
  return LABEL_TIPE[order.order_type] || 'Pesanan';
}

// ===== Tab =====
function pindahTab(nama) {
  document.querySelectorAll('.wt-tab').forEach((btn) => {
    const aktif = btn.dataset.tab === nama;
    btn.classList.toggle('active', aktif);
    btn.setAttribute('aria-selected', aktif ? 'true' : 'false');
  });
  document.querySelectorAll('.wt-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === 'wt-panel-' + nama);
  });
  if (nama === 'ready' && !state.ready.length) muatAntrean('ready');
  if (nama === 'bill' && !state.bills.length) muatAntrean('bill');
}

function perbaruiBadge() {
  const r = byId('wt-tab-ready');
  const b = byId('wt-tab-bill');
  if (r) r.textContent = state.ready.length;
  // Antrean tagihan sudah disaring server (bill=pending: diminta & belum
  // lunas), jadi panjangnya adalah tagihan yang masih menunggu kasir.
  if (b) b.textContent = state.bills.length;
}

// ===== Antrean: pesanan dari dapur & konfirmasi tagihan =====
function skeleton(container, jumlah) {
  container.innerHTML = '';
  for (let i = 0; i < jumlah; i += 1) container.appendChild(el('div', 'wt-skeleton'));
}

function kosong(container, ikon, pesan) {
  container.innerHTML = '';
  const box = el('div', 'wt-empty');
  box.appendChild(svg(ikon));
  box.appendChild(el('p', null, pesan));
  container.appendChild(box);
}

async function muatAntrean(jenis, opts) {
  const senyap = Boolean(opts && opts.senyap);
  const adalahSiap = jenis === 'ready';
  const container = byId(adalahSiap ? 'wt-ready-list' : 'wt-bill-list');
  const search = adalahSiap ? state.readySearch : state.billSearch;
  const key = adalahSiap ? 'readyLoading' : 'billLoading';

  if (state[key]) return;
  state[key] = true;
  if (!senyap && container) skeleton(container, 3);

  try {
    const data = adalahSiap
      ? await api.getOrders({ status: 'ready', search: search || undefined })
      : await api.getOrders({ bill: 'pending', search: search || undefined });
    if (adalahSiap) state.ready = data || [];
    else state.bills = data || [];
    renderAntrean(jenis);
  } catch (err) {
    if (container) {
      kosong(container, IKON.alert, 'Daftar gagal dimuat: ' + err.message);
    }
    if (!senyap) banner('Gagal memuat daftar: ' + err.message);
  } finally {
    state[key] = false;
    perbaruiBadge();
    muatBlokGaya();
  }
}

function kartuPesanan(order, jenis) {
  const card = el('article', 'wt-card ' + (jenis === 'ready' ? 'is-ready' : 'is-bill'));
  card.dataset.id = order.id;

  const head = el('div', 'wt-card-head');
  const identitas = el('div');
  identitas.appendChild(el('h3', 'wt-table', labelMeja(order)));
  identitas.appendChild(el('p', 'wt-code', order.order_code));
  head.appendChild(identitas);

  const badge = el('span', 'wt-badge ' + (jenis === 'ready' ? 'b-ready' : 'b-served'),
    jenis === 'ready'
      ? 'Siap Diantar'
      : order.bill_confirmed_at
        ? 'Menunggu Kasir'
        : 'Tagihan Diminta');
  head.appendChild(badge);
  card.appendChild(head);

  const meta = el('div', 'wt-meta');
  function butir(teks, kuat) {
    const span = el('span');
    span.appendChild(el('span', null, teks));
    if (kuat != null) span.appendChild(el('strong', null, kuat));
    return span;
  }
  if (order.customer_name) meta.appendChild(el('span', null, MizuSite.text('staff.layarPramusaji.tamu', 'Tamu') + " " + order.customer_name));
  meta.appendChild(butir('Item', String(order.item_count || 0)));
  meta.appendChild(butir('Total', rupiah(order.total)));
  card.appendChild(meta);

  if (order.customer_note) {
    card.appendChild(el('p', 'wt-note-text', MizuSite.text('staff.layarPramusaji.catatanTamu', 'Catatan tamu:') + " " + order.customer_note));
  }

  const foot = el('div', 'wt-card-foot');
  if (jenis === 'ready') {
    foot.appendChild(el('span', 'wt-time', MizuSite.text('staff.layarPramusaji.siap', 'Siap') + " " + waktuLalu(order.updated_at) + ' · ' + formatJam(order.updated_at) + ' WIB'));
    foot.appendChild(tombolAksi(order, 'serve'));
  } else {
    foot.appendChild(el('span', 'wt-time', MizuSite.text('staff.layarPramusaji.tamuMinta', 'Tamu minta') + " " + waktuLalu(order.bill_requested_at) + ' · ' + formatJam(order.bill_requested_at) + ' WIB'));
    foot.appendChild(tombolAksi(order, 'konfirmasi'));
  }
  card.appendChild(foot);
  return card;
}

// Satu tombol aksi per kartu. Kondisi tombol dibaca dari kolom hasil server
// (bill_requested_at / bill_confirmed_at / payment_status), bukan dari
// perkiraan frontend. Pramusaji tidak mencatat pembayaran: uang tunai ia
// serahkan langsung ke kasir, jadi setelah tagihan dikonfirmasi tidak ada
// aksi lagi di kartu ini.
function tombolAksi(order, aksi) {
  if (aksi === 'konfirmasi') {
    if (order.payment_status === 'paid') {
      return el('span', 'wt-time', MizuSite.text('staff.layarPramusaji.sudahLunas', 'Sudah lunas') + " " + formatJam(order.paid_at) + ' WIB');
    }
    // Tagihan sudah dikonfirmasi dan diantar; kartu tetap tampil sampai kasir
    // menandai lunas agar pramusaji tahu tagihan itu belum selesai.
    if (order.bill_confirmed_at) {
      return el('span', 'wt-time', MizuSite.text('staff.layarPramusaji.tagihanDiantar', 'Tagihan diantar') + " " + formatJam(order.bill_confirmed_at) + ' WIB · menunggu kasir');
    }
  }

  const label = aksi === 'serve'
    ? LABEL_ANTAR[order.order_type] || 'Tandai Sudah Diantar'
    : 'Konfirmasi Antar Tagihan';
  const ikon = aksi === 'serve' ? IKON.tray : IKON.receipt;
  const btn = el('button', 'wt-btn');
  btn.type = 'button';
  btn.appendChild(svg(ikon));
  btn.appendChild(el('span', null, label));
  btn.dataset.aksi = aksi;
  btn.dataset.id = order.id;
  if (state.busy.has(String(order.id))) btn.disabled = true;
  btn.addEventListener('click', () => jalankanAksi(aksi, order.id, btn));
  return btn;
}

async function jalankanAksi(aksi, id, btn) {
  const kunci = String(id);
  if (state.busy.has(kunci)) return;
  state.busy.add(kunci);

  const card = btn.closest('.wt-card');
  if (card) card.classList.add('is-busy');
  btn.disabled = true;

  try {
    const hasil = aksi === 'serve'
      ? await api.serveOrder(id)
      : await api.confirmBill(id);
    toast(aksi === 'serve'
      ? (hasil.order_type === 'dine_in'
        ? 'Pesanan ' + labelMeja(hasil) + ' sudah sampai ke meja — kasir sudah diberi tahu'
        : (LABEL_TIPE[hasil.order_type] || 'Pesanan') + ' ditandai selesai') + ' · ' + hasil.order_code
      : 'Tagihan ' + labelMeja(hasil) + ' dikonfirmasi — ambil cetakannya di kasir.');
    // Antrean dimuat ulang dari server — status sesudahnya tidak boleh
    // hanya dikarang di sisi browser.
    await muatAntrean('ready', { senyap: true });
    await muatAntrean('bill', { senyap: true });
  } catch (err) {
    toast(err.message || 'Aksi gagal.', 'error');
    // 409/400 berarti kondisi data sudah berubah: tarik ulang apa adanya,
    // kartu yang lama dibuang bersama tombolnya.
    await muatAntrean(aksi === 'serve' ? 'ready' : 'bill', { senyap: true });
    if (card) card.classList.remove('is-busy');
  }

  state.busy.delete(kunci);
}

function renderAntrean(jenis) {
  const adalahSiap = jenis === 'ready';
  const container = byId(adalahSiap ? 'wt-ready-list' : 'wt-bill-list');
  if (!container) return;
  const daftar = adalahSiap ? state.ready : state.bills;

  container.innerHTML = '';
  if (!daftar.length) {
    kosong(container,
      adalahSiap ? IKON.bell : IKON.receipt,
      adalahSiap
        ? (state.readySearch
          ? 'Tidak ada pesanan siap yang cocok dengan pencarian.'
          : 'Belum ada pesanan siap. Akan muncul sendiri saat dapur menandai siap.')
        : (state.billSearch
          ? 'Tidak ada permintaan tagihan yang cocok dengan pencarian.'
          : 'Belum ada tamu yang meminta tagihan. Kartu muncul sendiri saat tamu menekan Minta Tagihan.'));
    return;
  }
  daftar.forEach((order) => container.appendChild(kartuPesanan(order, adalahSiap ? 'ready' : 'bill')));
}

// ===== Panel catat pesanan =====
async function muatMenu() {
  const container = byId('wt-products');
  state.menuLoading = true;
  if (container && !state.menu.length) skeletonMenu(container);

  try {
    const params = {};
    if (state.category) params.category = state.category;
    if (state.menuSearch) params.search = state.menuSearch;
    const daftar = await api.getProducts(params);
    state.menu = daftar || [];
    state.menuLoading = false;
    renderMenu();
    muatBlokGaya();
  } catch (err) {
    state.menuLoading = false;
    if (container) kosong(container, IKON.alert, 'Daftar menu gagal dimuat: ' + err.message);
    banner('Daftar menu gagal dimuat: ' + err.message);
  }
}

function skeletonMenu(container) {
  container.innerHTML = '';
  for (let i = 0; i < 6; i += 1) {
    const baris = el('div', 'wt-skeleton');
    baris.style.height = '68px';
    container.appendChild(baris);
  }
}

function renderMenu() {
  const container = byId('wt-products');
  if (!container) return;
  container.innerHTML = '';

  if (!state.menu.length) {
    kosong(container, IKON.inbox,
      state.menuSearch || state.category
        ? 'Menu tidak ada yang cocok dengan pencarian/filter ini.'
        : 'Belum ada menu di database. Tambahkan lewat halaman Menu Kasir.');
    return;
  }

  state.menu.forEach((product) => {
    const item = el('button', 'wt-item');
    item.type = 'button';
    item.disabled = !product.is_available;
    item.title = product.is_available ? 'Tambahkan ke keranjang' : 'Stok sedang tidak tersedia';

    if (product.image) {
      const img = el('img', 'wt-item-thumb');
      img.src = product.image;
      img.alt = '';
      img.loading = 'lazy';
      item.appendChild(img);
    } else {
      item.appendChild(el('span', 'wt-item-thumb wt-item-ph', (product.name || '?').charAt(0)));
    }

    const body = el('span', 'wt-item-body');
    body.appendChild(el('span', 'wt-item-name', product.name));
    body.appendChild(el('span', 'wt-item-price', rupiah(product.price)));
    item.appendChild(body);

    const jumlah = state.cart.get(product.id);
    item.appendChild(el('span', 'wt-item-add', jumlah ? '×' + jumlah.quantity : '+'));

    item.addEventListener('click', () => tambahKeKeranjang(product));
    container.appendChild(item);
  });
}

function tambahKeKeranjang(product) {
  if (!product.is_available) {
    toast(product.name + ' sedang tidak tersedia.', 'error');
    return;
  }
  const isi = state.cart.get(product.id);
  if (isi) isi.quantity += 1;
  else state.cart.set(product.id, { product, quantity: 1 });
  renderCartbar();
  renderMenu();
  toast(product.name + ' masuk keranjang.');
}

function renderCartbar() {
  const bar = byId('wt-cartbar');
  const region = byId('wt-toasts');
  if (region) region.classList.toggle('di-atas-keranjang', state.cart.size > 0);
  if (!bar) return;
  let jumlahItem = 0;
  let subtotal = 0;
  state.cart.forEach((isi) => {
    jumlahItem += isi.quantity;
    subtotal += isi.quantity * Number(isi.product.price);
  });
  bar.hidden = jumlahItem === 0;
  const label = byId('wt-cartbar-label');
  if (label) {
    label.textContent = MizuSite.text('staff.layarPramusaji.lihatKeranjang', 'Lihat Keranjang');
    label.appendChild(el('small', null, subtotal > 0 ? subtotalLabel(jumlahItem, subtotal) : ''));
  }
  const count = byId('wt-cartbar-count');
  if (count) count.textContent = jumlahItem;
}

function subtotalLabel(jumlahItem, subtotal) {
  return jumlahItem + ' item · ± ' + rupiah(subtotal + BIAYA_LAYANAN);
}

function subtotalKeranjang() {
  let total = 0;
  state.cart.forEach((isi) => {
    total += isi.quantity * Number(isi.product.price);
  });
  return total;
}

function renderKeranjang() {
  const wrap = byId('wt-cart-lines');
  if (!wrap) return;
  wrap.innerHTML = '';

  if (!state.cart.size) {
    wrap.appendChild(el('p', 'wt-note', MizuSite.text('staff.layarPramusaji.keranjangMasihKosongKetuk', 'Keranjang masih kosong. Ketuk menu untuk menambah item.')));
  }

  state.cart.forEach((isi, id) => {
    const baris = el('div', 'wt-line');
    const qty = el('span', 'wt-qty');
    const minus = el('button', null, '−');
    minus.type = 'button';
    minus.setAttribute('aria-label', 'Kurangi ' + isi.product.name);
    minus.addEventListener('click', () => ubahJumlah(id, -1));
    const plus = el('button', null, '+');
    plus.type = 'button';
    plus.setAttribute('aria-label', 'Tambah ' + isi.product.name);
    plus.addEventListener('click', () => ubahJumlah(id, 1));
    const out = el('output', null, String(isi.quantity));
    qty.appendChild(minus);
    qty.appendChild(out);
    qty.appendChild(plus);
    baris.appendChild(qty);

    const nama = el('span', 'wt-line-name');
    nama.appendChild(el('span', null, isi.product.name));
    nama.appendChild(el('small', null, rupiah(isi.product.price) + ' / item'));
    baris.appendChild(nama);

    baris.appendChild(el('span', 'wt-line-total', rupiah(isi.quantity * Number(isi.product.price))));
    wrap.appendChild(baris);
  });

  const subtotal = subtotalKeranjang();
  byId('wt-cart-subtotal').textContent = rupiah(subtotal);
  byId('wt-cart-fee').textContent = rupiah(state.cart.size ? BIAYA_LAYANAN : 0);
  byId('wt-cart-total').textContent = rupiah(state.cart.size ? subtotal + BIAYA_LAYANAN : 0);
}

function ubahJumlah(id, delta) {
  const isi = state.cart.get(id);
  if (!isi) return;
  isi.quantity += delta;
  if (isi.quantity <= 0) state.cart.delete(id);
  renderKeranjang();
  renderCartbar();
  renderMenu();
}

// ===== Blok rupa (harmoni/profesional) =====
// Dihitung dari state yang sudah diisi muatAntrean/muatMenu/muatMeja — tidak
// ada permintaan tambahan, tidak ada nilai karangan.
function muatBlokGaya() {
  if (!window.MizuGaya) return;
  const mejaAktif = state.tables.filter((meja) => meja.has_active_order).length;
  MizuGaya.blok('pramusaji', [
    { nama: 'siap', label: 'Pesanan menunggu diantar', nilai: state.ready.length ? MizuGaya.angka(state.ready.length) : null },
    { nama: 'tagihan', label: 'Tagihan diminta tamu', nilai: state.bills.length ? MizuGaya.angka(state.bills.length) : null },
    { nama: 'mejaAktif', label: 'Meja dengan pesanan berjalan', nilai: mejaAktif ? MizuGaya.angka(mejaAktif) + ' / ' + MizuGaya.angka(state.tables.length) : null },
    { nama: 'menu', label: 'Menu tampil di layar', nilai: state.menu.length ? MizuGaya.angka(state.menu.length) : null },
  ]);
}

// Meja diambil dari data asli (GET /api/tables) — bukan daftar karangan.
async function muatMeja() {
  try {
    const daftar = await api.getTables();
    state.tables = daftar || [];
    isiSelectMeja();
    muatBlokGaya();
  } catch (err) {
    banner('Daftar meja gagal dimuat: ' + err.message);
  }
}

function isiSelectMeja() {
  const select = byId('wt-table');
  if (!select) return;
  select.innerHTML = '';
  const pilihan = el('option', null, state.tables.length ? 'Pilih meja…' : 'Belum ada meja terdaftar');
  pilihan.value = '';
  select.appendChild(pilihan);
  state.tables.forEach((meja) => {
    const opt = el('option', null, MizuSite.text('staff.layarPramusaji.meja2', 'Meja') + " " + meja.table_number + (meja.has_active_order ? ' · ada pesanan berjalan' : ''));
    opt.value = meja.table_number;
    select.appendChild(opt);
  });
}

function errorKeranjang(pesan) {
  const node = byId('wt-cart-error');
  if (!node) return;
  node.textContent = pesan || '';
  node.hidden = !pesan;
}

async function kirimPesanan() {
  if (state.submitting) return;
  errorKeranjang('');

  if (!state.cart.size) {
    errorKeranjang('Tambahkan minimal satu item.');
    return;
  }

  const tipe = byId('wt-type').value;
  const meja = byId('wt-table').value;
  const nama = byId('wt-guest-name').value.trim();
  const telepon = byId('wt-guest-phone').value.trim();
  const catatan = byId('wt-note').value.trim();

  if (tipe === 'dine_in' && !meja) {
    errorKeranjang('Pilih nomor meja lebih dulu.');
    return;
  }
  if (!nama) {
    errorKeranjang('Nama tamu wajib diisi.');
    return;
  }
  if (!telepon) {
    errorKeranjang('Nomor WhatsApp tamu wajib diisi (aturan sama seperti checkout pelanggan).');
    return;
  }

  const payload = {
    customer_name: nama,
    customer_phone: telepon,
    order_type: tipe,
    table_number: tipe === 'dine_in' ? meja : null,
    customer_note: catatan || null,
    payment_method: state.payment,
    items: [...state.cart.values()].map((isi) => ({
      product_id: isi.product.id,
      quantity: isi.quantity,
    })),
  };

  state.submitting = true;
  const btn = byId('wt-submit');
  const label = byId('wt-submit-label');
  const asalLabel = label.textContent;
  btn.disabled = true;
  label.textContent = MizuSite.text('staff.layarPramusaji.mengirim', 'Mengirim…');

  try {
    const hasil = await api.createStaffOrder(payload);
    state.cart.clear();
    byId('wt-note').value = '';
    byId('wt-guest-name').value = '';
    byId('wt-guest-phone').value = '';
    renderKeranjang();
    renderCartbar();
    renderMenu();
    byId('wt-cart-dialog').close();
    toast('Terkirim ke kasir & dapur · ' + hasil.order_code);
    await muatMeja();
  } catch (err) {
    errorKeranjang(err.message || 'Pesanan gagal dikirim.');
  } finally {
    state.submitting = false;
    btn.disabled = false;
    label.textContent = asalLabel;
  }
}

// ===== Kontrol =====
function debounce(fn, ms) {
  let timer = null;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(null, args), ms);
  };
}

function initKontrol() {
  document.querySelectorAll('.wt-tab').forEach((btn) => {
    btn.addEventListener('click', () => pindahTab(btn.dataset.tab));
  });

  const cariMenu = debounce(() => {
    state.menuSearch = byId('wt-menu-search').value.trim();
    muatMenu();
  }, 350);
  byId('wt-menu-search').addEventListener('input', cariMenu);
  byId('wt-menu-refresh').addEventListener('click', () => muatMenu());

  byId('wt-ready-search').addEventListener('input', debounce(() => {
    state.readySearch = byId('wt-ready-search').value.trim();
    muatAntrean('ready');
  }, 350));
  byId('wt-bill-search').addEventListener('input', debounce(() => {
    state.billSearch = byId('wt-bill-search').value.trim();
    muatAntrean('bill');
  }, 350));
  byId('wt-ready-refresh').addEventListener('click', () => muatAntrean('ready'));
  byId('wt-bill-refresh').addEventListener('click', () => muatAntrean('bill'));

  byId('wt-cartbar').addEventListener('click', () => {
    renderKeranjang();
    errorKeranjang('');
    byId('wt-cart-dialog').showModal();
  });
  document.querySelectorAll('.wt-cart-close').forEach((btn) => {
    btn.addEventListener('click', () => byId('wt-cart-dialog').close());
  });
  byId('wt-submit').addEventListener('click', kirimPesanan);

  byId('wt-type').addEventListener('change', (ev) => {
    const select = byId('wt-table');
    select.disabled = ev.target.value !== 'dine_in';
  });

  document.querySelectorAll('#wt-pay button').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.payment = btn.dataset.pay;
      document.querySelectorAll('#wt-pay button').forEach((other) => {
        other.classList.toggle('active', other === btn);
      });
    });
  });

  // Kategori diambil dari data asli; filter dikerjakan server lewat ?category=.
  muatKategori();
  muatMeja();
  muatMenu();
}

async function muatKategori() {
  const wrap = byId('wt-chips');
  if (!wrap) return;
  try {
    state.categories = (await api.getCategories()) || [];
  } catch {
    return;
  }
  wrap.innerHTML = '';
  const semua = el('button', 'wt-chip active');
  semua.type = 'button';
  semua.dataset.kategori = '';
  semua.textContent = MizuSite.text('staff.layarPramusaji.semua', 'Semua');
  semua.addEventListener('click', () => pilihKategori(wrap, ''));
  wrap.appendChild(semua);

  state.categories.forEach((kategori) => {
    const chip = el('button', 'wt-chip', kategori.name);
    chip.type = 'button';
    chip.dataset.kategori = String(kategori.id);
    chip.addEventListener('click', () => pilihKategori(wrap, kategori.id));
    wrap.appendChild(chip);
  });
}

function pilihKategori(wrap, id) {
  state.category = id;
  wrap.querySelectorAll('.wt-chip').forEach((chip) => {
    chip.classList.toggle('active', chip.dataset.kategori === String(id));
  });
  muatMenu();
}

// ===== Realtime =====
// Event bisa datang beruntun (mis. dapur menandai beberapa pesanan sekaligus),
// jadi muat ulang senyap dijadwalkan singkat agar tidak saling menimpa.
const jadwalkanMuatUlang = debounce(() => {
  muatAntrean('ready', { senyap: true });
  muatAntrean('bill', { senyap: true });
}, 450);

function initRealtime() {
  if (typeof io === 'undefined') return;
  const socket = io();

  socket.on('connect', () => {
    setKoneksi(true);
    // Room 'waiter' hanya untuk pemegang sesi dengan izin orders.serve;
    // server yang memverifikasi, jadi keanggotaan room tidak bisa dipalsukan.
    socket.emit('waiter:watch', (ack) => {
      if (ack && ack.ok === false) banner('Notifikasi realtime ditolak server; daftar tetap dimuat berkala.');
    });
    muatAntrean('ready', { senyap: true });
    muatAntrean('bill', { senyap: true });
  });

  socket.on('disconnect', () => setKoneksi(false));
  socket.on('connect_error', () => setKoneksi(false));

  socket.on('order:ready', (payload) => {
    toast('Pesanan siap diantar' + (payload && payload.order_code ? ' · ' + payload.order_code : ''));
    muatAntrean('ready', { senyap: true });
  });

  // Tamu menekan Minta Tagihan di halaman statusnya. Pramusaji perlu tahu
  // segera karena dialah yang mengantar cetakan tagihan ke meja.
  socket.on('bill:requested', (payload) => {
    const meja = payload && payload.table_number ? 'Meja ' + payload.table_number : 'Tamu';
    toast(meja + ' minta tagihan' + (payload && payload.order_code ? ' · ' + payload.order_code : ''));
    muatAntrean('bill', { senyap: true });
  });

  // Konfirmasi bisa datang dari pramusaji lain di perangkat berbeda.
  socket.on('bill:confirmed', () => muatAntrean('bill', { senyap: true }));

  // Pesanan yang dilunasi kasir keluar dari antrean tagihan.
  socket.on('order:payment-updated', jadwalkanMuatUlang);

  // Perubahan status (termasuk pesanan yang diantar staf lain atau ditutup
  // kasir) selalu dibaca ulang dari server, tidak ditambal di memori.
  socket.on('order:status-updated', jadwalkanMuatUlang);
}

// ===== Mulai =====
document.addEventListener('DOMContentLoaded', async () => {
  await MizuSite.ready;
  initKontrol();
  renderCartbar();
  setKoneksi(false);
  perbaruiBadge();

  // auth-guard.js sudah menyelesaikan pemeriksaan sesi; jika ternyata data
  // sesi tersedia, antrean boleh langsung ditarik.
  const mulai = () => {
    muatAntrean('ready');
    muatAntrean('bill');
    initRealtime();
    setInterval(() => {
      if (!state.socketConnected && document.visibilityState === 'visible') {
        muatAntrean('ready', { senyap: true });
        muatAntrean('bill', { senyap: true });
      }
    }, 15000);
    setInterval(() => {
      renderAntrean('ready');
      renderAntrean('bill');
    }, 30000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      muatAntrean('ready', { senyap: true });
      muatAntrean('bill', { senyap: true });
    });
  };

  if (window.MizuAuth && MizuAuth.ready) MizuAuth.ready.then((user) => {
    if (user) mulai();
  });
  else mulai();
});
