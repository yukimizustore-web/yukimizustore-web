// Controller Orders — validasi input, kalkulasi harga dari database,
// dan format response. Semua harga dihitung ulang di server;
// frontend tidak pernah menjadi sumber kebenaran harga.

const asyncHandler = require('../utils/asyncHandler');
const Order = require('../models/order.model');
const Product = require('../models/product.model');
const Table = require('../models/table.model');
const realtime = require('../realtime');
const { logAudit } = require('../utils/auditLogger');
const { can } = require('../utils/roles');
const { actorLabel } = require('../middleware/auth');

const SERVICE_FEE = 2000;
const ORDER_TYPES = ['dine_in', 'takeaway', 'delivery'];
// 'cashier' diterima sebagai alias 'cash' agar sesuai enum database V1.
const PAYMENT_METHODS = { cash: 'cash', cashier: 'cash', qris: 'qris' };
const PHONE_REGEX = /^(\+62|62|0)8\d{7,12}$/;

function validatePayload(body) {
  if (!body || typeof body !== 'object') return 'Body request tidak valid.';

  const name = typeof body.customer_name === 'string' ? body.customer_name.trim() : '';
  if (!name) return 'Nama pelanggan wajib diisi.';

  const phoneRaw = typeof body.customer_phone === 'string' ? body.customer_phone.trim() : '';
  if (!phoneRaw) return 'Nomor WhatsApp wajib diisi.';
  if (!PHONE_REGEX.test(phoneRaw.replace(/[\s-]/g, ''))) return 'Format nomor WhatsApp tidak valid.';

  const orderType = body.order_type;
  if (!ORDER_TYPES.includes(orderType)) return 'Tipe pesanan tidak valid.';

  const tableNumber =
    typeof body.table_number === 'string' || typeof body.table_number === 'number'
      ? String(body.table_number).trim()
      : '';
  if (orderType === 'dine_in' && !tableNumber) return 'Nomor meja wajib diisi untuk pesanan dine-in.';

  const noteRaw = typeof body.customer_note === 'string' ? body.customer_note.trim() : '';

  const paymentRaw = body.payment_method;
  if (!PAYMENT_METHODS[paymentRaw]) return 'Metode pembayaran tidak valid.';

  if (!Array.isArray(body.items) || body.items.length === 0) return 'Pesanan minimal berisi satu item.';

  const merged = new Map();
  for (const item of body.items) {
    if (!item || typeof item !== 'object') return 'Format item pesanan tidak valid.';
    const productId = Number(item.product_id);
    if (!Number.isInteger(productId) || productId <= 0) return 'Product ID tidak valid.';
    const quantity = Number(item.quantity);
    if (!Number.isInteger(quantity) || quantity < 1) return 'Quantity harus berupa angka minimal 1.';
    merged.set(productId, (merged.get(productId) || 0) + quantity);
  }

  return {
    customer_name: name,
    customer_phone: phoneRaw,
    order_type: orderType,
    table_number: orderType === 'dine_in' ? tableNumber : null,
    customer_note: noteRaw || null,
    payment_method: PAYMENT_METHODS[paymentRaw],
    items: [...merged.entries()].map(([product_id, quantity]) => ({ product_id, quantity })),
  };
}

// Inti pembuatan order — dipakai dua jalur:
//   POST /api/orders        checkout mandiri pelanggan (publik, tanpa sesi)
//   POST /api/orders/staff  pramusaji/kasir/admin mencatat pesanan (butuh sesi)
// Harga, item, dan status selalu dihitung dari database di sini; klien tidak
// pernah menentukan nilai harga. Yang membedakan hanya pencatat (handled_by)
// dan aktor audit, dan keduanya diambil dari sesi, bukan dari body.
async function placeOrder(req, res, { internal }) {
  const result = validatePayload(req.body);
  if (typeof result === 'string') {
    return res.status(400).json({
      success: false,
      message: result,
      error: { code: 'VALIDATION_ERROR' },
    });
  }

  if (result.order_type === 'dine_in') {
    const tableRecord = await Table.findByNumber(result.table_number);
    if (!tableRecord) {
      return res.status(400).json({
        success: false,
        message: `Nomor meja "${result.table_number}" tidak ditemukan di sistem.`,
        error: { code: 'INVALID_TABLE' },
      });
    }
  }

  const pricedItems = [];
  let subtotal = 0;

  for (const item of result.items) {
    const product = await Product.findById(item.product_id);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: `Produk dengan ID ${item.product_id} tidak ditemukan.`,
        error: { code: 'PRODUCT_NOT_FOUND' },
      });
    }
    if (!product.is_available) {
      return res.status(400).json({
        success: false,
        message: `Produk ${product.name} tidak tersedia.`,
        error: { code: 'PRODUCT_UNAVAILABLE' },
      });
    }

    const unitPrice = Math.round(product.price);
    const lineSubtotal = unitPrice * item.quantity;
    subtotal += lineSubtotal;
    pricedItems.push({
      product_id: product.id,
      product_name: product.name,
      quantity: item.quantity,
      unit_price: unitPrice,
      subtotal: lineSubtotal,
    });
  }

  const total = subtotal + SERVICE_FEE;
  const actor = internal ? actorLabel(req, 'pramusaji') : result.customer_name;

  const created = await Order.createOrder(
    {
      customer_name: result.customer_name,
      customer_phone: result.customer_phone,
      order_type: result.order_type,
      table_number: result.table_number,
      customer_note: result.customer_note,
      payment_method: result.payment_method,
      subtotal,
      service_fee: SERVICE_FEE,
      total,
      handled_by: internal ? actor : null,
    },
    pricedItems
  );

  // Notifikasi kasir secara realtime bahwa ada pesanan baru masuk.
  realtime.emitOrderCreated({
    id: created.id,
    order_code: created.order_code,
    status: 'pending',
    payment_status: 'unpaid',
    order_type: result.order_type,
    total,
    updated_at: new Date().toISOString(),
  });

  // Catat audit trail pembuatan order baru (V8 spec §30)
  logAudit({
    action: 'order.created',
    entity_type: 'order',
    entity_id: created.id,
    actor,
    meta: {
      order_code: created.order_code,
      order_type: result.order_type,
      table_number: result.table_number,
      total,
      dicatat_oleh: internal ? 'web staf' : 'pelanggan (QR)',
    },
  });

  // §37 — jaga konsistensi meja: order dine_in membuat mejanya occupied.
  // Kegagalan di sini tidak boleh membatalkan order yang sudah terbentuk.
  if (result.order_type === 'dine_in' && result.table_number) {
    try {
      await Table.markOccupiedByNumber(result.table_number);
    } catch (_) {
      /* non-fatal */
    }
  }

  return res.status(201).json({
    success: true,
    message: 'Order berhasil dibuat.',
    data: {
      order_id: created.id,
      order_code: created.order_code,
      status: 'pending',
      payment_status: 'unpaid',
      subtotal,
      service_fee: SERVICE_FEE,
      total,
    },
  });
}

const createOrder = asyncHandler((req, res) => placeOrder(req, res, { internal: false }));

// POST /api/orders/staff — pramusaji/kasir/admin mencatat pesanan untuk tamu.
// Sama sekali tidak menerima harga maupun identitas dari klien: handled_by
// diambil dari pemegang sesi yang sudah diverifikasi requireAuth.
const createStaffOrder = asyncHandler((req, res) => placeOrder(req, res, { internal: true }));

function sendOrder(res, order) {
  if (!order) {
    return res.status(404).json({
      success: false,
      message: 'Order tidak ditemukan.',
      error: { code: 'ORDER_NOT_FOUND' },
    });
  }
  return res.json({ success: true, data: order });
}

const getOrderById = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(404).json({
      success: false,
      message: 'Order tidak ditemukan.',
      error: { code: 'ORDER_NOT_FOUND' },
    });
  }
  const order = await Order.getOrderById(id);
  return sendOrder(res, order);
});

const getOrderByCode = asyncHandler(async (req, res) => {
  const order = await Order.getOrderByCode(req.params.orderCode);
  return sendOrder(res, order);
});

// ===== V6 — Kasir / POS =====

const ORDER_STATUSES = ['pending', 'confirmed', 'preparing', 'ready', 'served', 'completed', 'cancelled'];
const PAYMENT_STATUSES = ['unpaid', 'pending', 'paid', 'failed'];

// Status final — pesanan sudah tidak dikerjakan, jadi boleh keluar dari daftar aktif.
const FINAL_STATUSES = ['completed', 'cancelled'];

// Transisi status yang diizinkan lewat PATCH /:id/status.
// 'served' sengaja TIDAK ada di daftar target: status itu hanya bisa
// dipasang lewat PATCH /:id/serve agar served_at/served_by ikut terisi
// dari sesi, bukan dari body request.
// completed & cancelled adalah status final.
const ALLOWED_TRANSITIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['preparing', 'cancelled'],
  preparing: ['ready'],
  ready: ['completed'],
  served: ['completed'],
  completed: [],
  cancelled: [],
};

// Phase 1 — subset untuk role dapur. Dapur hanya menggeser status sesuai alur
// Kitchen yang sudah ada; menerima pesanan (pending -> confirmed), menyelesaikan
// (ready -> completed), dan membatalkan tetap milik kasir.
const KITCHEN_TRANSITIONS = {
  confirmed: ['preparing'],
  preparing: ['ready'],
};

// true bila pemegang sesi hanya punya hak dapur (bukan kasir/admin).
function isKitchenActor(req) {
  return Boolean(req.user) && !can(req.user.role, 'orders.status');
}

// GET /api/orders?status=&order_type=&search=&bill=pending
const listOrders = asyncHandler(async (req, res) => {
  const { status, order_type, search, bill } = req.query;

  if (status && !ORDER_STATUSES.includes(status)) {
    return res.status(400).json({
      success: false,
      message: 'Status tidak valid.',
      error: { code: 'VALIDATION_ERROR' },
    });
  }
  if (order_type && !ORDER_TYPES.includes(order_type)) {
    return res.status(400).json({
      success: false,
      message: 'Tipe pesanan tidak valid.',
      error: { code: 'VALIDATION_ERROR' },
    });
  }
  if (bill && bill !== 'pending') {
    return res.status(400).json({
      success: false,
      message: 'Filter bill tidak valid (gunakan bill=pending).',
      error: { code: 'VALIDATION_ERROR' },
    });
  }

  const orders = await Order.getOrders({
    status: status || undefined,
    order_type: order_type || undefined,
    bill: bill || undefined,
    search: typeof search === 'string' && search.trim() ? search.trim() : undefined,
  });
  return res.json({ success: true, data: orders });
});

// GET /api/orders/kitchen — order aktif untuk Kitchen Display (spec §32), lengkap item.
const listKitchenOrders = asyncHandler(async (req, res) => {
  const orders = await Order.getKitchenOrders();
  return res.json({ success: true, data: orders });
});

// GET /api/orders/kitchen/final — maksimal 50 pesanan final yang belum
// dibersihkan. Jumlah total tetap dikirim agar badge tidak bergantung limit.
const listKitchenFinalOrders = asyncHandler(async (req, res) => {
  const result = await Order.getKitchenFinalOrders(50);
  return res.json({ success: true, data: result });
});

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const HISTORY_STATUSES = ['completed', 'cancelled'];

// GET /api/orders/history — order selesai/batal, terfilter + paginasi server.
// Query: status, order_type, payment_status, from, to, search, page, page_size.
const listHistory = asyncHandler(async (req, res) => {
  const q = req.query || {};

  let statuses = HISTORY_STATUSES;
  if (q.status && q.status !== 'all') {
    if (!HISTORY_STATUSES.includes(q.status)) {
      return res.status(400).json({
        success: false,
        message: 'Status riwayat tidak valid (completed/cancelled).',
        error: { code: 'VALIDATION_ERROR' },
      });
    }
    statuses = [q.status];
  }

  if (q.order_type && !ORDER_TYPES.includes(q.order_type)) {
    return res.status(400).json({
      success: false,
      message: 'Tipe pesanan tidak valid.',
      error: { code: 'VALIDATION_ERROR' },
    });
  }
  if (q.payment_status && !PAYMENT_STATUSES.includes(q.payment_status)) {
    return res.status(400).json({
      success: false,
      message: 'Status pembayaran tidak valid.',
      error: { code: 'VALIDATION_ERROR' },
    });
  }
  if (q.from && !DATE_RE.test(q.from)) {
    return res.status(400).json({
      success: false,
      message: 'Format tanggal awal tidak valid (YYYY-MM-DD).',
      error: { code: 'VALIDATION_ERROR' },
    });
  }
  if (q.to && !DATE_RE.test(q.to)) {
    return res.status(400).json({
      success: false,
      message: 'Format tanggal akhir tidak valid (YYYY-MM-DD).',
      error: { code: 'VALIDATION_ERROR' },
    });
  }

  const page = Math.max(1, Number.parseInt(q.page, 10) || 1);
  const rawSize = Number.parseInt(q.page_size, 10) || 25;
  const pageSize = Math.min(200, Math.max(1, rawSize));

  const result = await Order.getHistory({
    statuses,
    order_type: q.order_type || undefined,
    payment_status: q.payment_status || undefined,
    date_from: q.from || undefined,
    date_to: q.to || undefined,
    search: typeof q.search === 'string' && q.search.trim() ? q.search.trim() : undefined,
    page,
    page_size: pageSize,
  });

  return res.json({
    success: true,
    data: {
      orders: result.rows,
      pagination: {
        total: result.total,
        page: result.page,
        page_size: result.page_size,
        total_pages: result.total_pages,
      },
    },
  });
});

function parseId(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(404).json({
      success: false,
      message: 'Order tidak ditemukan.',
      error: { code: 'ORDER_NOT_FOUND' },
    });
    return null;
  }
  return id;
}

// PATCH /api/orders/:id/status  body: { status }
const updateStatus = asyncHandler(async (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;

  const status = req.body && req.body.status;
  if (!ORDER_STATUSES.includes(status)) {
    return res.status(400).json({
      success: false,
      message: 'Status tidak valid.',
      error: { code: 'VALIDATION_ERROR' },
    });
  }

  // 'served' adalah langkah pramusaji dan punya endpoint sendiri, supaya
  // waktu serta pelaku pengantaran tercatat dari sesi, bukan dari body.
  if (status === 'served') {
    return res.status(400).json({
      success: false,
      message: 'Gunakan aksi "Diantar ke Meja" (PATCH /api/orders/:id/serve) untuk menandai pesanan diantar.',
      error: { code: 'USE_SERVE_ENDPOINT' },
    });
  }

  const current = await Order.getOrderHeader(id);
  if (!current) {
    return res.status(404).json({
      success: false,
      message: 'Order tidak ditemukan.',
      error: { code: 'ORDER_NOT_FOUND' },
    });
  }

  if (!ALLOWED_TRANSITIONS[current.status].includes(status)) {
    return res.status(400).json({
      success: false,
      message: 'Perubahan status tidak valid.',
      error: { code: 'INVALID_TRANSITION' },
    });
  }

  // Dapur tidak boleh melewati wewenang kasir (terima pesanan, selesaikan, batalkan).
  if (isKitchenActor(req) && !(KITCHEN_TRANSITIONS[current.status] || []).includes(status)) {
    return res.status(403).json({
      success: false,
      message: 'Role dapur hanya dapat menggeser status pesanan sesuai alur dapur.',
      error: { code: 'FORBIDDEN' },
    });
  }

  await Order.updateOrderStatus(id, status);

  // Catat audit trail perubahan status (V8 spec §30)
  logAudit({
    action: 'order.status_changed',
    entity_type: 'order',
    entity_id: id,
    actor: actorLabel(req, 'kasir'),
    meta: {
      order_code: current.order_code,
      from: current.status,
      to: status,
    },
  });

  // §37 — order dine_in selesai/dibatalkan: bebaskan meja bila tak ada order aktif lain.
  if (
    (status === 'completed' || status === 'cancelled') &&
    current.order_type === 'dine_in' &&
    current.table_number
  ) {
    try {
      await Table.releaseIfIdle(current.table_number);
    } catch (_) {
      /* non-fatal */
    }
  }

  const order = await Order.getOrderById(id);
  realtime.emitOrderStatus(order);
  return res.json({ success: true, message: 'Status pesanan diperbarui.', data: order });
});

// ===== Alur pramusaji: antar pesanan & minta bill =====

// PATCH /api/orders/:id/serve — pramusaji menandai pesanan siap sudah diantar.
// Status asal dibaca ulang dari database; pelaku diambil dari sesi.
const serveOrder = asyncHandler(async (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;

  const current = await Order.getOrderHeader(id);
  if (!current) {
    return res.status(404).json({
      success: false,
      message: 'Order tidak ditemukan.',
      error: { code: 'ORDER_NOT_FOUND' },
    });
  }

  if (current.status !== 'ready') {
    return res.status(400).json({
      success: false,
      message: 'Hanya pesanan berstatus siap (ready) yang bisa ditandai sudah diantar.',
      error: { code: 'INVALID_TRANSITION' },
    });
  }

  const actor = actorLabel(req, 'pramusaji');
  const changes = await Order.markServed(id, actor);
  if (changes !== 1) {
    // Ada perubahan status antar-cek (misal kasir sudah menyelesaikan order
    // yang sama). Status terkini dikirim agar layar pramusaji ikut pulih.
    const terkini = await Order.getOrderById(id);
    return res.status(409).json({
      success: false,
      message: 'Status pesanan ini baru saja diubah staf lain.',
      error: { code: 'STATUS_CONFLICT' },
      data: terkini,
    });
  }

  logAudit({
    action: 'order.served',
    entity_type: 'order',
    entity_id: id,
    actor,
    meta: {
      order_code: current.order_code,
      from: current.status,
      to: 'served',
      order_type: current.order_type,
      table_number: current.table_number,
    },
  });

  const order = await Order.getOrderById(id);
  realtime.emitOrderServed(order);
  return res.json({ success: true, message: 'Pesanan ditandai sudah diantar.', data: order });
});

// ===== Alur tagihan: tamu minta, pramusaji konfirmasi, kasir mencetak =====

// Inti permintaan tagihan — dipakai dua jalur dengan aturan yang sama persis:
//   POST /api/orders/code/:orderCode/bill-request  tamu (publik, dari halaman status)
//   POST /api/orders/:id/bill-request              staf ber-sesi
// Yang membedakan hanya cara menemukan pesanannya dan siapa yang tercatat
// meminta. Status dan pembayaran dibaca ulang dari database, bukan dari klien.
async function prosesPermintaanTagihan(req, res, current, actor) {
  if (current.order_type !== 'dine_in') {
    return res.status(400).json({
      success: false,
      message: 'Minta tagihan hanya untuk pesanan dine-in di meja.',
      error: { code: 'NOT_DINE_IN' },
    });
  }

  if (current.payment_status === 'paid') {
    return res.status(400).json({
      success: false,
      message: 'Pesanan ini sudah lunas, tagihan tidak perlu diminta lagi.',
      error: { code: 'ALREADY_PAID' },
    });
  }

  // Sejak revisi 2026-10-28 tamu boleh meminta tagihan lebih awal: begitu
  // kasir menerima pesanan (confirmed) tanpa harus menunggu dapur selesai.
  if (!['confirmed', 'preparing', 'ready', 'served'].includes(current.status)) {
    return res.status(400).json({
      success: false,
      message: 'Tagihan baru bisa diminta setelah kasir mengonfirmasi pesanan.',
      error: { code: 'INVALID_TRANSITION' },
    });
  }

  const permintaanPertama = !current.bill_requested_at;
  const changes = await Order.requestBill(current.id, actor);
  if (changes !== 1) {
    // Pesanan berubah di antara cek dan UPDATE (misal kasir mencatat lunas).
    // Data terkini dikirim supaya layar yang bersangkutan ikut pulih.
    const terkini = await Order.getOrderById(current.id);
    return res.status(409).json({
      success: false,
      message: 'Pesanan ini baru saja berubah, silakan muat ulang daftar.',
      error: { code: 'STATUS_CONFLICT' },
      data: terkini,
    });
  }

  const order = await Order.getOrderById(current.id);

  logAudit({
    action: 'bill.requested',
    entity_type: 'order',
    entity_id: order.id,
    actor,
    meta: {
      order_code: order.order_code,
      table_number: order.table_number,
      total: order.total,
      status: order.status,
      permintaan_pertama: permintaanPertama,
    },
  });

  realtime.emitBillRequested(order);
  return res.json({
    success: true,
    message: permintaanPertama ? 'Tagihan dikirim ke kasir.' : 'Tagihan sudah pernah diminta.',
    data: {
      id: order.id,
      order_code: order.order_code,
      table_number: order.table_number,
      total: order.total,
      status: order.status,
      payment_status: order.payment_status,
      bill_requested_at: order.bill_requested_at,
      bill_requested_by: order.bill_requested_by,
      bill_confirmed_at: order.bill_confirmed_at,
      bill_confirmed_by: order.bill_confirmed_by,
    },
  });
}

// POST /api/orders/:id/bill-request — staf (mis. pramusaji mencatat permintaan
// tamu secara langsung) meminta tagihan untuk satu pesanan.
const requestBill = asyncHandler(async (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;

  const current = await Order.getOrderHeader(id);
  if (!current) {
    return res.status(404).json({
      success: false,
      message: 'Order tidak ditemukan.',
      error: { code: 'ORDER_NOT_FOUND' },
    });
  }

  return prosesPermintaanTagihan(req, res, current, actorLabel(req, 'staf'));
});

// POST /api/orders/code/:orderCode/bill-request — PUBLIK. Pelanggan menekan
// "Minta Tagihan" di halaman status pesanannya. Sama seperti halaman lacak
// dan QRIS: identitas cukup dari kode order MZ-… yang benar, tanpa sesi login.
// Pencatatnya eksplisit 'tamu (QR)' supaya kasir tahu siapa yang meminta.
const requestBillByCode = asyncHandler(async (req, res) => {
  const orderCode = typeof req.params.orderCode === 'string' ? req.params.orderCode.trim() : '';
  if (!orderCode) {
    return res.status(404).json({
      success: false,
      message: 'Order tidak ditemukan.',
      error: { code: 'ORDER_NOT_FOUND' },
    });
  }

  const current = await Order.getOrderHeaderByCode(orderCode);
  if (!current) {
    return res.status(404).json({
      success: false,
      message: 'Order tidak ditemukan.',
      error: { code: 'ORDER_NOT_FOUND' },
    });
  }

  return prosesPermintaanTagihan(req, res, current, 'tamu (QR)');
});

// POST /api/orders/:id/bill-confirm — pramusaji mengonfirmasi tagihan yang
// diminta tamu. Konfirmasi ini berarti ia akan mengambil cetakan di kasir dan
// mengantarkannya ke meja; bukan pembayaran. Bisa ditekan ulang: waktu dan
// pelaku pertama dipertahankan, tidak ada data lama yang ditimpa.
const confirmBill = asyncHandler(async (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;

  const current = await Order.getOrderHeader(id);
  if (!current) {
    return res.status(404).json({
      success: false,
      message: 'Order tidak ditemukan.',
      error: { code: 'ORDER_NOT_FOUND' },
    });
  }

  if (current.payment_status === 'paid') {
    return res.status(400).json({
      success: false,
      message: 'Pesanan ini sudah lunas, tagihannya tidak perlu diantarkan lagi.',
      error: { code: 'ALREADY_PAID' },
    });
  }

  if (!current.bill_requested_at) {
    return res.status(400).json({
      success: false,
      message: 'Tagihan pesanan ini belum diminta pelanggan, jadi tidak ada yang perlu dikonfirmasi.',
      error: { code: 'BILL_NOT_REQUESTED' },
    });
  }

  const actor = actorLabel(req, 'pramusaji');
  const konfirmasiPertama = !current.bill_confirmed_at;
  const changes = await Order.markBillConfirmed(id, actor);
  if (changes !== 1) {
    const terkini = await Order.getOrderById(id);
    return res.status(409).json({
      success: false,
      message: 'Pesanan ini baru saja berubah, silakan muat ulang daftar.',
      error: { code: 'STATUS_CONFLICT' },
      data: terkini,
    });
  }

  const order = await Order.getOrderById(id);

  logAudit({
    action: 'bill.confirmed',
    entity_type: 'order',
    entity_id: id,
    actor,
    meta: {
      order_code: order.order_code,
      table_number: order.table_number,
      total: order.total,
      bill_requested_at: order.bill_requested_at,
      konfirmasi_pertama: konfirmasiPertama,
    },
  });

  realtime.emitBillConfirmed(order);
  return res.json({
    success: true,
    message: konfirmasiPertama
      ? 'Konfirmasi tercatat. Silakan ambil cetakan tagihannya di kasir.'
      : 'Konfirmasi sudah pernah dicatat oleh ' + order.bill_confirmed_by + '.',
    data: {
      id: order.id,
      order_code: order.order_code,
      order_type: order.order_type,
      table_number: order.table_number,
      total: order.total,
      payment_status: order.payment_status,
      bill_requested_at: order.bill_requested_at,
      bill_requested_by: order.bill_requested_by,
      bill_confirmed_at: order.bill_confirmed_at,
      bill_confirmed_by: order.bill_confirmed_by,
    },
  });
});

// PATCH /api/orders/:id/payment  body: { payment_status }
// Untuk pesanan bermetode online (qris/Snap) tulisan manual DITOLAK: status
// lunasnya hanya boleh datang dari provider (webhook terverifikasi atau cek
// server-ke-server). Kasir yang ingin mencatat uang tunai harus memindahkan
// metodenya lebih dulu lewat /payment-method.
const updatePayment = asyncHandler(async (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;

  const paymentStatus = req.body && req.body.payment_status;
  if (!PAYMENT_STATUSES.includes(paymentStatus)) {
    return res.status(400).json({
      success: false,
      message: 'Status pembayaran tidak valid.',
      error: { code: 'VALIDATION_ERROR' },
    });
  }

  const current = await Order.getOrderHeader(id);
  if (!current) {
    return res.status(404).json({
      success: false,
      message: 'Order tidak ditemukan.',
      error: { code: 'ORDER_NOT_FOUND' },
    });
  }

  if (current.payment_method === 'qris') {
    return res.status(403).json({
      success: false,
      message:
        'Pesanan ini memakai pembayaran online, jadi status lunas hanya berasal dari Midtrans. ' +
        'Bila tamu jadi membayar tunai, pindahkan metode pembayarannya ke "Bayar di Kasir" lebih dulu.',
      error: { code: 'ONLINE_PAYMENT_PROVIDER_ONLY' },
    });
  }

  // Pelaku diambil dari sesi (bukan body). Saat lunas, paid_at dan closed_by
  // ikut terisi; keduanya tidak ditimpa bila sudah pernah terisi.
  const actor = actorLabel(req, 'kasir');
  await Order.updatePaymentStatus(id, paymentStatus, actor);

  // Catat audit trail perubahan pembayaran (V8 spec §30)
  logAudit({
    action: 'order.payment_changed',
    entity_type: 'order',
    entity_id: id,
    actor: actorLabel(req, 'kasir'),
    meta: {
      order_code: current.order_code,
      from: current.payment_status,
      to: paymentStatus,
    },
  });

  const order = await Order.getOrderById(id);
  realtime.emitOrderPayment(order);
  return res.json({ success: true, message: 'Status pembayaran diperbarui.', data: order });
});

// PATCH /api/orders/:id/payment-method  body: { payment_method }
// Hanya qris -> cash yang dilayani, untuk kasus transaksi Snap kedaluwarsa
// atau gagal lalu tamu membayar tunai. Sesudah pindah, order tidak lagi
// mengikuti status provider dan kasir boleh menandai lunas; baris `payments`
// lama dibiarkan utuh sebagai riwayat.
const updatePaymentMethod = asyncHandler(async (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;

  const method = req.body && req.body.payment_method;
  if (method !== 'cash') {
    return res.status(400).json({
      success: false,
      message: 'Hanya pemindahan ke "Bayar di Kasir" yang dilayani.',
      error: { code: 'VALIDATION_ERROR' },
    });
  }

  const current = await Order.getOrderHeader(id);
  if (!current) {
    return res.status(404).json({
      success: false,
      message: 'Order tidak ditemukan.',
      error: { code: 'ORDER_NOT_FOUND' },
    });
  }
  if (current.payment_method !== 'qris') {
    return res.status(400).json({
      success: false,
      message: 'Metode pembayaran pesanan ini sudah tunai.',
      error: { code: 'ALREADY_CASH' },
    });
  }
  if (current.payment_status === 'paid') {
    return res.status(400).json({
      success: false,
      message: 'Pesanan ini sudah lunas, metodenya tidak perlu diubah lagi.',
      error: { code: 'ALREADY_PAID' },
    });
  }

  await Order.updatePaymentMethod(id, 'cash');
  logAudit({
    action: 'order.payment_method_changed',
    entity_type: 'order',
    entity_id: id,
    actor: actorLabel(req, 'kasir'),
    meta: { order_code: current.order_code, from: current.payment_method, to: 'cash' },
  });

  const order = await Order.getOrderById(id);
  realtime.emitOrderPayment(order);
  return res.json({
    success: true,
    message: 'Metode pembayaran dipindahkan ke kasir.',
    data: order,
  });
});

// ===== Bersihkan daftar aktif dashboard =====
// Pesanan yang sudah final (completed/cancelled) boleh dikeluarkan dari
// daftar aktif kasir. Ini BUKAN penghapusan: baris orders, order_items, dan
// payments tetap utuh, dan pesanannya tetap tampil penuh di halaman Riwayat.
// Status dibaca ulang dari database — status kiriman klien tidak dipercaya.

// PATCH /api/orders/:id/clear — keluarkan satu pesanan final dari daftar aktif.
const clearFromDashboard = asyncHandler(async (req, res) => {
  const id = parseId(req, res);
  if (id === null) return;

  const current = await Order.getOrderHeader(id);
  if (!current) {
    return res.status(404).json({
      success: false,
      message: 'Order tidak ditemukan.',
      error: { code: 'ORDER_NOT_FOUND' },
    });
  }

  if (!FINAL_STATUSES.includes(current.status)) {
    return res.status(400).json({
      success: false,
      message: 'Hanya pesanan yang sudah selesai atau dibatalkan yang bisa dikeluarkan dari daftar.',
      error: { code: 'ORDER_NOT_FINAL' },
    });
  }

  const changes = await Order.clearFromDashboard(id);

  logAudit({
    action: 'order.dashboard_cleared',
    entity_type: 'order',
    entity_id: id,
    actor: actorLabel(req, 'kasir'),
    meta: {
      order_code: current.order_code,
      status: current.status,
      dicatat_pertama_kali: changes === 1,
    },
  });

  realtime.emitDashboardCleared({ scope: 'single', id, order_code: current.order_code });

  return res.json({
    success: true,
    message: changes === 1 ? 'Pesanan dipindah ke Riwayat.' : 'Pesanan sudah ada di Riwayat.',
    data: { id, cleared: changes === 1, order_code: current.order_code, status: current.status },
  });
});

// POST /api/orders/clear-finished — keluarkan SEMUA pesanan final sekaligus.
const clearFinishedFromDashboard = asyncHandler(async (req, res) => {
  const cleared = await Order.clearAllFinished();

  logAudit({
    action: 'order.dashboard_cleared_all',
    entity_type: 'order',
    actor: actorLabel(req, 'kasir'),
    meta: { cleared },
  });

  if (cleared > 0) {
    realtime.emitDashboardCleared({ scope: 'all', cleared });
  }

  return res.json({
    success: true,
    message:
      cleared > 0
        ? `${cleared} pesanan selesai/dibatalkan dipindah ke Riwayat.`
        : 'Tidak ada pesanan selesai yang perlu dibersihkan.',
    data: { cleared },
  });
});

// GET /api/orders/stats — ringkasan penjualan & statistik operasional (V8 spec §11–§13)
const getDashboardStats = asyncHandler(async (req, res) => {
  const stats = await Order.getDashboardStats(req.query.date || null);
  return res.json({ success: true, data: stats });
});

module.exports = {
  createOrder,
  createStaffOrder,
  getOrderById,
  getOrderByCode,
  listOrders,
  listHistory,
  listKitchenOrders,
  listKitchenFinalOrders,
  getDashboardStats,
  updateStatus,
  serveOrder,
  requestBill,
  requestBillByCode,
  confirmBill,
  updatePayment,
  updatePaymentMethod,
  clearFromDashboard,
  clearFinishedFromDashboard,
};
