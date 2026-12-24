import mongoose from 'mongoose';

const purchaseOrderItemSchema = new mongoose.Schema(
  {
    purchaseOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'PurchaseOrder', required: true, index: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    sku: { type: String, required: true },
    productName: { type: String, required: true },
    unitPrice: { type: Number, required: true, min: 0 },
    gstRate: { type: Number, required: true, min: 0 },
    requestedQty: { type: Number, required: true, min: 1 },
    approvedQty: { type: Number, default: 0, min: 0 },
    dispatchedQty: { type: Number, default: 0, min: 0 },
    receivedQty: { type: Number, default: 0, min: 0 },
    rejectedQty: { type: Number, default: 0, min: 0 },
    lineSubtotal: { type: Number, default: 0 },
    lineGst: { type: Number, default: 0 },
    lineTotal: { type: Number, default: 0 },
  },
  { timestamps: true }
);

purchaseOrderItemSchema.index({ purchaseOrderId: 1, productId: 1 }, { unique: true });

export const PurchaseOrderItem = mongoose.model('PurchaseOrderItem', purchaseOrderItemSchema);
