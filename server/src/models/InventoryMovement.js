import mongoose from 'mongoose';

export const MOVEMENT_TYPES = {
  RECEIVED: 'RECEIVED',
  RESERVED: 'RESERVED',
  RELEASED: 'RELEASED',
  DISPATCHED: 'DISPATCHED',
  ACCEPTED: 'ACCEPTED',
  REJECTED: 'REJECTED',
  SOLD: 'SOLD',
  RETURNED: 'RETURNED',
  DAMAGED: 'DAMAGED',
  ADJUSTED: 'ADJUSTED',
};

const inventoryMovementSchema = new mongoose.Schema(
  {
    scope: { type: String, enum: ['WAREHOUSE', 'STORE'], required: true, index: true },
    warehouseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', default: null, index: true },
    franchiseeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Franchise', default: null, index: true },
    storeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Store', default: null, index: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    type: { type: String, enum: Object.values(MOVEMENT_TYPES), required: true, index: true },
    quantity: { type: Number, required: true },
    balanceAfter: { type: Number, default: null },
    referenceType: {
      type: String,
      enum: ['PURCHASE_ORDER', 'SALE', 'REFUND', 'MANUAL_ADJUSTMENT', 'SEED'],
      default: 'MANUAL_ADJUSTMENT',
    },
    referenceId: { type: mongoose.Schema.Types.ObjectId, default: null },
    referenceNumber: { type: String, default: '' },
    note: { type: String, default: '' },
    performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

inventoryMovementSchema.index({ storeId: 1, productId: 1, createdAt: -1 });
inventoryMovementSchema.index({ warehouseId: 1, productId: 1, createdAt: -1 });

export const InventoryMovement = mongoose.model('InventoryMovement', inventoryMovementSchema);
