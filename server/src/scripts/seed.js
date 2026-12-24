import dayjs from 'dayjs';
import { connectDB, disconnectDB } from '../config/db.js';
import {
  User,
  FranchiseApplication,
  Franchise,
  Store,
  ProductCategory,
  Product,
  Warehouse,
  WarehouseInventory,
  StoreInventory,
  PurchaseOrder,
  PurchaseOrderItem,
  InventoryMovement,
  Sale,
  SaleItem,
  Invoice,
  RoyaltyRecord,
  RoyaltySettlement,
  Employee,
  Task,
  Attendance,
  LeaveApplication,
  Shift,
  Notification,
  Message,
  AuditLog,
  ROLES,
  USER_STATUS,
  PO_STATUS,
  MOVEMENT_TYPES,
} from '../models/index.js';
import { roundMoney } from '../utils/helpers.js';

const seed = async () => {
  await connectDB();
  console.log('[SEED] Clearing existing data...');

  await Promise.all([
    User.deleteMany({}),
    FranchiseApplication.deleteMany({}),
    Franchise.deleteMany({}),
    Store.deleteMany({}),
    ProductCategory.deleteMany({}),
    Product.deleteMany({}),
    Warehouse.deleteMany({}),
    WarehouseInventory.deleteMany({}),
    StoreInventory.deleteMany({}),
    PurchaseOrder.deleteMany({}),
    PurchaseOrderItem.deleteMany({}),
    InventoryMovement.deleteMany({}),
    Sale.deleteMany({}),
    SaleItem.deleteMany({}),
    Invoice.deleteMany({}),
    RoyaltyRecord.deleteMany({}),
    RoyaltySettlement.deleteMany({}),
    Employee.deleteMany({}),
    Task.deleteMany({}),
    Attendance.deleteMany({}),
    LeaveApplication.deleteMany({}),
    Shift.deleteMany({}),
    Notification.deleteMany({}),
    Message.deleteMany({}),
    AuditLog.deleteMany({}),
  ]);

  const adminPass = await User.hashPassword('Admin@123');
  const ownerPass = await User.hashPassword('Owner@123');
  const empPass = await User.hashPassword('Employee@123');

  // 1. Brand Owner
  const brandOwner = await User.create({
    name: 'Arjun Mehta',
    email: 'admin@franchiseflow.erp',
    passwordHash: adminPass,
    role: ROLES.BRAND_OWNER,
    phone: '+91 98200 10001',
    status: USER_STATUS.ACTIVE,
  });

  // 2. Franchisees + Owners
  const ownerA = await User.create({
    name: 'Priya Nair',
    email: 'owner.a@franchiseflow.erp',
    passwordHash: ownerPass,
    role: ROLES.FRANCHISEE_OWNER,
    phone: '+91 98200 20001',
    status: USER_STATUS.ACTIVE,
  });

  const ownerB = await User.create({
    name: 'Rohan Kulkarni',
    email: 'owner.b@franchiseflow.erp',
    passwordHash: ownerPass,
    role: ROLES.FRANCHISEE_OWNER,
    phone: '+91 98200 30001',
    status: USER_STATUS.ACTIVE,
  });

  const franchiseA = await Franchise.create({
    franchiseCode: 'FR-WEST-01',
    businessName: 'Horizon Retail West',
    ownerUserId: ownerA._id,
    contactEmail: ownerA.email,
    contactPhone: ownerA.phone,
    city: 'Mumbai',
    state: 'Maharashtra',
    address: 'Unit 402, Trade Centre, BKC, Mumbai',
    gstNumber: '27AABCH1234F1Z5',
    royaltyRate: 8,
    status: 'ACTIVE',
  });

  const franchiseB = await Franchise.create({
    franchiseCode: 'FR-SOUTH-02',
    businessName: 'Vertex Foods South',
    ownerUserId: ownerB._id,
    contactEmail: ownerB.email,
    contactPhone: ownerB.phone,
    city: 'Bengaluru',
    state: 'Karnataka',
    address: '18 Indiranagar 100 Feet Rd, Bengaluru',
    gstNumber: '29AABCV5678K1Z2',
    royaltyRate: 10,
    status: 'ACTIVE',
  });

  ownerA.franchiseeId = franchiseA._id;
  await ownerA.save();
  ownerB.franchiseeId = franchiseB._id;
  await ownerB.save();

  // Pending prospective franchise application
  const applicantUser = await User.create({
    name: 'Ananya Deshmukh',
    email: 'applicant@example.com',
    passwordHash: ownerPass,
    role: ROLES.FRANCHISEE_OWNER,
    phone: '+91 98200 40001',
    status: USER_STATUS.PENDING,
  });

  await FranchiseApplication.create({
    applicationNumber: 'APP-2612-001',
    applicantUserId: applicantUser._id,
    businessName: 'Deccan Brew Collective',
    ownerName: applicantUser.name,
    email: applicantUser.email,
    phone: applicantUser.phone,
    city: 'Pune',
    state: 'Maharashtra',
    proposedAddress: 'Shop 7, Baner High Street, Pune',
    investmentBudget: 2500000,
    experienceSummary: '6 years managing QSR and specialty retail outlets across Pune.',
    status: 'PENDING',
  });

  // 3. Stores (2 per franchisee)
  const storeA1 = await Store.create({
    storeCode: 'ST-MUM-A1',
    name: 'Bandra West Flagship',
    franchiseeId: franchiseA._id,
    address: '24 Linking Road, Bandra West',
    city: 'Mumbai',
    state: 'Maharashtra',
    pincode: '400050',
    phone: '+91 22 4001 1101',
    email: 'bandra@horizonretail.in',
    gstNumber: '27AABCH1234F1Z5',
    status: 'ACTIVE',
    approvedBy: brandOwner._id,
    approvedAt: dayjs().subtract(120, 'day').toDate(),
  });

  const storeA2 = await Store.create({
    storeCode: 'ST-THN-A2',
    name: 'Thane Viviana Outlet',
    franchiseeId: franchiseA._id,
    address: 'Ground Floor, Eastern Express Hwy',
    city: 'Thane',
    state: 'Maharashtra',
    pincode: '400606',
    phone: '+91 22 4001 1102',
    email: 'thane@horizonretail.in',
    gstNumber: '27AABCH1234F1Z5',
    status: 'ACTIVE',
    approvedBy: brandOwner._id,
    approvedAt: dayjs().subtract(90, 'day').toDate(),
  });

  const storeB1 = await Store.create({
    storeCode: 'ST-BLR-B1',
    name: 'Indiranagar Studio',
    franchiseeId: franchiseB._id,
    address: '100 Feet Road, HAL 2nd Stage',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560038',
    phone: '+91 80 4123 2201',
    email: 'indiranagar@vertexfoods.in',
    gstNumber: '29AABCV5678K1Z2',
    status: 'ACTIVE',
    approvedBy: brandOwner._id,
    approvedAt: dayjs().subtract(100, 'day').toDate(),
  });

  const storeB2 = await Store.create({
    storeCode: 'ST-BLR-B2',
    name: 'Koramangala Express',
    franchiseeId: franchiseB._id,
    address: '80 Feet Road, 4th Block',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560034',
    phone: '+91 80 4123 2202',
    email: 'koramangala@vertexfoods.in',
    gstNumber: '29AABCV5678K1Z2',
    status: 'ACTIVE',
    approvedBy: brandOwner._id,
    approvedAt: dayjs().subtract(60, 'day').toDate(),
  });

  // 4. Categories & 10 Products
  const [catBeverage, catSnacks, catMerch, catPack] = await ProductCategory.insertMany([
    { name: 'Beverages', slug: 'beverages', description: 'Specialty coffees, teas, and cold brews' },
    { name: 'Gourmet Snacks', slug: 'gourmet-snacks', description: 'Artisanal bakery and packaged snacks' },
    { name: 'Branded Merchandise', slug: 'branded-merchandise', description: 'Drinkware, apparel, and accessories' },
    { name: 'Pantry & Supplies', slug: 'pantry-supplies', description: 'Whole beans, syrups, and consumables' },
  ]);

  const productDefs = [
    { sku: 'FF-BEV-001', name: 'Signature Arabica Roast (250g)', categoryId: catPantryId(catPack), price: 480, wholesalePrice: 320, gstRate: 5, unit: 'pack', stock: 340 },
    { sku: 'FF-BEV-002', name: 'Cold Brew Concentrate (500ml)', categoryId: catBeverage._id, price: 360, wholesalePrice: 240, gstRate: 12, unit: 'bottle', stock: 260 },
    { sku: 'FF-BEV-003', name: 'Kashmiri Kahwa Reserve Tin', categoryId: catBeverage._id, price: 540, wholesalePrice: 360, gstRate: 5, unit: 'tin', stock: 180 },
    { sku: 'FF-SNK-001', name: 'Almond Butter Croissant Box', categoryId: catSnacks._id, price: 290, wholesalePrice: 190, gstRate: 12, unit: 'box', stock: 210 },
    { sku: 'FF-SNK-002', name: 'Dark Chocolate Granola Clusters', categoryId: catSnacks._id, price: 320, wholesalePrice: 210, gstRate: 12, unit: 'pouch', stock: 240 },
    { sku: 'FF-SNK-003', name: 'Sea Salt Sourdough Crackers', categoryId: catSnacks._id, price: 210, wholesalePrice: 140, gstRate: 12, unit: 'pack', stock: 300 },
    { sku: 'FF-MRC-001', name: 'Matte Insulated Travel Tumbler', categoryId: catMerch._id, price: 950, wholesalePrice: 620, gstRate: 18, unit: 'pcs', stock: 95 },
    { sku: 'FF-MRC-002', name: 'Ceramic Pour-Over Dripper', categoryId: catMerch._id, price: 1250, wholesalePrice: 840, gstRate: 18, unit: 'pcs', stock: 42 },
    { sku: 'FF-PNT-001', name: 'Madagascar Vanilla Syrup (750ml)', categoryId: catPack._id, price: 680, wholesalePrice: 450, gstRate: 18, unit: 'bottle', stock: 14 }, // Low stock alert
    { sku: 'FF-PNT-002', name: 'Organic Matcha Culinary Grade', categoryId: catPack._id, price: 890, wholesalePrice: 590, gstRate: 5, unit: 'tin', stock: 160 },
  ];

  function catPantryId(cat) {
    return cat._id;
  }

  const products = [];
  for (const def of productDefs) {
    const p = await Product.create({
      sku: def.sku,
      name: def.name,
      categoryId: def.categoryId,
      description: `Premium FranchiseFlow catalog item — ${def.name}.`,
      price: def.price,
      wholesalePrice: def.wholesalePrice,
      gstRate: def.gstRate,
      unit: def.unit,
      lowStockThreshold: 12,
      isAvailable: true,
      createdBy: brandOwner._id,
    });
    products.push({ doc: p, whStock: def.stock });
  }

  // 5. Central Warehouse + Warehouse Inventory
  const warehouse = await Warehouse.create({
    warehouseCode: 'WH-CENTRAL-01',
    name: 'Central Distribution Hub',
    address: 'Plot 14, Bhiwandi Logistics Park',
    city: 'Mumbai',
    state: 'Maharashtra',
    contactPhone: '+91 22 6100 9000',
    isPrimary: true,
    status: 'ACTIVE',
  });

  for (const { doc, whStock } of products) {
    await WarehouseInventory.create({
      warehouseId: warehouse._id,
      productId: doc._id,
      totalQty: whStock,
      availableQty: whStock,
      reservedQty: 0,
      dispatchedQty: 0,
      lowStockThreshold: 25,
    });
    await InventoryMovement.create({
      scope: 'WAREHOUSE',
      warehouseId: warehouse._id,
      productId: doc._id,
      type: MOVEMENT_TYPES.RECEIVED,
      quantity: whStock,
      balanceAfter: whStock,
      referenceType: 'SEED',
      referenceNumber: 'OPENING-2026',
      note: 'Opening central warehouse balance',
      performedBy: brandOwner._id,
    });
  }

  // 6. Store Inventories
  const allStores = [
    { store: storeA1, fr: franchiseA },
    { store: storeA2, fr: franchiseA },
    { store: storeB1, fr: franchiseB },
    { store: storeB2, fr: franchiseB },
  ];

  for (const { store, fr } of allStores) {
    for (let i = 0; i < products.length; i++) {
      const { doc } = products[i];
      const qty = i === 8 ? 5 : 22 + ((i * 7 + store.name.length) % 35); // SKU 8 intentionally low stock
      await StoreInventory.create({
        franchiseeId: fr._id,
        storeId: store._id,
        productId: doc._id,
        availableQty: qty,
        damagedQty: i === 3 ? 1 : 0,
        lowStockThreshold: 10,
      });
    }
  }

  // 7. Employees (2 per store = 8 total, with employee.a1@ as primary demo login)
  const empDefs = [
    { name: 'Kavya Sharma', email: 'employee.a1@franchiseflow.erp', store: storeA1, fr: franchiseA, desig: 'Shift Lead', code: 'EMP-A101', salary: 32000 },
    { name: 'Nikhil Verma', email: 'nikhil.a1@franchiseflow.erp', store: storeA1, fr: franchiseA, desig: 'POS Associate', code: 'EMP-A102', salary: 24000 },
    { name: 'Sneha Patil', email: 'sneha.a2@franchiseflow.erp', store: storeA2, fr: franchiseA, desig: 'Store Executive', code: 'EMP-A201', salary: 28000 },
    { name: 'Vikram Joshi', email: 'vikram.a2@franchiseflow.erp', store: storeA2, fr: franchiseA, desig: 'Inventory Clerk', code: 'EMP-A202', salary: 23000 },
    { name: 'Divya Rao', email: 'divya.b1@franchiseflow.erp', store: storeB1, fr: franchiseB, desig: 'Shift Lead', code: 'EMP-B101', salary: 33000 },
    { name: 'Siddharth Menon', email: 'sid.b1@franchiseflow.erp', store: storeB1, fr: franchiseB, desig: 'POS Associate', code: 'EMP-B102', salary: 25000 },
    { name: 'Meera Iyer', email: 'meera.b2@franchiseflow.erp', store: storeB2, fr: franchiseB, desig: 'Store Executive', code: 'EMP-B201', salary: 29000 },
    { name: 'Karan Reddy', email: 'karan.b2@franchiseflow.erp', store: storeB2, fr: franchiseB, desig: 'Barista Specialist', code: 'EMP-B202', salary: 26000 },
  ];

  const employees = [];
  for (const def of empDefs) {
    const u = await User.create({
      name: def.name,
      email: def.email,
      passwordHash: empPass,
      role: ROLES.EMPLOYEE,
      phone: '+91 98111 00000',
      status: USER_STATUS.ACTIVE,
      franchiseeId: def.fr._id,
      assignedStoreId: def.store._id,
    });
    const e = await Employee.create({
      employeeCode: def.code,
      userId: u._id,
      franchiseeId: def.fr._id,
      storeId: def.store._id,
      name: def.name,
      email: def.email,
      phone: u.phone,
      designation: def.desig,
      salary: def.salary,
      joiningDate: dayjs().subtract(90, 'day').toDate(),
      status: 'ACTIVE',
    });
    employees.push({ emp: e, user: u, store: def.store, fr: def.fr });
  }

  // 8. Shifts
  await Shift.insertMany([
    {
      franchiseeId: franchiseA._id,
      storeId: storeA1._id,
      name: 'Morning Opening Shift',
      startTime: '08:30',
      endTime: '16:30',
      days: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'],
      assignedEmployees: [employees[0].emp._id, employees[1].emp._id],
      createdBy: ownerA._id,
    },
    {
      franchiseeId: franchiseB._id,
      storeId: storeB1._id,
      name: 'Evening Peak Shift',
      startTime: '13:00',
      endTime: '21:00',
      days: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'],
      assignedEmployees: [employees[4].emp._id, employees[5].emp._id],
      createdBy: ownerB._id,
    },
  ]);

  // 9. Sample Purchase Orders
  const po1 = await PurchaseOrder.create({
    orderNumber: 'PO-2612-001',
    franchiseeId: franchiseA._id,
    storeId: storeA1._id,
    warehouseId: warehouse._id,
    requestedBy: ownerA._id,
    status: PO_STATUS.PENDING,
    subtotal: 12800,
    gstAmount: 1536,
    totalAmount: 14336,
    notes: 'Weekend restock for Bandra West flagship',
    statusHistory: [{ status: PO_STATUS.PENDING, changedBy: ownerA._id, note: 'Submitted' }],
  });
  await PurchaseOrderItem.insertMany([
    {
      purchaseOrderId: po1._id,
      productId: products[0].doc._id,
      sku: products[0].doc.sku,
      productName: products[0].doc.name,
      unitPrice: products[0].doc.wholesalePrice,
      gstRate: products[0].doc.gstRate,
      requestedQty: 25,
      lineSubtotal: 8000,
      lineGst: 400,
      lineTotal: 8400,
    },
    {
      purchaseOrderId: po1._id,
      productId: products[1].doc._id,
      sku: products[1].doc.sku,
      productName: products[1].doc.name,
      unitPrice: products[1].doc.wholesalePrice,
      gstRate: products[1].doc.gstRate,
      requestedQty: 20,
      lineSubtotal: 4800,
      lineGst: 576,
      lineTotal: 5376,
    },
  ]);

  const po2 = await PurchaseOrder.create({
    orderNumber: 'PO-2612-002',
    franchiseeId: franchiseB._id,
    storeId: storeB1._id,
    warehouseId: warehouse._id,
    requestedBy: ownerB._id,
    status: PO_STATUS.RECEIVED,
    subtotal: 18600,
    gstAmount: 2232,
    totalAmount: 20832,
    approvedBy: brandOwner._id,
    approvedAt: dayjs().subtract(10, 'day').toDate(),
    dispatchDetails: {
      carrier: 'BlueDart Express',
      trackingNumber: 'BD-88920144',
      dispatchedBy: brandOwner._id,
      dispatchedAt: dayjs().subtract(8, 'day').toDate(),
    },
    receivedAt: dayjs().subtract(6, 'day').toDate(),
    statusHistory: [
      { status: PO_STATUS.PENDING, changedBy: ownerB._id, note: 'Submitted' },
      { status: PO_STATUS.APPROVED, changedBy: brandOwner._id, note: 'Approved full quantity' },
      { status: PO_STATUS.DISPATCHED, changedBy: brandOwner._id, note: 'Dispatched via BlueDart' },
      { status: PO_STATUS.RECEIVED, changedBy: ownerB._id, note: 'All units verified and accepted' },
    ],
  });
  await PurchaseOrderItem.create({
    purchaseOrderId: po2._id,
    productId: products[6].doc._id,
    sku: products[6].doc.sku,
    productName: products[6].doc.name,
    unitPrice: products[6].doc.wholesalePrice,
    gstRate: products[6].doc.gstRate,
    requestedQty: 30,
    approvedQty: 30,
    dispatchedQty: 30,
    receivedQty: 30,
    lineSubtotal: 18600,
    lineGst: 3348,
    lineTotal: 21948,
  });

  // 10. Sample Historical Sales + Invoices + Royalty Records (past 4 months)
  const paymentMethods = ['UPI', 'CARD', 'CASH', 'UPI'];
  let saleSeq = 1;
  for (let monthsAgo = 3; monthsAgo >= 0; monthsAgo--) {
    for (const { store, fr } of allStores) {
      const txCount = monthsAgo === 0 ? 4 : 3;
      for (let t = 0; t < txCount; t++) {
        const saleDate = dayjs().subtract(monthsAgo, 'month').date(Math.min(26, 4 + t * 6)).toDate();
        const prodA = products[(saleSeq + t) % products.length].doc;
        const prodB = products[(saleSeq + t + 3) % products.length].doc;
        const qA = 2 + (saleSeq % 5);
        const qB = 1 + (t % 4);
        const sub = roundMoney(prodA.price * qA + prodB.price * qB);
        const discPct = saleSeq % 4 === 0 ? 5 : 0;
        const discAmt = roundMoney((sub * discPct) / 100);
        const taxA = roundMoney((prodA.price * qA * (1 - discPct / 100) * prodA.gstRate) / 100);
        const taxB = roundMoney((prodB.price * qB * (1 - discPct / 100) * prodB.gstRate) / 100);
        const taxable = roundMoney(sub - discAmt);
        const gst = roundMoney(taxA + taxB);
        const total = roundMoney(taxable + gst);
        const txnId = `TXN-SEED-${String(saleSeq).padStart(4, '0')}`;
        const invNum = `INV-SEED-${String(saleSeq).padStart(4, '0')}`;

        const sale = await Sale.create({
          transactionId: txnId,
          invoiceNumber: invNum,
          franchiseeId: fr._id,
          storeId: store._id,
          cashierUserId: String(fr._id) === String(franchiseA._id) ? ownerA._id : ownerB._id,
          customerName: ['Aarav Shah', 'Riya Kapoor', 'Devansh Nair', 'Neha Gupta'][saleSeq % 4],
          customerPhone: '9876543210',
          subtotal: sub,
          discountAmount: discAmt,
          discountPercent: discPct,
          taxableAmount: taxable,
          gstAmount: gst,
          totalAmount: total,
          paymentMethod: paymentMethods[saleSeq % paymentMethods.length],
          status: 'COMPLETED',
          royaltyRateSnapshot: fr.royaltyRate,
          createdAt: saleDate,
          updatedAt: saleDate,
        });

        await SaleItem.insertMany([
          {
            saleId: sale._id,
            productId: prodA._id,
            sku: prodA.sku,
            productName: prodA.name,
            quantity: qA,
            unitPrice: prodA.price,
            gstRate: prodA.gstRate,
            lineSubtotal: roundMoney(prodA.price * qA),
            discountShare: roundMoney((prodA.price * qA * discPct) / 100),
            taxableAmount: roundMoney(prodA.price * qA * (1 - discPct / 100)),
            gstAmount: taxA,
            lineTotal: roundMoney(prodA.price * qA * (1 - discPct / 100) + taxA),
          },
          {
            saleId: sale._id,
            productId: prodB._id,
            sku: prodB.sku,
            productName: prodB.name,
            quantity: qB,
            unitPrice: prodB.price,
            gstRate: prodB.gstRate,
            lineSubtotal: roundMoney(prodB.price * qB),
            discountShare: roundMoney((prodB.price * qB * discPct) / 100),
            taxableAmount: roundMoney(prodB.price * qB * (1 - discPct / 100)),
            gstAmount: taxB,
            lineTotal: roundMoney(prodB.price * qB * (1 - discPct / 100) + taxB),
          },
        ]);

        await Invoice.create({
          invoiceNumber: invNum,
          saleId: sale._id,
          franchiseeId: fr._id,
          storeId: store._id,
          customerName: sale.customerName,
          customerPhone: sale.customerPhone,
          subtotal: sub,
          discountAmount: discAmt,
          taxableAmount: taxable,
          gstAmount: gst,
          totalAmount: total,
          paymentMethod: sale.paymentMethod,
          status: 'ISSUED',
          issuedAt: saleDate,
        });

        const royaltyAmount = roundMoney((taxable * fr.royaltyRate) / 100);
        await RoyaltyRecord.create({
          referenceCode: `ROY-SEED-${String(saleSeq).padStart(4, '0')}`,
          franchiseeId: fr._id,
          storeId: store._id,
          saleId: sale._id,
          transactionId: txnId,
          invoiceNumber: invNum,
          entryType: 'SALE',
          refundRef: null,
          period: dayjs(saleDate).format('YYYY-MM'),
          eligibleNetSales: taxable,
          gstExcluded: gst,
          discountDeducted: discAmt,
          royaltyRateUsed: fr.royaltyRate,
          royaltyAmount,
          note: `Royalty on ${txnId} (${fr.royaltyRate}%)`,
          calculatedAt: saleDate,
        });

        saleSeq++;
      }
    }
  }

  // Record a sample past settlement for Franchise A
  const lastMonth = dayjs().subtract(1, 'month').format('YYYY-MM');
  await RoyaltySettlement.create({
    settlementNumber: 'SET-SEED-001',
    franchiseeId: franchiseA._id,
    period: lastMonth,
    amountPaid: 2500,
    paymentMethod: 'BANK_TRANSFER',
    referenceNumber: 'UTR202611998877',
    paymentDate: dayjs().subtract(15, 'day').toDate(),
    notes: 'Partial settlement received via NEFT',
    recordedBy: brandOwner._id,
  });

  // 11. Tasks
  await Task.insertMany([
    {
      franchiseeId: franchiseA._id,
      storeId: storeA1._id,
      assignedTo: employees[0].emp._id,
      assignedBy: ownerA._id,
      title: 'Conduct weekly shelf audit',
      description: 'Verify stock counts for top 10 SKUs and flag low-stock vanilla syrup.',
      priority: 'HIGH',
      dueDate: dayjs().add(1, 'day').toDate(),
      status: 'IN_PROGRESS',
    },
    {
      franchiseeId: franchiseA._id,
      storeId: storeA1._id,
      assignedTo: employees[0].emp._id,
      assignedBy: ownerA._id,
      title: 'Sanitize espresso bar & display chiller',
      description: 'Complete closing checklist before 9:30 PM.',
      priority: 'MEDIUM',
      dueDate: dayjs().toDate(),
      status: 'PENDING',
    },
    {
      franchiseeId: franchiseA._id,
      storeId: storeA1._id,
      assignedTo: employees[0].emp._id,
      assignedBy: ownerA._id,
      title: 'Update festive combo promo signage',
      priority: 'LOW',
      dueDate: dayjs().subtract(1, 'day').toDate(),
      status: 'COMPLETED',
      completionRemarks: 'Placed at counter and storefront window.',
      completedAt: dayjs().subtract(1, 'day').toDate(),
    },
    {
      franchiseeId: franchiseB._id,
      storeId: storeB1._id,
      assignedTo: employees[4].emp._id,
      assignedBy: ownerB._id,
      title: 'Receive BlueDart shipment and log counts',
      priority: 'URGENT',
      dueDate: dayjs().add(2, 'day').toDate(),
      status: 'PENDING',
    },
  ]);

  // 12. Attendance history (last 7 days excluding today for employee.a1 so clock-in can be tested!)
  for (let d = 7; d >= 1; d--) {
    const dt = dayjs().subtract(d, 'day');
    if (dt.day() === 0) continue;
    await Attendance.create({
      franchiseeId: franchiseA._id,
      storeId: storeA1._id,
      employeeId: employees[0].emp._id,
      userId: employees[0].user._id,
      date: dt.format('YYYY-MM-DD'),
      clockIn: dt.hour(9).minute(d % 3 === 0 ? 42 : 5).toDate(),
      clockOut: dt.hour(17).minute(30).toDate(),
      workMinutes: d % 3 === 0 ? 468 : 505,
      status: d % 3 === 0 ? 'LATE' : 'PRESENT',
    });
  }

  // 13. Leave Application
  await LeaveApplication.create({
    franchiseeId: franchiseA._id,
    storeId: storeA1._id,
    employeeId: employees[1].emp._id,
    userId: employees[1].user._id,
    leaveType: 'CASUAL',
    startDate: dayjs().add(5, 'day').toDate(),
    endDate: dayjs().add(6, 'day').toDate(),
    totalDays: 2,
    reason: 'Family function out of town.',
    status: 'PENDING',
  });

  // 14. Notifications & Messages
  await Notification.insertMany([
    {
      recipientUserId: brandOwner._id,
      type: 'FRANCHISE_APPLICATION',
      title: 'New Franchise Application',
      message: 'Deccan Brew Collective (Pune) submitted application APP-2612-001.',
      link: '/brand/applications',
    },
    {
      recipientUserId: brandOwner._id,
      type: 'ORDER_SUBMITTED',
      title: 'New Purchase Order PO-2612-001',
      message: 'Bandra West Flagship submitted a restock order.',
      link: '/brand/orders',
    },
    {
      recipientUserId: ownerA._id,
      franchiseeId: franchiseA._id,
      storeId: storeA1._id,
      type: 'LOW_STOCK',
      title: 'Low Stock Alert: Madagascar Vanilla Syrup',
      message: 'Only 5 units remaining at Bandra West Flagship.',
      link: '/franchisee/inventory',
    },
    {
      recipientUserId: employees[0].user._id,
      franchiseeId: franchiseA._id,
      storeId: storeA1._id,
      type: 'TASK_ASSIGNED',
      title: 'New Task: Conduct weekly shelf audit',
      message: 'Priority: HIGH. Please complete by tomorrow.',
      link: '/employee/tasks',
    },
  ]);

  await Message.create({
    kind: 'ANNOUNCEMENT',
    scope: 'ALL_FRANCHISEES',
    senderId: brandOwner._id,
    senderRole: ROLES.BRAND_OWNER,
    subject: 'Q4 Winter Menu Launch & Warehouse Cut-off',
    body: 'All purchase orders for the holiday promotional batch must be submitted before the 28th of this month to guarantee next-day dispatch from our Central Hub.',
    priority: 'IMPORTANT',
    status: 'SENT',
  });

  await AuditLog.create({
    actorId: brandOwner._id,
    actorEmail: brandOwner.email,
    actorRole: ROLES.BRAND_OWNER,
    action: 'SYSTEM_SEEDED',
    resourceType: 'System',
    summary: 'Initialized FranchiseFlow ERP demonstration dataset',
  });

  console.log('\n[SEED] Complete! Demo credentials:');
  console.log('  BRAND_OWNER      : admin@franchiseflow.erp       / Admin@123');
  console.log('  FRANCHISEE_OWNER : owner.a@franchiseflow.erp     / Owner@123');
  console.log('  FRANCHISEE_OWNER : owner.b@franchiseflow.erp     / Owner@123');
  console.log('  EMPLOYEE         : employee.a1@franchiseflow.erp / Employee@123\n');

  await disconnectDB();
};

seed().catch((err) => {
  console.error('[SEED ERROR]', err);
  process.exit(1);
});
