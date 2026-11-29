// Homepage logic — featured products, categories, hero visual.

// Disimpan agar blok rupa (gaya-blok.js) bisa menghitung dari data yang sama
// tanpa memanggil ulang API.
let produkTerakhir = [];
let kategoriTerakhir = [];

document.addEventListener('DOMContentLoaded', async () => {
  await Promise.all([loadFeatured(), loadCategories()]);
  muatBlokGaya();
});

function muatBlokGaya() {
  if (!window.MizuGaya) return;
  const tersedia = produkTerakhir.filter((p) => p.is_available);
  const harga = tersedia.map((p) => Number(p.price)).filter((n) => Number.isFinite(n) && n > 0);
  const jam = window.MizuSite && window.MizuSite.data && window.MizuSite.data.contact
    ? window.MizuSite.data.contact.hours
    : '';
  window.MizuGaya.blok('pelanggan', [
    { nama: 'menu', label: 'Menu tersedia', nilai: tersedia.length ? MizuGaya.angka(tersedia.length) : null },
    { nama: 'kategori', label: 'Kategori', nilai: kategoriTerakhir.length ? MizuGaya.angka(kategoriTerakhir.length) : null },
    { nama: 'termurah', label: 'Harga mulai dari', nilai: harga.length ? MizuGaya.rupiah(Math.min.apply(null, harga)) : null },
    { nama: 'jam', label: 'Jam buka', nilai: jam || null },
  ]);
}

async function loadFeatured() {
  const container = document.getElementById('featured-grid');
  if (!container) return;

  container.innerHTML = skeletonCards(4);

  try {
    const products = await api.getProducts();
    produkTerakhir = products;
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
    kategoriTerakhir = categories;
    if (!produkTerakhir.length) produkTerakhir = products;

    container.innerHTML = '';

    categories.forEach((cat, i) => {
      const inCat = products.filter((p) => p.category_id === cat.id);
      const count = inCat.length;
      // Foto kategori diambil dari produk nyata kategori tersebut (yang tersedia
      // dan punya gambar) — tanpa emoji dan tanpa aset karangan.
      const contoh = inCat.find((p) => p.is_available && p.image) || inCat.find((p) => p.image);

      const a = document.createElement('a');
      a.href = 'menu.html?category=' + cat.id;
      a.className = 'category-chip fade-up';
      a.style.animationDelay = i * 0.05 + 's';
      a.style.setProperty('--mz-i', String(i));

      const label = document.createElement('span');
      label.className = 'chip-label';
      label.textContent = cat.name;

      const countEl = document.createElement('span');
      countEl.className = 'chip-count';
      countEl.textContent = count + ' menu';

      // Lingkaran penanda selalu dipasang supaya barisan kategori seragam:
      // foto produk nyata kalau ada, inisial nama kategori kalau tidak ada.
      const media = document.createElement('span');
      media.className = 'chip-icon';
      media.setAttribute('aria-hidden', 'true');
      if (contoh) {
        a.style.setProperty('--chip-img', 'url("' + contoh.image + '")');
      } else {
        media.classList.add('is-mono');
        media.textContent = (cat.name.trim().charAt(0) || '?').toUpperCase();
      }
      a.appendChild(media);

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
