import { Notification, User, ROLES } from '../models/index.js';
import { emitToUser } from './socketService.js';

export const createNotification = async ({
  recipientUserId,
  franchiseeId = null,
  storeId = null,
  type = 'SYSTEM',
  title,
  message,
  link = '',
  metadata = {},
}) => {
  if (!recipientUserId) return null;
  const doc = await Notification.create({
    recipientUserId,
    franchiseeId,
    storeId,
    type,
    title,
    message,
    link,
    metadata,
  });

  emitToUser(recipientUserId, 'notification', doc);
  return doc;
};

export const notifyUsers = async (userIds, payload) => {
  const uniqueIds = [...new Set(userIds.filter(Boolean).map(String))];
  if (!uniqueIds.length) return [];
  const results = [];
  for (const recipientUserId of uniqueIds) {
    const doc = await createNotification({ ...payload, recipientUserId });
    if (doc) results.push(doc);
  }
  return results;
};

export const notifyBrandOwners = async (payload) => {
  const owners = await User.find({ role: ROLES.BRAND_OWNER, status: 'ACTIVE' }).select('_id');
  return notifyUsers(
    owners.map((o) => o._id),
    payload
  );
};
