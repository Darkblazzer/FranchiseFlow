import mongoose from 'mongoose';

const warehouseInventorySchema = new mongoose.Schema(
  {
    warehouseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', required: true, index: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    totalQty: { type: Number, required: true, default: 0, min: 0 },
    availableQty: { type: Number, required: true, default: 0, min: 0 },
    reservedQty: { type: Number, required: true, default: 0, min: 0 },
    dispatchedQty: { type: Number, required: true, default: 0, min: 0 },
    lowStockThreshold: { type: Number, default: 25, min: 0 },
    lastAdjustedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

warehouseInventorySchema.index({ warehouseId: 1, productId: 1 }, { unique: true });

export const WarehouseInventory = mongoose.model('WarehouseInventory', warehouseInventorySchema);
