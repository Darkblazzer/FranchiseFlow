import mongoose from 'mongoose';

const saleSchema = new mongoose.Schema(
  {
    transactionId: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    invoiceNumber: { type: String, required: true, index: true },
    franchiseeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Franchise', required: true, index: true },
    storeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Store', required: true, index: true },
    cashierUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    customerName: { type: String, trim: true, default: 'Walk-in Customer' },
    customerPhone: { type: String, trim: true, default: '' },
    subtotal: { type: Number, required: true, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    discountPercent: { type: Number, default: 0, min: 0, max: 100 },
    taxableAmount: { type: Number, required: true, min: 0 },
    gstAmount: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    refundedNetAmount: { type: Number, default: 0, min: 0 },
    refundedGstAmount: { type: Number, default: 0, min: 0 },
    refundedTotalAmount: { type: Number, default: 0, min: 0 },
    paymentMethod: { type: String, enum: ['CASH', 'UPI', 'CARD', 'OTHER'], required: true },
    paymentReference: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: ['COMPLETED', 'CANCELLED', 'PARTIALLY_REFUNDED', 'REFUNDED'],
      default: 'COMPLETED',
      index: true,
    },
    refunds: [
      {
        refundId: String,
        amount: Number,
        netAmount: Number,
        gstAmount: Number,
        reason: String,
        restocked: Boolean,
        items: [
          {
            productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
            qty: Number,
            netAmount: Number,
            gstAmount: Number,
          },
        ],
        processedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        processedAt: { type: Date, default: Date.now },
      },
    ],
    royaltyRateSnapshot: { type: Number, default: 0 },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

saleSchema.index({ franchiseeId: 1, storeId: 1, createdAt: -1 });
saleSchema.index({ status: 1, createdAt: -1 });

export const Sale = mongoose.model('Sale', saleSchema);
