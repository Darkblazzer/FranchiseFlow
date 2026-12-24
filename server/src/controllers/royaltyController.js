import mongoose from 'mongoose';
import { RoyaltyRecord, RoyaltySettlement, Franchise, ROLES } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { sendSuccess, sendCreated, sendPaginated, getPagination } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyFranchiseAccess } from '../middleware/auth.js';
import { generateCode, roundMoney, toCsv } from '../utils/helpers.js';
import { getRoyaltyStatements } from '../services/royaltyService.js';
import { createNotification } from '../services/notificationService.js';
import { logAudit } from '../services/auditService.js';

export const getRoyaltySummary = asyncHandler(async (req, res) => {
  if (req.user.role === ROLES.EMPLOYEE) throw new ApiError(403, 'Access denied.');

  const franchiseeId =
    req.user.role === ROLES.FRANCHISEE_OWNER
      ? req.user.franchiseeId
      : req.query.franchiseeId
      ? new mongoose.Types.ObjectId(req.query.franchiseeId)
      : null;

  const statements = await getRoyaltyStatements({
    franchiseeId,
    period: req.query.period || null,
  });

  const totals = statements.reduce(
    (acc, s) => {
      acc.eligibleNetSales += s.eligibleNetSales;
      acc.royaltyGenerated += s.royaltyGenerated;
      acc.amountPaid += s.amountPaid;
      acc.outstandingAmount += s.outstandingAmount;
      return acc;
    },
    { eligibleNetSales: 0, royaltyGenerated: 0, amountPaid: 0, outstandingAmount: 0 }
  );

  // Store-wise breakdown
  const match = franchiseeId ? { franchiseeId } : {};
  if (req.query.period) match.period = req.query.period;

  const byStore = await RoyaltyRecord.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$storeId',
        eligibleNetSales: { $sum: '$eligibleNetSales' },
        royaltyGenerated: { $sum: '$royaltyAmount' },
        transactions: { $sum: { $cond: [{ $eq: ['$entryType', 'SALE'] }, 1, 0] } },
      },
    },
    {
      $lookup: {
        from: 'stores',
        localField: '_id',
        foreignField: '_id',
        as: 'store',
      },
    },
    { $unwind: '$store' },
    {
      $project: {
        storeId: '$_id',
        storeName: '$store.name',
        storeCode: '$store.storeCode',
        eligibleNetSales: { $round: ['$eligibleNetSales', 2] },
        royaltyGenerated: { $round: ['$royaltyGenerated', 2] },
        transactions: 1,
      },
    },
    { $sort: { royaltyGenerated: -1 } },
  ]);

  const netOutstanding = roundMoney(Math.max(0, totals.royaltyGenerated - totals.amountPaid));
  const clampedOutstanding = roundMoney(totals.outstandingAmount);

  return sendSuccess(res, {
    totals: {
      eligibleNetSales: roundMoney(totals.eligibleNetSales),
      royaltyGenerated: roundMoney(totals.royaltyGenerated),
      amountPaid: roundMoney(totals.amountPaid),
      outstandingAmount: netOutstanding,
      unappliedCredit: roundMoney(Math.max(0, clampedOutstanding - netOutstanding)),
    },
    statements,
    byStore,
  });
});

export const listRoyaltyRecords = asyncHandler(async (req, res) => {
  if (req.user.role === ROLES.EMPLOYEE) throw new ApiError(403, 'Access denied.');
  const { page, limit, skip } = getPagination(req.query, 30);
  const filter = {};

  if (req.user.role === ROLES.FRANCHISEE_OWNER) {
    filter.franchiseeId = req.user.franchiseeId;
  } else if (req.query.franchiseeId) {
    filter.franchiseeId = req.query.franchiseeId;
  }
  if (req.query.storeId) filter.storeId = req.query.storeId;
  if (req.query.period) filter.period = req.query.period;
  if (req.query.entryType) filter.entryType = req.query.entryType;

  const [items, total] = await Promise.all([
    RoyaltyRecord.find(filter)
      .populate('franchiseeId', 'businessName franchiseCode')
      .populate('storeId', 'name storeCode')
      .sort({ calculatedAt: -1 })
      .skip(skip)
      .limit(limit),
    RoyaltyRecord.countDocuments(filter),
  ]);

  return sendPaginated(res, items, { page, limit, total });
});

export const listSettlements = asyncHandler(async (req, res) => {
  if (req.user.role === ROLES.EMPLOYEE) throw new ApiError(403, 'Access denied.');
  const filter = {};
  if (req.user.role === ROLES.FRANCHISEE_OWNER) {
    filter.franchiseeId = req.user.franchiseeId;
  } else if (req.query.franchiseeId) {
    filter.franchiseeId = req.query.franchiseeId;
  }
  if (req.query.period) filter.period = req.query.period;

  const settlements = await RoyaltySettlement.find(filter)
    .populate('franchiseeId', 'businessName franchiseCode')
    .populate('recordedBy', 'name email')
    .sort({ paymentDate: -1 });

  return sendSuccess(res, settlements);
});

export const recordSettlement = asyncHandler(async (req, res) => {
  const { franchiseeId, period, amountPaid, paymentMethod, referenceNumber, paymentDate, notes } = req.body;
  const franchise = await Franchise.findById(franchiseeId);
  if (!franchise) throw new ApiError(404, 'Franchise not found.');

  const settlement = await RoyaltySettlement.create({
    settlementNumber: generateCode('SET'),
    franchiseeId,
    period,
    amountPaid: roundMoney(amountPaid),
    paymentMethod,
    referenceNumber,
    paymentDate: paymentDate ? new Date(paymentDate) : new Date(),
    notes,
    recordedBy: req.user._id,
  });

  await createNotification({
    recipientUserId: franchise.ownerUserId,
    franchiseeId,
    type: 'ROYALTY_STATEMENT',
    title: `Royalty Payment Recorded (${period})`,
    message: `Payment of ₹${settlement.amountPaid.toFixed(2)} recorded (Ref: ${settlement.settlementNumber}).`,
    link: '/franchisee/royalties',
  });

  await logAudit({
    actor: req.user,
    action: 'ROYALTY_SETTLEMENT_RECORDED',
    resourceType: 'RoyaltySettlement',
    resourceId: settlement._id,
    franchiseeId,
    summary: `Recorded ₹${settlement.amountPaid.toFixed(2)} settlement for ${franchise.franchiseCode} (${period})`,
    ipAddress: req.ip,
  });

  return sendCreated(res, settlement, 'Royalty settlement recorded successfully.');
});

export const exportRoyaltyCsv = asyncHandler(async (req, res) => {
  if (req.user.role === ROLES.EMPLOYEE) throw new ApiError(403, 'Access denied.');
  const filter = {};
  if (req.user.role === ROLES.FRANCHISEE_OWNER) {
    filter.franchiseeId = req.user.franchiseeId;
  } else if (req.query.franchiseeId) {
    verifyFranchiseAccess(req.user, req.query.franchiseeId);
    filter.franchiseeId = req.query.franchiseeId;
  }
  if (req.query.period) filter.period = req.query.period;

  const records = await RoyaltyRecord.find(filter)
    .populate('franchiseeId', 'businessName franchiseCode')
    .populate('storeId', 'name storeCode')
    .sort({ calculatedAt: -1 });

  const csv = toCsv(records, [
    { label: 'Reference', key: 'referenceCode' },
    { label: 'Period', key: 'period' },
    { label: 'Type', key: 'entryType' },
    { label: 'Franchise', value: (r) => r.franchiseeId?.businessName || '' },
    { label: 'Store', value: (r) => r.storeId?.name || '' },
    { label: 'Transaction ID', key: 'transactionId' },
    { label: 'Invoice', key: 'invoiceNumber' },
    { label: 'Eligible Net Sales (INR)', key: 'eligibleNetSales' },
    { label: 'GST Excluded (INR)', key: 'gstExcluded' },
    { label: 'Discount Deducted (INR)', key: 'discountDeducted' },
    { label: 'Rate (%)', key: 'royaltyRateUsed' },
    { label: 'Royalty Amount (INR)', key: 'royaltyAmount' },
    { label: 'Calculated At', value: (r) => r.calculatedAt?.toISOString() || '' },
  ]);

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="royalty-report-${req.query.period || 'all'}.csv"`);
  return res.status(200).send(csv);
});
