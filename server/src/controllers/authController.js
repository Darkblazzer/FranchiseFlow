import crypto from 'crypto';
import { User, FranchiseApplication, Franchise, Store, Employee, ROLES, USER_STATUS } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { sendSuccess, sendCreated } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { signToken } from '../middleware/auth.js';
import { generateCode } from '../utils/helpers.js';
import { notifyBrandOwners } from '../services/notificationService.js';
import { logAudit } from '../services/auditService.js';
import { sendEmail } from '../services/emailService.js';
import { env } from '../config/env.js';

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');

  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  if (user.status === USER_STATUS.PENDING) {
    throw new ApiError(
      403,
      'Your franchise application is still pending approval by the brand owner.'
    );
  }
  if (user.status === USER_STATUS.REJECTED) {
    throw new ApiError(403, 'Your franchise application was rejected. Please contact support.');
  }
  if (user.status !== USER_STATUS.ACTIVE) {
    throw new ApiError(403, 'Your account is suspended or inactive. Contact your administrator.');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = signToken(user);

  let franchise = null;
  let stores = [];
  let employee = null;

  if (user.role === ROLES.FRANCHISEE_OWNER && user.franchiseeId) {
    franchise = await Franchise.findById(user.franchiseeId);
    stores = await Store.find({ franchiseeId: user.franchiseeId, isArchived: false }).sort({ createdAt: 1 });
  } else if (user.role === ROLES.EMPLOYEE) {
    employee = await Employee.findOne({ userId: user._id, isArchived: false }).populate('storeId', 'name storeCode city status');
    if (employee?.storeId) {
      stores = [employee.storeId];
    }
  }

  await logAudit({
    actor: user,
    action: 'USER_LOGIN',
    resourceType: 'User',
    resourceId: user._id,
    summary: `${user.email} signed in`,
    ipAddress: req.ip,
  });

  return sendSuccess(
    res,
    {
      token,
      user: user.toSafeObject(),
      franchise,
      stores,
      employee,
    },
    'Signed in successfully'
  );
});

export const registerFranchise = asyncHandler(async (req, res) => {
  const {
    ownerName,
    email,
    password,
    phone,
    businessName,
    city,
    state,
    proposedAddress,
    investmentBudget,
    experienceSummary,
  } = req.body;

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists.');
  }

  const passwordHash = await User.hashPassword(password);
  const user = await User.create({
    name: ownerName,
    email: email.toLowerCase(),
    passwordHash,
    role: ROLES.FRANCHISEE_OWNER,
    phone,
    status: USER_STATUS.PENDING,
  });

  const application = await FranchiseApplication.create({
    applicationNumber: generateCode('APP'),
    applicantUserId: user._id,
    businessName,
    ownerName,
    email: email.toLowerCase(),
    phone,
    city,
    state,
    proposedAddress,
    investmentBudget,
    experienceSummary,
    status: 'PENDING',
  });

  await notifyBrandOwners({
    type: 'FRANCHISE_APPLICATION',
    title: 'New Franchise Application',
    message: `${businessName} (${ownerName}) from ${city}, ${state} submitted application ${application.applicationNumber}.`,
    link: '/brand/applications',
    metadata: { applicationId: application._id },
  });

  await logAudit({
    actor: user,
    action: 'FRANCHISE_APPLICATION_SUBMITTED',
    resourceType: 'FranchiseApplication',
    resourceId: application._id,
    summary: `Application ${application.applicationNumber} submitted for ${businessName}`,
    ipAddress: req.ip,
  });

  return sendCreated(
    res,
    {
      application: {
        _id: application._id,
        applicationNumber: application.applicationNumber,
        businessName: application.businessName,
        status: application.status,
      },
    },
    'Franchise application submitted successfully. You can sign in once the brand owner approves it.'
  );
});

export const getMe = asyncHandler(async (req, res) => {
  const user = req.user;
  let franchise = null;
  let stores = [];
  let employee = null;

  if (user.role === ROLES.FRANCHISEE_OWNER && user.franchiseeId) {
    franchise = await Franchise.findById(user.franchiseeId);
    stores = await Store.find({ franchiseeId: user.franchiseeId, isArchived: false }).sort({ createdAt: 1 });
  } else if (user.role === ROLES.EMPLOYEE) {
    employee = await Employee.findOne({ userId: user._id, isArchived: false }).populate(
      'storeId',
      'name storeCode city state address status operatingHours'
    );
    if (employee?.storeId) stores = [employee.storeId];
  } else if (user.role === ROLES.BRAND_OWNER) {
    stores = await Store.find({ isArchived: false }).select('name storeCode franchiseeId city status');
  }

  return sendSuccess(res, {
    user: user.toSafeObject(),
    franchise,
    stores,
    employee,
  });
});

export const logout = asyncHandler(async (req, res) => {
  await logAudit({
    actor: req.user,
    action: 'USER_LOGOUT',
    resourceType: 'User',
    resourceId: req.user._id,
    summary: `${req.user.email} signed out`,
    ipAddress: req.ip,
  });
  return sendSuccess(res, null, 'Signed out successfully');
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() });

  if (!user) {
    return sendSuccess(res, null, 'If that email exists, password reset instructions have been sent.');
  }

  const rawToken = crypto.randomBytes(24).toString('hex');
  const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

  user.passwordResetToken = hashedToken;
  user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000);
  await user.save();

  const resetUrl = `${env.clientUrl}/reset-password?token=${rawToken}`;
  await sendEmail({
    to: user.email,
    subject: 'FranchiseFlow ERP — Password Reset Request',
    text: `Reset your password using this link: ${resetUrl} (expires in 1 hour).`,
    html: `<p>Click to reset your password: <a href="${resetUrl}">${resetUrl}</a></p>`,
  });

  return sendSuccess(
    res,
    env.nodeEnv === 'development' ? { resetToken: rawToken } : null,
    'If that email exists, password reset instructions have been sent.'
  );
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body;
  const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

  const user = await User.findOne({
    passwordResetToken: hashedToken,
    passwordResetExpires: { $gt: new Date() },
  }).select('+passwordResetToken +passwordResetExpires');

  if (!user) {
    throw new ApiError(400, 'Reset token is invalid or has expired.');
  }

  user.passwordHash = await User.hashPassword(newPassword);
  user.passwordResetToken = null;
  user.passwordResetExpires = null;
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();

  return sendSuccess(res, null, 'Password has been reset successfully. Please sign in.');
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+passwordHash');

  if (!(await user.comparePassword(currentPassword))) {
    throw new ApiError(400, 'Current password is incorrect.');
  }

  user.passwordHash = await User.hashPassword(newPassword);
  await user.save();

  return sendSuccess(res, null, 'Password updated successfully.');
});
