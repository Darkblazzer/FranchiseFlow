import dayjs from 'dayjs';
import { LeaveApplication, Attendance, User, ROLES } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { sendSuccess, sendCreated, sendPaginated, getPagination } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyStoreAccess, buildTenantFilter } from '../middleware/auth.js';
import { createNotification, notifyUsers } from '../services/notificationService.js';

export const listLeaves = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 50);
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
  }
  if (req.query.status) filter.status = req.query.status;

  const [leaves, total] = await Promise.all([
    LeaveApplication.find(filter)
      .populate('employeeId', 'name employeeCode designation')
      .populate('storeId', 'name storeCode')
      .populate('reviewedBy', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    LeaveApplication.countDocuments(filter),
  ]);

  return sendPaginated(res, leaves, { page, limit, total });
});

export const applyLeave = asyncHandler(async (req, res) => {
  if (req.user.role !== ROLES.EMPLOYEE || !req.employeeProfile) {
    throw new ApiError(403, 'Only employees can submit leave applications.');
  }

  const start = dayjs(req.body.startDate).startOf('day');
  const end = dayjs(req.body.endDate).startOf('day');
  if (!start.isValid() || !end.isValid() || end.isBefore(start)) {
    throw new ApiError(400, 'End date must be on or after start date.');
  }

  const totalDays = end.diff(start, 'day') + 1;
  const leave = await LeaveApplication.create({
    franchiseeId: req.employeeProfile.franchiseeId,
    storeId: req.employeeProfile.storeId,
    employeeId: req.employeeProfile._id,
    userId: req.user._id,
    leaveType: req.body.leaveType,
    startDate: start.toDate(),
    endDate: end.toDate(),
    totalDays,
    reason: req.body.reason,
    status: 'PENDING',
  });

  const owners = await User.find({
    role: ROLES.FRANCHISEE_OWNER,
    franchiseeId: req.employeeProfile.franchiseeId,
    status: 'ACTIVE',
  }).select('_id');
  await notifyUsers(
    owners.map((o) => o._id),
    {
      franchiseeId: req.employeeProfile.franchiseeId,
      storeId: req.employeeProfile.storeId,
      type: 'LEAVE_SUBMITTED',
      title: `Leave Request: ${req.employeeProfile.name}`,
      message: `${totalDays} day(s) ${req.body.leaveType} leave starting ${start.format('DD MMM YYYY')}.`,
      link: '/franchisee/leaves',
    }
  );

  return sendCreated(res, leave, 'Leave application submitted.');
});

export const reviewLeave = asyncHandler(async (req, res) => {
  if (req.user.role === ROLES.EMPLOYEE) {
    throw new ApiError(403, 'Employees cannot approve or reject leave applications.');
  }

  const leave = await LeaveApplication.findById(req.params.id).populate('employeeId', 'userId name');
  if (!leave) throw new ApiError(404, 'Leave application not found.');

  // Strictly forbid self-approval even if roles overlap in future
  if (String(leave.userId) === String(req.user._id)) {
    throw new ApiError(403, 'You cannot approve or reject your own leave application.');
  }

  await verifyStoreAccess(req.user, leave.storeId);

  if (leave.status !== 'PENDING') {
    throw new ApiError(400, `Leave application has already been ${leave.status.toLowerCase()}.`);
  }

  leave.status = req.body.decision;
  leave.reviewedBy = req.user._id;
  leave.reviewedAt = new Date();
  leave.reviewNotes = req.body.reviewNotes || '';
  await leave.save();

  if (leave.status === 'APPROVED') {
    let cursor = dayjs(leave.startDate);
    const end = dayjs(leave.endDate);
    while (cursor.isBefore(end) || cursor.isSame(end, 'day')) {
      const dateStr = cursor.format('YYYY-MM-DD');
      await Attendance.findOneAndUpdate(
        { employeeId: leave.employeeId._id, date: dateStr },
        {
          $setOnInsert: {
            franchiseeId: leave.franchiseeId,
            storeId: leave.storeId,
            userId: leave.userId,
            status: 'LEAVE',
            notes: `Approved ${leave.leaveType} leave`,
          },
        },
        { upsert: true }
      );
      cursor = cursor.add(1, 'day');
    }
  }

  await createNotification({
    recipientUserId: leave.userId,
    franchiseeId: leave.franchiseeId,
    storeId: leave.storeId,
    type: 'LEAVE_DECISION',
    title: `Leave ${leave.status}`,
    message: `Your leave request (${dayjs(leave.startDate).format('DD MMM')} - ${dayjs(leave.endDate).format(
      'DD MMM'
    )}) was ${leave.status.toLowerCase()}.`,
    link: '/employee/leaves',
  });

  return sendSuccess(res, leave, `Leave application ${leave.status.toLowerCase()}.`);
});
