import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    recipientUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    franchiseeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Franchise', default: null, index: true },
    storeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Store', default: null },
    type: {
      type: String,
      enum: [
        'FRANCHISE_APPLICATION',
        'FRANCHISE_DECISION',
        'STORE_REQUEST',
        'STORE_DECISION',
        'ORDER_SUBMITTED',
        'ORDER_DECISION',
        'ORDER_DISPATCHED',
        'ORDER_RECEIVED',
        'LOW_STOCK',
        'TASK_ASSIGNED',
        'TASK_COMPLETED',
        'LEAVE_SUBMITTED',
        'LEAVE_DECISION',
        'ROYALTY_STATEMENT',
        'ANNOUNCEMENT',
        'MESSAGE',
        'SYSTEM',
      ],
      default: 'SYSTEM',
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    link: { type: String, default: '' },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

notificationSchema.index({ recipientUserId: 1, isRead: 1, createdAt: -1 });

export const Notification = mongoose.model('Notification', notificationSchema);
