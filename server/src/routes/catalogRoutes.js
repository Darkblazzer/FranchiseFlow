import { Router } from 'express';
import * as catCtrl from '../controllers/categoryController.js';
import * as prodCtrl from '../controllers/productController.js';
import * as whCtrl from '../controllers/warehouseController.js';
import * as invCtrl from '../controllers/inventoryController.js';
import * as orderCtrl from '../controllers/orderController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { uploadProductImage } from '../middleware/upload.js';
import { ROLES } from '../models/index.js';
import {
  categorySchema,
  productSchema,
  warehouseAdjustSchema,
  createOrderSchema,
  approveOrderSchema,
  rejectOrderSchema,
  dispatchOrderSchema,
  receiveOrderSchema,
  storeInventoryDamageSchema,
} from '../validators/schemas.js';

export const categoryRoutes = Router();
categoryRoutes.use(authenticate);
categoryRoutes.get('/', catCtrl.listCategories);
categoryRoutes.post('/', authorize(ROLES.BRAND_OWNER), validate(categorySchema), catCtrl.createCategory);
categoryRoutes.patch('/:id', authorize(ROLES.BRAND_OWNER), catCtrl.updateCategory);
categoryRoutes.delete('/:id', authorize(ROLES.BRAND_OWNER), catCtrl.deleteCategory);

export const productRoutes = Router();
productRoutes.use(authenticate);
productRoutes.get('/', prodCtrl.listProducts);
productRoutes.get('/:id', prodCtrl.getProduct);
productRoutes.post(
  '/',
  authorize(ROLES.BRAND_OWNER),
  uploadProductImage.single('image'),
  validate(productSchema),
  prodCtrl.createProduct
);
productRoutes.patch(
  '/:id',
  authorize(ROLES.BRAND_OWNER),
  uploadProductImage.single('image'),
  prodCtrl.updateProduct
);
productRoutes.delete('/:id', authorize(ROLES.BRAND_OWNER), prodCtrl.archiveProduct);

export const warehouseRoutes = Router();
warehouseRoutes.use(authenticate);
warehouseRoutes.get('/availability', authorize(ROLES.BRAND_OWNER, ROLES.FRANCHISEE_OWNER), whCtrl.getWarehouseAvailability);
warehouseRoutes.get('/overview', authorize(ROLES.BRAND_OWNER), whCtrl.getWarehouseOverview);
warehouseRoutes.get('/movements', authorize(ROLES.BRAND_OWNER), whCtrl.getWarehouseMovements);
warehouseRoutes.post('/adjust', authorize(ROLES.BRAND_OWNER), validate(warehouseAdjustSchema), whCtrl.adjustStock);

export const inventoryRoutes = Router();
inventoryRoutes.use(authenticate);
inventoryRoutes.get('/', invCtrl.getStoreInventory);
inventoryRoutes.get('/movements', invCtrl.getStoreMovements);
inventoryRoutes.post(
  '/damaged',
  authorize(ROLES.BRAND_OWNER, ROLES.FRANCHISEE_OWNER),
  validate(storeInventoryDamageSchema),
  invCtrl.recordDamagedStock
);

export const orderRoutes = Router();
orderRoutes.use(authenticate);
orderRoutes.get('/', authorize(ROLES.BRAND_OWNER, ROLES.FRANCHISEE_OWNER), orderCtrl.listOrders);
orderRoutes.get('/:id', authorize(ROLES.BRAND_OWNER, ROLES.FRANCHISEE_OWNER), orderCtrl.getOrder);
orderRoutes.post('/', authorize(ROLES.FRANCHISEE_OWNER, ROLES.BRAND_OWNER), validate(createOrderSchema), orderCtrl.createOrder);
orderRoutes.post('/:id/approve', authorize(ROLES.BRAND_OWNER), validate(approveOrderSchema), orderCtrl.approveOrder);
orderRoutes.post('/:id/reject', authorize(ROLES.BRAND_OWNER), validate(rejectOrderSchema), orderCtrl.rejectOrder);
orderRoutes.post('/:id/dispatch', authorize(ROLES.BRAND_OWNER), validate(dispatchOrderSchema), orderCtrl.dispatchOrder);
orderRoutes.post('/:id/receive', authorize(ROLES.FRANCHISEE_OWNER, ROLES.BRAND_OWNER), validate(receiveOrderSchema), orderCtrl.receiveOrder);
orderRoutes.post('/:id/cancel', authorize(ROLES.FRANCHISEE_OWNER, ROLES.BRAND_OWNER), orderCtrl.cancelOrder);
