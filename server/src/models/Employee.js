import mongoose from 'mongoose';

const employeeSchema = new mongoose.Schema(
  {
    employeeCode: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    franchiseeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Franchise', required: true, index: true },
    storeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Store', required: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, trim: true, default: '' },
    designation: { type: String, trim: true, default: 'Store Associate' },
    department: { type: String, trim: true, default: 'Operations' },
    salary: { type: Number, default: 0, min: 0 },
    joiningDate: { type: Date, default: Date.now },
    emergencyContact: { type: String, default: '' },
    address: { type: String, default: '' },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE', 'TERMINATED'],
      default: 'ACTIVE',
      index: true,
    },
    isArchived: { type: Boolean, default: false },
  },
  { timestamps: true }
);

employeeSchema.index({ franchiseeId: 1, storeId: 1, status: 1 });

export const Employee = mongoose.model('Employee', employeeSchema);
