// Homepage logic — featured products, categories, hero visual.

document.addEventListener('DOMContentLoaded', async () => {
  await Promise.all([loadFeatured(), loadCategories()]);
});

async function loadFeatured() {
  const container = document.getElementById('featured-grid');
  if (!container) return;

  container.innerHTML = skeletonCards(4);

  try {
    const products = await api.getProducts();
    const featured = products.filter((p) => p.is_available).slice(0, 4);

    if (featured.length === 0) {
      container.innerHTML = emptyState('Belum ada menu tersedia saat ini.');
      return;
    }

    container.innerHTML = '';
    featured.forEach((product, i) => {
      const card = createFeaturedCard(product);
      card.style.animationDelay = i * 0.06 + 's';
      container.appendChild(card);
    });

    // Hero visual: gunakan gambar produk pertama yang tersedia
    loadHeroVisual(featured[0]);
  } catch (err) {
    container.innerHTML = errorState('loadFeatured()');
  }
}

function loadHeroVisual(product) {
  const heroVisual = document.getElementById('hero-visual');
  if (!heroVisual || !product || !product.image) return;

  const img = new Image();
  img.src = product.image;
  img.alt = product.name;
  img.onload = () => {
    heroVisual.innerHTML = '';
    heroVisual.appendChild(img);
  };
  // Jika gambar gagal dimuat, biarkan placeholder tetap tampil
}

async function loadCategories() {
  const container = document.getElementById('categories-row');
  if (!container) return;

  try {
    const [categories, products] = await Promise.all([
      api.getCategories(),
      api.getProducts(),
    ]);

    container.innerHTML = '';
    const icons = { Makanan: '🍛', Minuman: '🍵', Snack: '🍟', Dessert: '🍰' };

    categories.forEach((cat, i) => {
      const count = products.filter((p) => p.category_id === cat.id).length;
      const a = document.createElement('a');
      a.href = 'menu.html?category=' + cat.id;
      a.className = 'category-chip fade-up';
      a.style.animationDelay = i * 0.05 + 's';

      const icon = document.createElement('span');
      icon.className = 'chip-icon';
      icon.textContent = icons[cat.name] || '🍽️';
      icon.setAttribute('aria-hidden', 'true');

      const label = document.createElement('span');
      label.className = 'chip-label';
      label.textContent = cat.name;

      const countEl = document.createElement('span');
      countEl.className = 'chip-count';
      countEl.textContent = count + ' menu';

      a.appendChild(icon);
      a.appendChild(label);
      a.appendChild(countEl);
      container.appendChild(a);
    });
  } catch {
    container.innerHTML = emptyState('Kategori tidak dapat dimuat.');
  }
}

function createFeaturedCard(product) {
  const card = document.createElement('a');
  card.href = 'product.html?id=' + product.id;
  card.className = 'card featured-card fade-up';

  const imgWrap = document.createElement('div');
  if (product.image) {
    const img = document.createElement('img');
    img.className = 'card-img';
    img.src = product.image;
    img.alt = product.name;
    img.loading = 'lazy';
    img.onerror = function () { this.replaceWith(imgPlaceholder()); };
    imgWrap.appendChild(img);
  } else {
    imgWrap.appendChild(imgPlaceholder());
  }

  const body = document.createElement('div');
  body.className = 'card-body';

  const name = document.createElement('span');
  name.className = 'card-name';
  name.textContent = product.name;

  const price = document.createElement('span');
  price.className = 'card-price';
  price.textContent = formatRupiah(product.price);

  body.appendChild(name);
  body.appendChild(price);
  card.appendChild(imgWrap);
  card.appendChild(body);

  return card;
}

function imgPlaceholder() {
  const div = document.createElement('div');
  div.className = 'card-img-placeholder';
  div.setAttribute('aria-hidden', 'true');
  div.textContent = '🍽️';
  return div;
}

function skeletonCards(count) {
  let html = '';
  for (let i = 0; i < count; i++) {
    html += `
      <div class="skeleton-card">
        <div class="skeleton skeleton-img"></div>
        <div class="skeleton-body">
          <div class="skeleton skeleton-line"></div>
          <div class="skeleton skeleton-line short"></div>
        </div>
      </div>`;
  }
  return html;
}

function emptyState(message) {
  return `<div class="state-box" style="grid-column:1/-1"><p>${message}</p></div>`;
}

function errorState(retryFn) {
  return `
    <div class="state-box" style="grid-column:1/-1">
      <h3>Menu sedang sulit dimuat</h3>
      <p>Periksa koneksi lalu coba lagi.</p>
      <button class="btn btn-outline btn-sm" onclick="${retryFn}">Coba Lagi</button>
    </div>`;
}
