// Checkout page logic — form customer, order type, payment demo, validasi, review,
// dan submit order ke POST /api/orders (V5).

// Konstanta modul dievaluasi sebelum MizuSite.ready, jadi label diambil lewat
// fungsi yang berjalan saat teks dibutuhkan.
function orderTypeText(type) {
  if (type === 'dine_in') return MizuSite.text('checkout.dineIn', 'Makan di tempat');
  if (type === 'takeaway') return MizuSite.text('checkout.takeaway', 'Bawa pulang');
  return type;
}

function paymentLabel(method) {
  if (method === 'cash') return MizuSite.text('checkout.cash', 'Bayar di Kasir');
  if (method === 'qris') return MizuSite.text('checkout.qris', 'QRIS / E-Wallet / Transfer Bank');
  return method;
}

let checkoutData = null;

document.addEventListener('DOMContentLoaded', async () => {
  if (!document.getElementById('checkout-form')) return; // bukan halaman checkout
  await MizuSite.ready;

  const cart = Cart.getCart();
  if (cart.length === 0) {
    showEmptyCheckout();
    return;
  }

  renderCheckoutSummary();
  setupOrderTypeToggle();
  setupFormSubmit();
  setupReviewButtons();
  setupPaymentNotice();
});

// Catatan mode pembayaran mengikuti /api/payments/config — jangan mengklaim
// online aktif bila server belum dikonfigurasi.
async function setupPaymentNotice() {
  const notice = document.querySelector('.demo-notice');
  if (!notice) return;
  try {
    const cfg = await api.getPaymentConfig();
    if (!cfg) return;
    if (cfg.mode !== 'live') return; // demo: teks demo bawaan sudah benar
    notice.textContent = cfg.liveConfigured
      ? MizuSite.text('checkout.demoNoticeLive', 'Pembayaran online aktif. Setelah checkout kamu diarahkan ke halaman pembayaran aman; nominal mengikuti total tagihan.')
      : MizuSite.text('checkout.demoNoticePending', 'Pembayaran online belum dikonfigurasi di server. Pilih bayar di kasir atau hubungi petugas.');
  } catch {
    // Biarkan teks demo bawaan; lebih aman daripada mengklaim live.
  }
}

// ---- Empty state jika cart kosong ----
function showEmptyCheckout() {
  const main = document.querySelector('main .container');
  main.innerHTML = `
    <div class="empty-cart">
      <div class="empty-cart-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24"><path d="M3.5 8.5h17l-1.7 9a2 2 0 0 1-2 1.7H7.2a2 2 0 0 1-2-1.7z"/><path d="M8.5 8.5 12 3l3.5 5.5"/></svg>
      </div>
      <h2>${MizuSite.esc(MizuSite.text('checkout.emptyTitle', 'Belum ada yang bisa di-checkout.'))}</h2>
      <p>${MizuSite.esc(MizuSite.text('checkout.emptyText', 'Keranjangmu masih kosong. Pilih menu dulu, ya.'))}</p>
      <a href="menu.html" class="btn btn-primary">${MizuSite.esc(MizuSite.text('checkout.emptyButton', 'Lihat Menu'))}</a>
    </div>`;
}

// ---- Summary di sidebar checkout ----
function renderCheckoutSummary() {
  const listEl = document.getElementById('checkout-items');
  const cart = Cart.getCart();

  listEl.innerHTML = '';
  cart.forEach((item) => {
    const row = document.createElement('div');
    row.className = 'checkout-item';

    const name = document.createElement('span');
    name.className = 'checkout-item-name';
    name.textContent = MizuSite.text('checkout.itemLine', '{product} × {quantity}', {
      product: item.name,
      quantity: item.quantity,
    });

    const price = document.createElement('span');
    price.className = 'checkout-item-price';
    price.textContent = formatRupiah(item.price * item.quantity);

    row.appendChild(name);
    row.appendChild(price);
    listEl.appendChild(row);
  });

  setSummaryValues(
    document.getElementById('checkout-summary'),
    calculateSubtotal(),
    calculateServiceFee(),
    calculateTotal()
  );
}

// ---- Toggle field meja berdasarkan order type ----
// Copy "Bayar di Kasir" juga menyesuaikan tipe pesanan (spec revisi §1):
// Dine In  -> bayar setelah pesanan sampai di meja.
// Takeaway -> bayar saat mengambil pesanan di kasir.
function cashCopy(type) {
  if (type === 'dine_in') {
    return MizuSite.text('checkout.cashDineIn', 'Bayar setelah pesanan sampai di meja.');
  }
  if (type === 'takeaway') {
    return MizuSite.text('checkout.cashTakeaway', 'Bayar saat mengambil pesanan di kasir.');
  }
  return MizuSite.text('checkout.cashDesc', 'Bayar setelah pesanan siap.');
}

function setupOrderTypeToggle() {
  const radios = document.querySelectorAll('input[name="order_type"]');
  const tableGroup = document.getElementById('table-field');
  const cashDesc = document.getElementById('cash-desc');

  const sync = () => {
    const selected = document.querySelector('input[name="order_type"]:checked');
    const type = selected ? selected.value : null;
    const isDineIn = type === 'dine_in';
    tableGroup.hidden = !isDineIn;
    const tableInput = document.getElementById('table_number');
    if (tableInput) tableInput.required = isDineIn;
    if (cashDesc) cashDesc.textContent = cashCopy(type);
  };

  radios.forEach((r) => r.addEventListener('change', sync));
  sync();

  // Auto-fill nomor meja dari QR code meja (spec §5, §29)
  const params = new URLSearchParams(window.location.search);
  const qrTable = params.get('table') || localStorage.getItem('mizu_qr_table');
  if (qrTable) {
    localStorage.setItem('mizu_qr_table', qrTable);
    const dineInRadio = document.querySelector('input[name="order_type"][value="dine_in"]');
    if (dineInRadio) {
      dineInRadio.checked = true;
      sync();
    }
    const tableInput = document.getElementById('table_number');
    if (tableInput) {
      tableInput.value = qrTable;
      tableInput.readOnly = true;
      if (!document.getElementById('table-qr-badge')) {
        const badge = document.createElement('small');
        badge.id = 'table-qr-badge';
        badge.className = 'qr-table-badge';
        badge.textContent = MizuSite.text('checkout.qrBadge', '✓ Terisi otomatis dari scan QR Meja {table}', { table: qrTable });
        tableGroup.appendChild(badge);
      }
    }
  }
}

// ---- Validasi + submit form ----
function setupFormSubmit() {
  const form = document.getElementById('checkout-form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    clearErrors();

    const name = document.getElementById('customer_name').value.trim();
    const phone = document.getElementById('customer_phone').value.trim();
    const orderType = document.querySelector('input[name="order_type"]:checked');
    const tableNumber = document.getElementById('table_number').value.trim();
    const note = document.getElementById('customer_note').value.trim();
    const payment = document.querySelector('input[name="payment_method"]:checked');

    let valid = true;

    if (!name) {
      showFieldError('customer_name', MizuSite.text('checkout.errName', 'Nama belum diisi.'));
      valid = false;
    }

    if (!phone) {
      showFieldError('customer_phone', MizuSite.text('checkout.errPhone', 'Nomor WhatsApp belum diisi.'));
      valid = false;
    } else if (!isValidPhone(phone)) {
      showFieldError('customer_phone', MizuSite.text('checkout.errPhoneFormat', 'Format nomor WhatsApp belum sesuai. Contoh: 081234567890'));
      valid = false;
    }

    if (!orderType) {
      showGroupError('order-type-group', MizuSite.text('checkout.errType', 'Pilih tipe pesanan terlebih dahulu.'));
      valid = false;
    }

    if (orderType && orderType.value === 'dine_in' && !tableNumber) {
      showFieldError('table_number', MizuSite.text('checkout.errTable', 'Nomor meja belum diisi.'));
      valid = false;
    }

    if (!payment) {
      showGroupError('payment-group', MizuSite.text('checkout.errPayment', 'Pilih metode pembayaran.'));
      valid = false;
    }

    if (!valid) {
      const firstError = form.querySelector('.form-error.visible');
      if (firstError) firstError.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    checkoutData = {
      name,
      phone,
      orderType: orderType.value,
      tableNumber: orderType.value === 'dine_in' ? tableNumber : null,
      note,
      payment: payment.value,
    };

    renderReview();
  });
}

function isValidPhone(phone) {
  const cleaned = phone.replace(/[\s-]/g, '');
  return /^(\+62|62|0)8\d{7,12}$/.test(cleaned);
}

// ---- Error inline ----
function showFieldError(inputId, message) {
  const input = document.getElementById(inputId);
  const errorEl = document.getElementById(inputId + '-error');
  if (errorEl) {
    errorEl.textContent = message;
    errorEl.classList.add('visible');
  }
  if (input) input.classList.add('input-error');
}

function showGroupError(groupId, message) {
  const group = document.getElementById(groupId);
  if (!group) return;
  const errorEl = group.querySelector('.form-error');
  if (errorEl) {
    errorEl.textContent = message;
    errorEl.classList.add('visible');
  }
}

function clearErrors() {
  document.querySelectorAll('.form-error').forEach((el) => {
    el.classList.remove('visible');
    el.textContent = '';
  });
  document.querySelectorAll('.input-error').forEach((el) => {
    el.classList.remove('input-error');
  });
}

// ---- Review step ----
function renderReview() {
  const formStep = document.getElementById('checkout-form-step');
  const reviewStep = document.getElementById('review-step');

  // Isi detail review
  setReviewRow('review-name', checkoutData.name);
  setReviewRow('review-phone', checkoutData.phone);
  setReviewRow('review-order-type', orderTypeText(checkoutData.orderType));
  const tableLabel = document.getElementById('review-table-label');
  if (checkoutData.orderType === 'dine_in') {
    if (tableLabel) tableLabel.textContent = MizuSite.text('checkout.labelTable', 'Meja');
    setReviewRow('review-table', checkoutData.tableNumber
      ? MizuSite.text('checkout.tableValue', 'Meja {table}', { table: checkoutData.tableNumber })
      : '—');
  } else {
    if (tableLabel) tableLabel.textContent = MizuSite.text('checkout.labelPickup', 'Pengambilan');
    setReviewRow('review-table', MizuSite.text('checkout.pickupValue', 'Ambil di kasir setelah siap'));
  }
  setReviewRow('review-payment', reviewPaymentText(checkoutData.payment, checkoutData.orderType));
  setReviewRow('review-note', checkoutData.note || '—');

  refreshReviewItems();

  formStep.hidden = true;
  reviewStep.hidden = false;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Render ulang daftar item + ringkasan review dari cart terkini.
// Dipakai saat awal review dan setelah cart disinkronkan ulang (V7).
function refreshReviewItems() {
  const itemsEl = document.getElementById('review-items');
  itemsEl.innerHTML = '';
  Cart.getCart().forEach((item) => {
    const row = document.createElement('div');
    row.className = 'checkout-item';

    const name = document.createElement('span');
    name.className = 'checkout-item-name';
    name.textContent = MizuSite.text('checkout.itemLine', '{product} × {quantity}', {
      product: item.name,
      quantity: item.quantity,
    });

    const price = document.createElement('span');
    price.className = 'checkout-item-price';
    price.textContent = formatRupiah(item.price * item.quantity);

    row.appendChild(name);
    row.appendChild(price);
    itemsEl.appendChild(row);
  });

  setSummaryValues(
    document.getElementById('review-summary'),
    calculateSubtotal(),
    calculateServiceFee(),
    calculateTotal()
  );
}

function setReviewRow(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

// Teks pembayaran untuk review: label metode + penjelasan sesuai tipe pesanan.
function reviewPaymentText(payment, orderType) {
  const label = paymentLabel(payment);
  if (payment !== 'cash') return label;
  return MizuSite.text('checkout.paymentValue', '{payment} — {detail}', {
    payment: label,
    detail: cashCopy(orderType),
  });
}

function setupReviewButtons() {
  const backBtn = document.getElementById('review-back');
  const confirmBtn = document.getElementById('review-confirm');

  backBtn.addEventListener('click', () => {
    document.getElementById('review-step').hidden = true;
    document.getElementById('checkout-form-step').hidden = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  confirmBtn.addEventListener('click', submitOrder);
}

// ---- Submit order ke backend (V5) ----
let isSubmitting = false;

// ---- V7: sinkronisasi menu sebelum submit ----
// Harga & ketersediaan bersifat otoritatif di backend. Sebelum mengirim,
// kita cocokkan cart dengan data produk terbaru agar customer mendapat pesan
// jelas bila ada menu yang habis atau harganya berubah — bukan error generik.
async function revalidateCart() {
  let products;
  try {
    products = await api.getProducts();
  } catch {
    // Data terbaru gagal diambil; backend tetap memvalidasi saat submit.
    return { ok: true };
  }

  const byId = new Map(products.map((p) => [p.id, p]));
  const cart = Cart.getCart();
  const removed = [];
  const priceChanged = [];
  const next = [];

  cart.forEach((item) => {
    const p = byId.get(item.productId);
    if (!p || !p.is_available) {
      removed.push(item.name);
      return;
    }
    if (Number(p.price) !== Number(item.price)) {
      priceChanged.push(item.name);
      item.price = Number(p.price);
    }
    item.name = p.name;
    item.categoryId = p.category_id || null;
    if (p.image) item.image = p.image;
    next.push(item);
  });

  if (removed.length === 0 && priceChanged.length === 0) {
    return { ok: true };
  }

  Cart.saveCart(next);

  if (next.length === 0) {
    return {
      ok: false,
      empty: true,
      message: MizuSite.text('checkout.allGone', 'Semua item di pesananmu sudah tidak tersedia. Silakan pilih menu lain.'),
    };
  }

  const parts = [];
  if (removed.length) {
    parts.push(MizuSite.text('checkout.removedItems', '{items} sudah tidak tersedia dan dikeluarkan dari pesanan.', { items: removed.join(', ') }));
  }
  if (priceChanged.length) {
    parts.push(MizuSite.text('checkout.priceUpdated', 'Harga diperbarui untuk: {items}.', { items: priceChanged.join(', ') }));
  }
  return { ok: false, empty: false, message: parts.join(' ') };
}

async function submitOrder() {
  if (isSubmitting) return;
  isSubmitting = true;

  const btn = document.getElementById('review-confirm');
  const originalText = btn.textContent;
  btn.disabled = true;
  btn.textContent = MizuSite.text('checkout.sendingButton', 'Mengirim Pesanan...');
  hideSubmitError();

  // Pastikan cart masih sinkron dengan menu terbaru sebelum mengirim.
  const check = await revalidateCart();
  if (!check.ok) {
    if (check.empty) {
      showSubmitError(check.message);
      setTimeout(() => { window.location.href = 'menu.html'; }, 2200);
      return;
    }
    refreshReviewItems(); // tampilkan item & total terbaru
    showSubmitError(check.message);
    const errEl = document.getElementById('submit-error');
    if (errEl) errEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    btn.disabled = false;
    btn.textContent = originalText;
    isSubmitting = false;
    return;
  }

  const payload = {
    customer_name: checkoutData.name,
    customer_phone: checkoutData.phone,
    order_type: checkoutData.orderType,
    table_number: checkoutData.tableNumber,
    customer_note: checkoutData.note,
    payment_method: checkoutData.payment,
    items: Cart.getCart().map((item) => ({
      product_id: item.productId,
      quantity: item.quantity,
    })),
  };

  try {
    const order = await api.createOrder(payload);
    saveOrderRef(order);
    Cart.clearCart();
    // QRIS diarahkan ke halaman pembayaran; metode lain langsung ke status.
    const target =
      checkoutData.payment === 'qris'
        ? 'payment.html?code=' + encodeURIComponent(order.order_code)
        : 'order-status.html?code=' + encodeURIComponent(order.order_code);
    window.location.href = target;
  } catch (err) {
    // Detail error server tidak ditampilkan ke customer.
    showSubmitError(MizuSite.text('checkout.submitError', 'Pesanan belum berhasil dikirim. Coba lagi sebentar.'));
    btn.disabled = false;
    btn.textContent = originalText;
    isSubmitting = false;
  }
}

// Simpan referensi pesanan terakhir + daftar pesanan aktif (localStorage).
// Hanya kode & id (tidak ada data sensitif) untuk membuka halaman status.
function saveOrderRef(order) {
  const ref = {
    code: order.order_code,
    id: order.order_id != null ? order.order_id : null,
    at: Date.now(),
  };
  try {
    localStorage.setItem('mizu_last_order', JSON.stringify(ref));
    const list = JSON.parse(localStorage.getItem('mizu_active_orders') || '[]');
    const next = list.filter((r) => r.code !== ref.code);
    next.unshift(ref);
    localStorage.setItem('mizu_active_orders', JSON.stringify(next.slice(0, 10)));
  } catch {
    // localStorage tidak tersedia -> abaikan, status tetap bisa dibuka via kode.
  }
}

function showSubmitError(message) {
  const el = document.getElementById('submit-error');
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
}

function hideSubmitError() {
  const el = document.getElementById('submit-error');
  if (!el) return;
  el.textContent = '';
  el.hidden = true;
}
