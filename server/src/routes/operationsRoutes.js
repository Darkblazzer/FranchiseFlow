import { Router } from 'express';
import * as empCtrl from '../controllers/employeeController.js';
import * as taskCtrl from '../controllers/taskController.js';
import * as attCtrl from '../controllers/attendanceController.js';
import * as leaveCtrl from '../controllers/leaveController.js';
import * as shiftCtrl from '../controllers/shiftController.js';
import * as notifCtrl from '../controllers/notificationController.js';
import * as msgCtrl from '../controllers/messageController.js';
import * as reportCtrl from '../controllers/reportController.js';
import * as auditCtrl from '../controllers/auditLogController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../models/index.js';
import {
  createEmployeeSchema,
  updateEmployeeSchema,
  createTaskSchema,
  updateTaskStatusSchema,
  createLeaveSchema,
  reviewLeaveSchema,
  shiftSchema,
  createMessageSchema,
} from '../validators/schemas.js';

export const employeeRoutes = Router();
employeeRoutes.use(authenticate);
employeeRoutes.get('/', empCtrl.listEmployees);
employeeRoutes.get('/:id', empCtrl.getEmployee);
employeeRoutes.post('/', authorize(ROLES.BRAND_OWNER, ROLES.FRANCHISEE_OWNER), validate(createEmployeeSchema), empCtrl.createEmployee);
employeeRoutes.patch('/:id', authorize(ROLES.BRAND_OWNER, ROLES.FRANCHISEE_OWNER), validate(updateEmployeeSchema), empCtrl.updateEmployee);

export const taskRoutes = Router();
taskRoutes.use(authenticate);
taskRoutes.get('/', taskCtrl.listTasks);
taskRoutes.post('/', authorize(ROLES.BRAND_OWNER, ROLES.FRANCHISEE_OWNER), validate(createTaskSchema), taskCtrl.createTask);
taskRoutes.patch('/:id/status', validate(updateTaskStatusSchema), taskCtrl.updateTaskStatus);
taskRoutes.delete('/:id', authorize(ROLES.BRAND_OWNER, ROLES.FRANCHISEE_OWNER), taskCtrl.deleteTask);

export const attendanceRoutes = Router();
attendanceRoutes.use(authenticate);
attendanceRoutes.get('/', attCtrl.listAttendance);
attendanceRoutes.post('/clock-in', authorize(ROLES.EMPLOYEE), attCtrl.clockIn);
attendanceRoutes.post('/clock-out', authorize(ROLES.EMPLOYEE), attCtrl.clockOut);

export const leaveRoutes = Router();
leaveRoutes.use(authenticate);
leaveRoutes.get('/', leaveCtrl.listLeaves);
leaveRoutes.post('/', authorize(ROLES.EMPLOYEE), validate(createLeaveSchema), leaveCtrl.applyLeave);
leaveRoutes.post('/:id/review', authorize(ROLES.BRAND_OWNER, ROLES.FRANCHISEE_OWNER), validate(reviewLeaveSchema), leaveCtrl.reviewLeave);

export const shiftRoutes = Router();
shiftRoutes.use(authenticate);
shiftRoutes.get('/', shiftCtrl.listShifts);
shiftRoutes.post('/', authorize(ROLES.BRAND_OWNER, ROLES.FRANCHISEE_OWNER), validate(shiftSchema), shiftCtrl.createShift);
shiftRoutes.patch('/:id', authorize(ROLES.BRAND_OWNER, ROLES.FRANCHISEE_OWNER), shiftCtrl.updateShift);
shiftRoutes.delete('/:id', authorize(ROLES.BRAND_OWNER, ROLES.FRANCHISEE_OWNER), shiftCtrl.deleteShift);

export const notificationRoutes = Router();
notificationRoutes.use(authenticate);
notificationRoutes.get('/', notifCtrl.listNotifications);
notificationRoutes.patch('/read-all', notifCtrl.markAllRead);
notificationRoutes.patch('/:id/read', notifCtrl.markRead);

export const messageRoutes = Router();
messageRoutes.use(authenticate);
messageRoutes.get('/', msgCtrl.listMessages);
messageRoutes.post('/', validate(createMessageSchema), msgCtrl.createMessage);
messageRoutes.patch('/:id/resolve', authorize(ROLES.BRAND_OWNER), msgCtrl.resolveSupportTicket);

export const reportRoutes = Router();
reportRoutes.use(authenticate);
reportRoutes.get('/dashboard', reportCtrl.getDashboardStats);
reportRoutes.get('/sales/export', authorize(ROLES.BRAND_OWNER, ROLES.FRANCHISEE_OWNER), reportCtrl.exportSalesCsv);

export const auditLogRoutes = Router();
auditLogRoutes.use(authenticate, authorize(ROLES.BRAND_OWNER));
auditLogRoutes.get('/', auditCtrl.listAuditLogs);
