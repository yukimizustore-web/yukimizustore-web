// Menu page logic — fetch products & categories, filter, search, add to cart.

let allProducts = [];
let allCategories = [];
let activeCategory = null;
let searchQuery = '';
let debounceTimer = null;

document.addEventListener('DOMContentLoaded', async () => {
  await MizuSite.ready;
  const params = new URLSearchParams(window.location.search);
  const catParam = params.get('category');
  if (catParam) activeCategory = Number(catParam);

  const tableParam = params.get('table');
  if (tableParam) {
    localStorage.setItem('mizu_qr_table', tableParam.trim());
    showToast(MizuSite.text('menu.tableDetected', 'Dine In: Meja {table} terdeteksi.', { table: tableParam.trim() }));
  }

  await Promise.all([loadCategories(), loadProducts()]);
  setupSearch();
});

// Helpers Favorit (V8 spec §26)
function getFavorites() {
  try {
    return JSON.parse(localStorage.getItem('mizu_favorites') || '[]');
  } catch {
    return [];
  }
}

function toggleFavorite(id) {
  let favs = getFavorites();
  if (favs.includes(id)) {
    favs = favs.filter((x) => x !== id);
  } else {
    favs.push(id);
  }
  localStorage.setItem('mizu_favorites', JSON.stringify(favs));
}

async function loadCategories() {
  const tabsEl = document.getElementById('filter-tabs');
  if (!tabsEl) return;

  try {
    allCategories = await api.getCategories();
    renderTabs();
  } catch {
    tabsEl.innerHTML = '';
  }
}

function renderTabs() {
  const tabsEl = document.getElementById('filter-tabs');
  tabsEl.innerHTML = '';

  const allTab = document.createElement('button');
  allTab.className = 'filter-tab' + (activeCategory === null ? ' active' : '');
  allTab.textContent = MizuSite.text('menu.allTab', 'Semua');
  allTab.setAttribute('aria-pressed', activeCategory === null);
  allTab.addEventListener('click', () => {
    activeCategory = null;
    renderTabs();
    applyFilters();
  });
  tabsEl.appendChild(allTab);

  allCategories.forEach((cat) => {
    const btn = document.createElement('button');
    btn.className = 'filter-tab' + (activeCategory === cat.id ? ' active' : '');
    btn.textContent = cat.name;
    btn.setAttribute('aria-pressed', activeCategory === cat.id);
    btn.addEventListener('click', () => {
      activeCategory = cat.id;
      renderTabs();
      applyFilters();
    });
    tabsEl.appendChild(btn);
  });

  // Tab Favorit (spec §26)
  const favTab = document.createElement('button');
  favTab.className = 'filter-tab' + (activeCategory === 'favorites' ? ' active' : '');
  favTab.innerHTML =
    '<svg class="filter-tab-icon" viewBox="0 0 24 24" aria-hidden="true">' +
    '<path d="M12 20s-7-4.4-7-9a3.8 3.8 0 017-2.1A3.8 3.8 0 0119 11c0 4.6-7 9-7 9z"/></svg>' +
    MizuSite.text('menu.favoritesTab', 'Favorit');
  favTab.setAttribute('aria-pressed', activeCategory === 'favorites');
  favTab.addEventListener('click', () => {
    activeCategory = 'favorites';
    renderTabs();
    applyFilters();
  });
  tabsEl.appendChild(favTab);
}

async function loadProducts() {
  const grid = document.getElementById('product-grid');
  grid.innerHTML = skeletonCards(8);

  try {
    allProducts = await api.getProducts();
    applyFilters();
  } catch (err) {
    grid.innerHTML = `
      <div class="state-box" style="grid-column:1/-1">
        <h3>${MizuSite.esc(MizuSite.text('menu.errorTitle', 'Menu sedang sulit dimuat'))}</h3>
        <p>${MizuSite.esc(MizuSite.text('menu.errorText', 'Periksa koneksi lalu coba lagi.'))}</p>
        <button class="btn btn-outline btn-sm" onclick="loadProducts()">${MizuSite.esc(MizuSite.text('menu.retryButton', 'Coba Lagi'))}</button>
      </div>`;
  }
}

function applyFilters() {
  const grid = document.getElementById('product-grid');
  let filtered = allProducts;

  if (activeCategory === 'favorites') {
    const favs = getFavorites();
    filtered = filtered.filter((p) => favs.includes(p.id));
  } else if (activeCategory !== null) {
    filtered = filtered.filter((p) => p.category_id === activeCategory);
  }

  if (searchQuery.trim()) {
    const q = searchQuery.trim().toLowerCase();
    filtered = filtered.filter((p) => p.name.toLowerCase().includes(q));
  }

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div class="state-box" style="grid-column:1/-1">
        <h3>${MizuSite.esc(activeCategory === 'favorites' ? MizuSite.text('menu.emptyFavoritesTitle', 'Belum ada menu favorit') : MizuSite.text('menu.emptySearchTitle', 'Belum menemukan yang kamu cari'))}</h3>
        <p>${MizuSite.esc(activeCategory === 'favorites' ? MizuSite.text('menu.emptyFavoritesText', 'Tekan ikon hati pada menu untuk menambahkan ke daftar favorit.') : MizuSite.text('menu.emptySearchText', 'Yuk coba kata kunci lain atau lihat semua menu.'))}</p>
        <button class="btn btn-outline btn-sm" onclick="resetFilters()">${MizuSite.esc(MizuSite.text('menu.resetButton', 'Lihat Semua Menu'))}</button>
      </div>`;
    return;
  }

  grid.innerHTML = '';
  filtered.forEach((product, i) => {
    const card = createProductCard(product);
    card.style.animationDelay = Math.min(i * 0.04, 0.3) + 's';
    grid.appendChild(card);
  });
}

function resetFilters() {
  activeCategory = null;
  searchQuery = '';
  const input = document.getElementById('search-input');
  if (input) input.value = '';
  renderTabs();
  applyFilters();
}

function setupSearch() {
  const input = document.getElementById('search-input');
  if (!input) return;

  input.addEventListener('input', (e) => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      searchQuery = e.target.value;
      applyFilters();
    }, 300);
  });
}

function createProductCard(product) {
  const card = document.createElement('article');
  card.className = 'card product-card fade-up';

  // Image
  const imgWrap = document.createElement('div');
  imgWrap.className = 'card-img-wrap';

  if (product.image) {
    const img = document.createElement('img');
    img.src = product.image;
    img.alt = product.name;
    img.loading = 'lazy';
    img.onerror = function () { this.replaceWith(cardPlaceholder()); };
    imgWrap.appendChild(img);
  } else {
    imgWrap.appendChild(cardPlaceholder());
  }

  if (!product.is_available) {
    const badge = document.createElement('span');
    badge.className = 'sold-out-badge';
    badge.textContent = MizuSite.text('common.soldOut', 'Habis');
    imgWrap.appendChild(badge);
  }

  // Tombol Favorit (spec §26)
  const favs = getFavorites();
  const isFav = favs.includes(product.id);
  const favBtn = document.createElement('button');
  favBtn.type = 'button';
  favBtn.className = 'fav-btn' + (isFav ? ' active' : '');
  favBtn.setAttribute('aria-label', isFav ? MizuSite.text('menu.favoriteRemoveLabel', 'Hapus dari favorit') : MizuSite.text('menu.favoriteAddLabel', 'Tambah ke favorit'));
  favBtn.setAttribute('aria-pressed', String(isFav));
  favBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.9z"/></svg>';
  favBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleFavorite(product.id);
    const nowFav = getFavorites().includes(product.id);
    favBtn.className = 'fav-btn' + (nowFav ? ' active' : '');
    favBtn.setAttribute('aria-pressed', String(nowFav));
    favBtn.setAttribute('aria-label', nowFav ? MizuSite.text('menu.favoriteRemoveLabel', 'Hapus dari favorit') : MizuSite.text('menu.favoriteAddLabel', 'Tambah ke favorit'));
    showToast(nowFav ? MizuSite.text('menu.favoriteAdded', 'Ditambahkan ke favorit: {product}', { product: product.name }) : MizuSite.text('menu.favoriteRemoved', 'Dihapus dari favorit: {product}', { product: product.name }));
    if (activeCategory === 'favorites') {
      applyFilters();
    }
  });
  imgWrap.appendChild(favBtn);

  // Body
  const body = document.createElement('div');
  body.className = 'card-body';

  const catName = getCategoryName(product.category_id);
  if (catName) {
    const catEl = document.createElement('span');
    catEl.className = 'card-category';
    catEl.textContent = catName;
    body.appendChild(catEl);
  }

  const name = document.createElement('h3');
  name.className = 'card-name';
  name.textContent = product.name;
  body.appendChild(name);

  if (product.description) {
    const desc = document.createElement('p');
    desc.className = 'card-desc';
    desc.textContent = product.description;
    body.appendChild(desc);
  }

  // Footer
  const footer = document.createElement('div');
  footer.className = 'card-footer';

  const price = document.createElement('span');
  price.className = 'card-price';
  price.textContent = formatRupiah(product.price);
  footer.appendChild(price);

  const actions = document.createElement('div');
  actions.className = 'card-actions';

  const detailLink = document.createElement('a');
  detailLink.href = 'product.html?id=' + product.id;
  detailLink.className = 'btn btn-outline btn-sm';
  detailLink.textContent = MizuSite.text('menu.detailButton', 'Detail');
  actions.appendChild(detailLink);

  const addBtn = document.createElement('button');
  addBtn.className = 'btn btn-primary btn-sm';
  if (product.is_available) {
    addBtn.textContent = MizuSite.text('menu.addButton', '+ Tambah');
    addBtn.addEventListener('click', (e) => {
      e.preventDefault();
      Cart.addToCart(product, 1);
      flashButton(addBtn, MizuSite.text('menu.addButton', '+ Tambah'));
      showToast(MizuSite.text('menu.addedToCart', '{product} ditambahkan ke keranjang', { product: product.name }));
    });
  } else {
    addBtn.textContent = MizuSite.text('common.soldOut', 'Habis');
    addBtn.disabled = true;
    addBtn.classList.add('disabled');
  }
  actions.appendChild(addBtn);

  footer.appendChild(actions);
  body.appendChild(footer);
  card.appendChild(imgWrap);
  card.appendChild(body);

  return card;
}

function cardPlaceholder() {
  const div = document.createElement('div');
  div.className = 'img-placeholder';
  div.setAttribute('aria-hidden', 'true');
  return div;
}

function getCategoryName(id) {
  const cat = allCategories.find((c) => c.id === id);
  return cat ? cat.name : null;
}

function skeletonCards(count) {
  let html = '';
  for (let i = 0; i < count; i++) {
    html += `
      <div class="skeleton-card">
        <div class="skeleton skeleton-img"></div>
        <div class="skeleton-body">
          <div class="skeleton skeleton-line short"></div>
          <div class="skeleton skeleton-line"></div>
          <div class="skeleton skeleton-line"></div>
          <div class="skeleton skeleton-line short"></div>
        </div>
      </div>`;
  }
  return html;
}
