import { Message, User, ROLES } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { sendSuccess, sendCreated } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { notifyUsers, notifyBrandOwners, createNotification } from '../services/notificationService.js';

export const listMessages = asyncHandler(async (req, res) => {
  const user = req.user;
  let filter = {};

  if (user.role === ROLES.BRAND_OWNER) {
    filter = {};
  } else if (user.role === ROLES.FRANCHISEE_OWNER) {
    filter = {
      $or: [
        { senderId: user._id },
        { recipientUserId: user._id },
        { scope: 'ALL_FRANCHISEES' },
        { franchiseeId: user.franchiseeId },
      ],
    };
  } else {
    filter = {
      $or: [
        { senderId: user._id },
        { recipientUserId: user._id },
        { scope: 'ALL_FRANCHISEES' },
        { scope: 'STORE', storeId: user.assignedStoreId },
      ],
    };
  }

  if (req.query.kind) {
    filter = { $and: [filter, { kind: req.query.kind }] };
  }

  const messages = await Message.find(filter)
    .populate('senderId', 'name email role')
    .populate('recipientUserId', 'name email role')
    .populate('franchiseeId', 'businessName')
    .populate('storeId', 'name storeCode')
    .sort({ createdAt: -1 })
    .limit(100);

  return sendSuccess(res, messages);
});

export const createMessage = asyncHandler(async (req, res) => {
  const { kind, scope, recipientUserId, franchiseeId, storeId, subject, body, priority } = req.body;
  const user = req.user;

  if (kind === 'ANNOUNCEMENT' && scope === 'ALL_FRANCHISEES' && user.role !== ROLES.BRAND_OWNER) {
    throw new ApiError(403, 'Only brand owners can broadcast global announcements.');
  }

  const doc = await Message.create({
    kind,
    scope,
    senderId: user._id,
    senderRole: user.role,
    recipientUserId: recipientUserId || null,
    franchiseeId:
      user.role === ROLES.BRAND_OWNER ? franchiseeId || null : user.franchiseeId || null,
    storeId: user.role === ROLES.EMPLOYEE ? user.assignedStoreId : storeId || null,
    subject: subject || '',
    body,
    priority: priority || 'NORMAL',
    status: kind === 'SUPPORT' ? 'OPEN' : 'SENT',
  });

  // Dispatch in-app notifications
  if (kind === 'ANNOUNCEMENT' && scope === 'ALL_FRANCHISEES') {
    const owners = await User.find({ role: ROLES.FRANCHISEE_OWNER, status: 'ACTIVE' }).select('_id');
    await notifyUsers(
      owners.map((o) => o._id),
      {
        type: 'ANNOUNCEMENT',
        title: subject || 'New Brand Announcement',
        message: body.slice(0, 140),
        link: '/franchisee/messages',
      }
    );
  } else if (kind === 'SUPPORT') {
    await notifyBrandOwners({
      franchiseeId: user.franchiseeId,
      type: 'MESSAGE',
      title: `Support Request: ${subject || 'New Ticket'}`,
      message: `${user.name}: ${body.slice(0, 120)}`,
      link: '/brand/messages',
    });
  } else if (recipientUserId) {
    await createNotification({
      recipientUserId,
      type: 'MESSAGE',
      title: subject || `New Message from ${user.name}`,
      message: body.slice(0, 140),
      link: '/messages',
    });
  } else if (user.role === ROLES.EMPLOYEE) {
    const owners = await User.find({
      role: ROLES.FRANCHISEE_OWNER,
      franchiseeId: user.franchiseeId,
      status: 'ACTIVE',
    }).select('_id');
    await notifyUsers(
      owners.map((o) => o._id),
      {
        franchiseeId: user.franchiseeId,
        storeId: user.assignedStoreId,
        type: 'MESSAGE',
        title: `Message from ${user.name}`,
        message: body.slice(0, 140),
        link: '/franchisee/messages',
      }
    );
  }

  const populated = await doc.populate('senderId', 'name email role');
  return sendCreated(res, populated, 'Message sent.');
});

export const resolveSupportTicket = asyncHandler(async (req, res) => {
  if (req.user.role !== ROLES.BRAND_OWNER) throw new ApiError(403, 'Access denied.');
  const msg = await Message.findByIdAndUpdate(
    req.params.id,
    { $set: { status: 'RESOLVED' } },
    { new: true }
  );
  if (!msg) throw new ApiError(404, 'Message not found.');
  return sendSuccess(res, msg, 'Support request marked resolved.');
});
