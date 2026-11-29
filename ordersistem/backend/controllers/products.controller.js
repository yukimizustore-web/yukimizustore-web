// Controller Product — menangani request/response HTTP.
// Logic query ada di model, logic validasi ada di sini.

const Product = require('../models/product.model');
const Category = require('../models/category.model');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/products  (support ?category=1&search=chicken)
const getAll = asyncHandler(async (req, res) => {
  const { category, search } = req.query;
  const products = await Product.findAll({ category, search });
  res.json({ success: true, data: products });
});

// GET /api/products/:id
const getById = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) {
    return res.status(404).json({ success: false, message: 'Product not found' });
  }
  res.json({ success: true, data: product });
});

// POST /api/products
const create = asyncHandler(async (req, res) => {
  const { category_id, name, description, price, stock, image, is_available } = req.body;

  // Validasi category_id
  if (category_id == null) {
    return res.status(400).json({ success: false, message: 'category_id is required' });
  }
  const category = await Category.findById(category_id);
  if (!category) {
    return res.status(400).json({ success: false, message: 'Category not found' });
  }

  // Validasi name
  if (!name || typeof name !== 'string' || name.trim() === '') {
    return res.status(400).json({ success: false, message: 'Name is required' });
  }

  // Validasi price
  if (price == null || isNaN(Number(price)) || Number(price) < 0) {
    return res.status(400).json({ success: false, message: 'Price must be a non-negative number' });
  }

  // Validasi stock (opsional, default 0)
  if (stock != null && (isNaN(Number(stock)) || Number(stock) < 0)) {
    return res.status(400).json({ success: false, message: 'Stock must be a non-negative number' });
  }

  // Validasi is_available (opsional, default true)
  if (is_available !== undefined && typeof is_available !== 'boolean') {
    return res.status(400).json({ success: false, message: 'is_available must be a boolean' });
  }

  const result = await Product.create({
    category_id,
    name: name.trim(),
    description,
    price: Number(price),
    stock: stock != null ? Number(stock) : 0,
    image,
    is_available,
  });

  const product = await Product.findById(result.id);
  res.status(201).json({ success: true, data: product });
});

// PUT /api/products/:id
const update = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const existing = await Product.findById(id);
  if (!existing) {
    return res.status(404).json({ success: false, message: 'Product not found' });
  }

  const { category_id, name, description, price, stock, image, is_available } = req.body;

  // Validasi category jika dikirim
  if (category_id !== undefined) {
    const category = await Category.findById(category_id);
    if (!category) {
      return res.status(400).json({ success: false, message: 'Category not found' });
    }
  }

  if (name !== undefined && (typeof name !== 'string' || name.trim() === '')) {
    return res.status(400).json({ success: false, message: 'Name cannot be empty' });
  }

  if (price !== undefined && (isNaN(Number(price)) || Number(price) < 0)) {
    return res.status(400).json({ success: false, message: 'Price must be a non-negative number' });
  }

  if (stock !== undefined && (isNaN(Number(stock)) || Number(stock) < 0)) {
    return res.status(400).json({ success: false, message: 'Stock must be a non-negative number' });
  }

  if (is_available !== undefined && typeof is_available !== 'boolean') {
    return res.status(400).json({ success: false, message: 'is_available must be a boolean' });
  }

  await Product.update(id, {
    category_id: category_id !== undefined ? category_id : existing.category_id,
    name: name !== undefined ? name.trim() : existing.name,
    description: description !== undefined ? description : existing.description,
    price: price !== undefined ? Number(price) : existing.price,
    stock: stock !== undefined ? Number(stock) : existing.stock,
    image: image !== undefined ? image : existing.image,
    is_available: is_available !== undefined ? is_available : existing.is_available,
  });

  const product = await Product.findById(id);
  res.json({ success: true, data: product });
});

// PATCH /api/products/:id/availability
const updateAvailability = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { is_available } = req.body;

  const existing = await Product.findById(id);
  if (!existing) {
    return res.status(404).json({ success: false, message: 'Product not found' });
  }
  if (typeof is_available !== 'boolean') {
    return res.status(400).json({ success: false, message: 'is_available must be a boolean' });
  }

  await Product.updateAvailability(id, is_available);
  const product = await Product.findById(id);
  res.json({ success: true, data: product });
});

// DELETE /api/products/:id
const remove = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const existing = await Product.findById(id);
  if (!existing) {
    return res.status(404).json({ success: false, message: 'Product not found' });
  }
  await Product.delete(id);
  res.json({ success: true, message: 'Product deleted' });
});

module.exports = { getAll, getById, create, update, updateAvailability, remove };
