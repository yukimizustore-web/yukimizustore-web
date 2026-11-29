// Model Product — membungkus semua query SQLite untuk tabel products.
// SQLite menyimpan is_available sebagai INTEGER (0/1),
// tapi API mengembalikan boolean, jadi kita konversi di mapProduct().

const db = require('../database/database');

function mapProduct(row) {
  if (!row) return null;
  return { ...row, is_available: Boolean(row.is_available) };
}

const Product = {
  // Support filter: ?category=1&search=chicken
  findAll({ category, search } = {}) {
    let sql = 'SELECT * FROM products WHERE 1=1';
    const params = [];

    if (category) {
      sql += ' AND category_id = ?';
      params.push(category);
    }
    if (search) {
      sql += ' AND name LIKE ?';
      params.push(`%${search}%`);
    }
    sql += ' ORDER BY name ASC';

    return new Promise((resolve, reject) => {
      db.all(sql, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows.map(mapProduct));
      });
    });
  },

  findById(id) {
    return new Promise((resolve, reject) => {
      db.get('SELECT * FROM products WHERE id = ?', [id], (err, row) => {
        if (err) reject(err);
        else resolve(mapProduct(row));
      });
    });
  },

  create(data) {
    const { category_id, name, description, price, stock, image, is_available } = data;
    return new Promise((resolve, reject) => {
      db.run(
        `INSERT INTO products
         (category_id, name, description, price, stock, image, is_available)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          category_id,
          name,
          description || null,
          price,
          stock != null ? stock : 0,
          image || null,
          is_available === false ? 0 : 1,
        ],
        function (err) {
          if (err) reject(err);
          else resolve({ id: this.lastID });
        }
      );
    });
  },

  update(id, data) {
    const { category_id, name, description, price, stock, image, is_available } = data;
    return new Promise((resolve, reject) => {
      db.run(
        `UPDATE products SET
          category_id = ?,
          name = ?,
          description = ?,
          price = ?,
          stock = ?,
          image = ?,
          is_available = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?`,
        [
          category_id,
          name,
          description || null,
          price,
          stock != null ? stock : 0,
          image || null,
          is_available === false ? 0 : 1,
          id,
        ],
        function (err) {
          if (err) reject(err);
          else resolve(this.changes);
        }
      );
    });
  },

  updateAvailability(id, is_available) {
    return new Promise((resolve, reject) => {
      db.run(
        'UPDATE products SET is_available = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [is_available ? 1 : 0, id],
        function (err) {
          if (err) reject(err);
          else resolve(this.changes);
        }
      );
    });
  },

  delete(id) {
    return new Promise((resolve, reject) => {
      db.run('DELETE FROM products WHERE id = ?', [id], function (err) {
        if (err) reject(err);
        else resolve(this.changes);
      });
    });
  },
};

module.exports = Product;
