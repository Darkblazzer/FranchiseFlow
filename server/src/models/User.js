import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

export const ROLES = {
  BRAND_OWNER: 'BRAND_OWNER',
  FRANCHISEE_OWNER: 'FRANCHISEE_OWNER',
  EMPLOYEE: 'EMPLOYEE',
};

export const USER_STATUS = {
  PENDING: 'PENDING',
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
  INACTIVE: 'INACTIVE',
  REJECTED: 'REJECTED',
};

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: Object.values(ROLES), required: true, index: true },
    phone: { type: String, trim: true, default: '' },
    avatarUrl: { type: String, default: '' },
    status: { type: String, enum: Object.values(USER_STATUS), default: USER_STATUS.ACTIVE, index: true },
    franchiseeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Franchise', default: null, index: true },
    assignedStoreId: { type: mongoose.Schema.Types.ObjectId, ref: 'Store', default: null, index: true },
    lastLoginAt: { type: Date, default: null },
    passwordResetToken: { type: String, select: false, default: null },
    passwordResetExpires: { type: Date, select: false, default: null },
    tokenVersion: { type: Number, default: 0 },
  },
  { timestamps: true }
);

userSchema.methods.comparePassword = async function comparePassword(plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

userSchema.statics.hashPassword = async function hashPassword(plain) {
  return bcrypt.hash(plain, 12);
};

userSchema.methods.toSafeObject = function toSafeObject() {
  return {
    _id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    phone: this.phone,
    avatarUrl: this.avatarUrl,
    status: this.status,
    franchiseeId: this.franchiseeId,
    assignedStoreId: this.assignedStoreId,
    lastLoginAt: this.lastLoginAt,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const User = mongoose.model('User', userSchema);
