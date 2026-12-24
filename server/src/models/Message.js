import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema(
  {
    kind: {
      type: String,
      enum: ['ANNOUNCEMENT', 'DIRECT', 'SUPPORT'],
      default: 'DIRECT',
      index: true,
    },
    scope: {
      type: String,
      enum: ['ALL_FRANCHISEES', 'FRANCHISE', 'STORE', 'USER'],
      default: 'USER',
    },
    senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    senderRole: { type: String, required: true },
    recipientUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    franchiseeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Franchise', default: null, index: true },
    storeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Store', default: null, index: true },
    subject: { type: String, trim: true, default: '' },
    body: { type: String, required: true, trim: true, maxlength: 4000 },
    status: {
      type: String,
      enum: ['OPEN', 'RESOLVED', 'SENT'],
      default: 'SENT',
    },
    priority: {
      type: String,
      enum: ['NORMAL', 'IMPORTANT', 'URGENT'],
      default: 'NORMAL',
    },
    readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

messageSchema.index({ kind: 1, createdAt: -1 });

export const Message = mongoose.model('Message', messageSchema);
