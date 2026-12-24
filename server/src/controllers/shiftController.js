import { Shift, ROLES } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { sendSuccess, sendCreated } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyStoreAccess, buildTenantFilter } from '../middleware/auth.js';

export const listShifts = asyncHandler(async (req, res) => {
  if (req.query.storeId) await verifyStoreAccess(req.user, req.query.storeId);
  const filter = buildTenantFilter(req.user, {
    franchiseeId: req.query.franchiseeId,
    storeId: req.query.storeId,
  });
  if (req.user.role === ROLES.EMPLOYEE && req.employeeProfile) {
    filter.assignedEmployees = req.employeeProfile._id;
  }

  const shifts = await Shift.find(filter)
    .populate('storeId', 'name storeCode')
    .populate('assignedEmployees', 'name employeeCode designation')
    .sort({ startTime: 1 });
  return sendSuccess(res, shifts);
});

export const createShift = asyncHandler(async (req, res) => {
  if (req.user.role === ROLES.EMPLOYEE) throw new ApiError(403, 'Access denied.');
  const store = await verifyStoreAccess(req.user, req.body.storeId);

  const shift = await Shift.create({
    ...req.body,
    franchiseeId: store.franchiseeId,
    storeId: store._id,
    createdBy: req.user._id,
  });
  return sendCreated(res, shift, 'Shift created successfully.');
});

export const updateShift = asyncHandler(async (req, res) => {
  if (req.user.role === ROLES.EMPLOYEE) throw new ApiError(403, 'Access denied.');
  const shift = await Shift.findById(req.params.id);
  if (!shift) throw new ApiError(404, 'Shift not found.');
  await verifyStoreAccess(req.user, shift.storeId);

  Object.assign(shift, req.body);
  await shift.save();
  return sendSuccess(res, shift, 'Shift updated.');
});

export const deleteShift = asyncHandler(async (req, res) => {
  if (req.user.role === ROLES.EMPLOYEE) throw new ApiError(403, 'Access denied.');
  const shift = await Shift.findById(req.params.id);
  if (!shift) throw new ApiError(404, 'Shift not found.');
  await verifyStoreAccess(req.user, shift.storeId);
  await shift.deleteOne();
  return sendSuccess(res, null, 'Shift deleted.');
});
