import { Product, ProductCategory, WarehouseInventory, StoreInventory, ROLES } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { sendSuccess, sendCreated, sendPaginated, getPagination } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getPrimaryWarehouse, ensureWarehouseStockRecord, adjustWarehouseStock } from '../services/inventoryService.js';
import { logAudit } from '../services/auditService.js';

export const listProducts = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 50);
  const filter = { isArchived: false };

  if (req.user.role !== ROLES.BRAND_OWNER) {
    filter.isAvailable = true;
  } else if (req.query.isAvailable !== undefined) {
    filter.isAvailable = req.query.isAvailable === 'true';
  }

  if (req.query.categoryId) filter.categoryId = req.query.categoryId;
  if (req.query.search) {
    const rx = new RegExp(req.query.search.trim(), 'i');
    filter.$or = [{ name: rx }, { sku: rx }, { description: rx }];
  }

  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate('categoryId', 'name slug')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Product.countDocuments(filter),
  ]);

  const wh = await getPrimaryWarehouse();
  const productIds = products.map((p) => p._id);
  const whStocks = await WarehouseInventory.find({ warehouseId: wh._id, productId: { $in: productIds } });
  const whMap = new Map(whStocks.map((s) => [String(s.productId), s]));

  let storeMap = new Map();
  if (req.query.storeId) {
    const stStocks = await StoreInventory.find({ storeId: req.query.storeId, productId: { $in: productIds } });
    storeMap = new Map(stStocks.map((s) => [String(s.productId), s]));
  }

  const enriched = products.map((p) => {
    const ws = whMap.get(String(p._id));
    const ss = storeMap.get(String(p._id));
    return {
      ...p.toObject(),
      warehouseAvailableQty: ws?.availableQty ?? 0,
      warehouseReservedQty: ws?.reservedQty ?? 0,
      warehouseTotalQty: ws?.totalQty ?? 0,
      ...(req.query.storeId ? { storeAvailableQty: ss?.availableQty ?? 0 } : {}),
    };
  });

  return sendPaginated(res, enriched, { page, limit, total });
});

export const getProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id).populate('categoryId', 'name slug');
  if (!product || product.isArchived) throw new ApiError(404, 'Product not found.');
  const wh = await getPrimaryWarehouse();
  const whStock = await WarehouseInventory.findOne({ warehouseId: wh._id, productId: product._id });
  return sendSuccess(res, { ...product.toObject(), warehouseStock: whStock });
});

export const createProduct = asyncHandler(async (req, res) => {
  const cat = await ProductCategory.findById(req.body.categoryId);
  if (!cat) throw new ApiError(404, 'Product category not found.');

  const imageUrl = req.file ? `/uploads/${req.file.filename}` : req.body.imageUrl || '';
  const wholesalePrice = req.body.wholesalePrice ?? Number((req.body.price * 0.72).toFixed(2));

  const product = await Product.create({
    sku: req.body.sku.toUpperCase(),
    name: req.body.name,
    categoryId: req.body.categoryId,
    description: req.body.description || '',
    price: req.body.price,
    wholesalePrice,
    gstRate: req.body.gstRate ?? 18,
    hsnCode: req.body.hsnCode || '',
    unit: req.body.unit || 'pcs',
    lowStockThreshold: req.body.lowStockThreshold ?? 10,
    isAvailable: req.body.isAvailable !== false,
    imageUrl,
    createdBy: req.user._id,
  });

  const wh = await getPrimaryWarehouse();
  await ensureWarehouseStockRecord(wh._id, product._id);

  if (req.body.initialStock && Number(req.body.initialStock) > 0) {
    await adjustWarehouseStock({
      warehouseId: wh._id,
      productId: product._id,
      deltaQty: Number(req.body.initialStock),
      type: 'RECEIVED',
      note: 'Initial warehouse opening stock',
      performedBy: req.user._id,
    });
  }

  await logAudit({
    actor: req.user,
    action: 'PRODUCT_CREATED',
    resourceType: 'Product',
    resourceId: product._id,
    summary: `Created product ${product.name} (${product.sku})`,
    ipAddress: req.ip,
  });

  return sendCreated(res, product, 'Product created successfully.');
});

export const updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product || product.isArchived) throw new ApiError(404, 'Product not found.');

  const allowed = [
    'sku',
    'name',
    'categoryId',
    'description',
    'price',
    'wholesalePrice',
    'gstRate',
    'hsnCode',
    'unit',
    'lowStockThreshold',
    'isAvailable',
  ];
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      product[key] = key === 'sku' ? String(req.body[key]).toUpperCase() : req.body[key];
    }
  }
  if (req.file) {
    product.imageUrl = `/uploads/${req.file.filename}`;
  }

  await product.save();

  await logAudit({
    actor: req.user,
    action: 'PRODUCT_UPDATED',
    resourceType: 'Product',
    resourceId: product._id,
    summary: `Updated product ${product.name} (${product.sku})`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, product, 'Product updated successfully.');
});

export const archiveProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new ApiError(404, 'Product not found.');

  product.isArchived = true;
  product.isAvailable = false;
  await product.save();

  await logAudit({
    actor: req.user,
    action: 'PRODUCT_ARCHIVED',
    resourceType: 'Product',
    resourceId: product._id,
    summary: `Archived product ${product.name} (${product.sku})`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, null, 'Product archived successfully.');
});
