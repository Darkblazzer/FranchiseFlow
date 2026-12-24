import dayjs from 'dayjs';
import { Franchise, RoyaltyRecord, RoyaltySettlement } from '../models/index.js';
import { generateCode, roundMoney } from '../utils/helpers.js';
import { sessionOpt } from '../utils/transaction.js';

/**
 * Computes Eligible Net Sales (GST excluded, discounts deducted) and royalty amount.
 */
export const calculateRoyalty = ({ subtotal, discountAmount = 0, royaltyRate }) => {
  const eligibleNetSales = Math.max(0, roundMoney(Number(subtotal) - Number(discountAmount)));
  const royaltyAmount = roundMoney((eligibleNetSales * Number(royaltyRate)) / 100);
  return { eligibleNetSales, royaltyAmount };
};

/**
 * Generates an immutable royalty record for a completed sale.
 * Idempotent: returns existing record if already generated for the sale.
 */
export const recordSaleRoyalty = async (sale, session = null) => {
  if (!sale || sale.status === 'CANCELLED') return null;

  const existing = await RoyaltyRecord.findOne(
    { saleId: sale._id, entryType: 'SALE', refundRef: null },
    null,
    sessionOpt(session)
  );
  if (existing) return existing;

  const franchise = await Franchise.findById(sale.franchiseeId, null, sessionOpt(session));
  const rate = sale.royaltyRateSnapshot > 0 ? sale.royaltyRateSnapshot : franchise?.royaltyRate ?? 8;

  const { eligibleNetSales, royaltyAmount } = calculateRoyalty({
    subtotal: sale.subtotal,
    discountAmount: sale.discountAmount,
    royaltyRate: rate,
  });

  const period = dayjs(sale.createdAt || new Date()).format('YYYY-MM');

  const [record] = await RoyaltyRecord.create(
    [
      {
        referenceCode: generateCode('ROY'),
        franchiseeId: sale.franchiseeId,
        storeId: sale.storeId,
        saleId: sale._id,
        transactionId: sale.transactionId,
        invoiceNumber: sale.invoiceNumber,
        entryType: 'SALE',
        refundRef: null,
        period,
        eligibleNetSales,
        gstExcluded: roundMoney(sale.gstAmount),
        discountDeducted: roundMoney(sale.discountAmount),
        royaltyRateUsed: rate,
        royaltyAmount,
        note: `Royalty on sale ${sale.transactionId} (${rate}%)`,
        calculatedAt: new Date(),
      },
    ],
    sessionOpt(session)
  );

  return record;
};

/**
 * Generates an immutable negative royalty adjustment for a sale refund,
 * using the original sale's stored royaltyRateUsed so rate changes never alter history.
 */
export const recordRefundRoyaltyAdjustment = async (
  { sale, refundRef, refundNetAmount, refundGstAmount = 0, reason = '' },
  session = null
) => {
  const existing = await RoyaltyRecord.findOne(
    { saleId: sale._id, entryType: 'REFUND_ADJUSTMENT', refundRef },
    null,
    sessionOpt(session)
  );
  if (existing) return existing;

  const original = await RoyaltyRecord.findOne(
    { saleId: sale._id, entryType: 'SALE' },
    null,
    sessionOpt(session)
  );

  const rate = original ? original.royaltyRateUsed : sale.royaltyRateSnapshot || 8;
  const negativeNet = -roundMoney(Math.abs(refundNetAmount));
  const negativeRoyalty = -roundMoney((Math.abs(refundNetAmount) * rate) / 100);
  const period = dayjs().format('YYYY-MM');

  const [record] = await RoyaltyRecord.create(
    [
      {
        referenceCode: generateCode('ROY-ADJ'),
        franchiseeId: sale.franchiseeId,
        storeId: sale.storeId,
        saleId: sale._id,
        transactionId: sale.transactionId,
        invoiceNumber: sale.invoiceNumber,
        entryType: 'REFUND_ADJUSTMENT',
        refundRef,
        period,
        eligibleNetSales: negativeNet,
        gstExcluded: -roundMoney(Math.abs(refundGstAmount)),
        discountDeducted: 0,
        royaltyRateUsed: rate,
        royaltyAmount: negativeRoyalty,
        note: `Refund adjustment ${refundRef} on ${sale.transactionId}: ${reason}`,
        calculatedAt: new Date(),
      },
    ],
    sessionOpt(session)
  );

  return record;
};

/**
 * Aggregates franchisee royalty statements by period.
 */
export const getRoyaltyStatements = async ({ franchiseeId = null, period = null }) => {
  const match = {};
  if (franchiseeId) match.franchiseeId = franchiseeId;
  if (period) match.period = period;

  const [accruals, settlements, franchises] = await Promise.all([
    RoyaltyRecord.aggregate([
      { $match: match },
      {
        $group: {
          _id: { franchiseeId: '$franchiseeId', period: '$period' },
          eligibleNetSales: { $sum: '$eligibleNetSales' },
          gstExcluded: { $sum: '$gstExcluded' },
          royaltyGenerated: { $sum: '$royaltyAmount' },
          transactions: { $sum: { $cond: [{ $eq: ['$entryType', 'SALE'] }, 1, 0] } },
          adjustments: { $sum: { $cond: [{ $eq: ['$entryType', 'REFUND_ADJUSTMENT'] }, 1, 0] } },
        },
      },
      { $sort: { '_id.period': -1 } },
    ]),
    RoyaltySettlement.aggregate([
      { $match: match },
      {
        $group: {
          _id: { franchiseeId: '$franchiseeId', period: '$period' },
          amountPaid: { $sum: '$amountPaid' },
          settlementCount: { $sum: 1 },
        },
      },
    ]),
    Franchise.find(franchiseeId ? { _id: franchiseeId } : {}).select('businessName franchiseCode royaltyRate'),
  ]);

  const franchiseMap = new Map(franchises.map((f) => [String(f._id), f]));
  const paidMap = new Map(
    settlements.map((s) => [`${String(s._id.franchiseeId)}:${s._id.period}`, s])
  );

  return accruals.map((row) => {
    const fId = String(row._id.franchiseeId);
    const key = `${fId}:${row._id.period}`;
    const paid = paidMap.get(key)?.amountPaid || 0;
    const generated = roundMoney(row.royaltyGenerated);
    const outstanding = roundMoney(Math.max(0, generated - paid));
    const franchise = franchiseMap.get(fId);

    return {
      franchiseeId: row._id.franchiseeId,
      franchiseName: franchise?.businessName || 'Unknown',
      franchiseCode: franchise?.franchiseCode || '',
      currentRoyaltyRate: franchise?.royaltyRate ?? 0,
      period: row._id.period,
      eligibleNetSales: roundMoney(row.eligibleNetSales),
      gstExcluded: roundMoney(row.gstExcluded),
      royaltyGenerated: generated,
      amountPaid: roundMoney(paid),
      outstandingAmount: outstanding,
      transactions: row.transactions,
      adjustments: row.adjustments,
      status: outstanding <= 0.01 ? 'PAID' : paid > 0 ? 'PARTIAL' : 'PENDING',
    };
  });
};
