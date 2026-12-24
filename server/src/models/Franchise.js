import mongoose from 'mongoose';

const franchiseSchema = new mongoose.Schema(
  {
    franchiseCode: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    businessName: { type: String, required: true, trim: true, maxlength: 160 },
    ownerUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    contactEmail: { type: String, required: true, lowercase: true, trim: true },
    contactPhone: { type: String, required: true, trim: true },
    city: { type: String, default: '' },
    state: { type: String, default: '' },
    address: { type: String, default: '' },
    gstNumber: { type: String, trim: true, default: '' },
    royaltyRate: { type: Number, required: true, default: 8, min: 0, max: 50 },
    status: {
      type: String,
      enum: ['ACTIVE', 'SUSPENDED', 'INACTIVE'],
      default: 'ACTIVE',
      index: true,
    },
    agreementStartDate: { type: Date, default: Date.now },
    notes: { type: String, default: '' },
    isArchived: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export const Franchise = mongoose.model('Franchise', franchiseSchema);
