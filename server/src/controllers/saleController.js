import { Sale, SaleItem, Invoice, Product, Franchise, ROLES } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { sendSuccess, sendCreated, sendPaginated, getPagination } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyStoreAccess, buildTenantFilter } from '../middleware/auth.js';
import { generateCode, roundMoney, getDateRange } from '../utils/helpers.js';
import { withTransaction, sessionOpt } from '../utils/transaction.js';
import {
  deductStoreStockForSale,
  returnStoreStock,
  checkAndNotifyLowStock,
} from '../services/inventoryService.js';
import { recordSaleRoyalty, recordRefundRoyaltyAdjustment } from '../services/royaltyService.js';
import { logAudit } from '../services/auditService.js';

export const createSale = asyncHandler(async (req, res) => {
  const { storeId, items, customerName, customerPhone, discountPercent = 0, paymentMethod, paymentReference, notes } = req.body;
  const store = await verifyStoreAccess(req.user, storeId);
  if (store.status !== 'ACTIVE') {
    throw new ApiError(400, 'Cannot complete sales for an inactive store.');
  }

  const franchise = await Franchise.findById(store.franchiseeId);
  if (!franchise || franchise.status !== 'ACTIVE') {
    throw new ApiError(403, 'Franchise is currently suspended or inactive.');
  }

  // Merge duplicate product lines cleanly
  const mergedMap = new Map();
  for (const line of items) {
    mergedMap.set(line.productId, (mergedMap.get(line.productId) || 0) + line.quantity);
  }
  const productIds = [...mergedMap.keys()];

  const products = await Product.find({
    _id: { $in: productIds },
    isAvailable: true,
    isArchived: false,
  });
  const productMap = new Map(products.map((p) => [String(p._id), p]));

  // Server-side authoritative financial calculation (never trust client totals)
  let subtotal = 0;
  const rawLines = [];
  for (const [productId, quantity] of mergedMap.entries()) {
    const product = productMap.get(productId);
    if (!product) throw new ApiError(400, `Product ${productId} is not available.`);
    const lineSubtotal = roundMoney(product.price * quantity);
    subtotal += lineSubtotal;
    rawLines.push({ product, quantity, lineSubtotal });
  }
  subtotal = roundMoney(subtotal);

  const discountAmount = roundMoney((subtotal * Number(discountPercent)) / 100);
  let taxableTotal = 0;
  let gstTotal = 0;
  let allocatedDiscount = 0;

  const computedItems = rawLines.map((line, idx) => {
    const discountShare =
      idx === rawLines.length - 1
        ? roundMoney(discountAmount - allocatedDiscount)
        : roundMoney((line.lineSubtotal / subtotal) * discountAmount);
    allocatedDiscount = roundMoney(allocatedDiscount + discountShare);
    const taxableAmount = Math.max(0, roundMoney(line.lineSubtotal - discountShare));
    const gstAmount = roundMoney((taxableAmount * line.product.gstRate) / 100);
    const lineTotal = roundMoney(taxableAmount + gstAmount);
    taxableTotal += taxableAmount;
    gstTotal += gstAmount;
    return {
      productId: line.product._id,
      sku: line.product.sku,
      productName: line.product.name,
      quantity: line.quantity,
      unitPrice: line.product.price,
      gstRate: line.product.gstRate,
      lineSubtotal: line.lineSubtotal,
      discountShare,
      taxableAmount,
      gstAmount,
      lineTotal,
    };
  });

  taxableTotal = roundMoney(taxableTotal);
  gstTotal = roundMoney(gstTotal);
  const totalAmount = roundMoney(taxableTotal + gstTotal);

  const transactionId = generateCode('TXN');
  const invoiceNumber = generateCode('INV');

  const result = await withTransaction(async (session) => {
    const [sale] = await Sale.create(
      [
        {
          transactionId,
          invoiceNumber,
          franchiseeId: store.franchiseeId,
          storeId: store._id,
          cashierUserId: req.user._id,
          customerName: customerName || 'Walk-in Customer',
          customerPhone: customerPhone || '',
          subtotal,
          discountAmount,
          discountPercent,
          taxableAmount: taxableTotal,
          gstAmount: gstTotal,
          totalAmount,
          paymentMethod,
          paymentReference,
          status: 'COMPLETED',
          royaltyRateSnapshot: franchise.royaltyRate,
          notes,
        },
      ],
      sessionOpt(session)
    );

    // Deduct store stock atomically (prevents negative inventory)
    for (const item of computedItems) {
      await deductStoreStockForSale({
        franchiseeId: store.franchiseeId,
        storeId: store._id,
        productId: item.productId,
        quantity: item.quantity,
        referenceId: sale._id,
        referenceNumber: transactionId,
        performedBy: req.user._id,
        session,
      });
    }

    const savedItems = await SaleItem.insertMany(
      computedItems.map((i) => ({ ...i, saleId: sale._id })),
      sessionOpt(session)
    );

    const [invoice] = await Invoice.create(
      [
        {
          invoiceNumber,
          saleId: sale._id,
          franchiseeId: store.franchiseeId,
          storeId: store._id,
          customerName: sale.customerName,
          customerPhone: sale.customerPhone,
          subtotal,
          discountAmount,
          taxableAmount: taxableTotal,
          gstAmount: gstTotal,
          totalAmount,
          paymentMethod,
          status: 'ISSUED',
          issuedAt: sale.createdAt,
        },
      ],
      sessionOpt(session)
    );

    const royaltyRecord = await recordSaleRoyalty(sale, session);

    return { sale, items: savedItems, invoice, royaltyRecord };
  });

  // Trigger non-blocking low stock alerts
  for (const item of computedItems) {
    checkAndNotifyLowStock(store._id, item.productId);
  }

  await logAudit({
    actor: req.user,
    action: 'SALE_COMPLETED',
    resourceType: 'Sale',
    resourceId: result.sale._id,
    franchiseeId: store.franchiseeId,
    storeId: store._id,
    summary: `Sale ${transactionId} completed (₹${totalAmount.toFixed(2)}, ${paymentMethod})`,
    ipAddress: req.ip,
  });

  return sendCreated(res, result, 'Sale completed and invoice generated.');
});

export const listSales = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  if (req.query.storeId) {
    await verifyStoreAccess(req.user, req.query.storeId);
  }
  const filter = buildTenantFilter(req.user, {
    franchiseeId: req.query.franchiseeId,
    storeId: req.query.storeId,
  });
  if (req.query.status) filter.status = req.query.status;
  if (req.query.paymentMethod) filter.paymentMethod = req.query.paymentMethod;
  if (req.query.search) {
    const rx = new RegExp(req.query.search.trim(), 'i');
    filter.$or = [{ transactionId: rx }, { invoiceNumber: rx }, { customerName: rx }];
  }
  const { start, end } = getDateRange(req.query);
  if (start && end) {
    filter.createdAt = { $gte: start, $lte: end };
  }

  const [sales, total] = await Promise.all([
    Sale.find(filter)
      .populate('storeId', 'name storeCode city')
      .populate('franchiseeId', 'businessName franchiseCode')
      .populate('cashierUserId', 'name email role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Sale.countDocuments(filter),
  ]);

  return sendPaginated(res, sales, { page, limit, total });
});

export const getSale = asyncHandler(async (req, res) => {
  const sale = await Sale.findById(req.params.id)
    .populate('storeId', 'name storeCode city state address gstNumber phone')
    .populate('franchiseeId', 'businessName franchiseCode royaltyRate')
    .populate('cashierUserId', 'name email');
  if (!sale) throw new ApiError(404, 'Sale not found.');
  await verifyStoreAccess(req.user, sale.storeId._id);

  const [items, invoice] = await Promise.all([
    SaleItem.find({ saleId: sale._id }),
    Invoice.findOne({ saleId: sale._id }),
  ]);

  return sendSuccess(res, { sale, items, invoice });
});

export const refundSale = asyncHandler(async (req, res) => {
  if (req.user.role === ROLES.EMPLOYEE) {
    throw new ApiError(403, 'Only store owners or brand owners can process refunds.');
  }

  const { reason, restock = true, items: refundLines } = req.body;

  const result = await withTransaction(async (session) => {
    const sale = await Sale.findById(req.params.id, null, sessionOpt(session));
    if (!sale) throw new ApiError(404, 'Sale not found.');
    await verifyStoreAccess(req.user, sale.storeId);

    if (sale.status === 'CANCELLED' || sale.status === 'REFUNDED') {
      throw new ApiError(400, `Cannot refund a sale in status ${sale.status}.`);
    }

    const saleItems = await SaleItem.find({ saleId: sale._id }, null, sessionOpt(session));
    const itemMap = new Map(saleItems.map((i) => [String(i.productId), i]));
    const refundRef = generateCode('RFD');

    let refundNet = 0;
    let refundGst = 0;
    const processedItems = [];

    for (const line of refundLines) {
      const si = itemMap.get(line.productId);
      if (!si) throw new ApiError(400, 'Product not found in this sale.');
      const refundableQty = si.quantity - si.refundedQty;
      if (line.quantity > refundableQty) {
        throw new ApiError(
          400,
          `Cannot refund ${line.quantity} of ${si.sku}. Remaining refundable: ${refundableQty}.`
        );
      }

      const ratio = line.quantity / si.quantity;
      const lineNet = roundMoney(si.taxableAmount * ratio);
      const lineGst = roundMoney(si.gstAmount * ratio);
      refundNet += lineNet;
      refundGst += lineGst;

      si.refundedQty += line.quantity;
      await si.save(sessionOpt(session));

      if (restock) {
        await returnStoreStock({
          franchiseeId: sale.franchiseeId,
          storeId: sale.storeId,
          productId: si.productId,
          quantity: line.quantity,
          referenceId: sale._id,
          referenceNumber: refundRef,
          performedBy: req.user._id,
          session,
        });
      }

      processedItems.push({
        productId: si.productId,
        qty: line.quantity,
        netAmount: lineNet,
        gstAmount: lineGst,
      });
    }

    refundNet = roundMoney(refundNet);
    refundGst = roundMoney(refundGst);
    const refundTotal = roundMoney(refundNet + refundGst);

    sale.refundedNetAmount = roundMoney(sale.refundedNetAmount + refundNet);
    sale.refundedGstAmount = roundMoney(sale.refundedGstAmount + refundGst);
    sale.refundedTotalAmount = roundMoney(sale.refundedTotalAmount + refundTotal);

    const refreshedItems = await SaleItem.find({ saleId: sale._id }, null, sessionOpt(session));
    const fullyRefunded = refreshedItems.every((i) => i.refundedQty >= i.quantity);
    sale.status = fullyRefunded ? 'REFUNDED' : 'PARTIALLY_REFUNDED';
    sale.refunds.push({
      refundId: refundRef,
      amount: refundTotal,
      netAmount: refundNet,
      gstAmount: refundGst,
      reason,
      restocked: restock,
      items: processedItems,
      processedBy: req.user._id,
      processedAt: new Date(),
    });
    await sale.save(sessionOpt(session));

    await Invoice.findOneAndUpdate(
      { saleId: sale._id },
      { status: fullyRefunded ? 'REFUNDED' : 'PARTIALLY_REFUNDED' },
      sessionOpt(session)
    );

    const adjustment = await recordRefundRoyaltyAdjustment(
      {
        sale,
        refundRef,
        refundNetAmount: refundNet,
        refundGstAmount: refundGst,
        reason,
      },
      session
    );

    return { sale, adjustment, refundRef };
  });

  await logAudit({
    actor: req.user,
    action: 'SALE_REFUNDED',
    resourceType: 'Sale',
    resourceId: result.sale._id,
    franchiseeId: result.sale.franchiseeId,
    storeId: result.sale.storeId,
    summary: `Refund ${result.refundRef} processed on ${result.sale.transactionId}`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, result, 'Refund processed with inventory & royalty adjustment.');
});
