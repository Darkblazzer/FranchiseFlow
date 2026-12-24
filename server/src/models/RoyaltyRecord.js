import mongoose from 'mongoose';

/**
 * Immutable financial ledger for royalty accruals and refund adjustments.
 * Stores the exact royaltyRateUsed at calculation time so later rate changes
 * never mutate historical royalty statements.
 */
const royaltyRecordSchema = new mongoose.Schema(
  {
    referenceCode: { type: String, required: true, unique: true, uppercase: true, index: true },
    franchiseeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Franchise', required: true, index: true },
    storeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Store', required: true, index: true },
    saleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Sale', required: true, index: true },
    transactionId: { type: String, required: true },
    invoiceNumber: { type: String, required: true },
    entryType: {
      type: String,
      enum: ['SALE', 'REFUND_ADJUSTMENT'],
      required: true,
    },
    refundRef: { type: String, default: null },
    period: { type: String, required: true, index: true }, // YYYY-MM
    eligibleNetSales: { type: Number, required: true }, // negative for refund adjustments
    gstExcluded: { type: Number, required: true, default: 0 },
    discountDeducted: { type: Number, required: true, default: 0 },
    royaltyRateUsed: { type: Number, required: true, min: 0, max: 50 },
    royaltyAmount: { type: Number, required: true }, // negative for refund adjustments
    note: { type: String, default: '' },
    calculatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// Prevent duplicate royalty generation for the same sale / refund event
royaltyRecordSchema.index(
  { saleId: 1, entryType: 1, refundRef: 1 },
  { unique: true }
);
royaltyRecordSchema.index({ franchiseeId: 1, period: 1 });
royaltyRecordSchema.index({ storeId: 1, period: 1 });

export const RoyaltyRecord = mongoose.model('RoyaltyRecord', royaltyRecordSchema);
