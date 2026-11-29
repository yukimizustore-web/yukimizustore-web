// Product detail page logic — fetch product by ID, quantity selector, add to cart.

let currentProduct = null;
let quantity = 1;

document.addEventListener('DOMContentLoaded', async () => {
  await MizuSite.ready;
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');

  if (!id) {
    showError(MizuSite.text('product.notFound', 'Produk tidak ditemukan.'));
    return;
  }

  loadProduct(id);
});

async function loadProduct(id) {
  const wrap = document.getElementById('product-detail');
  wrap.innerHTML = '<div class="state-box"><div class="spinner"></div><p>' + MizuSite.esc(MizuSite.text('product.loading', 'Sebentar, kami sedang menyiapkan menunya...')) + '</p></div>';

  try {
    currentProduct = await api.getProduct(id);
    quantity = 1;
    renderProduct(currentProduct);
  } catch (err) {
    showError(err.message || MizuSite.text('product.notFound', 'Produk tidak ditemukan.'));
  }
}

function renderProduct(product) {
  const wrap = document.getElementById('product-detail');
  wrap.innerHTML = '';

  const container = document.createElement('div');
  container.className = 'product-detail-wrap fade-up';

  // Left: image
  const imgCol = document.createElement('div');
  if (product.image) {
    const img = document.createElement('img');
    img.className = 'product-detail-img';
    img.src = product.image;
    img.alt = product.name;
    img.onerror = function () { this.replaceWith(detailPlaceholder()); };
    imgCol.appendChild(img);
  } else {
    imgCol.appendChild(detailPlaceholder());
  }

  // Right: info
  const infoCol = document.createElement('div');
  infoCol.className = 'product-detail-info';

  // Category label
  const catEl = document.createElement('p');
  catEl.className = 'pd-category';
  catEl.textContent = MizuSite.text('product.categoryFallback', 'Menu');
  infoCol.appendChild(catEl);

  api.getCategories().then((cats) => {
    const cat = cats.find((c) => c.id === product.category_id);
    if (cat) catEl.textContent = cat.name;
  }).catch(() => {});

  // Name
  const h1 = document.createElement('h1');
  h1.textContent = product.name;
  infoCol.appendChild(h1);

  // Price
  const price = document.createElement('p');
  price.className = 'pd-price';
  price.textContent = formatRupiah(product.price);
  infoCol.appendChild(price);

  // Description
  if (product.description) {
    const desc = document.createElement('p');
    desc.className = 'pd-desc';
    desc.textContent = product.description;
    infoCol.appendChild(desc);
  }

  // Meta: stock + availability
  const meta = document.createElement('div');
  meta.className = 'pd-meta';

  const stockItem = document.createElement('div');
  stockItem.className = 'pd-meta-item';
  const stockLabel = document.createElement('span');
  stockLabel.className = 'pd-meta-label';
  stockLabel.textContent = MizuSite.text('product.stockLabel', 'Stok');
  const stockVal = document.createElement('span');
  stockVal.className = 'pd-meta-value';
  stockVal.textContent = product.stock;
  stockItem.appendChild(stockLabel);
  stockItem.appendChild(stockVal);
  meta.appendChild(stockItem);

  const availItem = document.createElement('div');
  availItem.className = 'pd-meta-item';
  const availLabel = document.createElement('span');
  availLabel.className = 'pd-meta-label';
  availLabel.textContent = MizuSite.text('product.statusLabel', 'Status');
  const availVal = document.createElement('span');
  availVal.className = 'pd-meta-value ' + (product.is_available ? 'available' : 'unavailable');
  availVal.textContent = product.is_available ? MizuSite.text('product.available', 'Siap dipesan') : MizuSite.text('common.soldOut', 'Habis');
  availItem.appendChild(availLabel);
  availItem.appendChild(availVal);
  meta.appendChild(availItem);

  infoCol.appendChild(meta);

  // Extras (microcopy)
  if (product.is_available) {
    const extras = document.createElement('ul');
    extras.className = 'pd-extras';
    const items = [MizuSite.text('product.extraOne', 'Disajikan hangat'), MizuSite.text('product.extraTwo', 'Estimasi penyajian 10–15 menit')];
    items.forEach((text) => {
      const li = document.createElement('li');
      li.textContent = text;
      extras.appendChild(li);
    });
    infoCol.appendChild(extras);
  }

  // Quantity selector
  const qtyWrap = document.createElement('div');
  qtyWrap.className = 'qty-selector';

  const qtyLabel = document.createElement('label');
  qtyLabel.textContent = MizuSite.text('product.qtyLabel', 'Jumlah');
  qtyLabel.setAttribute('for', 'qty-display');
  qtyWrap.appendChild(qtyLabel);

  const qtyControls = document.createElement('div');
  qtyControls.className = 'qty-controls';

  const minusBtn = document.createElement('button');
  minusBtn.className = 'qty-btn';
  minusBtn.id = 'qty-minus';
  minusBtn.textContent = '−';
  minusBtn.setAttribute('aria-label', MizuSite.text('product.qtyMinusLabel', 'Kurangi jumlah'));
  minusBtn.addEventListener('click', () => {
    if (quantity > 1) { quantity--; updateQtyDisplay(); }
  });
  qtyControls.appendChild(minusBtn);

  const qtyDisplay = document.createElement('span');
  qtyDisplay.className = 'qty-value';
  qtyDisplay.id = 'qty-display';
  qtyDisplay.textContent = '1';
  qtyDisplay.setAttribute('aria-live', 'polite');
  qtyControls.appendChild(qtyDisplay);

  const plusBtn = document.createElement('button');
  plusBtn.className = 'qty-btn';
  plusBtn.id = 'qty-plus';
  plusBtn.textContent = '+';
  plusBtn.setAttribute('aria-label', MizuSite.text('product.qtyPlusLabel', 'Tambah jumlah'));
  plusBtn.addEventListener('click', () => {
    if (currentProduct && quantity < currentProduct.stock) { quantity++; updateQtyDisplay(); }
  });
  qtyControls.appendChild(plusBtn);

  qtyWrap.appendChild(qtyControls);
  infoCol.appendChild(qtyWrap);

  // Add to cart button
  const addBtn = document.createElement('button');
  addBtn.className = 'btn btn-primary btn-lg btn-block';
  addBtn.id = 'add-to-cart-btn';

  if (product.is_available) {
    addBtn.textContent = MizuSite.text('product.addButton', 'Tambah ke Keranjang');
    addBtn.addEventListener('click', () => {
      Cart.addToCart(product, quantity);
      flashButton(addBtn, MizuSite.text('product.addButton', 'Tambah ke Keranjang'));
      showToast(MizuSite.text('product.addedToCart', '{quantity}× {product} ditambahkan ke keranjang', { quantity: quantity, product: product.name }));
    });
  } else {
    addBtn.textContent = MizuSite.text('product.soldOutButton', 'Habis — Tidak Tersedia');
    addBtn.disabled = true;
    addBtn.classList.add('disabled');
    qtyWrap.style.display = 'none';
  }

  infoCol.appendChild(addBtn);

  container.appendChild(imgCol);
  container.appendChild(infoCol);
  wrap.appendChild(container);
}

function updateQtyDisplay() {
  const el = document.getElementById('qty-display');
  if (el) el.textContent = quantity;
}

function detailPlaceholder() {
  const div = document.createElement('div');
  div.className = 'product-detail-img-placeholder';
  div.setAttribute('aria-hidden', 'true');
  return div;
}

function showError(message) {
  const wrap = document.getElementById('product-detail');
  wrap.innerHTML = `
    <div class="state-box">
      <h3>${MizuSite.esc(message)}</h3>
      <p>${MizuSite.esc(MizuSite.text('product.notFoundText', 'Menu yang kamu cari mungkin sudah tidak tersedia.'))}</p>
      <a href="menu.html" class="btn btn-outline btn-sm">${MizuSite.esc(MizuSite.text('common.backToMenu', 'Kembali ke Menu'))}</a>
    </div>`;
}
