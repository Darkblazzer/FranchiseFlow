import { z } from 'zod';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID format');

export const loginSchema = z.object({
  email: z.string().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional(),
});

export const registerFranchiseSchema = z.object({
  ownerName: z.string().min(2, 'Full name is required').max(120),
  email: z.string().email('Valid email is required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  phone: z.string().min(8, 'Valid phone number is required').max(20),
  businessName: z.string().min(2, 'Business name is required').max(160),
  city: z.string().min(2, 'City is required'),
  state: z.string().min(2, 'State is required'),
  proposedAddress: z.string().min(5, 'Proposed address is required'),
  investmentBudget: z.coerce.number().min(0).optional().default(0),
  experienceSummary: z.string().max(2000).optional().default(''),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email('Valid email is required'),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, 'Reset token is required'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters'),
});

export const reviewApplicationSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']),
  rejectionReason: z.string().max(1000).optional().default(''),
  royaltyRate: z.coerce.number().min(0).max(50).optional().default(8),
  initialStoreName: z.string().max(160).optional(),
});

export const updateFranchiseSchema = z.object({
  businessName: z.string().min(2).max(160).optional(),
  contactEmail: z.string().email().optional(),
  contactPhone: z.string().min(7).max(20).optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  address: z.string().optional(),
  gstNumber: z.string().optional(),
  royaltyRate: z.coerce.number().min(0).max(50).optional(),
  status: z.enum(['ACTIVE', 'SUSPENDED', 'INACTIVE']).optional(),
  notes: z.string().optional(),
});

export const createStoreSchema = z.object({
  name: z.string().min(2, 'Store name is required').max(160),
  franchiseeId: objectId.optional(),
  address: z.string().min(5, 'Address is required'),
  city: z.string().min(2, 'City is required'),
  state: z.string().min(2, 'State is required'),
  pincode: z.string().max(12).optional().default(''),
  phone: z.string().max(20).optional().default(''),
  email: z.string().email().or(z.literal('')).optional().default(''),
  gstNumber: z.string().max(25).optional().default(''),
  operatingHours: z.string().optional().default('09:00 AM - 09:00 PM'),
});

export const updateStoreStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED', 'REJECTED']),
  rejectionReason: z.string().max(500).optional().default(''),
});

export const categorySchema = z.object({
  name: z.string().min(2, 'Category name is required').max(100),
  description: z.string().max(500).optional().default(''),
  isActive: z.boolean().optional().default(true),
});

export const productSchema = z.object({
  sku: z.string().min(2, 'SKU is required').max(40),
  name: z.string().min(2, 'Product name is required').max(180),
  categoryId: objectId,
  description: z.string().max(1500).optional().default(''),
  price: z.coerce.number().min(0.01, 'Price must be positive'),
  wholesalePrice: z.coerce.number().min(0).optional(),
  gstRate: z.coerce.number().min(0).max(28).default(18),
  hsnCode: z.string().max(20).optional().default(''),
  unit: z.string().max(20).optional().default('pcs'),
  lowStockThreshold: z.coerce.number().int().min(0).optional().default(10),
  isAvailable: z.preprocess((v) => (v === 'true' ? true : v === 'false' ? false : v), z.boolean().optional().default(true)),
  initialStock: z.coerce.number().int().min(0).optional(),
});

export const warehouseAdjustSchema = z.object({
  productId: objectId,
  deltaQty: z.coerce.number().int().refine((v) => v !== 0, 'Adjustment quantity cannot be zero'),
  type: z.enum(['RECEIVED', 'ADJUSTED', 'DAMAGED']).optional().default('ADJUSTED'),
  note: z.string().max(500).optional().default(''),
});

export const createOrderSchema = z.object({
  storeId: objectId,
  notes: z.string().max(1000).optional().default(''),
  items: z
    .array(
      z.object({
        productId: objectId,
        requestedQty: z.coerce.number().int().min(1, 'Quantity must be at least 1'),
      })
    )
    .min(1, 'Order must contain at least one product'),
});

export const approveOrderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: objectId,
        approvedQty: z.coerce.number().int().min(0),
      })
    )
    .min(1),
  note: z.string().max(500).optional().default(''),
});

export const rejectOrderSchema = z.object({
  rejectionReason: z.string().min(3, 'Rejection reason is required').max(1000),
});

export const dispatchOrderSchema = z.object({
  carrier: z.string().max(120).optional().default(''),
  trackingNumber: z.string().max(120).optional().default(''),
  notes: z.string().max(500).optional().default(''),
  items: z
    .array(
      z.object({
        productId: objectId,
        dispatchQty: z.coerce.number().int().min(0),
      })
    )
    .min(1),
});

export const receiveOrderSchema = z.object({
  notes: z.string().max(500).optional().default(''),
  items: z
    .array(
      z.object({
        productId: objectId,
        acceptedQty: z.coerce.number().int().min(0),
        rejectedQty: z.coerce.number().int().min(0).default(0),
      })
    )
    .min(1),
});

export const createSaleSchema = z.object({
  storeId: objectId,
  customerName: z.string().max(120).optional().default('Walk-in Customer'),
  customerPhone: z.string().max(20).optional().default(''),
  discountPercent: z.coerce.number().min(0).max(50).optional().default(0),
  paymentMethod: z.enum(['CASH', 'UPI', 'CARD', 'OTHER']),
  paymentReference: z.string().max(120).optional().default(''),
  notes: z.string().max(500).optional().default(''),
  items: z
    .array(
      z.object({
        productId: objectId,
        quantity: z.coerce.number().int().min(1),
      })
    )
    .min(1, 'Cart cannot be empty'),
});

export const refundSaleSchema = z.object({
  reason: z.string().min(3, 'Refund reason is required').max(500),
  restock: z.boolean().optional().default(true),
  items: z
    .array(
      z.object({
        productId: objectId,
        quantity: z.coerce.number().int().min(1),
      })
    )
    .min(1, 'Select at least one item to refund'),
});

export const recordSettlementSchema = z.object({
  franchiseeId: objectId,
  period: z.string().regex(/^\d{4}-\d{2}$/, 'Period must be YYYY-MM'),
  amountPaid: z.coerce.number().min(0.01, 'Payment amount must be positive'),
  paymentMethod: z.enum(['BANK_TRANSFER', 'UPI', 'CHEQUE', 'CASH', 'OTHER']).default('BANK_TRANSFER'),
  referenceNumber: z.string().max(120).optional().default(''),
  paymentDate: z.string().optional(),
  notes: z.string().max(500).optional().default(''),
});

export const createEmployeeSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(8),
  phone: z.string().max(20).optional().default(''),
  storeId: objectId,
  designation: z.string().max(100).optional().default('Store Associate'),
  department: z.string().max(100).optional().default('Operations'),
  salary: z.coerce.number().min(0).optional().default(0),
  joiningDate: z.string().optional(),
  address: z.string().max(300).optional().default(''),
  emergencyContact: z.string().max(60).optional().default(''),
});

export const updateEmployeeSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  phone: z.string().max(20).optional(),
  storeId: objectId.optional(),
  designation: z.string().max(100).optional(),
  department: z.string().max(100).optional(),
  salary: z.coerce.number().min(0).optional(),
  address: z.string().max(300).optional(),
  emergencyContact: z.string().max(60).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'TERMINATED']).optional(),
});

export const createTaskSchema = z.object({
  storeId: objectId,
  assignedTo: objectId,
  title: z.string().min(2).max(180),
  description: z.string().max(2000).optional().default(''),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).default('MEDIUM'),
  startDate: z.string().optional(),
  dueDate: z.string().min(1, 'Due date is required'),
});

export const updateTaskStatusSchema = z.object({
  status: z.enum(['PENDING', 'IN_PROGRESS', 'COMPLETED', 'OVERDUE']),
  completionRemarks: z.string().max(1000).optional().default(''),
});

export const createLeaveSchema = z.object({
  leaveType: z.enum(['CASUAL', 'SICK', 'ANNUAL', 'UNPAID', 'EMERGENCY']).default('CASUAL'),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().min(1, 'End date is required'),
  reason: z.string().min(5, 'Please provide a reason').max(1000),
});

export const reviewLeaveSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  reviewNotes: z.string().max(500).optional().default(''),
});

export const shiftSchema = z.object({
  storeId: objectId,
  name: z.string().min(2).max(100),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format'),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format'),
  days: z.array(z.enum(['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'])).min(1),
  assignedEmployees: z.array(objectId).optional().default([]),
  isActive: z.boolean().optional().default(true),
});

export const createMessageSchema = z.object({
  kind: z.enum(['ANNOUNCEMENT', 'DIRECT', 'SUPPORT']).default('DIRECT'),
  scope: z.enum(['ALL_FRANCHISEES', 'FRANCHISE', 'STORE', 'USER']).default('USER'),
  recipientUserId: objectId.optional(),
  franchiseeId: objectId.optional(),
  storeId: objectId.optional(),
  subject: z.string().max(200).optional().default(''),
  body: z.string().min(1, 'Message body is required').max(4000),
  priority: z.enum(['NORMAL', 'IMPORTANT', 'URGENT']).optional().default('NORMAL'),
});

export const storeInventoryDamageSchema = z.object({
  storeId: objectId,
  productId: objectId,
  quantity: z.coerce.number().int().min(1),
  note: z.string().max(500).optional().default(''),
});
