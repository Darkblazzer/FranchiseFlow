import dayjs from 'dayjs';
import { Attendance, ROLES } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { sendSuccess, sendCreated, sendPaginated, getPagination } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyStoreAccess, buildTenantFilter } from '../middleware/auth.js';

export const clockIn = asyncHandler(async (req, res) => {
  if (req.user.role !== ROLES.EMPLOYEE || !req.employeeProfile) {
    throw new ApiError(403, 'Only employees can clock in.');
  }

  const today = dayjs().format('YYYY-MM-DD');
  const existing = await Attendance.findOne({ employeeId: req.employeeProfile._id, date: today });
  if (existing && existing.clockIn) {
    throw new ApiError(409, 'You have already clocked in today.');
  }

  const now = new Date();
  const isLate = now.getHours() > 9 || (now.getHours() === 9 && now.getMinutes() > 30);

  const record = await Attendance.create({
    franchiseeId: req.employeeProfile.franchiseeId,
    storeId: req.employeeProfile.storeId,
    employeeId: req.employeeProfile._id,
    userId: req.user._id,
    date: today,
    clockIn: now,
    status: isLate ? 'LATE' : 'PRESENT',
    notes: req.body?.notes || '',
  });

  return sendCreated(res, record, `Clocked in at ${dayjs(now).format('hh:mm A')} (${record.status}).`);
});

export const clockOut = asyncHandler(async (req, res) => {
  if (req.user.role !== ROLES.EMPLOYEE || !req.employeeProfile) {
    throw new ApiError(403, 'Only employees can clock out.');
  }

  const today = dayjs().format('YYYY-MM-DD');
  const record = await Attendance.findOne({ employeeId: req.employeeProfile._id, date: today });
  if (!record || !record.clockIn) {
    throw new ApiError(400, 'Cannot clock out before clocking in today.');
  }
  if (record.clockOut) {
    throw new ApiError(409, 'You have already clocked out today.');
  }

  const now = new Date();
  record.clockOut = now;
  record.workMinutes = Math.max(0, Math.round((now.getTime() - record.clockIn.getTime()) / 60000));
  if (record.workMinutes < 240 && record.status !== 'LATE') {
    record.status = 'HALF_DAY';
  }
  await record.save();

  return sendSuccess(res, record, `Clocked out at ${dayjs(now).format('hh:mm A')}.`);
});

export const listAttendance = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 60);
  let filter = {};

  if (req.user.role === ROLES.EMPLOYEE) {
    if (!req.employeeProfile) throw new ApiError(403, 'Employee profile not found.');
    filter.employeeId = req.employeeProfile._id;
  } else {
    if (req.query.storeId) await verifyStoreAccess(req.user, req.query.storeId);
    filter = buildTenantFilter(req.user, {
      franchiseeId: req.query.franchiseeId,
      storeId: req.query.storeId,
    });
    if (req.query.employeeId) filter.employeeId = req.query.employeeId;
  }

  if (req.query.month) {
    filter.date = { $regex: `^${req.query.month}` }; // YYYY-MM
  } else if (req.query.date) {
    filter.date = req.query.date;
  }

  const [records, total] = await Promise.all([
    Attendance.find(filter)
      .populate('employeeId', 'name employeeCode designation')
      .populate('storeId', 'name storeCode')
      .sort({ date: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Attendance.countDocuments(filter),
  ]);

  const summary = records.reduce(
    (acc, r) => {
      if (r.status === 'PRESENT') acc.present += 1;
      else if (r.status === 'LATE') acc.late += 1;
      else if (r.status === 'ABSENT') acc.absent += 1;
      else if (r.status === 'HALF_DAY') acc.halfDay += 1;
      else if (r.status === 'LEAVE') acc.leave += 1;
      acc.totalMinutes += r.workMinutes || 0;
      return acc;
    },
    { present: 0, late: 0, absent: 0, halfDay: 0, leave: 0, totalMinutes: 0 }
  );

  const todayRecord =
    req.user.role === ROLES.EMPLOYEE && req.employeeProfile
      ? await Attendance.findOne({ employeeId: req.employeeProfile._id, date: dayjs().format('YYYY-MM-DD') })
      : null;

  return sendSuccess(res, records, 'Success', 200, {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    summary,
    todayRecord,
  });
});
