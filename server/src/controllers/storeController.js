import { Store, Franchise, Employee, StoreInventory, Sale, ROLES } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { sendSuccess, sendCreated, sendPaginated, getPagination } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyStoreAccess } from '../middleware/auth.js';
import { generateCode, roundMoney } from '../utils/helpers.js';
import { notifyBrandOwners, createNotification } from '../services/notificationService.js';
import { logAudit } from '../services/auditService.js';

export const listStores = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 50);
  const filter = { isArchived: false };

  if (req.user.role === ROLES.FRANCHISEE_OWNER) {
    filter.franchiseeId = req.user.franchiseeId;
  } else if (req.user.role === ROLES.EMPLOYEE) {
    filter._id = req.user.assignedStoreId;
  } else if (req.query.franchiseeId) {
    filter.franchiseeId = req.query.franchiseeId;
  }

  if (req.query.status) filter.status = req.query.status;
  if (req.query.search) {
    const rx = new RegExp(req.query.search.trim(), 'i');
    filter.$or = [{ name: rx }, { storeCode: rx }, { city: rx }, { state: rx }];
  }

  const [stores, total] = await Promise.all([
    Store.find(filter)
      .populate('franchiseeId', 'businessName franchiseCode royaltyRate status')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Store.countDocuments(filter),
  ]);

  const ids = stores.map((s) => s._id);
  const [empCounts, salesAgg, invCounts] = await Promise.all([
    Employee.aggregate([
      { $match: { storeId: { $in: ids }, isArchived: false, status: 'ACTIVE' } },
      { $group: { _id: '$storeId', count: { $sum: 1 } } },
    ]),
    Sale.aggregate([
      { $match: { storeId: { $in: ids }, status: { $ne: 'CANCELLED' } } },
      { $group: { _id: '$storeId', revenue: { $sum: { $subtract: ['$totalAmount', '$refundedTotalAmount'] } }, salesCount: { $sum: 1 } } },
    ]),
    StoreInventory.aggregate([
      { $match: { storeId: { $in: ids } } },
      { $group: { _id: '$storeId', totalUnits: { $sum: '$availableQty' }, skuCount: { $sum: 1 } } },
    ]),
  ]);

  const empMap = new Map(empCounts.map((e) => [String(e._id), e.count]));
  const salesMap = new Map(salesAgg.map((s) => [String(s._id), s]));
  const invMap = new Map(invCounts.map((i) => [String(i._id), i]));

  const enriched = stores.map((s) => {
    const id = String(s._id);
    const sa = salesMap.get(id);
    const inv = invMap.get(id);
    return {
      ...s.toObject(),
      employeeCount: empMap.get(id) || 0,
      revenue: roundMoney(sa?.revenue || 0),
      salesCount: sa?.salesCount || 0,
      inventoryUnits: inv?.totalUnits || 0,
      skuCount: inv?.skuCount || 0,
    };
  });

  return sendPaginated(res, enriched, { page, limit, total });
});

export const getStore = asyncHandler(async (req, res) => {
  const store = await verifyStoreAccess(req.user, req.params.id);
  await store.populate('franchiseeId', 'businessName franchiseCode royaltyRate ownerUserId');

  const [employees, inventory, recentSales, salesAgg] = await Promise.all([
    Employee.find({ storeId: store._id, isArchived: false }).select('employeeCode name designation status phone email'),
    StoreInventory.find({ storeId: store._id }).populate('productId', 'name sku price unit'),
    Sale.find({ storeId: store._id }).sort({ createdAt: -1 }).limit(10),
    Sale.aggregate([
      { $match: { storeId: store._id, status: { $ne: 'CANCELLED' } } },
      { $group: { _id: null, revenue: { $sum: { $subtract: ['$totalAmount', '$refundedTotalAmount'] } }, count: { $sum: 1 } } },
    ]),
  ]);

  return sendSuccess(res, {
    store,
    employees,
    inventory,
    recentSales,
    metrics: {
      revenue: roundMoney(salesAgg[0]?.revenue || 0),
      salesCount: salesAgg[0]?.count || 0,
      employeeCount: employees.length,
      inventoryUnits: inventory.reduce((sum, i) => sum + i.availableQty, 0),
    },
  });
});

export const createStore = asyncHandler(async (req, res) => {
  let franchiseeId;
  let initialStatus = 'PENDING';

  if (req.user.role === ROLES.BRAND_OWNER) {
    if (!req.body.franchiseeId) throw new ApiError(400, 'Franchisee ID is required.');
    franchiseeId = req.body.franchiseeId;
    initialStatus = 'ACTIVE';
  } else if (req.user.role === ROLES.FRANCHISEE_OWNER) {
    franchiseeId = req.user.franchiseeId;
    initialStatus = 'PENDING';
  } else {
    throw new ApiError(403, 'Employees cannot create or request stores.');
  }

  const franchise = await Franchise.findById(franchiseeId);
  if (!franchise) throw new ApiError(404, 'Franchise not found.');

  const store = await Store.create({
    ...req.body,
    franchiseeId,
    storeCode: generateCode('ST', false),
    status: initialStatus,
    requestedBy: req.user._id,
    approvedBy: initialStatus === 'ACTIVE' ? req.user._id : null,
    approvedAt: initialStatus === 'ACTIVE' ? new Date() : null,
  });

  if (initialStatus === 'PENDING') {
    await notifyBrandOwners({
      franchiseeId,
      storeId: store._id,
      type: 'STORE_REQUEST',
      title: 'New Store Outlet Request',
      message: `${franchise.businessName} requested a new outlet: ${store.name} (${store.city}).`,
      link: '/brand/stores',
    });
  }

  await logAudit({
    actor: req.user,
    action: initialStatus === 'PENDING' ? 'STORE_REQUESTED' : 'STORE_CREATED',
    resourceType: 'Store',
    resourceId: store._id,
    franchiseeId,
    storeId: store._id,
    summary: `${initialStatus === 'PENDING' ? 'Requested' : 'Created'} store ${store.name} (${store.storeCode})`,
    ipAddress: req.ip,
  });

  return sendCreated(
    res,
    store,
    initialStatus === 'PENDING'
      ? 'Store request submitted for brand owner approval.'
      : 'Store created successfully.'
  );
});

export const updateStoreStatus = asyncHandler(async (req, res) => {
  const { status, rejectionReason = '' } = req.body;
  const store = await Store.findById(req.params.id).populate('franchiseeId', 'ownerUserId businessName');
  if (!store || store.isArchived) throw new ApiError(404, 'Store not found.');

  store.status = status;
  if (status === 'ACTIVE') {
    store.approvedBy = req.user._id;
    store.approvedAt = new Date();
    store.rejectionReason = '';
  } else if (status === 'REJECTED') {
    store.rejectionReason = rejectionReason;
  }
  await store.save();

  if (store.franchiseeId?.ownerUserId) {
    await createNotification({
      recipientUserId: store.franchiseeId.ownerUserId,
      franchiseeId: store.franchiseeId._id,
      storeId: store._id,
      type: 'STORE_DECISION',
      title: `Store ${status}: ${store.name}`,
      message:
        status === 'REJECTED'
          ? `Store request rejected: ${rejectionReason}`
          : `Store ${store.name} (${store.storeCode}) is now ${status}.`,
      link: '/franchisee/stores',
    });
  }

  await logAudit({
    actor: req.user,
    action: `STORE_STATUS_${status}`,
    resourceType: 'Store',
    resourceId: store._id,
    franchiseeId: store.franchiseeId?._id,
    storeId: store._id,
    summary: `Store ${store.storeCode} status set to ${status}`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, store, `Store status updated to ${status}.`);
});

export const updateStore = asyncHandler(async (req, res) => {
  const store = await verifyStoreAccess(req.user, req.params.id);
  const allowed = ['name', 'address', 'city', 'state', 'pincode', 'phone', 'email', 'gstNumber', 'operatingHours'];
  for (const key of allowed) {
    if (req.body[key] !== undefined) store[key] = req.body[key];
  }
  await store.save();
  return sendSuccess(res, store, 'Store updated successfully.');
});
