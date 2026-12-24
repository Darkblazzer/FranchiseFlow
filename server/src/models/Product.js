import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 180, index: true },
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProductCategory', required: true, index: true },
    description: { type: String, trim: true, default: '' },
    price: { type: Number, required: true, min: 0 },
    wholesalePrice: { type: Number, required: true, min: 0, default: 0 },
    gstRate: { type: Number, required: true, min: 0, max: 28, default: 18 },
    hsnCode: { type: String, trim: true, default: '' },
    unit: { type: String, trim: true, default: 'pcs' },
    imageUrl: { type: String, default: '' },
    lowStockThreshold: { type: Number, default: 10, min: 0 },
    isAvailable: { type: Boolean, default: true, index: true },
    isArchived: { type: Boolean, default: false, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

productSchema.index({ name: 'text', sku: 'text', description: 'text' });

export const Product = mongoose.model('Product', productSchema);
