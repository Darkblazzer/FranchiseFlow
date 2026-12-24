import mongoose from 'mongoose';

const taskSchema = new mongoose.Schema(
  {
    franchiseeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Franchise', required: true, index: true },
    storeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Store', required: true, index: true },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true, index: true },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, trim: true, default: '' },
    priority: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'],
      default: 'MEDIUM',
      index: true,
    },
    startDate: { type: Date, default: Date.now },
    dueDate: { type: Date, required: true, index: true },
    status: {
      type: String,
      enum: ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'OVERDUE'],
      default: 'PENDING',
      index: true,
    },
    completionRemarks: { type: String, default: '' },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

taskSchema.index({ franchiseeId: 1, storeId: 1, status: 1 });

export const Task = mongoose.model('Task', taskSchema);
