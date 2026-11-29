// customer-orders.js — "Pesanan Saya" (V8 spec §23–29).
// Daftar pesanan milik perangkat ini diambil dari ref localStorage (mizu_active_orders),
// lalu detail tiap pesanan diambil dari API (sumber kebenaran), bukan dari localStorage.
// Reorder ("Pesan Lagi") selalu memakai harga & ketersediaan TERKINI dari server.

const ACTIVE_STATUSES = ['pending', 'confirmed', 'preparing', 'ready', 'served'];

// Entri [kunci, bawaan]: teks diambil saat dipakai, bukan saat modul dimuat.
const STATUS_LABEL = {
  pending: ['orders.statusPending', 'Menunggu Konfirmasi'],
  confirmed: ['orders.statusConfirmed', 'Dikonfirmasi'],
  preparing: ['orders.statusPreparing', 'Sedang Dimasak'],
  ready: ['orders.statusReady', 'Siap Disajikan'],
  served: ['orders.statusServed', 'Sudah Diantar'],
  completed: ['orders.statusCompleted', 'Selesai'],
  cancelled: ['orders.statusCancelled', 'Dibatalkan'],
};

function statusText(status) {
  const entry = STATUS_LABEL[status];
  return entry ? MizuSite.text(entry[0], entry[1]) : status;
}

function typeText(type) {
  if (type === 'dine_in') return MizuSite.text('orders.badgeDineIn', 'Dine In');
  if (type === 'takeaway') return MizuSite.text('orders.badgeTakeaway', 'Take Away');
  if (type === 'delivery') return MizuSite.text('orders.badgeDelivery', 'Delivery');
  return type;
}

const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  minimumFractionDigits: 0,
});

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function getOrderRefs() {
  try {
    const list = JSON.parse(localStorage.getItem('mizu_active_orders') || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function removeOrderRef(code) {
  try {
    const next = getOrderRefs().filter((r) => r.code !== code);
    localStorage.setItem('mizu_active_orders', JSON.stringify(next));
  } catch {
    /* localStorage tidak tersedia */
  }
}

function orderCard(order) {
  const card = el('div', 'order-card');

  const header = el('div', 'order-card-header');
  header.appendChild(el('span', 'order-code', order.order_code));
  header.appendChild(el('span', 'badge-status st-' + order.status, statusText(order.status)));
  card.appendChild(header);

  const metaParts = [typeText(order.order_type)];
  if (order.order_type === 'dine_in' && order.table_number) metaParts.push(MizuSite.text('orders.tableValue', 'Meja {table}', { table: order.table_number }));
  if (order.created_at) metaParts.push(order.created_at);
  metaParts.push(rupiah.format(order.total || 0));
  card.appendChild(el('div', 'order-meta', metaParts.join(' • ')));

  const items = (order.items || [])
    .map((it) => MizuSite.text('orders.itemLine', '{product} x{quantity}', { product: it.product_name, quantity: it.quantity }))
    .join(', ');
  card.appendChild(el('div', 'order-items-preview', items || MizuSite.text('orders.noItems', 'Tidak ada item.')));

  const actions = el('div', 'order-card-actions');

  const statusLink = el('a', 'btn btn-outline', MizuSite.text('orders.statusButton', 'Lihat Status'));
  statusLink.href = 'order-status.html?code=' + encodeURIComponent(order.order_code);
  actions.appendChild(statusLink);

  if (order.status === 'completed' || order.status === 'cancelled') {
    const reorderBtn = el('button', 'btn btn-primary', MizuSite.text('orders.reorderButton', 'Pesan Lagi'));
    reorderBtn.type = 'button';
    reorderBtn.addEventListener('click', () => reorder(order, reorderBtn));
    actions.appendChild(reorderBtn);
  }

  card.appendChild(actions);
  return card;
}

// Reorder memakai data produk TERKINI: harga & ketersediaan diambil ulang dari server,
// sehingga customer tidak pernah membayar harga lama dari localStorage / pesanan lama.
async function reorder(order, btn) {
  btn.disabled = true;
  const original = btn.textContent;
  btn.textContent = MizuSite.text('orders.reorderBusy', 'Menambahkan…');
  try {
    const products = await api.getProducts();
    const byId = new Map(products.map((p) => [p.id, p]));
    let added = 0;
    const skipped = [];
    (order.items || []).forEach((it) => {
      const p = byId.get(it.product_id);
      if (!p || !p.is_available) {
        skipped.push(it.product_name);
        return;
      }
      Cart.addToCart(p, it.quantity);
      added += 1;
    });

    if (added === 0) {
      showToast(MizuSite.text('orders.reorderAllGone', 'Semua item pada pesanan ini sudah tidak tersedia.'));
    } else if (skipped.length) {
      showToast(MizuSite.text('orders.reorderPartial', '{count} item ditambahkan. Tidak tersedia: {items}', { count: added, items: skipped.join(', ') }));
    } else {
      showToast(MizuSite.text('orders.reorderDone', 'Pesanan ditambahkan ke keranjang dengan harga terkini.'));
    }
    if (added > 0) window.location.href = 'cart.html';
  } catch (err) {
    showToast(err.message || MizuSite.text('orders.reorderFailed', 'Gagal memuat menu untuk pesan lagi.'));
  } finally {
    btn.disabled = false;
    btn.textContent = original;
  }
}

function setSection(sectionId, listId, orders) {
  const section = document.getElementById(sectionId);
  const list = document.getElementById(listId);
  if (!section || !list) return;
  list.innerHTML = '';
  if (!orders.length) {
    section.hidden = true;
    return;
  }
  section.hidden = false;
  orders.forEach((o) => list.appendChild(orderCard(o)));
}

async function loadOrders() {
  const refs = getOrderRefs();
  const emptyState = document.getElementById('empty-state');

  if (!refs.length) {
    setSection('active-orders-section', 'active-orders-list', []);
    setSection('history-orders-section', 'history-orders-list', []);
    if (emptyState) emptyState.hidden = false;
    return;
  }
  if (emptyState) emptyState.hidden = true;

  const settled = await Promise.all(
    refs.map((r) =>
      api
        .getOrderByCode(r.code)
        .then((order) => ({ order }))
        .catch(() => ({ order: null, code: r.code }))
    )
  );

  // Ref yang pesanan-nya sudah tidak ada di server dibuang agar daftar tidak basi.
  settled.forEach((s) => {
    if (!s.order && s.code) removeOrderRef(s.code);
  });

  const orders = settled.map((s) => s.order).filter(Boolean);
  orders.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));

  const active = orders.filter((o) => ACTIVE_STATUSES.includes(o.status));
  const history = orders.filter((o) => !ACTIVE_STATUSES.includes(o.status));

  setSection('active-orders-section', 'active-orders-list', active);
  setSection('history-orders-section', 'history-orders-list', history);

  if (!orders.length && emptyState) emptyState.hidden = false;
}

document.addEventListener('DOMContentLoaded', async () => {
  await MizuSite.ready;
  loadOrders();
  // Muat ulang saat tab kembali aktif (hemat dibanding polling terus-menerus, spec §35).
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') loadOrders();
  });
  window.addEventListener('focus', loadOrders);
});
