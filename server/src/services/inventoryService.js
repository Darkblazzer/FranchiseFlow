import {
  Warehouse,
  WarehouseInventory,
  StoreInventory,
  InventoryMovement,
  MOVEMENT_TYPES,
  Product,
  User,
  ROLES,
} from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { sessionOpt } from '../utils/transaction.js';
import { notifyUsers } from './notificationService.js';

export const getPrimaryWarehouse = async (session = null) => {
  let wh = await Warehouse.findOne({ isPrimary: true, status: 'ACTIVE' }, null, sessionOpt(session));
  if (!wh) {
    wh = await Warehouse.findOne({ status: 'ACTIVE' }, null, sessionOpt(session));
  }
  if (!wh) {
    const [created] = await Warehouse.create(
      [
        {
          warehouseCode: 'WH-CENTRAL-01',
          name: 'Central Distribution Warehouse',
          city: 'Mumbai',
          state: 'Maharashtra',
          isPrimary: true,
          status: 'ACTIVE',
        },
      ],
      sessionOpt(session)
    );
    wh = created;
  }
  return wh;
};

export const ensureWarehouseStockRecord = async (warehouseId, productId, session = null) => {
  let rec = await WarehouseInventory.findOne({ warehouseId, productId }, null, sessionOpt(session));
  if (!rec) {
    const product = await Product.findById(productId, null, sessionOpt(session));
    const [created] = await WarehouseInventory.create(
      [
        {
          warehouseId,
          productId,
          totalQty: 0,
          availableQty: 0,
          reservedQty: 0,
          dispatchedQty: 0,
          lowStockThreshold: product ? Math.max(20, product.lowStockThreshold * 2) : 20,
        },
      ],
      sessionOpt(session)
    );
    rec = created;
  }
  return rec;
};

export const reserveWarehouseStock = async ({
  warehouseId,
  productId,
  quantity,
  referenceId,
  referenceNumber,
  performedBy,
  session = null,
}) => {
  if (quantity <= 0) throw new ApiError(400, 'Reservation quantity must be positive.');

  const updated = await WarehouseInventory.findOneAndUpdate(
    { warehouseId, productId, availableQty: { $gte: quantity } },
    {
      $inc: { availableQty: -quantity, reservedQty: quantity },
      $set: { lastAdjustedAt: new Date() },
    },
    { new: true, ...sessionOpt(session) }
  );

  if (!updated) {
    const current = await WarehouseInventory.findOne({ warehouseId, productId }, null, sessionOpt(session));
    throw new ApiError(
      400,
      `Insufficient warehouse stock. Available: ${current?.availableQty || 0}, Requested to reserve: ${quantity}.`
    );
  }

  await InventoryMovement.create(
    [
      {
        scope: 'WAREHOUSE',
        warehouseId,
        productId,
        type: MOVEMENT_TYPES.RESERVED,
        quantity: -quantity,
        balanceAfter: updated.availableQty,
        referenceType: 'PURCHASE_ORDER',
        referenceId,
        referenceNumber,
        note: `Reserved ${quantity} units for PO ${referenceNumber}`,
        performedBy,
      },
    ],
    sessionOpt(session)
  );

  return updated;
};

export const releaseWarehouseReservation = async ({
  warehouseId,
  productId,
  quantity,
  referenceId,
  referenceNumber,
  performedBy,
  note = '',
  session = null,
}) => {
  if (quantity <= 0) return null;

  const updated = await WarehouseInventory.findOneAndUpdate(
    { warehouseId, productId, reservedQty: { $gte: quantity } },
    {
      $inc: { availableQty: quantity, reservedQty: -quantity },
      $set: { lastAdjustedAt: new Date() },
    },
    { new: true, ...sessionOpt(session) }
  );

  if (!updated) {
    throw new ApiError(400, 'Cannot release more reserved stock than currently held.');
  }

  await InventoryMovement.create(
    [
      {
        scope: 'WAREHOUSE',
        warehouseId,
        productId,
        type: MOVEMENT_TYPES.RELEASED,
        quantity,
        balanceAfter: updated.availableQty,
        referenceType: 'PURCHASE_ORDER',
        referenceId,
        referenceNumber,
        note: note || `Released ${quantity} reserved units for PO ${referenceNumber}`,
        performedBy,
      },
    ],
    sessionOpt(session)
  );

  return updated;
};

export const dispatchWarehouseStock = async ({
  warehouseId,
  productId,
  quantity,
  referenceId,
  referenceNumber,
  performedBy,
  session = null,
}) => {
  if (quantity <= 0) throw new ApiError(400, 'Dispatch quantity must be positive.');

  const updated = await WarehouseInventory.findOneAndUpdate(
    { warehouseId, productId, reservedQty: { $gte: quantity }, totalQty: { $gte: quantity } },
    {
      $inc: { reservedQty: -quantity, dispatchedQty: quantity, totalQty: -quantity },
      $set: { lastAdjustedAt: new Date() },
    },
    { new: true, ...sessionOpt(session) }
  );

  if (!updated) {
    throw new ApiError(400, `Cannot dispatch ${quantity} units: insufficient reserved warehouse stock.`);
  }

  await InventoryMovement.create(
    [
      {
        scope: 'WAREHOUSE',
        warehouseId,
        productId,
        type: MOVEMENT_TYPES.DISPATCHED,
        quantity: -quantity,
        balanceAfter: updated.availableQty,
        referenceType: 'PURCHASE_ORDER',
        referenceId,
        referenceNumber,
        note: `Dispatched ${quantity} units for PO ${referenceNumber}`,
        performedBy,
      },
    ],
    sessionOpt(session)
  );

  return updated;
};

export const adjustWarehouseStock = async ({
  warehouseId,
  productId,
  deltaQty,
  type = MOVEMENT_TYPES.ADJUSTED,
  note = '',
  performedBy,
  session = null,
}) => {
  await ensureWarehouseStockRecord(warehouseId, productId, session);

  const query =
    deltaQty < 0
      ? { warehouseId, productId, availableQty: { $gte: Math.abs(deltaQty) }, totalQty: { $gte: Math.abs(deltaQty) } }
      : { warehouseId, productId };

  const updated = await WarehouseInventory.findOneAndUpdate(
    query,
    {
      $inc: { totalQty: deltaQty, availableQty: deltaQty },
      $set: { lastAdjustedAt: new Date() },
    },
    { new: true, ...sessionOpt(session) }
  );

  if (!updated) {
    throw new ApiError(400, 'Stock adjustment would result in negative available warehouse inventory.');
  }

  await InventoryMovement.create(
    [
      {
        scope: 'WAREHOUSE',
        warehouseId,
        productId,
        type,
        quantity: deltaQty,
        balanceAfter: updated.availableQty,
        referenceType: 'MANUAL_ADJUSTMENT',
        note: note || `Manual warehouse stock adjustment (${deltaQty > 0 ? '+' : ''}${deltaQty})`,
        performedBy,
      },
    ],
    sessionOpt(session)
  );

  return updated;
};

export const creditStoreStock = async ({
  franchiseeId,
  storeId,
  productId,
  acceptedQty,
  rejectedQty = 0,
  referenceId,
  referenceNumber,
  performedBy,
  session = null,
}) => {
  const product = await Product.findById(productId, null, sessionOpt(session));
  let updated = null;

  if (acceptedQty > 0) {
    updated = await StoreInventory.findOneAndUpdate(
      { storeId, productId },
      {
        $inc: { availableQty: acceptedQty },
        $set: { lastMovementAt: new Date() },
        $setOnInsert: {
          franchiseeId,
          lowStockThreshold: product?.lowStockThreshold ?? 10,
        },
      },
      { upsert: true, new: true, ...sessionOpt(session) }
    );

    await InventoryMovement.create(
      [
        {
          scope: 'STORE',
          franchiseeId,
          storeId,
          productId,
          type: MOVEMENT_TYPES.ACCEPTED,
          quantity: acceptedQty,
          balanceAfter: updated.availableQty,
          referenceType: 'PURCHASE_ORDER',
          referenceId,
          referenceNumber,
          note: `Accepted ${acceptedQty} units from PO ${referenceNumber}`,
          performedBy,
        },
      ],
      sessionOpt(session)
    );
  }

  if (rejectedQty > 0) {
    const current =
      updated || (await StoreInventory.findOne({ storeId, productId }, null, sessionOpt(session)));
    await InventoryMovement.create(
      [
        {
          scope: 'STORE',
          franchiseeId,
          storeId,
          productId,
          type: MOVEMENT_TYPES.REJECTED,
          quantity: rejectedQty,
          balanceAfter: current?.availableQty || 0,
          referenceType: 'PURCHASE_ORDER',
          referenceId,
          referenceNumber,
          note: `Rejected ${rejectedQty} units on delivery of PO ${referenceNumber}`,
          performedBy,
        },
      ],
      sessionOpt(session)
    );
  }

  return updated;
};

export const deductStoreStockForSale = async ({
  franchiseeId,
  storeId,
  productId,
  quantity,
  referenceId,
  referenceNumber,
  performedBy,
  session = null,
}) => {
  if (quantity <= 0) throw new ApiError(400, 'Sale quantity must be positive.');

  const updated = await StoreInventory.findOneAndUpdate(
    { storeId, productId, availableQty: { $gte: quantity } },
    {
      $inc: { availableQty: -quantity },
      $set: { lastMovementAt: new Date() },
    },
    { new: true, ...sessionOpt(session) }
  );

  if (!updated) {
    const current = await StoreInventory.findOne({ storeId, productId }, null, sessionOpt(session));
    const product = await Product.findById(productId, null, sessionOpt(session));
    throw new ApiError(
      400,
      `Insufficient stock for ${product?.name || 'product'}. Available: ${current?.availableQty || 0}, Requested: ${quantity}.`
    );
  }

  await InventoryMovement.create(
    [
      {
        scope: 'STORE',
        franchiseeId,
        storeId,
        productId,
        type: MOVEMENT_TYPES.SOLD,
        quantity: -quantity,
        balanceAfter: updated.availableQty,
        referenceType: 'SALE',
        referenceId,
        referenceNumber,
        note: `Sold ${quantity} units (Sale ${referenceNumber})`,
        performedBy,
      },
    ],
    sessionOpt(session)
  );

  return updated;
};

export const returnStoreStock = async ({
  franchiseeId,
  storeId,
  productId,
  quantity,
  referenceId,
  referenceNumber,
  performedBy,
  session = null,
}) => {
  if (quantity <= 0) return null;

  const updated = await StoreInventory.findOneAndUpdate(
    { storeId, productId },
    {
      $inc: { availableQty: quantity },
      $set: { lastMovementAt: new Date() },
      $setOnInsert: { franchiseeId, lowStockThreshold: 10 },
    },
    { upsert: true, new: true, ...sessionOpt(session) }
  );

  await InventoryMovement.create(
    [
      {
        scope: 'STORE',
        franchiseeId,
        storeId,
        productId,
        type: MOVEMENT_TYPES.RETURNED,
        quantity,
        balanceAfter: updated.availableQty,
        referenceType: 'REFUND',
        referenceId,
        referenceNumber,
        note: `Returned ${quantity} units from refund ${referenceNumber}`,
        performedBy,
      },
    ],
    sessionOpt(session)
  );

  return updated;
};

export const checkAndNotifyLowStock = async (storeId, productId) => {
  try {
    const inv = await StoreInventory.findOne({ storeId, productId }).populate('productId', 'name sku');
    if (!inv || inv.availableQty > inv.lowStockThreshold) return;

    const recipients = await User.find({
      $or: [
        { role: ROLES.FRANCHISEE_OWNER, franchiseeId: inv.franchiseeId, status: 'ACTIVE' },
        { role: ROLES.BRAND_OWNER, status: 'ACTIVE' },
      ],
    }).select('_id');

    await notifyUsers(
      recipients.map((r) => r._id),
      {
        franchiseeId: inv.franchiseeId,
        storeId: inv.storeId,
        type: 'LOW_STOCK',
        title: `Low Stock Alert: ${inv.productId?.name || 'Product'}`,
        message: `Only ${inv.availableQty} units left (threshold: ${inv.lowStockThreshold}) for SKU ${inv.productId?.sku || ''}.`,
        link: '/franchisee/inventory',
      }
    );
  } catch {
    // Non-blocking alert
  }
};
