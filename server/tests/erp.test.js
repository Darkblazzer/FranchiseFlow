import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import {
  User,
  Franchise,
  Store,
  ProductCategory,
  Product,
  Warehouse,
  WarehouseInventory,
  StoreInventory,
  Employee,
  RoyaltyRecord,
  LeaveApplication,
  Sale,
  ROLES,
  USER_STATUS,
} from '../src/models/index.js';
import { recordSaleRoyalty } from '../src/services/royaltyService.js';

let replSet;
let app;
let tokens = {};
let ctx = {};

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await connectDB(replSet.getUri());
  app = createApp();

  const pw = await User.hashPassword('Test@1234');
  const brandOwner = await User.create({
    name: 'Brand Admin',
    email: 'brand@test.erp',
    passwordHash: pw,
    role: ROLES.BRAND_OWNER,
    status: USER_STATUS.ACTIVE,
  });

  const ownerA = await User.create({
    name: 'Owner A',
    email: 'ownera@test.erp',
    passwordHash: pw,
    role: ROLES.FRANCHISEE_OWNER,
    status: USER_STATUS.ACTIVE,
  });
  const ownerB = await User.create({
    name: 'Owner B',
    email: 'ownerb@test.erp',
    passwordHash: pw,
    role: ROLES.FRANCHISEE_OWNER,
    status: USER_STATUS.ACTIVE,
  });

  const frA = await Franchise.create({
    franchiseCode: 'FR-A',
    businessName: 'Franchise Alpha',
    ownerUserId: ownerA._id,
    contactEmail: ownerA.email,
    contactPhone: '9999999991',
    royaltyRate: 10,
  });
  const frB = await Franchise.create({
    franchiseCode: 'FR-B',
    businessName: 'Franchise Beta',
    ownerUserId: ownerB._id,
    contactEmail: ownerB.email,
    contactPhone: '9999999992',
    royaltyRate: 8,
  });
  ownerA.franchiseeId = frA._id;
  await ownerA.save();
  ownerB.franchiseeId = frB._id;
  await ownerB.save();

  const storeA = await Store.create({
    storeCode: 'ST-A1',
    name: 'Alpha Store 1',
    franchiseeId: frA._id,
    address: '1 Main St',
    city: 'Mumbai',
    state: 'MH',
    status: 'ACTIVE',
  });
  const storeB = await Store.create({
    storeCode: 'ST-B1',
    name: 'Beta Store 1',
    franchiseeId: frB._id,
    address: '2 Main St',
    city: 'Pune',
    state: 'MH',
    status: 'ACTIVE',
  });

  const empUserA = await User.create({
    name: 'Emp A',
    email: 'empa@test.erp',
    passwordHash: pw,
    role: ROLES.EMPLOYEE,
    status: USER_STATUS.ACTIVE,
    franchiseeId: frA._id,
    assignedStoreId: storeA._id,
  });
  const empUserB = await User.create({
    name: 'Emp B',
    email: 'empb@test.erp',
    passwordHash: pw,
    role: ROLES.EMPLOYEE,
    status: USER_STATUS.ACTIVE,
    franchiseeId: frB._id,
    assignedStoreId: storeB._id,
  });
  const empA = await Employee.create({
    employeeCode: 'EMP-A1',
    userId: empUserA._id,
    franchiseeId: frA._id,
    storeId: storeA._id,
    name: 'Emp A',
    email: empUserA.email,
  });
  const empB = await Employee.create({
    employeeCode: 'EMP-B1',
    userId: empUserB._id,
    franchiseeId: frB._id,
    storeId: storeB._id,
    name: 'Emp B',
    email: empUserB.email,
  });

  const cat = await ProductCategory.create({ name: 'Coffee', slug: 'coffee' });
  const product = await Product.create({
    sku: 'SKU-COF-1',
    name: 'Arabica Pack',
    categoryId: cat._id,
    price: 500,
    wholesalePrice: 300,
    gstRate: 10,
    isAvailable: true,
  });

  const wh = await Warehouse.create({
    warehouseCode: 'WH-1',
    name: 'Central WH',
    isPrimary: true,
    status: 'ACTIVE',
  });
  await WarehouseInventory.create({
    warehouseId: wh._id,
    productId: product._id,
    totalQty: 100,
    availableQty: 100,
    reservedQty: 0,
    dispatchedQty: 0,
  });
  await StoreInventory.create({
    franchiseeId: frA._id,
    storeId: storeA._id,
    productId: product._id,
    availableQty: 20,
    lowStockThreshold: 5,
  });

  const login = async (email) => {
    const res = await request(app).post('/api/auth/login').send({ email, password: 'Test@1234' });
    return res.body.data.token;
  };
  tokens.brand = await login('brand@test.erp');
  tokens.ownerA = await login('ownera@test.erp');
  tokens.ownerB = await login('ownerb@test.erp');
  tokens.empA = await login('empa@test.erp');

  ctx = { brandOwner, frA, frB, storeA, storeB, empA, empB, product, wh };
}, 60000);

afterAll(async () => {
  await disconnectDB();
  if (replSet) await replSet.stop();
});

describe('FranchiseFlow ERP Critical Business & Security Tests', () => {
  it('TEST 1: Franchisee A cannot access Franchisee B stores', async () => {
    const res = await request(app)
      .get(`/api/stores/${ctx.storeB._id}`)
      .set('Authorization', `Bearer ${tokens.ownerA}`);
    expect(res.status).toBe(403);
  });

  it('TEST 2: Employee A cannot access Employee B personal records', async () => {
    const res = await request(app)
      .get(`/api/employees/${ctx.empB._id}`)
      .set('Authorization', `Bearer ${tokens.empA}`);
    expect(res.status).toBe(403);
  });

  it('TEST 3 & 4: Successful sale deducts exact stock & calculates royalty excluding GST', async () => {
    const before = await StoreInventory.findOne({ storeId: ctx.storeA._id, productId: ctx.product._id });
    const saleRes = await request(app)
      .post('/api/sales')
      .set('Authorization', `Bearer ${tokens.ownerA}`)
      .send({
        storeId: String(ctx.storeA._id),
        discountPercent: 10,
        paymentMethod: 'UPI',
        items: [{ productId: String(ctx.product._id), quantity: 4 }],
      });

    expect(saleRes.status).toBe(201);
    const { sale, royaltyRecord } = saleRes.body.data;
    // Subtotal = 4 * 500 = 2000; Discount 10% = 200; Eligible net sales = 1800; GST 10% = 180; Total = 1980
    expect(sale.subtotal).toBe(2000);
    expect(sale.discountAmount).toBe(200);
    expect(sale.taxableAmount).toBe(1800);
    expect(sale.gstAmount).toBe(180);
    expect(sale.totalAmount).toBe(1980);
    // Royalty = 10% of eligible net sales (1800, GST excluded) = 180
    expect(royaltyRecord.eligibleNetSales).toBe(1800);
    expect(royaltyRecord.royaltyAmount).toBe(180);

    const after = await StoreInventory.findOne({ storeId: ctx.storeA._id, productId: ctx.product._id });
    expect(after.availableQty).toBe(before.availableQty - 4);
    ctx.createdSaleId = sale._id;
  });

  it('TEST 3b: Cancelled sale does not deduct inventory or generate royalty', async () => {
    const before = await StoreInventory.findOne({ storeId: ctx.storeA._id, productId: ctx.product._id });
    const cancelledSale = await Sale.create({
      transactionId: 'TXN-CANCEL-TEST',
      invoiceNumber: 'INV-CANCEL-TEST',
      franchiseeId: ctx.frA._id,
      storeId: ctx.storeA._id,
      cashierUserId: ctx.brandOwner._id,
      subtotal: 500,
      taxableAmount: 500,
      gstAmount: 50,
      totalAmount: 550,
      paymentMethod: 'CASH',
      status: 'CANCELLED',
    });
    const roy = await recordSaleRoyalty(cancelledSale);
    expect(roy).toBeNull();
    const after = await StoreInventory.findOne({ storeId: ctx.storeA._id, productId: ctx.product._id });
    expect(after.availableQty).toBe(before.availableQty);
  });

  it('TEST 5 & 6: Purchase order does not increase store stock before receipt; partial receipt updates only accepted qty', async () => {
    const beforeStore = await StoreInventory.findOne({ storeId: ctx.storeA._id, productId: ctx.product._id });

    // Create PO for 10 units
    const createRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${tokens.ownerA}`)
      .send({
        storeId: String(ctx.storeA._id),
        items: [{ productId: String(ctx.product._id), requestedQty: 10 }],
      });
    expect(createRes.status).toBe(201);
    const poId = createRes.body.data._id;

    // Approve 10 units -> reserves warehouse stock, does NOT touch store stock
    const appRes = await request(app)
      .post(`/api/orders/${poId}/approve`)
      .set('Authorization', `Bearer ${tokens.brand}`)
      .send({ items: [{ productId: String(ctx.product._id), approvedQty: 10 }] });
    expect(appRes.status).toBe(200);
    const whAfterApprove = await WarehouseInventory.findOne({ warehouseId: ctx.wh._id, productId: ctx.product._id });
    expect(whAfterApprove.reservedQty).toBe(10);
    expect(whAfterApprove.availableQty).toBe(90);

    // Dispatch 10 units -> still NOT in store stock
    const dispRes = await request(app)
      .post(`/api/orders/${poId}/dispatch`)
      .set('Authorization', `Bearer ${tokens.brand}`)
      .send({
        carrier: 'TestCarrier',
        trackingNumber: 'TRK-1',
        items: [{ productId: String(ctx.product._id), dispatchQty: 10 }],
      });
    expect(dispRes.status).toBe(200);
    const storeAfterDispatch = await StoreInventory.findOne({ storeId: ctx.storeA._id, productId: ctx.product._id });
    expect(storeAfterDispatch.availableQty).toBe(beforeStore.availableQty);

    // Partial receipt: accept 6, reject 2 (2 pending)
    const recRes = await request(app)
      .post(`/api/orders/${poId}/receive`)
      .set('Authorization', `Bearer ${tokens.ownerA}`)
      .send({
        items: [{ productId: String(ctx.product._id), acceptedQty: 6, rejectedQty: 2 }],
      });
    expect(recRes.status).toBe(200);
    expect(recRes.body.data.status).toBe('PARTIALLY_RECEIVED');

    const storeAfterReceipt = await StoreInventory.findOne({ storeId: ctx.storeA._id, productId: ctx.product._id });
    expect(storeAfterReceipt.availableQty).toBe(beforeStore.availableQty + 6);
  });

  it('TEST 7: Royalty record cannot be generated twice for the same sale', async () => {
    const sale = await Sale.findById(ctx.createdSaleId);
    const dup = await recordSaleRoyalty(sale);
    const count = await RoyaltyRecord.countDocuments({ saleId: sale._id, entryType: 'SALE' });
    expect(count).toBe(1);
    expect(dup.royaltyAmount).toBe(180);
  });

  it('TEST 8: Refund creates negative royalty adjustment using original rate and restocks inventory', async () => {
    // Change franchise royalty rate from 10% to 20% to verify historical rate snapshot protection
    await Franchise.findByIdAndUpdate(ctx.frA._id, { royaltyRate: 20 });

    const beforeInv = await StoreInventory.findOne({ storeId: ctx.storeA._id, productId: ctx.product._id });
    const refundRes = await request(app)
      .post(`/api/sales/${ctx.createdSaleId}/refund`)
      .set('Authorization', `Bearer ${tokens.ownerA}`)
      .send({
        reason: 'Damaged seal returned by customer',
        restock: true,
        items: [{ productId: String(ctx.product._id), quantity: 1 }],
      });

    expect(refundRes.status).toBe(200);
    const { adjustment } = refundRes.body.data;
    // 1 of 4 units => net amount = 450; MUST use original 10% rate (45), NOT new 20% rate (90)
    expect(adjustment.entryType).toBe('REFUND_ADJUSTMENT');
    expect(adjustment.royaltyRateUsed).toBe(10);
    expect(adjustment.royaltyAmount).toBe(-45);

    const afterInv = await StoreInventory.findOne({ storeId: ctx.storeA._id, productId: ctx.product._id });
    expect(afterInv.availableQty).toBe(beforeInv.availableQty + 1);
  });

  it('TEST 9: Unauthorized role cannot access protected brand owner APIs', async () => {
    const res1 = await request(app)
      .get('/api/franchise-applications')
      .set('Authorization', `Bearer ${tokens.ownerA}`);
    expect(res1.status).toBe(403);

    const res2 = await request(app)
      .get('/api/royalties/summary')
      .set('Authorization', `Bearer ${tokens.empA}`);
    expect(res2.status).toBe(403);
  });

  it('TEST 10: Employee cannot approve their own leave application', async () => {
    const leaveRes = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${tokens.empA}`)
      .send({
        leaveType: 'SICK',
        startDate: '2026-12-28',
        endDate: '2026-12-29',
        reason: 'Medical checkup appointment',
      });
    expect(leaveRes.status).toBe(201);

    const approveRes = await request(app)
      .post(`/api/leaves/${leaveRes.body.data._id}/review`)
      .set('Authorization', `Bearer ${tokens.empA}`)
      .send({ decision: 'APPROVED' });
    expect(approveRes.status).toBe(403);

    const stored = await LeaveApplication.findById(leaveRes.body.data._id);
    expect(stored.status).toBe('PENDING');
  });
});
