import { AuditLog } from '../models/index.js';
import { sendPaginated, getPagination } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listAuditLogs = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 40);
  const filter = {};
  if (req.query.action) filter.action = new RegExp(req.query.action.trim(), 'i');
  if (req.query.resourceType) filter.resourceType = req.query.resourceType;
  if (req.query.actorEmail) filter.actorEmail = new RegExp(req.query.actorEmail.trim(), 'i');

  const [logs, total] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    AuditLog.countDocuments(filter),
  ]);

  return sendPaginated(res, logs, { page, limit, total });
});
