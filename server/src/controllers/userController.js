import { User, USER_STATUS } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { sendSuccess, sendPaginated, getPagination } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../services/auditService.js';

export const listUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};
  if (req.query.role) filter.role = req.query.role;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.search) {
    const rx = new RegExp(req.query.search.trim(), 'i');
    filter.$or = [{ name: rx }, { email: rx }];
  }

  const [users, total] = await Promise.all([
    User.find(filter)
      .populate('franchiseeId', 'businessName franchiseCode')
      .populate('assignedStoreId', 'name storeCode')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    User.countDocuments(filter),
  ]);

  return sendPaginated(res, users, { page, limit, total });
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!Object.values(USER_STATUS).includes(status)) {
    throw new ApiError(400, 'Invalid user status.');
  }

  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found.');
  if (String(user._id) === String(req.user._id)) {
    throw new ApiError(400, 'You cannot change your own account status.');
  }

  user.status = status;
  if (status === USER_STATUS.SUSPENDED || status === USER_STATUS.INACTIVE) {
    user.tokenVersion = (user.tokenVersion || 0) + 1;
  }
  await user.save();

  await logAudit({
    actor: req.user,
    action: 'USER_STATUS_UPDATED',
    resourceType: 'User',
    resourceId: user._id,
    summary: `Updated ${user.email} status to ${status}`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, user.toSafeObject(), `User status updated to ${status}`);
});
