import { StoreInventory, InventoryMovement, MOVEMENT_TYPES, ROLES } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { sendSuccess, sendPaginated, getPagination } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyStoreAccess, buildTenantFilter } from '../middleware/auth.js';
import { logAudit } from '../services/auditService.js';

export const getStoreInventory = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 50);
  const filter = buildTenantFilter(req.user, {
    franchiseeId: req.query.franchiseeId,
    storeId: req.query.storeId,
  });

  if (req.query.storeId) {
    await verifyStoreAccess(req.user, req.query.storeId);
  }

  const [records, total] = await Promise.all([
    StoreInventory.find(filter)
      .populate('storeId', 'name storeCode city')
      .populate({
        path: 'productId',
        select: 'name sku price wholesalePrice gstRate unit lowStockThreshold isAvailable imageUrl categoryId',
        populate: { path: 'categoryId', select: 'name' },
      })
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit),
    StoreInventory.countDocuments(filter),
  ]);

  let enriched = records
    .filter((r) => r.productId)
    .map((r) => ({
      ...r.toObject(),
      isLowStock: r.availableQty <= r.lowStockThreshold,
      stockValue: Math.round(r.availableQty * (r.productId?.price || 0) * 100) / 100,
    }));

  if (req.query.lowStockOnly === 'true') {
    enriched = enriched.filter((r) => r.isLowStock);
  }
  if (req.query.search) {
    const q = req.query.search.trim().toLowerCase();
    enriched = enriched.filter(
      (r) =>
        r.productId?.name?.toLowerCase().includes(q) ||
        r.productId?.sku?.toLowerCase().includes(q)
    );
  }

  const summary = enriched.reduce(
    (acc, r) => {
      acc.totalUnits += r.availableQty;
      acc.damagedUnits += r.damagedQty;
      acc.totalValue += r.stockValue;
      if (r.isLowStock) acc.lowStockCount += 1;
      return acc;
    },
    { totalUnits: 0, damagedUnits: 0, totalValue: 0, lowStockCount: 0 }
  );

  return sendSuccess(res, enriched, 'Success', 200, {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    summary: { ...summary, totalValue: Math.round(summary.totalValue * 100) / 100 },
  });
});

export const getStoreMovements = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 30);
  const filter = {
    scope: 'STORE',
    ...buildTenantFilter(req.user, {
      franchiseeId: req.query.franchiseeId,
      storeId: req.query.storeId,
    }),
  };

  if (req.query.storeId) {
    await verifyStoreAccess(req.user, req.query.storeId);
  }
  if (req.query.productId) filter.productId = req.query.productId;
  if (req.query.type) filter.type = req.query.type;

  const [items, total] = await Promise.all([
    InventoryMovement.find(filter)
      .populate('productId', 'name sku unit')
      .populate('storeId', 'name storeCode')
      .populate('performedBy', 'name email role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    InventoryMovement.countDocuments(filter),
  ]);

  return sendPaginated(res, items, { page, limit, total });
});

export const recordDamagedStock = asyncHandler(async (req, res) => {
  if (req.user.role === ROLES.EMPLOYEE) {
    throw new ApiError(403, 'Employees cannot adjust damaged stock.');
  }
  const { storeId, productId, quantity, note } = req.body;
  const store = await verifyStoreAccess(req.user, storeId);

  const updated = await StoreInventory.findOneAndUpdate(
    { storeId: store._id, productId, availableQty: { $gte: quantity } },
    {
      $inc: { availableQty: -quantity, damagedQty: quantity },
      $set: { lastMovementAt: new Date() },
    },
    { new: true }
  );

  if (!updated) {
    throw new ApiError(400, 'Insufficient available stock to mark as damaged.');
  }

  await InventoryMovement.create({
    scope: 'STORE',
    franchiseeId: store.franchiseeId,
    storeId: store._id,
    productId,
    type: MOVEMENT_TYPES.DAMAGED,
    quantity: -quantity,
    balanceAfter: updated.availableQty,
    referenceType: 'MANUAL_ADJUSTMENT',
    note: note || `Marked ${quantity} units as damaged`,
    performedBy: req.user._id,
  });

  await logAudit({
    actor: req.user,
    action: 'STORE_STOCK_DAMAGED',
    resourceType: 'StoreInventory',
    resourceId: updated._id,
    franchiseeId: store.franchiseeId,
    storeId: store._id,
    summary: `Marked ${quantity} units damaged in ${store.storeCode}`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, updated, 'Damaged stock recorded successfully.');
});
