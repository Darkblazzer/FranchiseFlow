import { Employee, User, Task, Attendance, ROLES, USER_STATUS } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { sendSuccess, sendCreated, sendPaginated, getPagination } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyStoreAccess, buildTenantFilter } from '../middleware/auth.js';
import { generateCode } from '../utils/helpers.js';
import { withTransaction, sessionOpt } from '../utils/transaction.js';
import { logAudit } from '../services/auditService.js';

export const listEmployees = asyncHandler(async (req, res) => {
  if (req.user.role === ROLES.EMPLOYEE) {
    // Employees may only view their own profile
    const own = await Employee.findOne({ userId: req.user._id, isArchived: false }).populate(
      'storeId',
      'name storeCode city'
    );
    return sendPaginated(res, own ? [own] : [], { page: 1, limit: 1, total: own ? 1 : 0 });
  }

  const { page, limit, skip } = getPagination(req.query, 50);
  if (req.query.storeId) await verifyStoreAccess(req.user, req.query.storeId);

  const filter = {
    isArchived: false,
    ...buildTenantFilter(req.user, {
      franchiseeId: req.query.franchiseeId,
      storeId: req.query.storeId,
    }),
  };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.search) {
    const rx = new RegExp(req.query.search.trim(), 'i');
    filter.$or = [{ name: rx }, { email: rx }, { employeeCode: rx }, { designation: rx }];
  }

  const [employees, total] = await Promise.all([
    Employee.find(filter)
      .populate('storeId', 'name storeCode city')
      .populate('franchiseeId', 'businessName franchiseCode')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Employee.countDocuments(filter),
  ]);

  const ids = employees.map((e) => e._id);
  const [taskStats, attStats] = await Promise.all([
    Task.aggregate([
      { $match: { assignedTo: { $in: ids } } },
      {
        $group: {
          _id: '$assignedTo',
          total: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'COMPLETED'] }, 1, 0] } },
          pending: { $sum: { $cond: [{ $in: ['$status', ['PENDING', 'IN_PROGRESS', 'OVERDUE']] }, 1, 0] } },
        },
      },
    ]),
    Attendance.aggregate([
      { $match: { employeeId: { $in: ids }, status: { $in: ['PRESENT', 'LATE'] } } },
      { $group: { _id: '$employeeId', presentDays: { $sum: 1 } } },
    ]),
  ]);

  const taskMap = new Map(taskStats.map((t) => [String(t._id), t]));
  const attMap = new Map(attStats.map((a) => [String(a._id), a.presentDays]));

  const enriched = employees.map((e) => {
    const t = taskMap.get(String(e._id));
    return {
      ...e.toObject(),
      taskTotal: t?.total || 0,
      taskCompleted: t?.completed || 0,
      taskPending: t?.pending || 0,
      presentDays: attMap.get(String(e._id)) || 0,
    };
  });

  return sendPaginated(res, enriched, { page, limit, total });
});

export const getEmployee = asyncHandler(async (req, res) => {
  const employee = await Employee.findById(req.params.id)
    .populate('storeId', 'name storeCode city')
    .populate('franchiseeId', 'businessName franchiseCode');
  if (!employee || employee.isArchived) throw new ApiError(404, 'Employee not found.');

  if (req.user.role === ROLES.EMPLOYEE) {
    if (String(employee.userId) !== String(req.user._id)) {
      throw new ApiError(403, 'Access denied: you can only view your own employee record.');
    }
  } else {
    await verifyStoreAccess(req.user, employee.storeId._id);
  }

  const [tasks, attendance] = await Promise.all([
    Task.find({ assignedTo: employee._id }).sort({ dueDate: 1 }).limit(15),
    Attendance.find({ employeeId: employee._id }).sort({ date: -1 }).limit(30),
  ]);

  return sendSuccess(res, { employee, tasks, attendance });
});

export const createEmployee = asyncHandler(async (req, res) => {
  if (req.user.role === ROLES.EMPLOYEE) {
    throw new ApiError(403, 'Employees cannot create employee accounts.');
  }

  const store = await verifyStoreAccess(req.user, req.body.storeId);
  const existing = await User.findOne({ email: req.body.email.toLowerCase() });
  if (existing) throw new ApiError(409, 'A user with this email already exists.');

  const passwordHash = await User.hashPassword(req.body.password);

  const result = await withTransaction(async (session) => {
    const [user] = await User.create(
      [
        {
          name: req.body.name,
          email: req.body.email.toLowerCase(),
          passwordHash,
          role: ROLES.EMPLOYEE,
          phone: req.body.phone || '',
          status: USER_STATUS.ACTIVE,
          franchiseeId: store.franchiseeId,
          assignedStoreId: store._id,
        },
      ],
      sessionOpt(session)
    );

    const [employee] = await Employee.create(
      [
        {
          employeeCode: generateCode('EMP', false),
          userId: user._id,
          franchiseeId: store.franchiseeId,
          storeId: store._id,
          name: req.body.name,
          email: req.body.email.toLowerCase(),
          phone: req.body.phone || '',
          designation: req.body.designation || 'Store Associate',
          department: req.body.department || 'Operations',
          salary: req.body.salary || 0,
          joiningDate: req.body.joiningDate ? new Date(req.body.joiningDate) : new Date(),
          address: req.body.address || '',
          emergencyContact: req.body.emergencyContact || '',
          status: 'ACTIVE',
        },
      ],
      sessionOpt(session)
    );

    return employee;
  });

  await logAudit({
    actor: req.user,
    action: 'EMPLOYEE_CREATED',
    resourceType: 'Employee',
    resourceId: result._id,
    franchiseeId: store.franchiseeId,
    storeId: store._id,
    summary: `Created employee ${result.name} (${result.employeeCode}) for ${store.storeCode}`,
    ipAddress: req.ip,
  });

  return sendCreated(res, result, 'Employee account created successfully.');
});

export const updateEmployee = asyncHandler(async (req, res) => {
  if (req.user.role === ROLES.EMPLOYEE) {
    throw new ApiError(403, 'Employees cannot modify employee profiles.');
  }
  const employee = await Employee.findById(req.params.id);
  if (!employee || employee.isArchived) throw new ApiError(404, 'Employee not found.');
  await verifyStoreAccess(req.user, employee.storeId);

  if (req.body.storeId && String(req.body.storeId) !== String(employee.storeId)) {
    const newStore = await verifyStoreAccess(req.user, req.body.storeId);
    employee.storeId = newStore._id;
    await User.findByIdAndUpdate(employee.userId, { assignedStoreId: newStore._id });
  }

  const allowed = ['name', 'phone', 'designation', 'department', 'salary', 'address', 'emergencyContact', 'status'];
  for (const key of allowed) {
    if (req.body[key] !== undefined) employee[key] = req.body[key];
  }
  await employee.save();

  const userUpdate = {};
  if (req.body.name) userUpdate.name = req.body.name;
  if (req.body.phone !== undefined) userUpdate.phone = req.body.phone;
  if (req.body.status) {
    userUpdate.status = req.body.status === 'ACTIVE' ? USER_STATUS.ACTIVE : USER_STATUS.INACTIVE;
    if (req.body.status !== 'ACTIVE') userUpdate.$inc = { tokenVersion: 1 };
  }
  if (Object.keys(userUpdate).length) {
    await User.findByIdAndUpdate(employee.userId, userUpdate);
  }

  await logAudit({
    actor: req.user,
    action: 'EMPLOYEE_UPDATED',
    resourceType: 'Employee',
    resourceId: employee._id,
    franchiseeId: employee.franchiseeId,
    storeId: employee.storeId,
    summary: `Updated employee ${employee.employeeCode}`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, employee, 'Employee updated successfully.');
});
