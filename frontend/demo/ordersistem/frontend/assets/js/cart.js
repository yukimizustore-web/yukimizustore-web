// Cart logic — module bersama untuk semua halaman.
// Menyimpan cart di localStorage agar tetap ada saat pindah halaman.
// File ini juga berisi logic halaman cart.html (guarded by element check).

const CART_KEY = 'mizu_cart';
const SERVICE_FEE = 2000; // Biaya layanan statis (demo)

const Cart = {
  getCart() {
    try {
      const raw = localStorage.getItem(CART_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  },

  saveCart(cart) {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    this.updateBadge();
  },

  addToCart(product, quantity = 1) {
    const cart = this.getCart();
    const existing = cart.find((item) => item.productId === product.id);

    if (existing) {
      existing.quantity += quantity;
    } else {
      cart.push({
        productId: product.id,
        name: product.name,
        price: product.price,
        quantity,
        image: product.image,
        categoryId: product.category_id || null,
      });
    }

    this.saveCart(cart);
  },

  removeFromCart(productId) {
    const cart = this.getCart().filter((item) => item.productId !== productId);
    this.saveCart(cart);
  },

  updateQuantity(productId, quantity) {
    const cart = this.getCart();
    const item = cart.find((i) => i.productId === productId);
    if (!item) return;

    if (quantity <= 0) {
      this.removeFromCart(productId);
      return;
    }

    item.quantity = quantity;
    this.saveCart(cart);
  },

  clearCart() {
    localStorage.removeItem(CART_KEY);
    this.updateBadge();
  },

  getCartCount() {
    return this.getCart().reduce((sum, item) => sum + item.quantity, 0);
  },

  getCartTotal() {
    return this.getCart().reduce((sum, item) => sum + item.price * item.quantity, 0);
  },

  updateBadge() {
    const count = this.getCartCount();
    const badge = document.getElementById('cart-badge');
    if (badge) {
      badge.textContent = count;
      badge.classList.add('bump');
      setTimeout(() => badge.classList.remove('bump'), 200);
    }
    const mobileBadge = document.getElementById('mobile-cart-badge');
    if (mobileBadge) {
      mobileBadge.textContent = count;
      mobileBadge.hidden = count === 0;
    }
  },
};

// ============================================
// Kalkulasi harga — dipakai di cart & checkout
// ============================================

function calculateSubtotal() {
  return Cart.getCart().reduce((sum, item) => sum + item.price * item.quantity, 0);
}

function calculateServiceFee() {
  return Cart.getCart().length > 0 ? SERVICE_FEE : 0;
}

function calculateTotal() {
  return calculateSubtotal() + calculateServiceFee();
}

// Format harga Rupiah
function formatRupiah(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

// Toast notification
function showToast(message, duration = 2400) {
  let toast = document.getElementById('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    toast.className = 'toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove('show'), duration);
}

// Button feedback: berubah jadi "✓ Ditambahkan" sesaat
function flashButton(btn, originalText) {
  btn.textContent = MizuSite.text('common.addedFeedback', '✓ Ditambahkan');
  btn.classList.add('added');
  setTimeout(() => {
    btn.textContent = originalText;
    btn.classList.remove('added');
  }, 1200);
}

// Navbar scroll effect
function initNavbarScroll() {
  const navbar = document.getElementById('navbar');
  if (!navbar) return;
  const onScroll = () => {
    navbar.classList.toggle('scrolled', window.scrollY > 10);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

// ---- Tombol "Lihat Status Pesanan" (semua halaman customer) ----
// Hanya muncul jika ada referensi pesanan yang bisa dilacak di localStorage.
function getLastOrderRef() {
  const raw = localStorage.getItem('mizu_last_order');
  if (!raw) return null;
  try {
    const ref = JSON.parse(raw);
    return ref && ref.code ? ref : null;
  } catch {
    // Format lama menyimpan kode sebagai string polos.
    return { code: raw };
  }
}

function initOrderStatusButton() {
  const nav = document.querySelector('.navbar-nav');
  if (!nav || document.getElementById('order-status-link')) return;
  const ref = getLastOrderRef();
  if (!ref) return;

  const li = document.createElement('li');
  const a = document.createElement('a');
  a.id = 'order-status-link';
  a.className = 'order-status-link';
  a.href = 'order-status.html?code=' + encodeURIComponent(ref.code);
  a.textContent = MizuSite.text('nav.statusLink', 'Status Pesanan');
  li.appendChild(a);
  nav.insertBefore(li, nav.lastElementChild || null);
}

// ---- Bottom navigation mobile (customer) ----
// Navbar atas diringkas jadi brand + cart pada layar kecil; navigasi utama
// (Home, Menu, Pesanan, Cart) dipindah ke bottom nav agar tidak sesak.
// Hanya di halaman customer utama — tidak pada alur checkout/pembayaran.
const MOBILE_NAV_PAGES = ['index.html', 'menu.html', 'cart.html', 'order-status.html'];

const MOBILE_NAV_ICONS = {
  home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/></svg>',
  menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h10"/></svg>',
  status: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h6a2 2 0 012 2v12a2 2 0 01-2 2H9a2 2 0 01-2-2V7a2 2 0 012-2z"/><path d="M9 12l2 2 4-4"/></svg>',
  cart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 01-8 0"/></svg>',
};

function initMobileNav() {
  const path = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
  if (!MOBILE_NAV_PAGES.includes(path)) return;
  if (document.getElementById('mobile-nav')) return;

  const ref = getLastOrderRef();
  const items = [
    { page: 'index.html', href: 'index.html', label: MizuSite.text('nav.homeLink', 'Beranda'), icon: MOBILE_NAV_ICONS.home },
    { page: 'menu.html', href: 'menu.html', label: MizuSite.text('nav.menuLink', 'Menu'), icon: MOBILE_NAV_ICONS.menu },
  ];
  if (ref) {
    items.push({
      page: 'order-status.html',
      href: 'order-status.html?code=' + encodeURIComponent(ref.code),
      label: MizuSite.text('nav.ordersLink', 'Pesanan'),
      icon: MOBILE_NAV_ICONS.status,
    });
  }
  items.push({ page: 'cart.html', href: 'cart.html', label: MizuSite.text('nav.cartLink', 'Keranjang'), icon: MOBILE_NAV_ICONS.cart, cart: true });

  const nav = document.createElement('nav');
  nav.id = 'mobile-nav';
  nav.className = 'mobile-nav';
  nav.setAttribute('aria-label', MizuSite.text('nav.bottomLabel', 'Navigasi bawah'));

  items.forEach((item) => {
    const link = document.createElement('a');
    link.className = 'mobile-nav-item' + (item.page === path ? ' active' : '');
    link.href = item.href;

    const icon = document.createElement('span');
    icon.className = 'mobile-nav-icon';
    icon.innerHTML = item.icon; // SVG statis, bukan data pengguna
    link.appendChild(icon);

    const label = document.createElement('span');
    label.className = 'mobile-nav-label';
    label.textContent = item.label;
    link.appendChild(label);

    if (item.cart) {
      const badge = document.createElement('span');
      badge.className = 'mobile-nav-badge';
      badge.id = 'mobile-cart-badge';
      const count = Cart.getCartCount();
      badge.textContent = count;
      badge.hidden = count === 0;
      link.appendChild(badge);
    }

    nav.appendChild(link);
  });

  document.body.appendChild(nav);
  document.body.classList.add('has-mobile-nav');
}

// ============================================
// CART PAGE (cart.html)
// ============================================

let cartCategories = []; // cache nama kategori
let pendingRemoveId = null; // item yang menunggu konfirmasi hapus

function initCartPage() {
  const itemsEl = document.getElementById('cart-items');
  if (!itemsEl) return; // bukan halaman cart

  // Muat kategori untuk label (best-effort, cart tetap tampil jika API mati)
  api.getCategories()
    .then((cats) => { cartCategories = cats; renderCartPage(); })
    .catch(() => renderCartPage());

  setupRemoveDialog();
}

function renderCartPage() {
  const cart = Cart.getCart();
  const itemsEl = document.getElementById('cart-items');
  const layoutEl = document.getElementById('cart-layout');
  const emptyEl = document.getElementById('cart-empty');
  const countEl = document.getElementById('cart-count');

  if (cart.length === 0) {
    layoutEl.hidden = true;
    emptyEl.hidden = false;
    if (countEl) countEl.textContent = '';
    return;
  }

  layoutEl.hidden = false;
  emptyEl.hidden = true;
  if (countEl) {
    const total = Cart.getCartCount();
    countEl.textContent = total + ' ' + MizuSite.text('cart.countSuffix', 'item');
  }

  itemsEl.innerHTML = '';
  cart.forEach((item) => itemsEl.appendChild(createCartItem(item)));

  renderCartSummary();
}

function createCartItem(item) {
  const row = document.createElement('article');
  row.className = 'cart-item';

  // Gambar
  const imgWrap = document.createElement('div');
  imgWrap.className = 'cart-item-img';
  if (item.image) {
    const img = document.createElement('img');
    img.src = item.image;
    img.alt = item.name;
    img.loading = 'lazy';
    img.onerror = function () { this.replaceWith(cartItemPlaceholder()); };
    imgWrap.appendChild(img);
  } else {
    imgWrap.appendChild(cartItemPlaceholder());
  }

  // Info
  const info = document.createElement('div');
  info.className = 'cart-item-info';

  const catName = getCategoryNameFromCache(item.categoryId);
  if (catName) {
    const cat = document.createElement('span');
    cat.className = 'cart-item-category';
    cat.textContent = catName;
    info.appendChild(cat);
  }

  const name = document.createElement('h3');
  name.className = 'cart-item-name';
  name.textContent = item.name;
  info.appendChild(name);

  const unitPrice = document.createElement('span');
  unitPrice.className = 'cart-item-unit';
  unitPrice.textContent = formatRupiah(item.price) + ' ' + MizuSite.text('cart.unitSuffix', '/ item');
  info.appendChild(unitPrice);

  const removeBtn = document.createElement('button');
  removeBtn.className = 'cart-item-remove';
  removeBtn.textContent = MizuSite.text('cart.removeButton', 'Hapus');
  removeBtn.setAttribute('aria-label', MizuSite.text('cart.removeLabel', 'Hapus {product} dari pesanan', { product: item.name }));
  removeBtn.addEventListener('click', () => openRemoveDialog(item));
  info.appendChild(removeBtn);

  // Kontrol kanan: qty + subtotal
  const controls = document.createElement('div');
  controls.className = 'cart-item-controls';

  const qty = document.createElement('div');
  qty.className = 'qty-controls';

  const minus = document.createElement('button');
  minus.className = 'qty-btn';
  minus.textContent = '−';
  minus.setAttribute('aria-label', MizuSite.text('cart.qtyMinusLabel', 'Kurangi quantity {product}', { product: item.name }));
  minus.addEventListener('click', () => {
    if (item.quantity <= 1) {
      openRemoveDialog(item);
    } else {
      Cart.updateQuantity(item.productId, item.quantity - 1);
      renderCartPage();
    }
  });
  qty.appendChild(minus);

  const qtyVal = document.createElement('span');
  qtyVal.className = 'qty-value';
  qtyVal.textContent = item.quantity;
  qtyVal.setAttribute('aria-live', 'polite');
  qty.appendChild(qtyVal);

  const plus = document.createElement('button');
  plus.className = 'qty-btn';
  plus.textContent = '+';
  plus.setAttribute('aria-label', MizuSite.text('cart.qtyPlusLabel', 'Tambah quantity {product}', { product: item.name }));
  plus.addEventListener('click', () => {
    Cart.updateQuantity(item.productId, item.quantity + 1);
    renderCartPage();
  });
  qty.appendChild(plus);

  controls.appendChild(qty);

  const subtotal = document.createElement('span');
  subtotal.className = 'cart-item-subtotal';
  subtotal.textContent = formatRupiah(item.price * item.quantity);
  controls.appendChild(subtotal);

  row.appendChild(imgWrap);
  row.appendChild(info);
  row.appendChild(controls);

  return row;
}

function cartItemPlaceholder() {
  const div = document.createElement('div');
  div.className = 'cart-item-placeholder';
  div.setAttribute('aria-hidden', 'true');
  return div;
}

function renderCartSummary() {
  setSummaryValues(
    document.getElementById('cart-summary'),
    calculateSubtotal(),
    calculateServiceFee(),
    calculateTotal()
  );
}

// Dipakai juga oleh checkout.js
function setSummaryValues(container, subtotal, fee, total) {
  if (!container) return;
  const subEl = container.querySelector('[data-summary="subtotal"]');
  const feeEl = container.querySelector('[data-summary="fee"]');
  const totalEl = container.querySelector('[data-summary="total"]');
  if (subEl) subEl.textContent = formatRupiah(subtotal);
  if (feeEl) feeEl.textContent = formatRupiah(fee);
  if (totalEl) totalEl.textContent = formatRupiah(total);
}

function getCategoryNameFromCache(id) {
  const cat = cartCategories.find((c) => c.id === id);
  return cat ? cat.name : null;
}

// ---- Remove confirmation dialog (bukan window.confirm) ----

function setupRemoveDialog() {
  const dialog = document.getElementById('remove-dialog');
  if (!dialog) return;

  dialog.querySelector('[data-action="cancel"]').addEventListener('click', () => {
    pendingRemoveId = null;
    dialog.close();
  });

  dialog.querySelector('[data-action="confirm"]').addEventListener('click', () => {
    if (pendingRemoveId !== null) {
      Cart.removeFromCart(pendingRemoveId);
      pendingRemoveId = null;
      dialog.close();
      renderCartPage();
      showToast(MizuSite.text('cart.removedToast', 'Item dihapus dari pesanan'));
    }
  });

  // Tutup saat klik backdrop
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) {
      pendingRemoveId = null;
      dialog.close();
    }
  });
}

function openRemoveDialog(item) {
  const dialog = document.getElementById('remove-dialog');
  if (!dialog) {
    // Fallback jika dialog tidak ada: hapus langsung
    Cart.removeFromCart(item.productId);
    renderCartPage();
    return;
  }
  pendingRemoveId = item.productId;
  const nameEl = dialog.querySelector('[data-remove-name]');
  if (nameEl) nameEl.textContent = item.name;
  dialog.showModal();
}

// Init saat DOM ready
document.addEventListener('DOMContentLoaded', async () => {
  await MizuSite.ready;
  Cart.updateBadge();
  initNavbarScroll();
  initOrderStatusButton();
  initMobileNav();
  initCartPage();
});
