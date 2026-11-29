// Controller Category — menangani request/response HTTP.
// Logic query ada di model, logic validasi ada di sini.

const Category = require('../models/category.model');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/categories
const getAll = asyncHandler(async (req, res) => {
  const categories = await Category.findAll();
  res.json({ success: true, data: categories });
});

// GET /api/categories/:id
const getById = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) {
    return res.status(404).json({ success: false, message: 'Category not found' });
  }
  res.json({ success: true, data: category });
});

// POST /api/categories
const create = asyncHandler(async (req, res) => {
  const { name, description } = req.body;

  if (!name || typeof name !== 'string' || name.trim() === '') {
    return res.status(400).json({ success: false, message: 'Name is required' });
  }

  try {
    const result = await Category.create({ name: name.trim(), description });
    const category = await Category.findById(result.id);
    res.status(201).json({ success: true, data: category });
  } catch (err) {
    if (/UNIQUE constraint failed/.test(err.message)) {
      return res.status(409).json({ success: false, message: 'Category name already exists' });
    }
    throw err;
  }
});

// PUT /api/categories/:id
const update = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, description } = req.body;

  const existing = await Category.findById(id);
  if (!existing) {
    return res.status(404).json({ success: false, message: 'Category not found' });
  }

  if (name !== undefined && (typeof name !== 'string' || name.trim() === '')) {
    return res.status(400).json({ success: false, message: 'Name cannot be empty' });
  }

  try {
    await Category.update(id, {
      name: name !== undefined ? name.trim() : existing.name,
      description: description !== undefined ? description : existing.description,
    });
    const category = await Category.findById(id);
    res.json({ success: true, data: category });
  } catch (err) {
    if (/UNIQUE constraint failed/.test(err.message)) {
      return res.status(409).json({ success: false, message: 'Category name already exists' });
    }
    throw err;
  }
});

// DELETE /api/categories/:id
const remove = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const existing = await Category.findById(id);
  if (!existing) {
    return res.status(404).json({ success: false, message: 'Category not found' });
  }

  // Cek relasi: jangan hapus jika masih dipakai produk
  const productCount = await Category.countProducts(id);
  if (productCount > 0) {
    return res.status(409).json({
      success: false,
      message: 'Category cannot be deleted because it is still used by products',
    });
  }

  await Category.delete(id);
  res.json({ success: true, message: 'Category deleted' });
});

module.exports = { getAll, getById, create, update, remove };
