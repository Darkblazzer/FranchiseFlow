import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import path from 'path';
import { fileURLToPath } from 'url';
import { env } from './config/env.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

import authRoutes from './routes/authRoutes.js';
import { userRoutes, applicationRoutes, franchiseRoutes, storeRoutes } from './routes/orgRoutes.js';
import {
  categoryRoutes,
  productRoutes,
  warehouseRoutes,
  inventoryRoutes,
  orderRoutes,
} from './routes/catalogRoutes.js';
import { saleRoutes, invoiceRoutes, royaltyRoutes } from './routes/salesRoutes.js';
import {
  employeeRoutes,
  taskRoutes,
  attendanceRoutes,
  leaveRoutes,
  shiftRoutes,
  notificationRoutes,
  messageRoutes,
  reportRoutes,
  auditLogRoutes,
} from './routes/operationsRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const createApp = () => {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(
    cors({
      origin: [env.clientUrl, 'http://localhost:5173', 'http://127.0.0.1:5173'],
      credentials: true,
    })
  );
  app.use(compression());
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true }));

  if (env.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }

  app.use('/uploads', express.static(path.resolve(__dirname, '../uploads')));
  app.use('/api', apiLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      service: 'FranchiseFlow ERP API',
      status: 'OK',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/franchise-applications', applicationRoutes);
  app.use('/api/franchises', franchiseRoutes);
  app.use('/api/stores', storeRoutes);
  app.use('/api/categories', categoryRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/warehouse', warehouseRoutes);
  app.use('/api/inventory', inventoryRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/sales', saleRoutes);
  app.use('/api/invoices', invoiceRoutes);
  app.use('/api/royalties', royaltyRoutes);
  app.use('/api/employees', employeeRoutes);
  app.use('/api/tasks', taskRoutes);
  app.use('/api/attendance', attendanceRoutes);
  app.use('/api/leaves', leaveRoutes);
  app.use('/api/shifts', shiftRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/messages', messageRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/audit-logs', auditLogRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
