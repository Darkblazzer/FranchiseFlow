import { Notification } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listNotifications = asyncHandler(async (req, res) => {
  const filter = { recipientUserId: req.user._id };
  if (req.query.unreadOnly === 'true') filter.isRead = false;

  const [items, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).limit(50),
    Notification.countDocuments({ recipientUserId: req.user._id, isRead: false }),
  ]);

  return sendSuccess(res, { items, unreadCount });
});

export const markRead = asyncHandler(async (req, res) => {
  const doc = await Notification.findOneAndUpdate(
    { _id: req.params.id, recipientUserId: req.user._id },
    { $set: { isRead: true, readAt: new Date() } },
    { new: true }
  );
  if (!doc) throw new ApiError(404, 'Notification not found.');
  return sendSuccess(res, doc);
});

export const markAllRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { recipientUserId: req.user._id, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );
  return sendSuccess(res, null, 'All notifications marked as read.');
});
