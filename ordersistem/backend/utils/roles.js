// Roles & Permissions — Phase 1: DIPAKAI sebagai middleware guard.
// Enum role disamakan dengan CHECK constraint tabel users di schema.sql
// (admin | cashier | kitchen | waiter). Role 'manager' yang dulu ada di
// struktur awal dihapus karena tidak dikenal database.
//
// Prinsip: izin di bawah ini mencerminkan fitur yang MEMANG SUDAH ADA di
// UI kasir/dapur. Tidak ada hak administratif baru yang ditambahkan hanya
// karena route-nya dulu tidak dilindungi. Otorisasi sesungguhnya selalu
// diputuskan backend dari sesi yang sah — role di frontend hanya UX.

const PERMISSIONS = [
  'orders.view',
  'orders.create',
  'orders.status',
  'orders.serve',
  'orders.payment',
  'orders.clear',
  'orders.history',
  'orders.stats',
  'bill.request',
  'tables.view',
  'tables.status',
  'tables.manage',
  'products.view',
  'products.manage',
  'categories.manage',
  'settings.view',
  'settings.manage',
  'shift.manage',
  'shift.history',
  'kitchen.view',
  'kitchen.advance',
  'kitchen.clear',
  'audit.view',
  // Panel admin (akun karyawan & kinerja). Hanya dimiliki role admin:
  // melihat daftar akun dan mengelola kredensial/status akun adalah
  // wewenang administratif, bukan pekerjaan kasir/dapur/pramusaji.
  'users.view',
  'users.manage',
];

const ROLES = {
  admin: {
    label: 'Admin',
    // Admin: seluruh izin yang tersedia di aplikasi saat ini.
    permissions: PERMISSIONS.slice(),
  },

  cashier: {
    label: 'Kasir',
    // Kasir: semua yang ada di navigasi /kasir (dashboard, pesanan, produk,
    // meja, riwayat, pengaturan) + shift miliknya sendiri.
    // Produk dan meja bersifat LIHAT-SAJA untuk kasir: menambah/mengubah/
    // menghapus produk maupun meja adalah wewenang admin. Karena itu
    // products.manage, tables.manage, dan tables.status tidak diberikan;
    // status meja tetap berubah otomatis dari alur pesanan di server.
    // Halaman Pengaturan (nama restoran, pajak, jam buka, tipe order) juga
    // hanya boleh dilihat admin, jadi settings.view dan settings.manage
    // tidak diberikan ke kasir.
    // categories.manage sengaja TIDAK diberikan (tidak ada UI-nya di kasir).
    // kitchen.view juga TIDAK diberikan: papan Dapur adalah area staf dapur,
    // bukan kasir (kasir tetap dapat menerima/menyelesaikan order lewat
    // izin orders.status).
    permissions: [
      'orders.view',
      'orders.create',
      'orders.status',
      'orders.payment',
      // Bersihkan daftar aktif dari pesanan final. Sengaja diberikan ke kasir:
      // ini fitur ruang kasir, dan tidak menghapus data (pesanan tetap di Riwayat).
      'orders.clear',
      'orders.history',
      'orders.stats',
      'tables.view',
      'products.view',
      'shift.manage',
      'shift.history',
      'audit.view',
    ],
  },

  kitchen: {
    label: 'Dapur',
    // Dapur dapat mengelola antrean Kitchen dan membersihkan pesanan final
    // dari daftar kerja. Pembersihan tidak menghapus order atau Riwayat.
    // Tidak ada akses pembayaran, meja, produk, pengaturan, maupun shift.
    permissions: ['kitchen.view', 'kitchen.advance', 'kitchen.clear'],
  },

  waiter: {
    label: 'Pramusaji',
    // Pramusaji menjalankan alur meja di web-nya sendiri:
    //   orders.create  -> mencatat pesanan di meja (menu yang sama dengan
    //                     checkout pelanggan, harga tetap dihitung server)
    //   orders.serve   -> menandai pesanan ready sebagai sudah diantar
    //   bill.request   -> menekan Minta Bill untuk order dine-in
    // tables.view + orders.view dipakai agar layar pilih meja dan antrean
    // bisa dibaca; keduanya hanya baca, tidak memberi hak ubah apa pun.
    // Sengaja TIDAK ada orders.status (konfirmasi/pembatalan/penyelesaian
    // tetap wewenang kasir), orders.payment, orders.clear, products.manage,
    // tables.manage, maupun akses pengaturan, shift, dan audit.
    permissions: [
      'orders.view',
      'orders.create',
      'orders.serve',
      'bill.request',
      'tables.view',
    ],
  },
};

function permissionsFor(role) {
  const def = ROLES[role];
  return def ? def.permissions.slice() : [];
}

function can(role, action) {
  return permissionsFor(role).includes(action);
}

// Menerima satu izin (string) atau daftar izin (ANY-of).
function canAny(role, actions) {
  const list = Array.isArray(actions) ? actions : [actions];
  return list.some((action) => can(role, action));
}

function listRoles() {
  return Object.keys(ROLES).map((key) => ({ key, label: ROLES[key].label }));
}

function isValidRole(role) {
  return Object.prototype.hasOwnProperty.call(ROLES, role);
}

module.exports = { PERMISSIONS, ROLES, permissionsFor, can, canAny, listRoles, isValidRole };
