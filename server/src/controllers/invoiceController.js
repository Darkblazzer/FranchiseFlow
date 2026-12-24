import { Invoice, SaleItem } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { sendSuccess, sendPaginated, getPagination } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyStoreAccess, buildTenantFilter } from '../middleware/auth.js';

export const listInvoices = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  if (req.query.storeId) {
    await verifyStoreAccess(req.user, req.query.storeId);
  }
  const filter = buildTenantFilter(req.user, {
    franchiseeId: req.query.franchiseeId,
    storeId: req.query.storeId,
  });
  if (req.query.search) {
    const rx = new RegExp(req.query.search.trim(), 'i');
    filter.$or = [{ invoiceNumber: rx }, { customerName: rx }];
  }

  const [invoices, total] = await Promise.all([
    Invoice.find(filter)
      .populate('storeId', 'name storeCode city gstNumber')
      .populate('franchiseeId', 'businessName franchiseCode')
      .sort({ issuedAt: -1 })
      .skip(skip)
      .limit(limit),
    Invoice.countDocuments(filter),
  ]);

  return sendPaginated(res, invoices, { page, limit, total });
});

export const getInvoice = asyncHandler(async (req, res) => {
  const invoice = await Invoice.findById(req.params.id)
    .populate('storeId', 'name storeCode address city state pincode phone gstNumber')
    .populate('franchiseeId', 'businessName franchiseCode contactEmail contactPhone gstNumber')
    .populate('saleId', 'transactionId status paymentMethod paymentReference refunds discountPercent');
  if (!invoice) throw new ApiError(404, 'Invoice not found.');
  await verifyStoreAccess(req.user, invoice.storeId._id);

  const items = await SaleItem.find({ saleId: invoice.saleId._id });
  return sendSuccess(res, { invoice, items });
});
