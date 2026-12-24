import { PurchaseOrder, PurchaseOrderItem, Product, PO_STATUS, ROLES } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { sendSuccess, sendCreated, sendPaginated, getPagination } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyStoreAccess, buildTenantFilter } from '../middleware/auth.js';
import { generateCode, roundMoney } from '../utils/helpers.js';
import { withTransaction, sessionOpt } from '../utils/transaction.js';
import {
  getPrimaryWarehouse,
  reserveWarehouseStock,
  releaseWarehouseReservation,
  dispatchWarehouseStock,
  creditStoreStock,
} from '../services/inventoryService.js';
import { notifyBrandOwners, createNotification } from '../services/notificationService.js';
import { logAudit } from '../services/auditService.js';

const attachItems = async (orders) => {
  const ids = orders.map((o) => o._id);
  const items = await PurchaseOrderItem.find({ purchaseOrderId: { $in: ids } }).populate('productId', 'name sku unit imageUrl');
  const map = new Map();
  for (const item of items) {
    const key = String(item.purchaseOrderId);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(item);
  }
  return orders.map((o) => ({ ...o.toObject(), items: map.get(String(o._id)) || [] }));
};

export const listOrders = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  if (req.query.storeId) {
    await verifyStoreAccess(req.user, req.query.storeId);
  }
  const filter = buildTenantFilter(req.user, {
    franchiseeId: req.query.franchiseeId,
    storeId: req.query.storeId,
  });
  if (req.query.status) filter.status = req.query.status;
  if (req.query.search) {
    filter.orderNumber = new RegExp(req.query.search.trim(), 'i');
  }

  const [orders, total] = await Promise.all([
    PurchaseOrder.find(filter)
      .populate('franchiseeId', 'businessName franchiseCode ownerUserId')
      .populate('storeId', 'name storeCode city')
      .populate('requestedBy', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    PurchaseOrder.countDocuments(filter),
  ]);

  const data = await attachItems(orders);
  return sendPaginated(res, data, { page, limit, total });
});

export const getOrder = asyncHandler(async (req, res) => {
  const order = await PurchaseOrder.findById(req.params.id)
    .populate('franchiseeId', 'businessName franchiseCode ownerUserId')
    .populate('storeId', 'name storeCode city address')
    .populate('warehouseId', 'name warehouseCode')
    .populate('requestedBy', 'name email')
    .populate('approvedBy', 'name email')
    .populate('dispatchDetails.dispatchedBy', 'name email');

  if (!order) throw new ApiError(404, 'Purchase order not found.');
  await verifyStoreAccess(req.user, order.storeId._id);

  const items = await PurchaseOrderItem.find({ purchaseOrderId: order._id }).populate('productId', 'name sku unit imageUrl');
  return sendSuccess(res, { ...order.toObject(), items });
});

export const createOrder = asyncHandler(async (req, res) => {
  if (req.user.role !== ROLES.FRANCHISEE_OWNER && req.user.role !== ROLES.BRAND_OWNER) {
    throw new ApiError(403, 'Only franchisees can submit purchase orders.');
  }
  const { storeId, items, notes } = req.body;
  const store = await verifyStoreAccess(req.user, storeId);
  if (store.status !== 'ACTIVE') {
    throw new ApiError(400, 'Cannot create purchase order for an inactive or pending store.');
  }

  const wh = await getPrimaryWarehouse();
  const productIds = items.map((i) => i.productId);
  const products = await Product.find({
    _id: { $in: productIds },
    isAvailable: true,
    isArchived: false,
  });
  const productMap = new Map(products.map((p) => [String(p._id), p]));

  let subtotal = 0;
  let gstAmount = 0;
  const preparedItems = [];
  const seen = new Set();

  for (const line of items) {
    if (seen.has(line.productId)) {
      throw new ApiError(400, 'Duplicate product in purchase order items.');
    }
    seen.add(line.productId);
    const product = productMap.get(line.productId);
    if (!product) {
      throw new ApiError(400, `Product ${line.productId} is unavailable in the central catalog.`);
    }
    const unitPrice = product.wholesalePrice > 0 ? product.wholesalePrice : product.price;
    const lineSubtotal = roundMoney(unitPrice * line.requestedQty);
    const lineGst = roundMoney((lineSubtotal * product.gstRate) / 100);
    const lineTotal = roundMoney(lineSubtotal + lineGst);
    subtotal += lineSubtotal;
    gstAmount += lineGst;
    preparedItems.push({
      productId: product._id,
      sku: product.sku,
      productName: product.name,
      unitPrice,
      gstRate: product.gstRate,
      requestedQty: line.requestedQty,
      lineSubtotal,
      lineGst,
      lineTotal,
    });
  }

  const order = await withTransaction(async (session) => {
    const [created] = await PurchaseOrder.create(
      [
        {
          orderNumber: generateCode('PO'),
          franchiseeId: store.franchiseeId,
          storeId: store._id,
          warehouseId: wh._id,
          requestedBy: req.user._id,
          status: PO_STATUS.PENDING,
          subtotal: roundMoney(subtotal),
          gstAmount: roundMoney(gstAmount),
          totalAmount: roundMoney(subtotal + gstAmount),
          notes,
          statusHistory: [{ status: PO_STATUS.PENDING, changedBy: req.user._id, note: 'Purchase order submitted' }],
        },
      ],
      sessionOpt(session)
    );

    await PurchaseOrderItem.insertMany(
      preparedItems.map((i) => ({ ...i, purchaseOrderId: created._id })),
      sessionOpt(session)
    );

    return created;
  });

  await notifyBrandOwners({
    franchiseeId: store.franchiseeId,
    storeId: store._id,
    type: 'ORDER_SUBMITTED',
    title: `New Purchase Order ${order.orderNumber}`,
    message: `${store.name} requested ${preparedItems.length} product(s) totaling ₹${order.totalAmount.toFixed(2)}.`,
    link: '/brand/orders',
    metadata: { orderId: order._id },
  });

  await logAudit({
    actor: req.user,
    action: 'PO_CREATED',
    resourceType: 'PurchaseOrder',
    resourceId: order._id,
    franchiseeId: store.franchiseeId,
    storeId: store._id,
    summary: `Created PO ${order.orderNumber} for ${store.storeCode}`,
    ipAddress: req.ip,
  });

  const savedItems = await PurchaseOrderItem.find({ purchaseOrderId: order._id });
  return sendCreated(res, { ...order.toObject(), items: savedItems }, 'Purchase order submitted.');
});

export const approveOrder = asyncHandler(async (req, res) => {
  const { items: approvals, note } = req.body;

  const result = await withTransaction(async (session) => {
    const order = await PurchaseOrder.findById(req.params.id, null, sessionOpt(session)).populate(
      'franchiseeId',
      'ownerUserId'
    );
    if (!order) throw new ApiError(404, 'Purchase order not found.');
    if (order.status !== PO_STATUS.PENDING) {
      throw new ApiError(400, `Cannot approve order in status ${order.status}.`);
    }

    const poItems = await PurchaseOrderItem.find({ purchaseOrderId: order._id }, null, sessionOpt(session));
    const itemMap = new Map(poItems.map((i) => [String(i.productId), i]));
    let totalApproved = 0;

    for (const appr of approvals) {
      const poItem = itemMap.get(appr.productId);
      if (!poItem) throw new ApiError(400, 'Product not found on this purchase order.');
      if (appr.approvedQty > poItem.requestedQty) {
        throw new ApiError(400, `Approved qty cannot exceed requested qty for ${poItem.sku}.`);
      }

      if (appr.approvedQty > 0) {
        await reserveWarehouseStock({
          warehouseId: order.warehouseId,
          productId: poItem.productId,
          quantity: appr.approvedQty,
          referenceId: order._id,
          referenceNumber: order.orderNumber,
          performedBy: req.user._id,
          session,
        });
      }

      poItem.approvedQty = appr.approvedQty;
      await poItem.save(sessionOpt(session));
      totalApproved += appr.approvedQty;
    }

    if (totalApproved === 0) {
      throw new ApiError(400, 'At least one item must have an approved quantity greater than zero.');
    }

    order.status = PO_STATUS.APPROVED;
    order.approvedBy = req.user._id;
    order.approvedAt = new Date();
    order.statusHistory.push({
      status: PO_STATUS.APPROVED,
      changedBy: req.user._id,
      note: note || `Approved (${totalApproved} total units reserved)`,
    });
    await order.save(sessionOpt(session));

    return order;
  });

  if (result.franchiseeId?.ownerUserId) {
    await createNotification({
      recipientUserId: result.franchiseeId.ownerUserId,
      franchiseeId: result.franchiseeId._id,
      storeId: result.storeId,
      type: 'ORDER_DECISION',
      title: `PO ${result.orderNumber} Approved`,
      message: 'Your purchase order has been approved and warehouse stock is reserved.',
      link: '/franchisee/orders',
    });
  }

  await logAudit({
    actor: req.user,
    action: 'PO_APPROVED',
    resourceType: 'PurchaseOrder',
    resourceId: result._id,
    franchiseeId: result.franchiseeId?._id,
    storeId: result.storeId,
    summary: `Approved PO ${result.orderNumber} and reserved warehouse stock`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, result, 'Purchase order approved and warehouse stock reserved.');
});

export const rejectOrder = asyncHandler(async (req, res) => {
  const { rejectionReason } = req.body;
  const order = await PurchaseOrder.findById(req.params.id).populate('franchiseeId', 'ownerUserId');
  if (!order) throw new ApiError(404, 'Purchase order not found.');
  if (order.status !== PO_STATUS.PENDING) {
    throw new ApiError(400, `Cannot reject order in status ${order.status}.`);
  }

  order.status = PO_STATUS.REJECTED;
  order.rejectionReason = rejectionReason;
  order.statusHistory.push({ status: PO_STATUS.REJECTED, changedBy: req.user._id, note: rejectionReason });
  await order.save();

  if (order.franchiseeId?.ownerUserId) {
    await createNotification({
      recipientUserId: order.franchiseeId.ownerUserId,
      franchiseeId: order.franchiseeId._id,
      storeId: order.storeId,
      type: 'ORDER_DECISION',
      title: `PO ${order.orderNumber} Rejected`,
      message: `Reason: ${rejectionReason}`,
      link: '/franchisee/orders',
    });
  }

  await logAudit({
    actor: req.user,
    action: 'PO_REJECTED',
    resourceType: 'PurchaseOrder',
    resourceId: order._id,
    summary: `Rejected PO ${order.orderNumber}: ${rejectionReason}`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, order, 'Purchase order rejected.');
});

export const dispatchOrder = asyncHandler(async (req, res) => {
  const { carrier, trackingNumber, notes, items: dispatches } = req.body;

  const result = await withTransaction(async (session) => {
    const order = await PurchaseOrder.findById(req.params.id, null, sessionOpt(session)).populate(
      'franchiseeId',
      'ownerUserId'
    );
    if (!order) throw new ApiError(404, 'Purchase order not found.');
    if (
      ![PO_STATUS.APPROVED, PO_STATUS.PROCESSING, PO_STATUS.PARTIALLY_DISPATCHED].includes(order.status)
    ) {
      throw new ApiError(400, `Cannot dispatch order in status ${order.status}.`);
    }

    const poItems = await PurchaseOrderItem.find({ purchaseOrderId: order._id }, null, sessionOpt(session));
    const itemMap = new Map(poItems.map((i) => [String(i.productId), i]));
    let totalDispatchedThisBatch = 0;

    for (const d of dispatches) {
      if (d.dispatchQty <= 0) continue;
      const poItem = itemMap.get(d.productId);
      if (!poItem) throw new ApiError(400, 'Product not found on this purchase order.');
      const remainingToDispatch = poItem.approvedQty - poItem.dispatchedQty;
      if (d.dispatchQty > remainingToDispatch) {
        throw new ApiError(
          400,
          `Cannot dispatch ${d.dispatchQty} for ${poItem.sku}. Remaining approved: ${remainingToDispatch}.`
        );
      }

      await dispatchWarehouseStock({
        warehouseId: order.warehouseId,
        productId: poItem.productId,
        quantity: d.dispatchQty,
        referenceId: order._id,
        referenceNumber: order.orderNumber,
        performedBy: req.user._id,
        session,
      });

      poItem.dispatchedQty += d.dispatchQty;
      await poItem.save(sessionOpt(session));
      totalDispatchedThisBatch += d.dispatchQty;
    }

    if (totalDispatchedThisBatch === 0) {
      throw new ApiError(400, 'Dispatch quantity must be greater than zero for at least one item.');
    }

    const refreshed = await PurchaseOrderItem.find({ purchaseOrderId: order._id }, null, sessionOpt(session));
    const allDispatched = refreshed.every((i) => i.dispatchedQty >= i.approvedQty);

    order.status = allDispatched ? PO_STATUS.DISPATCHED : PO_STATUS.PARTIALLY_DISPATCHED;
    order.dispatchDetails = {
      carrier: carrier || order.dispatchDetails?.carrier || '',
      trackingNumber: trackingNumber || order.dispatchDetails?.trackingNumber || '',
      notes: notes || order.dispatchDetails?.notes || '',
      dispatchedBy: req.user._id,
      dispatchedAt: new Date(),
    };
    order.statusHistory.push({
      status: order.status,
      changedBy: req.user._id,
      note: `Dispatched ${totalDispatchedThisBatch} units${trackingNumber ? ` (Tracking: ${trackingNumber})` : ''}`,
    });
    await order.save(sessionOpt(session));

    return order;
  });

  if (result.franchiseeId?.ownerUserId) {
    await createNotification({
      recipientUserId: result.franchiseeId.ownerUserId,
      franchiseeId: result.franchiseeId._id,
      storeId: result.storeId,
      type: 'ORDER_DISPATCHED',
      title: `PO ${result.orderNumber} ${result.status === PO_STATUS.DISPATCHED ? 'Dispatched' : 'Partially Dispatched'}`,
      message: `Confirm goods receipt once the shipment arrives to update store inventory.`,
      link: '/franchisee/orders',
    });
  }

  await logAudit({
    actor: req.user,
    action: 'PO_DISPATCHED',
    resourceType: 'PurchaseOrder',
    resourceId: result._id,
    summary: `Dispatched PO ${result.orderNumber} (${result.status})`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, result, 'Order dispatched. Store inventory will update after receipt confirmation.');
});

export const receiveOrder = asyncHandler(async (req, res) => {
  const { items: receipts, notes } = req.body;

  const result = await withTransaction(async (session) => {
    const order = await PurchaseOrder.findById(req.params.id, null, sessionOpt(session));
    if (!order) throw new ApiError(404, 'Purchase order not found.');

    await verifyStoreAccess(req.user, order.storeId);

    if (
      ![PO_STATUS.DISPATCHED, PO_STATUS.PARTIALLY_DISPATCHED, PO_STATUS.PARTIALLY_RECEIVED].includes(
        order.status
      )
    ) {
      throw new ApiError(400, `Cannot confirm receipt for order in status ${order.status}.`);
    }

    const poItems = await PurchaseOrderItem.find({ purchaseOrderId: order._id }, null, sessionOpt(session));
    const itemMap = new Map(poItems.map((i) => [String(i.productId), i]));
    const batchRecords = [];
    let totalProcessed = 0;

    for (const r of receipts) {
      const accepted = r.acceptedQty || 0;
      const rejected = r.rejectedQty || 0;
      if (accepted + rejected <= 0) continue;

      const poItem = itemMap.get(r.productId);
      if (!poItem) throw new ApiError(400, 'Product not found on this purchase order.');

      const pendingReceipt = poItem.dispatchedQty - (poItem.receivedQty + poItem.rejectedQty);
      if (accepted + rejected > pendingReceipt) {
        throw new ApiError(
          400,
          `Cannot receive ${accepted + rejected} units for ${poItem.sku}. Pending dispatched quantity: ${pendingReceipt}.`
        );
      }

      await creditStoreStock({
        franchiseeId: order.franchiseeId,
        storeId: order.storeId,
        productId: poItem.productId,
        acceptedQty: accepted,
        rejectedQty: rejected,
        referenceId: order._id,
        referenceNumber: order.orderNumber,
        performedBy: req.user._id,
        session,
      });

      poItem.receivedQty += accepted;
      poItem.rejectedQty += rejected;
      await poItem.save(sessionOpt(session));

      batchRecords.push({ productId: poItem.productId, acceptedQty: accepted, rejectedQty: rejected });
      totalProcessed += accepted + rejected;
    }

    if (totalProcessed === 0) {
      throw new ApiError(400, 'Please enter accepted or rejected quantities for at least one item.');
    }

    const refreshed = await PurchaseOrderItem.find({ purchaseOrderId: order._id }, null, sessionOpt(session));
    const allAccounted = refreshed.every(
      (i) => i.receivedQty + i.rejectedQty >= i.approvedQty
    );

    order.status = allAccounted ? PO_STATUS.RECEIVED : PO_STATUS.PARTIALLY_RECEIVED;
    order.receivedAt = new Date();
    order.receiptHistory.push({
      receivedBy: req.user._id,
      receivedAt: new Date(),
      notes: notes || '',
      items: batchRecords,
    });
    order.statusHistory.push({
      status: order.status,
      changedBy: req.user._id,
      note: notes || `Goods receipt confirmed (${totalProcessed} units processed)`,
    });
    await order.save(sessionOpt(session));

    return order;
  });

  await notifyBrandOwners({
    franchiseeId: result.franchiseeId,
    storeId: result.storeId,
    type: 'ORDER_RECEIVED',
    title: `PO ${result.orderNumber} ${result.status === PO_STATUS.RECEIVED ? 'Received' : 'Partially Received'}`,
    message: `Store confirmed receipt of dispatched items.`,
    link: '/brand/orders',
  });

  await logAudit({
    actor: req.user,
    action: 'PO_RECEIVED',
    resourceType: 'PurchaseOrder',
    resourceId: result._id,
    franchiseeId: result.franchiseeId,
    storeId: result.storeId,
    summary: `Confirmed receipt on PO ${result.orderNumber} (${result.status})`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, result, 'Goods receipt confirmed. Store inventory updated by accepted quantities.');
});

export const cancelOrder = asyncHandler(async (req, res) => {
  const result = await withTransaction(async (session) => {
    const order = await PurchaseOrder.findById(req.params.id, null, sessionOpt(session));
    if (!order) throw new ApiError(404, 'Purchase order not found.');

    if (req.user.role !== ROLES.BRAND_OWNER) {
      await verifyStoreAccess(req.user, order.storeId);
      if (order.status !== PO_STATUS.PENDING) {
        throw new ApiError(400, 'Franchisees can only cancel orders that are still pending approval.');
      }
    } else if (![PO_STATUS.PENDING, PO_STATUS.APPROVED].includes(order.status)) {
      throw new ApiError(400, `Cannot cancel order in status ${order.status}.`);
    }

    if (order.status === PO_STATUS.APPROVED) {
      const poItems = await PurchaseOrderItem.find({ purchaseOrderId: order._id }, null, sessionOpt(session));
      for (const item of poItems) {
        if (item.approvedQty > item.dispatchedQty) {
          await releaseWarehouseReservation({
            warehouseId: order.warehouseId,
            productId: item.productId,
            quantity: item.approvedQty - item.dispatchedQty,
            referenceId: order._id,
            referenceNumber: order.orderNumber,
            performedBy: req.user._id,
            note: `Order cancelled`,
            session,
          });
        }
      }
    }

    order.status = PO_STATUS.CANCELLED;
    order.statusHistory.push({
      status: PO_STATUS.CANCELLED,
      changedBy: req.user._id,
      note: req.body?.reason || 'Cancelled',
    });
    await order.save(sessionOpt(session));
    return order;
  });

  return sendSuccess(res, result, 'Purchase order cancelled.');
});
