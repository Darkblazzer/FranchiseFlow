import { Franchise, Store, Employee, Sale, RoyaltyRecord, User, ROLES } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { sendSuccess, sendPaginated, getPagination } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyFranchiseAccess } from '../middleware/auth.js';
import { logAudit } from '../services/auditService.js';
import { roundMoney } from '../utils/helpers.js';

export const listFranchises = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = { isArchived: false };

  if (req.user.role === ROLES.FRANCHISEE_OWNER) {
    filter._id = req.user.franchiseeId;
  } else if (req.user.role === ROLES.EMPLOYEE) {
    throw new ApiError(403, 'Access denied.');
  }

  if (req.query.status) filter.status = req.query.status;
  if (req.query.search) {
    const rx = new RegExp(req.query.search.trim(), 'i');
    filter.$or = [{ businessName: rx }, { franchiseCode: rx }, { contactEmail: rx }, { city: rx }];
  }

  const [franchises, total] = await Promise.all([
    Franchise.find(filter)
      .populate('ownerUserId', 'name email phone status lastLoginAt')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Franchise.countDocuments(filter),
  ]);

  const ids = franchises.map((f) => f._id);
  const [storeCounts, empCounts, salesAgg, royaltyAgg] = await Promise.all([
    Store.aggregate([
      { $match: { franchiseeId: { $in: ids }, isArchived: false } },
      { $group: { _id: '$franchiseeId', count: { $sum: 1 }, active: { $sum: { $cond: [{ $eq: ['$status', 'ACTIVE'] }, 1, 0] } } } },
    ]),
    Employee.aggregate([
      { $match: { franchiseeId: { $in: ids }, isArchived: false, status: 'ACTIVE' } },
      { $group: { _id: '$franchiseeId', count: { $sum: 1 } } },
    ]),
    Sale.aggregate([
      { $match: { franchiseeId: { $in: ids }, status: { $ne: 'CANCELLED' } } },
      { $group: { _id: '$franchiseeId', totalSales: { $sum: { $subtract: ['$totalAmount', '$refundedTotalAmount'] } }, orders: { $sum: 1 } } },
    ]),
    RoyaltyRecord.aggregate([
      { $match: { franchiseeId: { $in: ids } } },
      { $group: { _id: '$franchiseeId', royaltyGenerated: { $sum: '$royaltyAmount' } } },
    ]),
  ]);

  const storeMap = new Map(storeCounts.map((s) => [String(s._id), s]));
  const empMap = new Map(empCounts.map((e) => [String(e._id), e.count]));
  const salesMap = new Map(salesAgg.map((s) => [String(s._id), s]));
  const royMap = new Map(royaltyAgg.map((r) => [String(r._id), r.royaltyGenerated]));

  const enriched = franchises.map((f) => {
    const id = String(f._id);
    const sc = storeMap.get(id);
    const sa = salesMap.get(id);
    return {
      ...f.toObject(),
      storeCount: sc?.count || 0,
      activeStoreCount: sc?.active || 0,
      employeeCount: empMap.get(id) || 0,
      totalSales: roundMoney(sa?.totalSales || 0),
      saleCount: sa?.orders || 0,
      royaltyGenerated: roundMoney(royMap.get(id) || 0),
    };
  });

  return sendPaginated(res, enriched, { page, limit, total });
});

export const getFranchise = asyncHandler(async (req, res) => {
  verifyFranchiseAccess(req.user, req.params.id);

  const franchise = await Franchise.findById(req.params.id).populate(
    'ownerUserId',
    'name email phone status lastLoginAt'
  );
  if (!franchise || franchise.isArchived) throw new ApiError(404, 'Franchise not found.');

  const [stores, employees, salesSummary, royaltySummary] = await Promise.all([
    Store.find({ franchiseeId: franchise._id, isArchived: false }).sort({ createdAt: -1 }),
    Employee.countDocuments({ franchiseeId: franchise._id, isArchived: false, status: 'ACTIVE' }),
    Sale.aggregate([
      { $match: { franchiseeId: franchise._id, status: { $ne: 'CANCELLED' } } },
      {
        $group: {
          _id: null,
          totalSales: { $sum: { $subtract: ['$totalAmount', '$refundedTotalAmount'] } },
          count: { $sum: 1 },
        },
      },
    ]),
    RoyaltyRecord.aggregate([
      { $match: { franchiseeId: franchise._id } },
      { $group: { _id: null, totalRoyalty: { $sum: '$royaltyAmount' } } },
    ]),
  ]);

  return sendSuccess(res, {
    franchise,
    stores,
    metrics: {
      totalStores: stores.length,
      activeStores: stores.filter((s) => s.status === 'ACTIVE').length,
      totalEmployees: employees,
      totalSales: roundMoney(salesSummary[0]?.totalSales || 0),
      saleCount: salesSummary[0]?.count || 0,
      totalRoyalty: roundMoney(royaltySummary[0]?.totalRoyalty || 0),
    },
  });
});

export const updateFranchise = asyncHandler(async (req, res) => {
  const franchise = await Franchise.findById(req.params.id);
  if (!franchise || franchise.isArchived) throw new ApiError(404, 'Franchise not found.');

  const prevRate = franchise.royaltyRate;
  const prevStatus = franchise.status;

  Object.assign(franchise, req.body);
  await franchise.save();

  if (req.body.status && req.body.status !== prevStatus) {
    const newUserStatus = req.body.status === 'ACTIVE' ? 'ACTIVE' : 'SUSPENDED';
    await User.findByIdAndUpdate(franchise.ownerUserId, {
      status: newUserStatus,
      ...(newUserStatus !== 'ACTIVE' ? { $inc: { tokenVersion: 1 } } : {}),
    });
  }

  await logAudit({
    actor: req.user,
    action: 'FRANCHISE_UPDATED',
    resourceType: 'Franchise',
    resourceId: franchise._id,
    franchiseeId: franchise._id,
    summary: `Updated franchise ${franchise.franchiseCode}${
      prevRate !== franchise.royaltyRate ? ` (royalty ${prevRate}% → ${franchise.royaltyRate}%)` : ''
    }`,
    metadata: req.body,
    ipAddress: req.ip,
  });

  return sendSuccess(res, franchise, 'Franchise updated successfully.');
});
