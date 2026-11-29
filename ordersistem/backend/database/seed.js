// Seed data untuk categories & products.
// Jalankan: npm run seed
// Aman dijalankan berulang — hanya insert jika tabel masih kosong.

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const db = require('./database');
const site = require('../config/site');

const categories = [
  { name: 'Makanan', description: 'Menu makanan utama' },
  { name: 'Minuman', description: 'Berbagai minuman segar' },
  { name: 'Snack', description: 'Camilan dan appetizer' },
  { name: 'Dessert', description: 'Makanan penutup' },
];

const products = [
  { category: 'Makanan', name: 'Chicken Katsu', description: 'Chicken katsu dengan nasi dan saus', price: 28000, stock: 20, image: '/assets/images/chicken-katsu.jpg' },
  { category: 'Makanan', name: 'Spicy Ramen', description: 'Ramen pedas dengan telur dan nori', price: 35000, stock: 15, image: '/assets/images/spicy-ramen.jpg' },
  { category: 'Makanan', name: 'Nasi Goreng', description: 'Nasi goreng spesial dengan ayam dan telur', price: 25000, stock: 25, image: '/assets/images/nasi-goreng.jpg' },
  { category: 'Makanan', name: 'Beef Burger', description: 'Burger daging sapi dengan keju', price: 32000, stock: 18, image: '/assets/images/beef-burger.jpg' },
  { category: 'Snack', name: 'French Fries', description: 'Kentang goreng crispy', price: 15000, stock: 30, image: '/assets/images/french-fries.jpg' },
  { category: 'Minuman', name: 'Iced Tea', description: 'Teh dingin segar', price: 8000, stock: 50, image: '/assets/images/iced-tea.jpg' },
  { category: 'Minuman', name: 'Matcha Latte', description: 'Matcha latte dengan susu segar', price: 22000, stock: 20, image: '/assets/images/matcha-latte.jpg' },
  { category: 'Minuman', name: 'Americano', description: 'Kopi americano hitam', price: 18000, stock: 40, image: '/assets/images/americano.jpg' },
  { category: 'Dessert', name: 'Chocolate Cake', description: 'Kue cokelat lembut', price: 20000, stock: 12, image: '/assets/images/chocolate-cake.jpg' },
  { category: 'Dessert', name: 'Cheesecake', description: 'Cheesecake klasik dengan saus berry', price: 24000, stock: 10, image: '/assets/images/cheesecake.jpg' },
];

// Meja awal (starter) — hanya di-insert jika tabel `tables` masih kosong.
// Ini konfigurasi operasional, bukan data order palsu: kasir bebas
// menambah/mengubah/menghapusnya dari halaman Meja.
const tables = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];

// Pengaturan restoran default (key/value) — dipakai bersama antar-kasir.
// Nilai awalnya diambil dari config/site.config.json supaya instalasi klien
// baru langsung memakai identitas klien, bukan identitas demo.
const settings = [
  { key: 'restaurant_name', value: site.brand.name },
  { key: 'restaurant_phone', value: site.contact.phone },
  { key: 'restaurant_address', value: site.contact.address },
  { key: 'opening_hours', value: site.contact.hours },
  { key: 'order_dine_in_enabled', value: String(site.order.dineIn) },
  { key: 'order_takeaway_enabled', value: String(site.order.takeaway) },
  { key: 'order_delivery_enabled', value: String(site.order.delivery) },
  { key: 'cashier_payment_enabled', value: String(site.order.payAtCashier) },
];

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve(this);
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

async function seed() {
  try {
    const catCount = await get('SELECT COUNT(*) AS count FROM categories');
    if (catCount.count > 0) {
      console.log('⏭️  Categories sudah ada, skip seeding categories.');
    } else {
      for (const c of categories) {
        await run('INSERT INTO categories (name, description) VALUES (?, ?)', [c.name, c.description]);
      }
      console.log(`✅ ${categories.length} kategori ditambahkan.`);
    }

    const prodCount = await get('SELECT COUNT(*) AS count FROM products');
    if (prodCount.count > 0) {
      console.log('⏭️  Products sudah ada, skip seeding products.');
    } else {
      for (const p of products) {
        const cat = await get('SELECT id FROM categories WHERE name = ?', [p.category]);
        if (!cat) {
          console.warn(`⚠️  Kategori "${p.category}" tidak ditemukan, skip ${p.name}`);
          continue;
        }
        await run(
          `INSERT INTO products (category_id, name, description, price, stock, image, is_available)
           VALUES (?, ?, ?, ?, ?, ?, 1)`,
          [cat.id, p.name, p.description, p.price, p.stock, p.image]
        );
      }
      console.log(`✅ ${products.length} produk ditambahkan.`);
    }

    const tableCount = await get('SELECT COUNT(*) AS count FROM tables');
    if (tableCount.count > 0) {
      console.log('⏭️  Tables sudah ada, skip seeding tables.');
    } else {
      for (const t of tables) {
        await run(
          `INSERT INTO tables (table_number, qr_code, status) VALUES (?, ?, 'available')`,
          [t, `/order?table=${t}`]
        );
      }
      // Konsistensi data (§37): meja yang sudah punya order dine-in aktif
      // (dari data order nyata, bukan dibuat-buat) ditandai occupied.
      const recon = await run(
        `UPDATE tables SET status = 'occupied'
         WHERE status = 'available'
           AND EXISTS (
             SELECT 1 FROM orders o
             WHERE o.table_number = tables.table_number
               AND o.order_type = 'dine_in'
               AND o.status IN ('pending', 'confirmed', 'preparing', 'ready')
           )`
      );
      console.log(`✅ ${tables.length} meja ditambahkan (${recon.changes} disesuaikan dengan order aktif).`);
    }

    // Pengaturan restoran: insert hanya key yang belum ada (idempoten).
    let addedSettings = 0;
    for (const s of settings) {
      const existing = await get('SELECT key FROM restaurant_settings WHERE key = ?', [s.key]);
      if (!existing) {
        await run(
          `INSERT INTO restaurant_settings (key, value, updated_at) VALUES (?, ?, datetime('now', '+7 hours'))`,
          [s.key, s.value]
        );
        addedSettings += 1;
      }
    }
    if (addedSettings > 0) console.log(`✅ ${addedSettings} pengaturan restoran ditambahkan.`);

    console.log('🎉 Seed selesai.');
    process.exit(0);
  } catch (err) {
    console.error('❌ Seed gagal:', err.message);
    process.exit(1);
  }
}

seed();
