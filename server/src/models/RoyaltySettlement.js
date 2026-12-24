import mongoose from 'mongoose';

const royaltySettlementSchema = new mongoose.Schema(
  {
    settlementNumber: { type: String, required: true, unique: true, uppercase: true, index: true },
    franchiseeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Franchise', required: true, index: true },
    period: { type: String, required: true, index: true }, // YYYY-MM
    amountPaid: { type: Number, required: true, min: 0.01 },
    paymentMethod: {
      type: String,
      enum: ['BANK_TRANSFER', 'UPI', 'CHEQUE', 'CASH', 'OTHER'],
      default: 'BANK_TRANSFER',
    },
    referenceNumber: { type: String, trim: true, default: '' },
    paymentDate: { type: Date, default: Date.now },
    notes: { type: String, default: '' },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

royaltySettlementSchema.index({ franchiseeId: 1, period: 1, createdAt: -1 });

export const RoyaltySettlement = mongoose.model('RoyaltySettlement', royaltySettlementSchema);
