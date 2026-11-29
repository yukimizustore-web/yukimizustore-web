// Model Category — membungkus semua query SQLite untuk tabel categories.
// Controller tidak boleh menulis query langsung; semua lewat sini.

const db = require('../database/database');

const Category = {
  findAll() {
    return new Promise((resolve, reject) => {
      db.all('SELECT * FROM categories ORDER BY name ASC', (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  },

  findById(id) {
    return new Promise((resolve, reject) => {
      db.get('SELECT * FROM categories WHERE id = ?', [id], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  },

  create({ name, description }) {
    return new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO categories (name, description) VALUES (?, ?)',
        [name, description || null],
        function (err) {
          if (err) reject(err);
          else resolve({ id: this.lastID });
        }
      );
    });
  },

  update(id, { name, description }) {
    return new Promise((resolve, reject) => {
      db.run(
        'UPDATE categories SET name = ?, description = ? WHERE id = ?',
        [name, description || null, id],
        function (err) {
          if (err) reject(err);
          else resolve(this.changes);
        }
      );
    });
  },

  delete(id) {
    return new Promise((resolve, reject) => {
      db.run('DELETE FROM categories WHERE id = ?', [id], function (err) {
        if (err) reject(err);
        else resolve(this.changes);
      });
    });
  },

  // Hitung produk yang masih memakai kategori ini (untuk cek sebelum delete)
  countProducts(categoryId) {
    return new Promise((resolve, reject) => {
      db.get(
        'SELECT COUNT(*) AS count FROM products WHERE category_id = ?',
        [categoryId],
        (err, row) => {
          if (err) reject(err);
          else resolve(row.count);
        }
      );
    });
  },
};

module.exports = Category;
