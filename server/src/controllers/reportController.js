import dayjs from 'dayjs';
import mongoose from 'mongoose';
import {
  Franchise,
  FranchiseApplication,
  Store,
  Employee,
  Product,
  WarehouseInventory,
  StoreInventory,
  PurchaseOrder,
  Sale,
  SaleItem,
  RoyaltyRecord,
  RoyaltySettlement,
  Task,
  Attendance,
  LeaveApplication,
  ROLES,
} from '../models/index.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyStoreAccess } from '../middleware/auth.js';
import { getDateRange, roundMoney, toCsv } from '../utils/helpers.js';
import { getPrimaryWarehouse } from '../services/inventoryService.js';

export const getDashboardStats = asyncHandler(async (req, res) => {
  const user = req.user;
  const { start, end } = getDateRange(req.query);
  const dateFilter = start && end ? { createdAt: { $gte: start, $lte: end } } : {};

  if (user.role === ROLES.BRAND_OWNER) {
    const wh = await getPrimaryWarehouse();
    const [
      totalFranchisees,
      activeStores,
      pendingApplications,
      pendingStoreRequests,
      totalEmployees,
      totalProducts,
      pendingOrders,
      salesAgg,
      royaltyAgg,
      settlementAgg,
      whAgg,
      monthlySales,
      monthlyRoyalty,
      franchiseComparison,
      storeComparison,
      topProducts,
      recentSales,
      recentApplications,
    ] = await Promise.all([
      Franchise.countDocuments({ isArchived: false }),
      Store.countDocuments({ isArchived: false, status: 'ACTIVE' }),
      FranchiseApplication.countDocuments({ status: 'PENDING' }),
      Store.countDocuments({ isArchived: false, status: 'PENDING' }),
      Employee.countDocuments({ isArchived: false, status: 'ACTIVE' }),
      Product.countDocuments({ isArchived: false }),
      PurchaseOrder.countDocuments({ status: 'PENDING' }),
      Sale.aggregate([
        { $match: { status: { $ne: 'CANCELLED' }, ...dateFilter } },
        {
          $group: {
            _id: null,
            revenue: { $sum: { $subtract: ['$totalAmount', '$refundedTotalAmount'] } },
            netSales: { $sum: { $subtract: ['$taxableAmount', '$refundedNetAmount'] } },
            count: { $sum: 1 },
          },
        },
      ]),
      RoyaltyRecord.aggregate([
        { $group: { _id: null, total: { $sum: '$royaltyAmount' } } },
      ]),
      RoyaltySettlement.aggregate([
        { $group: { _id: null, paid: { $sum: '$amountPaid' } } },
      ]),
      WarehouseInventory.aggregate([
        { $match: { warehouseId: wh._id } },
        {
          $group: {
            _id: null,
            available: { $sum: '$availableQty' },
            reserved: { $sum: '$reservedQty' },
            total: { $sum: '$totalQty' },
          },
        },
      ]),
      Sale.aggregate([
        { $match: { status: { $ne: 'CANCELLED' } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            revenue: { $sum: { $subtract: ['$totalAmount', '$refundedTotalAmount'] } },
            orders: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
        { $limit: 12 },
      ]),
      RoyaltyRecord.aggregate([
        {
          $group: {
            _id: '$period',
            royalty: { $sum: '$royaltyAmount' },
          },
        },
        { $sort: { _id: 1 } },
        { $limit: 12 },
      ]),
      Sale.aggregate([
        { $match: { status: { $ne: 'CANCELLED' }, ...dateFilter } },
        {
          $group: {
            _id: '$franchiseeId',
            revenue: { $sum: { $subtract: ['$totalAmount', '$refundedTotalAmount'] } },
            orders: { $sum: 1 },
          },
        },
        { $lookup: { from: 'franchises', localField: '_id', foreignField: '_id', as: 'franchise' } },
        { $unwind: '$franchise' },
        {
          $project: {
            name: '$franchise.businessName',
            code: '$franchise.franchiseCode',
            revenue: { $round: ['$revenue', 2] },
            orders: 1,
          },
        },
        { $sort: { revenue: -1 } },
      ]),
      Sale.aggregate([
        { $match: { status: { $ne: 'CANCELLED' }, ...dateFilter } },
        {
          $group: {
            _id: '$storeId',
            revenue: { $sum: { $subtract: ['$totalAmount', '$refundedTotalAmount'] } },
            orders: { $sum: 1 },
          },
        },
        { $lookup: { from: 'stores', localField: '_id', foreignField: '_id', as: 'store' } },
        { $unwind: '$store' },
        {
          $project: {
            name: '$store.name',
            code: '$store.storeCode',
            city: '$store.city',
            revenue: { $round: ['$revenue', 2] },
            orders: 1,
          },
        },
        { $sort: { revenue: -1 } },
        { $limit: 8 },
      ]),
      SaleItem.aggregate([
        {
          $group: {
            _id: '$productId',
            name: { $first: '$productName' },
            sku: { $first: '$sku' },
            qtySold: { $sum: { $subtract: ['$quantity', '$refundedQty'] } },
            revenue: { $sum: '$lineTotal' },
          },
        },
        { $sort: { revenue: -1 } },
        { $limit: 6 },
      ]),
      Sale.find()
        .populate('storeId', 'name storeCode')
        .populate('franchiseeId', 'businessName')
        .sort({ createdAt: -1 })
        .limit(8),
      FranchiseApplication.find().sort({ createdAt: -1 }).limit(5),
    ]);

    const totalRoyalty = roundMoney(royaltyAgg[0]?.total || 0);
    const paidRoyalty = roundMoney(settlementAgg[0]?.paid || 0);
    const pendingRoyalty = roundMoney(Math.max(0, totalRoyalty - paidRoyalty));

    return sendSuccess(res, {
      kpis: {
        totalFranchisees,
        activeStores,
        pendingApplications,
        pendingStoreRequests,
        totalEmployees,
        totalProducts,
        pendingOrders,
        totalNetworkSales: roundMoney(salesAgg[0]?.revenue || 0),
        totalTransactions: salesAgg[0]?.count || 0,
        totalRoyaltyGenerated: totalRoyalty,
        paidRoyalty,
        pendingRoyaltySettlements: pendingRoyalty,
        warehouseStock: whAgg[0]?.available || 0,
        warehouseReserved: whAgg[0]?.reserved || 0,
      },
      charts: {
        monthlySales: monthlySales.map((m) => ({ period: m._id, revenue: roundMoney(m.revenue), orders: m.orders })),
        monthlyRoyalty: monthlyRoyalty.map((m) => ({ period: m._id, royalty: roundMoney(m.royalty) })),
        franchiseComparison,
        storeComparison,
        topProducts: topProducts.map((p) => ({ ...p, revenue: roundMoney(p.revenue) })),
      },
      recentSales,
      recentApplications,
    });
  }

  if (user.role === ROLES.FRANCHISEE_OWNER) {
    const fId = user.franchiseeId;
    const matchStore = { franchiseeId: fId };
    if (req.query.storeId) {
      await verifyStoreAccess(user, req.query.storeId);
      matchStore.storeId = new mongoose.Types.ObjectId(req.query.storeId);
    }

    const monthStart = dayjs().startOf('month').toDate();

    const [
      totalStores,
      salesTotal,
      monthSales,
      totalEmployees,
      pendingOrders,
      inventoryDocs,
      royaltyAgg,
      settlementAgg,
      monthlySales,
      storeComparison,
      topProducts,
      recentSales,
    ] = await Promise.all([
      Store.countDocuments({ franchiseeId: fId, isArchived: false }),
      Sale.aggregate([
        { $match: { ...matchStore, status: { $ne: 'CANCELLED' }, ...dateFilter } },
        {
          $group: {
            _id: null,
            revenue: { $sum: { $subtract: ['$totalAmount', '$refundedTotalAmount'] } },
            count: { $sum: 1 },
          },
        },
      ]),
      Sale.aggregate([
        { $match: { ...matchStore, status: { $ne: 'CANCELLED' }, createdAt: { $gte: monthStart } } },
        { $group: { _id: null, revenue: { $sum: { $subtract: ['$totalAmount', '$refundedTotalAmount'] } } } },
      ]),
      Employee.countDocuments({ ...matchStore, isArchived: false, status: 'ACTIVE' }),
      PurchaseOrder.countDocuments({ ...matchStore, status: { $in: ['PENDING', 'APPROVED', 'DISPATCHED', 'PARTIALLY_DISPATCHED'] } }),
      StoreInventory.find(matchStore).populate('productId', 'name sku price'),
      RoyaltyRecord.aggregate([
        { $match: matchStore },
        { $group: { _id: null, total: { $sum: '$royaltyAmount' } } },
      ]),
      RoyaltySettlement.aggregate([
        { $match: { franchiseeId: fId } },
        { $group: { _id: null, paid: { $sum: '$amountPaid' } } },
      ]),
      Sale.aggregate([
        { $match: { ...matchStore, status: { $ne: 'CANCELLED' } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            revenue: { $sum: { $subtract: ['$totalAmount', '$refundedTotalAmount'] } },
            orders: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
        { $limit: 12 },
      ]),
      Sale.aggregate([
        { $match: { franchiseeId: fId, status: { $ne: 'CANCELLED' }, ...dateFilter } },
        {
          $group: {
            _id: '$storeId',
            revenue: { $sum: { $subtract: ['$totalAmount', '$refundedTotalAmount'] } },
            orders: { $sum: 1 },
          },
        },
        { $lookup: { from: 'stores', localField: '_id', foreignField: '_id', as: 'store' } },
        { $unwind: '$store' },
        { $project: { name: '$store.name', code: '$store.storeCode', revenue: { $round: ['$revenue', 2] }, orders: 1 } },
        { $sort: { revenue: -1 } },
      ]),
      Sale.aggregate([
        { $match: { ...matchStore, status: { $ne: 'CANCELLED' } } },
        { $lookup: { from: 'saleitems', localField: '_id', foreignField: 'saleId', as: 'items' } },
        { $unwind: '$items' },
        {
          $group: {
            _id: '$items.productId',
            name: { $first: '$items.productName' },
            qtySold: { $sum: { $subtract: ['$items.quantity', '$items.refundedQty'] } },
            revenue: { $sum: '$items.lineTotal' },
          },
        },
        { $sort: { revenue: -1 } },
        { $limit: 6 },
      ]),
      Sale.find(matchStore).populate('storeId', 'name storeCode').sort({ createdAt: -1 }).limit(8),
    ]);

    const inventoryValue = inventoryDocs.reduce(
      (sum, i) => sum + i.availableQty * (i.productId?.price || 0),
      0
    );
    const lowStockAlerts = inventoryDocs.filter((i) => i.availableQty <= i.lowStockThreshold).length;
    const totalRoyalty = roundMoney(royaltyAgg[0]?.total || 0);
    const paidRoyalty = roundMoney(settlementAgg[0]?.paid || 0);

    return sendSuccess(res, {
      kpis: {
        totalStores,
        combinedSales: roundMoney(salesTotal[0]?.revenue || 0),
        salesCount: salesTotal[0]?.count || 0,
        monthlyRevenue: roundMoney(monthSales[0]?.revenue || 0),
        totalEmployees,
        pendingOrders,
        inventoryValue: roundMoney(inventoryValue),
        estimatedRoyalty: totalRoyalty,
        outstandingRoyalty: roundMoney(Math.max(0, totalRoyalty - paidRoyalty)),
        lowStockAlerts,
      },
      charts: {
        monthlySales: monthlySales.map((m) => ({ period: m._id, revenue: roundMoney(m.revenue), orders: m.orders })),
        storeComparison,
        topProducts: topProducts.map((p) => ({ ...p, revenue: roundMoney(p.revenue) })),
      },
      recentSales,
    });
  }

  // EMPLOYEE dashboard
  const emp = req.employeeProfile;
  const todayStr = dayjs().format('YYYY-MM-DD');
  const monthPrefix = dayjs().format('YYYY-MM');

  const [tasks, todayAttendance, monthAttendance, pendingLeaves] = await Promise.all([
    Task.find({ assignedTo: emp._id }).sort({ dueDate: 1 }),
    Attendance.findOne({ employeeId: emp._id, date: todayStr }),
    Attendance.find({ employeeId: emp._id, date: { $regex: `^${monthPrefix}` } }),
    LeaveApplication.countDocuments({ employeeId: emp._id, status: 'PENDING' }),
  ]);

  return sendSuccess(res, {
    kpis: {
      totalTasks: tasks.length,
      pendingTasks: tasks.filter((t) => ['PENDING', 'IN_PROGRESS', 'OVERDUE'].includes(t.status)).length,
      completedTasks: tasks.filter((t) => t.status === 'COMPLETED').length,
      overdueTasks: tasks.filter((t) => t.status === 'OVERDUE').length,
      todayTasks: tasks.filter((t) => dayjs(t.dueDate).format('YYYY-MM-DD') === todayStr).length,
      presentDays: monthAttendance.filter((a) => a.status === 'PRESENT').length,
      lateDays: monthAttendance.filter((a) => a.status === 'LATE').length,
      pendingLeaves,
    },
    todayAttendance,
    upcomingTasks: tasks.filter((t) => t.status !== 'COMPLETED').slice(0, 6),
  });
});

export const exportSalesCsv = asyncHandler(async (req, res) => {
  const user = req.user;
  if (user.role === ROLES.EMPLOYEE) {
    return res.status(403).json({ success: false, message: 'Access denied.' });
  }
  const filter = { status: { $ne: 'CANCELLED' } };
  if (user.role === ROLES.FRANCHISEE_OWNER) {
    filter.franchiseeId = user.franchiseeId;
  } else if (req.query.franchiseeId) {
    filter.franchiseeId = req.query.franchiseeId;
  }
  if (req.query.storeId) {
    await verifyStoreAccess(user, req.query.storeId);
    filter.storeId = req.query.storeId;
  }
  const { start, end } = getDateRange(req.query);
  if (start && end) filter.createdAt = { $gte: start, $lte: end };

  const sales = await Sale.find(filter)
    .populate('franchiseeId', 'businessName')
    .populate('storeId', 'name storeCode')
    .sort({ createdAt: -1 });

  const csv = toCsv(sales, [
    { label: 'Transaction ID', key: 'transactionId' },
    { label: 'Invoice #', key: 'invoiceNumber' },
    { label: 'Date', value: (s) => dayjs(s.createdAt).format('YYYY-MM-DD HH:mm') },
    { label: 'Franchise', value: (s) => s.franchiseeId?.businessName || '' },
    { label: 'Store', value: (s) => s.storeId?.name || '' },
    { label: 'Customer', key: 'customerName' },
    { label: 'Subtotal', key: 'subtotal' },
    { label: 'Discount', key: 'discountAmount' },
    { label: 'GST', key: 'gstAmount' },
    { label: 'Total', key: 'totalAmount' },
    { label: 'Refunded', key: 'refundedTotalAmount' },
    { label: 'Payment', key: 'paymentMethod' },
    { label: 'Status', key: 'status' },
  ]);

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="sales-report.csv"');
  return res.status(200).send(csv);
});
