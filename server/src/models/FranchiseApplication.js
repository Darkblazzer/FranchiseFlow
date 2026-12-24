import mongoose from 'mongoose';

const franchiseApplicationSchema = new mongoose.Schema(
  {
    applicationNumber: { type: String, required: true, unique: true, index: true },
    applicantUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    businessName: { type: String, required: true, trim: true, maxlength: 160 },
    ownerName: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    proposedAddress: { type: String, required: true, trim: true },
    investmentBudget: { type: Number, default: 0, min: 0 },
    experienceSummary: { type: String, trim: true, maxlength: 2000, default: '' },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED'],
      default: 'PENDING',
      index: true,
    },
    rejectionReason: { type: String, default: '' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    approvedFranchiseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Franchise', default: null },
  },
  { timestamps: true }
);

export const FranchiseApplication = mongoose.model('FranchiseApplication', franchiseApplicationSchema);
