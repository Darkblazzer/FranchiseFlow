import { AuditLog } from '../models/index.js';

export const logAudit = async ({
  actor = null,
  action,
  resourceType,
  resourceId = '',
  franchiseeId = null,
  storeId = null,
  summary = '',
  metadata = {},
  ipAddress = '',
}) => {
  try {
    await AuditLog.create({
      actorId: actor?._id || null,
      actorEmail: actor?.email || '',
      actorRole: actor?.role || 'SYSTEM',
      action,
      resourceType,
      resourceId: resourceId ? String(resourceId) : '',
      franchiseeId: franchiseeId || actor?.franchiseeId || null,
      storeId: storeId || actor?.assignedStoreId || null,
      summary,
      metadata,
      ipAddress,
    });
  } catch (err) {
    // Audit logging must not crash business transactions
    console.error('[AUDIT_LOG_ERROR]', err.message);
  }
};
