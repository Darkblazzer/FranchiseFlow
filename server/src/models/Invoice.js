import mongoose from 'mongoose';

const invoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    saleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Sale', required: true, unique: true, index: true },
    franchiseeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Franchise', required: true, index: true },
    storeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Store', required: true, index: true },
    customerName: { type: String, default: 'Walk-in Customer' },
    customerPhone: { type: String, default: '' },
    subtotal: { type: Number, required: true },
    discountAmount: { type: Number, default: 0 },
    taxableAmount: { type: Number, required: true },
    gstAmount: { type: Number, required: true },
    totalAmount: { type: Number, required: true },
    paymentMethod: { type: String, required: true },
    status: {
      type: String,
      enum: ['ISSUED', 'PARTIALLY_REFUNDED', 'REFUNDED', 'CANCELLED'],
      default: 'ISSUED',
    },
    issuedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const Invoice = mongoose.model('Invoice', invoiceSchema);
