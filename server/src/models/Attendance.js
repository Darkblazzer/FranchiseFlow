import mongoose from 'mongoose';

const attendanceSchema = new mongoose.Schema(
  {
    franchiseeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Franchise', required: true, index: true },
    storeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Store', required: true, index: true },
    employeeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true, index: true }, // YYYY-MM-DD
    clockIn: { type: Date, default: null },
    clockOut: { type: Date, default: null },
    workMinutes: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['PRESENT', 'LATE', 'HALF_DAY', 'ABSENT', 'LEAVE'],
      default: 'PRESENT',
      index: true,
    },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

// Prevent duplicate attendance record / double check-in on the same day
attendanceSchema.index({ employeeId: 1, date: 1 }, { unique: true });
attendanceSchema.index({ storeId: 1, date: 1 });

export const Attendance = mongoose.model('Attendance', attendanceSchema);
