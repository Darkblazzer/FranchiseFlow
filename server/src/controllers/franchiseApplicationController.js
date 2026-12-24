import { FranchiseApplication, Franchise, Store, User, USER_STATUS } from '../models/index.js';
import { ApiError } from '../utils/apiError.js';
import { sendSuccess, sendPaginated, getPagination } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { generateCode } from '../utils/helpers.js';
import { withTransaction, sessionOpt } from '../utils/transaction.js';
import { createNotification } from '../services/notificationService.js';
import { logAudit } from '../services/auditService.js';

export const listApplications = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.search) {
    const rx = new RegExp(req.query.search.trim(), 'i');
    filter.$or = [{ businessName: rx }, { ownerName: rx }, { email: rx }, { applicationNumber: rx }, { city: rx }];
  }

  const [items, total] = await Promise.all([
    FranchiseApplication.find(filter)
      .populate('reviewedBy', 'name email')
      .populate('approvedFranchiseId', 'franchiseCode businessName')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    FranchiseApplication.countDocuments(filter),
  ]);

  return sendPaginated(res, items, { page, limit, total });
});

export const getApplication = asyncHandler(async (req, res) => {
  const app = await FranchiseApplication.findById(req.params.id)
    .populate('reviewedBy', 'name email')
    .populate('approvedFranchiseId', 'franchiseCode businessName royaltyRate status');
  if (!app) throw new ApiError(404, 'Application not found.');
  return sendSuccess(res, app);
});

export const reviewApplication = asyncHandler(async (req, res) => {
  const { decision, rejectionReason, royaltyRate = 8, initialStoreName } = req.body;

  const result = await withTransaction(async (session) => {
    const application = await FranchiseApplication.findById(req.params.id, null, sessionOpt(session));
    if (!application) throw new ApiError(404, 'Franchise application not found.');
    if (application.status !== 'PENDING') {
      throw new ApiError(400, `Application has already been ${application.status.toLowerCase()}.`);
    }

    if (decision === 'REJECT') {
      if (!rejectionReason || rejectionReason.trim().length < 3) {
        throw new ApiError(400, 'Please provide a rejection reason.');
      }
      application.status = 'REJECTED';
      application.rejectionReason = rejectionReason.trim();
      application.reviewedBy = req.user._id;
      application.reviewedAt = new Date();
      await application.save(sessionOpt(session));

      await User.findByIdAndUpdate(
        application.applicantUserId,
        { status: USER_STATUS.REJECTED },
        sessionOpt(session)
      );

      return { application, franchise: null, store: null };
    }

    // APPROVE
    const [franchise] = await Franchise.create(
      [
        {
          franchiseCode: generateCode('FR', false),
          businessName: application.businessName,
          ownerUserId: application.applicantUserId,
          contactEmail: application.email,
          contactPhone: application.phone,
          city: application.city,
          state: application.state,
          address: application.proposedAddress,
          royaltyRate,
          status: 'ACTIVE',
          agreementStartDate: new Date(),
        },
      ],
      sessionOpt(session)
    );

    const [store] = await Store.create(
      [
        {
          storeCode: generateCode('ST', false),
          name: initialStoreName?.trim() || `${application.businessName} — ${application.city} Flagship`,
          franchiseeId: franchise._id,
          address: application.proposedAddress,
          city: application.city,
          state: application.state,
          phone: application.phone,
          email: application.email,
          status: 'ACTIVE',
          approvedBy: req.user._id,
          approvedAt: new Date(),
          requestedBy: application.applicantUserId,
        },
      ],
      sessionOpt(session)
    );

    await User.findByIdAndUpdate(
      application.applicantUserId,
      { status: USER_STATUS.ACTIVE, franchiseeId: franchise._id },
      sessionOpt(session)
    );

    application.status = 'APPROVED';
    application.reviewedBy = req.user._id;
    application.reviewedAt = new Date();
    application.approvedFranchiseId = franchise._id;
    await application.save(sessionOpt(session));

    return { application, franchise, store };
  });

  await createNotification({
    recipientUserId: result.application.applicantUserId,
    franchiseeId: result.franchise?._id || null,
    type: 'FRANCHISE_DECISION',
    title: `Franchise Application ${result.application.status}`,
    message:
      result.application.status === 'APPROVED'
        ? `Congratulations! ${result.application.businessName} has been approved with ${royaltyRate}% royalty.`
        : `Your application was rejected: ${result.application.rejectionReason}`,
    link: '/franchisee',
  });

  await logAudit({
    actor: req.user,
    action: `FRANCHISE_APPLICATION_${result.application.status}`,
    resourceType: 'FranchiseApplication',
    resourceId: result.application._id,
    franchiseeId: result.franchise?._id || null,
    summary: `${decision} application ${result.application.applicationNumber} (${result.application.businessName})`,
    ipAddress: req.ip,
  });

  return sendSuccess(res, result, `Application ${result.application.status.toLowerCase()} successfully.`);
});
