// Manajemen Menu (kasir) — V7.
// CRUD produk lewat endpoint /api/products yang sudah ada, plus filter,
// urut, pagination, toggle ketersediaan, dan modal tambah/edit/hapus.
// Semua data server dirender via textContent (tidak ada innerHTML dari data).

const MONTHS_FULL = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const DAYS_FULL = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const PAGE_SIZE = 8;

const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  minimumFractionDigits: 0,
});

const state = {
  products: [],
  categories: [],
  search: '',
  category: 'all',
  avail: 'all',
  sort: 'name-asc',
  page: 1,
  loading: true,
  canManage: false,
  editingId: null,
  deletingId: null,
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

function categoryName(id) {
  const c = state.categories.find((x) => x.id === id);
  return c ? c.name : '—';
}

// ===== Filter + urut + pagination =====
function visibleProducts() {
  let list = state.products.slice();

  if (state.search) {
    const q = state.search.toLowerCase();
    list = list.filter((p) => (p.name || '').toLowerCase().includes(q));
  }
  if (state.category !== 'all') {
    list = list.filter((p) => String(p.category_id) === String(state.category));
  }
  if (state.avail === 'available') list = list.filter((p) => p.is_available);
  else if (state.avail === 'unavailable') list = list.filter((p) => !p.is_available);

  const [key, dir] = state.sort.split('-');
  list.sort((a, b) => {
    let cmp;
    if (key === 'price') cmp = Number(a.price) - Number(b.price);
    else cmp = String(a.name || '').localeCompare(String(b.name || ''), 'id');
    return dir === 'desc' ? -cmp : cmp;
  });

  return list;
}

// ===== Render statistik =====
function renderStats() {
  const total = state.products.length;
  const available = state.products.filter((p) => p.is_available).length;
  document.getElementById('stat-total').textContent = total;
  document.getElementById('stat-available').textContent = available;
  document.getElementById('stat-unavailable').textContent = total - available;
  document.getElementById('stat-categories').textContent = state.categories.length;
}

// ===== Render tabel =====
function renderSkeleton() {
  const host = document.getElementById('product-list');
  host.innerHTML = '';
  const table = el('table', 'order-table product-table');
  const tbody = el('tbody');
  for (let i = 0; i < 5; i++) {
    const tr = el('tr', 'sk-row');
    for (let c = 0; c < 6; c++) {
      const td = el('td');
      td.appendChild(el('div', 'sk'));
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  host.appendChild(table);
}

function renderEmpty() {
  const host = document.getElementById('product-list');
  host.innerHTML = '';
  const box = el('div', 'pos-state');
  box.appendChild(el('h3', null, MizuSite.text('staff.menuPos.belumAdaMenuYang', 'Belum ada menu yang cocok')));
  box.appendChild(el('p', null, state.canManage
    ? 'Coba ubah kata kunci atau filter, atau tambahkan menu baru.'
    : 'Coba ubah kata kunci atau filter. Hubungi admin jika menu belum tersedia.'));
  host.appendChild(box);
}

function renderError() {
  const host = document.getElementById('product-list');
  host.innerHTML = '';
  const box = el('div', 'pos-state');
  box.appendChild(el('h3', null, MizuSite.text('staff.menuPos.gagalMemuatDataMenu', 'Gagal memuat data menu')));
  box.appendChild(el('p', null, MizuSite.text('staff.menuPos.periksaKoneksiLaluCoba', 'Periksa koneksi lalu coba lagi.')));
  const btn = el('button', 'btn-pos btn-pos-primary', MizuSite.text('staff.menuPos.cobaLagi', 'Coba Lagi'));
  btn.addEventListener('click', () => load());
  box.appendChild(btn);
  host.appendChild(box);
}

function productThumb(p) {
  const wrap = el('div', 'prod-thumb');
  if (p.image) {
    const img = document.createElement('img');
    img.src = p.image;
    img.alt = p.name;
    img.loading = 'lazy';
    img.onerror = function () { this.replaceWith(thumbPlaceholder()); };
    wrap.appendChild(img);
  } else {
    wrap.appendChild(thumbPlaceholder());
  }
  return wrap;
}

function thumbPlaceholder() {
  const d = el('div', 'prod-thumb-ph');
  d.setAttribute('aria-hidden', 'true');
  d.textContent = '🍽️';
  return d;
}

function availToggle(p) {
  const btn = el('button', 'avail-toggle' + (p.is_available ? ' on' : ''));
  btn.type = 'button';
  btn.setAttribute('role', 'switch');
  btn.setAttribute('aria-checked', String(!!p.is_available));
  btn.setAttribute('aria-label', (p.is_available ? 'Nonaktifkan ' : 'Aktifkan ') + p.name);
  btn.appendChild(el('span', 'avail-knob'));
  btn.appendChild(el('span', 'avail-text', p.is_available ? 'Tersedia' : 'Kosong'));
  btn.addEventListener('click', () => toggleAvailability(p, btn));
  return btn;
}

async function toggleAvailability(p, btn) {
  if (!state.canManage) return;
  btn.disabled = true;
  try {
    const updated = await api.updateProductAvailability(p.id, !p.is_available);
    const idx = state.products.findIndex((x) => x.id === p.id);
    if (idx >= 0) state.products[idx] = updated;
    setConn(true);
    renderStats();
    renderList();
    showToast(updated.is_available ? 'Menu diaktifkan' : 'Menu dinonaktifkan', 'success');
  } catch (err) {
    setConn(false);
    showToast(err.message || 'Gagal memperbarui ketersediaan.', 'error');
  } finally {
    btn.disabled = false;
  }
}

function productRow(p) {
  const tr = el('tr');

  const tdThumb = el('td', 'col-thumb');
  tdThumb.setAttribute('data-label', 'Foto');
  tdThumb.appendChild(productThumb(p));
  tr.appendChild(tdThumb);

  const tdName = el('td', 'col-name');
  tdName.setAttribute('data-label', 'Menu');
  tdName.appendChild(el('div', 'prod-name', p.name));
  if (p.description) tdName.appendChild(el('div', 'prod-desc', p.description));
  tr.appendChild(tdName);

  const tdCat = el('td', 'col-cat');
  tdCat.setAttribute('data-label', 'Kategori');
  tdCat.appendChild(el('span', 'prod-cat', categoryName(p.category_id)));
  tr.appendChild(tdCat);

  const tdPrice = el('td', 'col-price');
  tdPrice.setAttribute('data-label', 'Harga');
  tdPrice.appendChild(el('span', 'prod-price', rupiah.format(Number(p.price) || 0)));
  tr.appendChild(tdPrice);

  const tdAvail = el('td', 'col-avail');
  tdAvail.setAttribute('data-label', 'Ketersediaan');
  if (state.canManage) {
    tdAvail.appendChild(availToggle(p));
  } else {
    tdAvail.appendChild(el(
      'span',
      'avail-badge' + (p.is_available ? ' on' : ''),
      p.is_available ? 'Tersedia' : 'Tidak tersedia'
    ));
  }
  tr.appendChild(tdAvail);

  if (state.canManage) {
    const tdAction = el('td', 'col-action');
    tdAction.setAttribute('data-label', 'Aksi');
    const actions = el('div', 'act-row');
    const editBtn = el('button', 'btn-pos', MizuSite.text('staff.menuPos.edit', 'Edit'));
    editBtn.type = 'button';
    editBtn.addEventListener('click', () => openProductModal(p));
    const delBtn = el('button', 'btn-pos btn-pos-danger', MizuSite.text('staff.menuPos.hapus', 'Hapus'));
    delBtn.type = 'button';
    delBtn.addEventListener('click', () => openDeleteModal(p));
    actions.appendChild(editBtn);
    actions.appendChild(delBtn);
    tdAction.appendChild(actions);
    tr.appendChild(tdAction);
  }

  return tr;
}

function renderList() {
  const host = document.getElementById('product-list');
  const list = visibleProducts();

  document.getElementById('ws-count').textContent = list.length;

  if (!state.loading && list.length === 0) {
    renderEmpty();
    renderPager(0);
    return;
  }

  const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  if (state.page > totalPages) state.page = totalPages;
  const start = (state.page - 1) * PAGE_SIZE;
  const pageItems = list.slice(start, start + PAGE_SIZE);

  host.innerHTML = '';
  const table = el('table', 'order-table product-table');

  const thead = document.createElement('thead');
  thead.innerHTML =
    '<tr>' +
    '<th class="col-thumb">' + MizuSite.text('staff.menuPos.foto', 'Foto') + '</th>' +
    '<th class="col-name">' + MizuSite.text('staff.menuPos.menu', 'Menu') + '</th>' +
    '<th class="col-cat">' + MizuSite.text('staff.menuPos.kategori', 'Kategori') + '</th>' +
    '<th class="col-price">' + MizuSite.text('staff.menuPos.harga', 'Harga') + '</th>' +
    '<th class="col-avail">' + MizuSite.text('staff.menuPos.ketersediaan', 'Ketersediaan') + '</th>' +
    (state.canManage ? '<th class="col-action">' + MizuSite.text('staff.menuPos.aksi', 'Aksi') + '</th>' : '') +
    '</tr>';
  table.appendChild(thead);

  const tbody = el('tbody');
  pageItems.forEach((p) => tbody.appendChild(productRow(p)));
  table.appendChild(tbody);
  host.appendChild(table);

  renderPager(list.length);
}

function renderPager(total) {
  const pager = document.getElementById('pager');
  pager.innerHTML = '';
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (totalPages <= 1) return;

  const prev = el('button', 'btn-pos', '‹');
  prev.type = 'button';
  prev.disabled = state.page <= 1;
  prev.addEventListener('click', () => { state.page--; renderList(); });

  const info = el('span', 'pager-info', `Halaman ${state.page} dari ${totalPages}`);

  const next = el('button', 'btn-pos', '›');
  next.type = 'button';
  next.disabled = state.page >= totalPages;
  next.addEventListener('click', () => { state.page++; renderList(); });

  pager.appendChild(prev);
  pager.appendChild(info);
  pager.appendChild(next);
}

// ===== Muat data =====
async function load() {
  state.loading = true;
  renderSkeleton();
  try {
    const [products, categories] = await Promise.all([
      api.getProducts(),
      api.getCategories(),
    ]);
    state.products = products;
    state.categories = categories;
    setConn(true);
    populateCategorySelects();
    renderStats();
    state.loading = false;
    renderList();
  } catch (err) {
    state.loading = false;
    setConn(false);
    renderError();
  }
}

function populateCategorySelects() {
  const filter = document.getElementById('category-filter');
  const formSel = document.getElementById('f-category');

  // Filter: pertahankan opsi "Semua Kategori"
  filter.innerHTML = '';
  filter.appendChild(new Option('Semua Kategori', 'all'));
  state.categories.forEach((c) => filter.appendChild(new Option(c.name, c.id)));
  filter.value = state.category;

  // Form: daftar kategori untuk pilihan
  formSel.innerHTML = '';
  state.categories.forEach((c) => formSel.appendChild(new Option(c.name, c.id)));
}

// ===== Modal tambah/edit =====
function clearFormErrors() {
  ['name', 'category', 'price', 'stock'].forEach((k) => {
    const e = document.getElementById('err-' + k);
    if (e) { e.hidden = true; e.textContent = ''; }
  });
  ['f-name', 'f-category', 'f-price', 'f-stock'].forEach((id) => {
    const f = document.getElementById(id);
    if (f) f.classList.remove('input-error');
  });
}

function showFormError(key, message) {
  const e = document.getElementById('err-' + key);
  const f = document.getElementById('f-' + key);
  if (e) { e.textContent = message; e.hidden = false; }
  if (f) f.classList.add('input-error');
}

function openProductModal(product) {
  if (!state.canManage) return;
  clearFormErrors();
  const modal = document.getElementById('product-modal');
  const isEdit = !!product;
  state.editingId = isEdit ? product.id : null;

  document.getElementById('product-modal-title').textContent = isEdit ? 'Edit Menu' : 'Tambah Menu';
  document.getElementById('product-modal-sub').textContent = isEdit
    ? 'Perbarui detail menu. Kolom bertanda * wajib diisi.'
    : 'Isi detail menu baru. Kolom bertanda * wajib diisi.';

  document.getElementById('f-name').value = isEdit ? product.name : '';
  document.getElementById('f-price').value = isEdit ? product.price : '';
  document.getElementById('f-stock').value = isEdit && product.stock != null ? product.stock : '';
  document.getElementById('f-image').value = isEdit && product.image ? product.image : '';
  document.getElementById('f-description').value = isEdit && product.description ? product.description : '';
  document.getElementById('f-available').checked = isEdit ? !!product.is_available : true;

  const catSel = document.getElementById('f-category');
  if (isEdit) catSel.value = product.category_id;
  else if (state.categories.length) catSel.value = state.categories[0].id;

  if (!modal.open) modal.showModal();
}

function closeProductModal() {
  const modal = document.getElementById('product-modal');
  if (modal.open) modal.close();
  state.editingId = null;
}

function validateForm() {
  clearFormErrors();
  let ok = true;

  const name = document.getElementById('f-name').value.trim();
  if (!name) { showFormError('name', 'Nama menu wajib diisi.'); ok = false; }

  const catSel = document.getElementById('f-category');
  const categoryId = Number(catSel.value);
  if (!categoryId || !state.categories.some((c) => c.id === categoryId)) {
    showFormError('category', 'Pilih kategori yang valid.'); ok = false;
  }

  const priceRaw = document.getElementById('f-price').value;
  const price = Number(priceRaw);
  if (priceRaw === '' || isNaN(price) || price < 0) {
    showFormError('price', 'Harga harus berupa angka ≥ 0.'); ok = false;
  }

  const stockRaw = document.getElementById('f-stock').value;
  if (stockRaw !== '') {
    const stock = Number(stockRaw);
    if (isNaN(stock) || stock < 0) { showFormError('stock', 'Stok harus berupa angka ≥ 0.'); ok = false; }
  }

  return ok;
}

async function submitProductForm(e) {
  e.preventDefault();
  if (!state.canManage) return;
  if (!validateForm()) return;

  const saveBtn = document.getElementById('product-save');
  saveBtn.disabled = true;
  const originalText = saveBtn.textContent;
  saveBtn.textContent = MizuSite.text('staff.menuPos.menyimpan', 'Menyimpan…');

  const payload = {
    name: document.getElementById('f-name').value.trim(),
    category_id: Number(document.getElementById('f-category').value),
    price: Number(document.getElementById('f-price').value),
    description: document.getElementById('f-description').value.trim() || null,
    image: document.getElementById('f-image').value.trim() || null,
    is_available: document.getElementById('f-available').checked,
  };
  const stockRaw = document.getElementById('f-stock').value;
  if (stockRaw !== '') payload.stock = Number(stockRaw);

  try {
    if (state.editingId) {
      const updated = await api.updateProduct(state.editingId, payload);
      const idx = state.products.findIndex((x) => x.id === updated.id);
      if (idx >= 0) state.products[idx] = updated;
      showToast('Menu diperbarui', 'success');
    } else {
      const created = await api.createProduct(payload);
      state.products.push(created);
      showToast('Menu ditambahkan', 'success');
    }
    setConn(true);
    closeProductModal();
    renderStats();
    renderList();
  } catch (err) {
    setConn(false);
    showToast(err.message || 'Gagal menyimpan menu.', 'error');
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = originalText;
  }
}

// ===== Modal hapus =====
function openDeleteModal(product) {
  if (!state.canManage) return;
  state.deletingId = product.id;
  document.getElementById('delete-text').textContent =
    `"${product.name}" akan dihapus permanen. Riwayat pesanan yang sudah ada tetap aman.`;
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
  btn.textContent = MizuSite.text('staff.menuPos.menghapus', 'Menghapus…');
  const id = state.deletingId;

  try {
    await api.deleteProduct(id);
    state.products = state.products.filter((x) => x.id !== id);
    setConn(true);
    closeDeleteModal();
    renderStats();
    renderList();
    showToast('Menu dihapus', 'success');
  } catch (err) {
    setConn(false);
    showToast(err.message || 'Gagal menghapus menu.', 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = originalText;
  }
}

// ===== Peran =====
// UI hanya menyesuaikan tampilan; backend tetap penentu akhir (kasir yang
// mencoba menulis tetap ditolak 403). Bila sesi tak terjangkau, halaman
// memakai mode lihat-saja yang aman.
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

  const input = document.getElementById('search-input');
  input.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.search = input.value.trim();
      state.page = 1;
      renderList();
    }, 250);
  });

  document.getElementById('category-filter').addEventListener('change', (e) => {
    state.category = e.target.value;
    state.page = 1;
    renderList();
  });

  document.getElementById('avail-filter').addEventListener('change', (e) => {
    state.avail = e.target.value;
    state.page = 1;
    renderList();
  });

  document.getElementById('sort-select').addEventListener('change', (e) => {
    state.sort = e.target.value;
    renderList();
  });

  document.getElementById('btn-add').addEventListener('click', () => openProductModal(null));
  document.getElementById('btn-refresh').addEventListener('click', () => {
    document.getElementById('btn-refresh').classList.add('spin');
    load().finally(() => document.getElementById('btn-refresh').classList.remove('spin'));
  });

  // Modal tambah/edit
  const productModal = document.getElementById('product-modal');
  document.getElementById('product-cancel').addEventListener('click', closeProductModal);
  document.getElementById('product-form').addEventListener('submit', submitProductForm);
  productModal.addEventListener('click', (e) => { if (e.target === productModal) closeProductModal(); });

  // Modal hapus
  const deleteModal = document.getElementById('delete-modal');
  document.getElementById('delete-close').addEventListener('click', closeDeleteModal);
  document.getElementById('delete-confirm').addEventListener('click', confirmDelete);
  deleteModal.addEventListener('click', (e) => { if (e.target === deleteModal) closeDeleteModal(); });

  resolveCanManage().then((canManage) => {
    state.canManage = canManage;
    applyRoleUi();
    renderSkeleton();
    load();
  });
});
