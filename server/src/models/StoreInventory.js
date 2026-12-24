import mongoose from 'mongoose';

const storeInventorySchema = new mongoose.Schema(
  {
    franchiseeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Franchise', required: true, index: true },
    storeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Store', required: true, index: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    availableQty: { type: Number, required: true, default: 0, min: 0 },
    damagedQty: { type: Number, required: true, default: 0, min: 0 },
    lowStockThreshold: { type: Number, default: 10, min: 0 },
    lastMovementAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

storeInventorySchema.index({ storeId: 1, productId: 1 }, { unique: true });
storeInventorySchema.index({ franchiseeId: 1, storeId: 1 });

export const StoreInventory = mongoose.model('StoreInventory', storeInventorySchema);
