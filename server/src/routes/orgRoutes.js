import { Router } from 'express';
import * as userCtrl from '../controllers/userController.js';
import * as appCtrl from '../controllers/franchiseApplicationController.js';
import * as frCtrl from '../controllers/franchiseController.js';
import * as storeCtrl from '../controllers/storeController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../models/index.js';
import {
  reviewApplicationSchema,
  updateFranchiseSchema,
  createStoreSchema,
  updateStoreStatusSchema,
} from '../validators/schemas.js';

export const userRoutes = Router();
userRoutes.use(authenticate, authorize(ROLES.BRAND_OWNER));
userRoutes.get('/', userCtrl.listUsers);
userRoutes.patch('/:id/status', userCtrl.updateUserStatus);

export const applicationRoutes = Router();
applicationRoutes.use(authenticate, authorize(ROLES.BRAND_OWNER));
applicationRoutes.get('/', appCtrl.listApplications);
applicationRoutes.get('/:id', appCtrl.getApplication);
applicationRoutes.post('/:id/review', validate(reviewApplicationSchema), appCtrl.reviewApplication);

export const franchiseRoutes = Router();
franchiseRoutes.use(authenticate);
franchiseRoutes.get('/', authorize(ROLES.BRAND_OWNER, ROLES.FRANCHISEE_OWNER), frCtrl.listFranchises);
franchiseRoutes.get('/:id', authorize(ROLES.BRAND_OWNER, ROLES.FRANCHISEE_OWNER), frCtrl.getFranchise);
franchiseRoutes.patch('/:id', authorize(ROLES.BRAND_OWNER), validate(updateFranchiseSchema), frCtrl.updateFranchise);

export const storeRoutes = Router();
storeRoutes.use(authenticate);
storeRoutes.get('/', storeCtrl.listStores);
storeRoutes.get('/:id', storeCtrl.getStore);
storeRoutes.post('/', authorize(ROLES.BRAND_OWNER, ROLES.FRANCHISEE_OWNER), validate(createStoreSchema), storeCtrl.createStore);
storeRoutes.patch('/:id', authorize(ROLES.BRAND_OWNER, ROLES.FRANCHISEE_OWNER), storeCtrl.updateStore);
storeRoutes.patch('/:id/status', authorize(ROLES.BRAND_OWNER), validate(updateStoreStatusSchema), storeCtrl.updateStoreStatus);
