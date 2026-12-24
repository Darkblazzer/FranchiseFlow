import { ProductCategory, Product } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { sendSuccess, sendCreated } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { generateSlug } from '../utils/helpers.js';

export const listCategories = asyncHandler(async (_req, res) => {
  const categories = await ProductCategory.find().sort({ name: 1 });
  const counts = await Product.aggregate([
    { $match: { isArchived: false } },
    { $group: { _id: '$categoryId', count: { $sum: 1 } } },
  ]);
  const map = new Map(counts.map((c) => [String(c._id), c.count]));
  const result = categories.map((c) => ({ ...c.toObject(), productCount: map.get(String(c._id)) || 0 }));
  return sendSuccess(res, result);
});

export const createCategory = asyncHandler(async (req, res) => {
  const slug = generateSlug(req.body.name);
  const category = await ProductCategory.create({ ...req.body, slug });
  return sendCreated(res, category, 'Category created successfully.');
});

export const updateCategory = asyncHandler(async (req, res) => {
  const category = await ProductCategory.findById(req.params.id);
  if (!category) throw new ApiError(404, 'Category not found.');
  if (req.body.name) {
    category.name = req.body.name;
    category.slug = generateSlug(req.body.name);
  }
  if (req.body.description !== undefined) category.description = req.body.description;
  if (req.body.isActive !== undefined) category.isActive = req.body.isActive;
  await category.save();
  return sendSuccess(res, category, 'Category updated.');
});

export const deleteCategory = asyncHandler(async (req, res) => {
  const inUse = await Product.countDocuments({ categoryId: req.params.id, isArchived: false });
  if (inUse > 0) {
    throw new ApiError(400, `Cannot delete category with ${inUse} active product(s).`);
  }
  await ProductCategory.findByIdAndDelete(req.params.id);
  return sendSuccess(res, null, 'Category deleted.');
});
