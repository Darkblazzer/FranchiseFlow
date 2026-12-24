import { Task, Employee, User, ROLES } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { sendSuccess, sendCreated, sendPaginated, getPagination } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyStoreAccess, buildTenantFilter } from '../middleware/auth.js';
import { createNotification, notifyUsers } from '../services/notificationService.js';

export const listTasks = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 50);

  // Auto-mark overdue tasks cleanly
  await Task.updateMany(
    { status: { $in: ['PENDING', 'IN_PROGRESS'] }, dueDate: { $lt: new Date(new Date().setHours(0, 0, 0, 0)) } },
    { $set: { status: 'OVERDUE' } }
  );

  let filter = {};
  if (req.user.role === ROLES.EMPLOYEE) {
    if (!req.employeeProfile) throw new ApiError(403, 'Employee profile not found.');
    filter.assignedTo = req.employeeProfile._id;
  } else {
    if (req.query.storeId) await verifyStoreAccess(req.user, req.query.storeId);
    filter = buildTenantFilter(req.user, {
      franchiseeId: req.query.franchiseeId,
      storeId: req.query.storeId,
    });
    if (req.query.assignedTo) filter.assignedTo = req.query.assignedTo;
  }

  if (req.query.status) filter.status = req.query.status;
  if (req.query.priority) filter.priority = req.query.priority;

  const [tasks, total] = await Promise.all([
    Task.find(filter)
      .populate('assignedTo', 'name employeeCode designation')
      .populate('assignedBy', 'name email')
      .populate('storeId', 'name storeCode')
      .sort({ dueDate: 1, createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Task.countDocuments(filter),
  ]);

  return sendPaginated(res, tasks, { page, limit, total });
});

export const createTask = asyncHandler(async (req, res) => {
  if (req.user.role === ROLES.EMPLOYEE) {
    throw new ApiError(403, 'Employees cannot assign tasks.');
  }
  const store = await verifyStoreAccess(req.user, req.body.storeId);
  const employee = await Employee.findById(req.body.assignedTo);
  if (!employee || employee.isArchived || String(employee.storeId) !== String(store._id)) {
    throw new ApiError(400, 'Selected employee does not belong to this store.');
  }

  const task = await Task.create({
    franchiseeId: store.franchiseeId,
    storeId: store._id,
    assignedTo: employee._id,
    assignedBy: req.user._id,
    title: req.body.title,
    description: req.body.description || '',
    priority: req.body.priority || 'MEDIUM',
    startDate: req.body.startDate ? new Date(req.body.startDate) : new Date(),
    dueDate: new Date(req.body.dueDate),
    status: 'PENDING',
  });

  await createNotification({
    recipientUserId: employee.userId,
    franchiseeId: store.franchiseeId,
    storeId: store._id,
    type: 'TASK_ASSIGNED',
    title: `New Task: ${task.title}`,
    message: `Priority: ${task.priority}. Due: ${new Date(task.dueDate).toLocaleDateString()}.`,
    link: '/employee/tasks',
  });

  const populated = await task.populate('assignedTo', 'name employeeCode designation');
  return sendCreated(res, populated, 'Task assigned successfully.');
});

export const updateTaskStatus = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id).populate('assignedTo', 'userId name');
  if (!task) throw new ApiError(404, 'Task not found.');

  if (req.user.role === ROLES.EMPLOYEE) {
    if (!req.employeeProfile || String(task.assignedTo._id) !== String(req.employeeProfile._id)) {
      throw new ApiError(403, 'You can only update tasks assigned to you.');
    }
  } else {
    await verifyStoreAccess(req.user, task.storeId);
  }

  task.status = req.body.status;
  if (req.body.completionRemarks !== undefined) {
    task.completionRemarks = req.body.completionRemarks;
  }
  if (req.body.status === 'COMPLETED') {
    task.completedAt = new Date();
  }
  await task.save();

  if (req.body.status === 'COMPLETED' && req.user.role === ROLES.EMPLOYEE) {
    const owners = await User.find({
      role: ROLES.FRANCHISEE_OWNER,
      franchiseeId: task.franchiseeId,
      status: 'ACTIVE',
    }).select('_id');
    await notifyUsers(
      owners.map((o) => o._id),
      {
        franchiseeId: task.franchiseeId,
        storeId: task.storeId,
        type: 'TASK_COMPLETED',
        title: `Task Completed: ${task.title}`,
        message: `${task.assignedTo.name} marked this task as completed.`,
        link: '/franchisee/tasks',
      }
    );
  }

  return sendSuccess(res, task, 'Task status updated.');
});

export const deleteTask = asyncHandler(async (req, res) => {
  if (req.user.role === ROLES.EMPLOYEE) {
    throw new ApiError(403, 'Employees cannot delete tasks.');
  }
  const task = await Task.findById(req.params.id);
  if (!task) throw new ApiError(404, 'Task not found.');
  await verifyStoreAccess(req.user, task.storeId);
  await task.deleteOne();
  return sendSuccess(res, null, 'Task deleted.');
});
