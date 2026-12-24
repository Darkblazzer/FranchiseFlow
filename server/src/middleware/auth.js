import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User, Store, Employee, ROLES, USER_STATUS } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const signToken = (user) =>
  jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      tv: user.tokenVersion || 0,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );

export const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

  if (!token) {
    throw new ApiError(401, 'Authentication required. Please sign in.');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch (err) {
    const msg = err.name === 'TokenExpiredError' ? 'Session expired. Please sign in again.' : 'Invalid authentication token.';
    throw new ApiError(401, msg);
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    throw new ApiError(401, 'Account not found. Please sign in again.');
  }

  if ((decoded.tv || 0) !== (user.tokenVersion || 0)) {
    throw new ApiError(401, 'Session invalidated. Please sign in again.');
  }

  if (user.status !== USER_STATUS.ACTIVE) {
    const statusMsg =
      user.status === USER_STATUS.PENDING
        ? 'Your account is pending brand owner approval.'
        : 'Your account is suspended or inactive.';
    throw new ApiError(403, statusMsg);
  }

  req.user = user;

  if (user.role === ROLES.EMPLOYEE) {
    req.employeeProfile = await Employee.findOne({ userId: user._id, isArchived: false });
  }

  next();
});

export const authorize = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(new ApiError(401, 'Authentication required.'));
  }
  if (!allowedRoles.includes(req.user.role)) {
    return next(new ApiError(403, 'You do not have permission to perform this action.'));
  }
  next();
};

/**
 * Verifies tenant ownership of a store and returns the Store document.
 * Throws 403/404 if the caller is not authorized to access it.
 */
export const verifyStoreAccess = async (user, storeId) => {
  if (!storeId) {
    throw new ApiError(400, 'Store ID is required.');
  }

  const store = await Store.findById(storeId);
  if (!store || store.isArchived) {
    throw new ApiError(404, 'Store not found.');
  }

  if (user.role === ROLES.BRAND_OWNER) {
    return store;
  }

  if (user.role === ROLES.FRANCHISEE_OWNER) {
    if (!user.franchiseeId || String(store.franchiseeId) !== String(user.franchiseeId)) {
      throw new ApiError(403, 'Access denied: this store belongs to another franchise.');
    }
    return store;
  }

  if (user.role === ROLES.EMPLOYEE) {
    if (!user.assignedStoreId || String(store._id) !== String(user.assignedStoreId)) {
      throw new ApiError(403, 'Access denied: you can only access your assigned store.');
    }
    return store;
  }

  throw new ApiError(403, 'Access denied.');
};

/**
 * Verifies tenant ownership of a franchiseeId.
 */
export const verifyFranchiseAccess = (user, franchiseeId) => {
  if (user.role === ROLES.BRAND_OWNER) return true;
  if (!user.franchiseeId || String(user.franchiseeId) !== String(franchiseeId)) {
    throw new ApiError(403, 'Access denied: cross-tenant access is not permitted.');
  }
  return true;
};

/**
 * Returns a strict Mongo query filter scoped to the authenticated user's tenant.
 */
export const buildTenantFilter = (user, requested = {}) => {
  const filter = {};
  if (user.role === ROLES.BRAND_OWNER) {
    if (requested.franchiseeId) filter.franchiseeId = requested.franchiseeId;
    if (requested.storeId) filter.storeId = requested.storeId;
    return filter;
  }

  if (user.role === ROLES.FRANCHISEE_OWNER) {
    if (!user.franchiseeId) {
      throw new ApiError(403, 'No franchise is linked to this account.');
    }
    filter.franchiseeId = user.franchiseeId;
    if (requested.storeId) {
      filter.storeId = requested.storeId;
    }
    return filter;
  }

  // EMPLOYEE
  if (!user.franchiseeId || !user.assignedStoreId) {
    throw new ApiError(403, 'No store assignment found for this employee account.');
  }
  filter.franchiseeId = user.franchiseeId;
  filter.storeId = user.assignedStoreId;
  return filter;
};
