import { WarehouseInventory, InventoryMovement, Product, ROLES } from '../models/index.js';
import { sendSuccess, sendPaginated, getPagination } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getPrimaryWarehouse, adjustWarehouseStock } from '../services/inventoryService.js';
import { logAudit } from '../services/auditService.js';

export const getWarehouseOverview = asyncHandler(async (_req, res) => {
  const wh = await getPrimaryWarehouse();
  const records = await WarehouseInventory.find({ warehouseId: wh._id }).populate({
    path: 'productId',
    select: 'name sku price wholesalePrice unit lowStockThreshold isAvailable isArchived categoryId',
    populate: { path: 'categoryId', select: 'name' },
  });

  const activeRecords = records.filter((r) => r.productId && !r.productId.isArchived);
  const summary = activeRecords.reduce(
    (acc, r) => {
      acc.totalStock += r.totalQty;
      acc.availableStock += r.availableQty;
      acc.reservedStock += r.reservedQty;
      acc.dispatchedStock += r.dispatchedQty;
      acc.inventoryValue += r.availableQty * (r.productId?.wholesalePrice || r.productId?.price || 0);
      if (r.availableQty <= r.lowStockThreshold) acc.lowStockCount += 1;
      return acc;
    },
    { totalStock: 0, availableStock: 0, reservedStock: 0, dispatchedStock: 0, inventoryValue: 0, lowStockCount: 0 }
  );

  return sendSuccess(res, {
    warehouse: wh,
    summary: {
      ...summary,
      skuCount: activeRecords.length,
      inventoryValue: Math.round(summary.inventoryValue * 100) / 100,
    },
    items: activeRecords.map((r) => ({
      ...r.toObject(),
      isLowStock: r.availableQty <= r.lowStockThreshold,
    })),
  });
});

export const adjustStock = asyncHandler(async (req, res) => {
  const wh = await getPrimaryWarehouse();
  const { productId, deltaQty, type, note } = req.body;
  const product = await Product.findById(productId);
  if (!product) {
    return res.status(404).json({ success: false, message: 'Product not found.' });
  }

  const updated = await adjustWarehouseStock({
    warehouseId: wh._id,
    productId,
    deltaQty,
    type,
    note,
    performedBy: req.user._id,
  });

  await logAudit({
    actor: req.user,
    action: 'WAREHOUSE_STOCK_ADJUSTED',
    resourceType: 'WarehouseInventory',
    resourceId: updated._id,
    summary: `Adjusted ${product.sku} by ${deltaQty > 0 ? '+' : ''}${deltaQty} (${type})`,
    metadata: { productId, deltaQty, type, note },
    ipAddress: req.ip,
  });

  return sendSuccess(res, updated, 'Warehouse stock adjusted successfully.');
});

export const getWarehouseMovements = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 30);
  const wh = await getPrimaryWarehouse();
  const filter = { scope: 'WAREHOUSE', warehouseId: wh._id };
  if (req.query.productId) filter.productId = req.query.productId;
  if (req.query.type) filter.type = req.query.type;

  const [items, total] = await Promise.all([
    InventoryMovement.find(filter)
      .populate('productId', 'name sku unit')
      .populate('performedBy', 'name email role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    InventoryMovement.countDocuments(filter),
  ]);

  return sendPaginated(res, items, { page, limit, total });
});

export const getWarehouseAvailability = asyncHandler(async (req, res) => {
  const wh = await getPrimaryWarehouse();
  const filter = { warehouseId: wh._id };
  if (req.user.role !== ROLES.BRAND_OWNER) {
    // Only show available products to franchisees
  }
  const records = await WarehouseInventory.find(filter).populate('productId', 'name sku isAvailable isArchived');
  const map = records
    .filter((r) => r.productId && !r.productId.isArchived && r.productId.isAvailable)
    .map((r) => ({
      productId: r.productId._id,
      sku: r.productId.sku,
      name: r.productId.name,
      availableQty: r.availableQty,
    }));
  return sendSuccess(res, map);
});
