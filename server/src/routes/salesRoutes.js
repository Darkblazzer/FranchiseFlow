import { Router } from 'express';
import * as saleCtrl from '../controllers/saleController.js';
import * as invCtrl from '../controllers/invoiceController.js';
import * as royCtrl from '../controllers/royaltyController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../models/index.js';
import { createSaleSchema, refundSaleSchema, recordSettlementSchema } from '../validators/schemas.js';

export const saleRoutes = Router();
saleRoutes.use(authenticate);
saleRoutes.get('/', saleCtrl.listSales);
saleRoutes.get('/:id', saleCtrl.getSale);
saleRoutes.post('/', validate(createSaleSchema), saleCtrl.createSale);
saleRoutes.post('/:id/refund', authorize(ROLES.BRAND_OWNER, ROLES.FRANCHISEE_OWNER), validate(refundSaleSchema), saleCtrl.refundSale);

export const invoiceRoutes = Router();
invoiceRoutes.use(authenticate);
invoiceRoutes.get('/', invCtrl.listInvoices);
invoiceRoutes.get('/:id', invCtrl.getInvoice);

export const royaltyRoutes = Router();
royaltyRoutes.use(authenticate, authorize(ROLES.BRAND_OWNER, ROLES.FRANCHISEE_OWNER));
royaltyRoutes.get('/summary', royCtrl.getRoyaltySummary);
royaltyRoutes.get('/records', royCtrl.listRoyaltyRecords);
royaltyRoutes.get('/settlements', royCtrl.listSettlements);
royaltyRoutes.post('/settlements', authorize(ROLES.BRAND_OWNER), validate(recordSettlementSchema), royCtrl.recordSettlement);
royaltyRoutes.get('/export', royCtrl.exportRoyaltyCsv);
