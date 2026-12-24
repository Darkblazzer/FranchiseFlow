import mongoose from 'mongoose';

const storeSchema = new mongoose.Schema(
  {
    storeCode: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    franchiseeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Franchise', required: true, index: true },
    address: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    pincode: { type: String, trim: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    email: { type: String, lowercase: true, trim: true, default: '' },
    gstNumber: { type: String, trim: true, default: '' },
    operatingHours: { type: String, default: '09:00 AM - 09:00 PM' },
    status: {
      type: String,
      enum: ['PENDING', 'ACTIVE', 'SUSPENDED', 'REJECTED'],
      default: 'PENDING',
      index: true,
    },
    rejectionReason: { type: String, default: '' },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approvedAt: { type: Date, default: null },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    isArchived: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

storeSchema.index({ franchiseeId: 1, status: 1 });

export const Store = mongoose.model('Store', storeSchema);
