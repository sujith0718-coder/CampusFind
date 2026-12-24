const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const fs = require('fs');
const verifyAdminToken = require('../middleware/verifyAdminToken');
const { createRateLimiter } = require('../middleware/rateLimit');
const LostReport = require('../models/LostReport');
const FoundQuery = require('../models/FoundQuery');
const AuditLog = require('../models/AuditLog');
const { uploadDir } = require('../middleware/upload');
const {
  OPEN_LOST_STATUSES,
  OPEN_FOUND_STATUSES,
  LOST_REPORT_STATUSES,
  FOUND_QUERY_STATUSES,
  PATCHABLE_LOST_STATUSES,
  PATCHABLE_FOUND_STATUSES,
  FIELD_LIMITS,
} = require('../utils/constants');
const {
  safeStringEqual,
  verifyAdminPassword,
  isSafeFilename,
  resolveSafeUploadPath,
  mimeTypeFromFilename,
  escapeRegex,
  createAuditDigest,
  supportsTransactions,
  safeUnlinkMedia,
} = require('../utils/security');

const router = express.Router();

// Rate limiter for login (10 attempts per 15 min per IP)
const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many sign-in attempts. Please wait 15 minutes before trying again.',
});

// Rate limiter for authenticated admin operations (240 req/min per IP)
const adminApiLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 240,
  message: 'Request rate limit exceeded. Please slow down and try again.',
});

/**
 * Helper to build filter queries for lost reports or found queries.
 */
function buildListFilter(query, kind) {
  const isLost = kind === 'lost';
  const filter = {};
  const openStatuses = isLost ? OPEN_LOST_STATUSES : OPEN_FOUND_STATUSES;
  const allStatuses = isLost ? LOST_REPORT_STATUSES : FOUND_QUERY_STATUSES;
  const categoryField = isLost ? 'itemCategory' : 'category';
  const locationField = isLost ? 'approxLostLocation' : 'location';

  // Status filter: default returns all open (unresolved & non-rejected) operational records
  if (typeof query.status === 'string' && query.status.trim()) {
    const requested = query.status.trim();
    if (requested === 'all_open') {
      filter.status = { $in: openStatuses };
    } else if (allStatuses.includes(requested)) {
      filter.status = requested;
    } else {
      filter.status = { $in: openStatuses };
    }
  } else {
    filter.status = { $in: openStatuses };
  }

  // Category filter
  if (typeof query.category === 'string' && query.category.trim()) {
    filter[categoryField] = query.category.trim();
  }

  // Location substring filter
  if (typeof query.location === 'string' && query.location.trim()) {
    filter[locationField] = { $regex: escapeRegex(query.location.trim()), $options: 'i' };
  }

  // Date range filter on createdAt
  const dateFilter = {};
  if (typeof query.fromDate === 'string' && query.fromDate.trim()) {
    const from = new Date(query.fromDate.trim());
    if (!Number.isNaN(from.getTime())) {
      dateFilter.$gte = from;
    }
  }
  if (typeof query.toDate === 'string' && query.toDate.trim()) {
    const to = new Date(query.toDate.trim());
    if (!Number.isNaN(to.getTime())) {
      // Include the entire end day when YYYY-MM-DD is provided
      if (/^\d{4}-\d{2}-\d{2}$/.test(query.toDate.trim())) {
        to.setUTCHours(23, 59, 59, 999);
      }
      dateFilter.$lte = to;
    }
  }
  if (Object.keys(dateFilter).length > 0) {
    filter.createdAt = dateFilter;
  }

  // Search filter (authorized admin-only fields + referenceNumber)
  if (typeof query.search === 'string' && query.search.trim()) {
    const term = escapeRegex(query.search.trim().slice(0, 100));
    const regex = { $regex: term, $options: 'i' };
    if (isLost) {
      filter.$or = [
        { referenceNumber: regex },
        { itemName: regex },
        { itemCharacteristics: regex },
        { approxLostLocation: regex },
        { studentName: regex },
        { studentRollNumber: regex },
        { studentEmail: regex },
      ];
    } else {
      filter.$or = [
        { referenceNumber: regex },
        { itemName: regex },
        { characteristics: regex },
        { location: regex },
        { name: regex },
        { rollNumber: regex },
        { email: regex },
      ];
    }
  }

  return filter;
}

/**
 * Helper to resolve sort option safely.
 */
function buildSortOption(sortParam) {
  switch (sortParam) {
    case 'oldest':
      return { createdAt: 1 };
    case 'name_asc':
      return { itemName: 1, createdAt: -1 };
    case 'name_desc':
      return { itemName: -1, createdAt: -1 };
    case 'updated':
      return { updatedAt: -1 };
    case 'newest':
    default:
      return { createdAt: -1 };
  }
}

/**
 * Helper to parse pagination params safely.
 */
function parsePagination(query) {
  const hasPagination = query.page !== undefined || query.limit !== undefined;
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const maxLimit = hasPagination ? 100 : 500;
  const limit = hasPagination ? Math.min(maxLimit, Math.max(1, parseInt(query.limit, 10) || 20)) : 500;
  return { hasPagination, page, limit, skip: (page - 1) * limit };
}

/**
 * POST /api/admin/login
 * Fail-closed: never falls back to hardcoded default credentials.
 * Supports ADMIN_PASSWORD_HASH (scrypt) or ADMIN_PASSWORD env var with constant-time comparison.
 */
router.post('/login', loginLimiter, (req, res) => {
  const { username, password } = req.body || {};

  const expectedUsername = process.env.ADMIN_USERNAME;
  const passwordHash = process.env.ADMIN_PASSWORD_HASH;
  const plainPassword = process.env.ADMIN_PASSWORD;
  const secret = process.env.JWT_SECRET;

  if (!expectedUsername || (!passwordHash && !plainPassword) || !secret) {
    console.error('Admin authentication environment variables are not fully configured.');
    return res.status(500).json({
      status: 'error',
      message: 'Authentication service is not configured.',
    });
  }

  if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
    return res.status(401).json({
      status: 'fail',
      message: 'Invalid credentials',
    });
  }

  const usernameValid = safeStringEqual(username.trim(), expectedUsername);
  const passwordCheck = verifyAdminPassword(password, { passwordHash, plainPassword });

  if (!passwordCheck.configured) {
    return res.status(500).json({
      status: 'error',
      message: 'Authentication service is not configured.',
    });
  }

  if (!usernameValid || !passwordCheck.valid) {
    return res.status(401).json({
      status: 'fail',
      message: 'Invalid credentials',
    });
  }

  const payload = {
    adminId: expectedUsername,
    role: 'admin',
  };

  const token = jwt.sign(payload, secret, { algorithm: 'HS256', expiresIn: '8h' });
  const decoded = jwt.decode(token);

  return res.status(200).json({
    status: 'success',
    token,
    admin: { adminId: expectedUsername, role: 'admin' },
    expiresAt: decoded?.exp ? new Date(decoded.exp * 1000).toISOString() : null,
  });
});

/**
 * GET /api/admin/session
 * Lightweight protected endpoint to validate an active admin token without dumping records.
 */
router.get('/session', adminApiLimiter, verifyAdminToken, (req, res) => {
  return res.status(200).json({
    status: 'success',
    admin: {
      adminId: req.admin.adminId,
      role: req.admin.role,
    },
    expiresAt: req.admin.exp ? new Date(req.admin.exp * 1000).toISOString() : null,
  });
});

/**
 * GET /api/admin/lost-reports
 * Protected by verifyAdminToken. Supports filtering, search, sorting, and pagination.
 */
router.get('/lost-reports', adminApiLimiter, verifyAdminToken, async (req, res) => {
  try {
    const filter = buildListFilter(req.query || {}, 'lost');
    const sort = buildSortOption(req.query?.sort);
    const { page, limit, skip } = parsePagination(req.query || {});

    const [total, reports] = await Promise.all([
      LostReport.countDocuments(filter),
      LostReport.find(filter).sort(sort).skip(skip).limit(limit),
    ]);

    return res.status(200).json({
      status: 'success',
      count: reports.length,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      data: reports,
    });
  } catch (err) {
    console.error('Error fetching lost reports:', err.message);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve lost reports',
    });
  }
});

/**
 * GET /api/admin/found-queries
 * Protected by verifyAdminToken. Supports filtering, search, sorting, and pagination.
 */
router.get('/found-queries', adminApiLimiter, verifyAdminToken, async (req, res) => {
  try {
    const filter = buildListFilter(req.query || {}, 'found');
    const sort = buildSortOption(req.query?.sort);
    const { page, limit, skip } = parsePagination(req.query || {});

    const [total, queries] = await Promise.all([
      FoundQuery.countDocuments(filter),
      FoundQuery.find(filter).sort(sort).skip(skip).limit(limit),
    ]);

    return res.status(200).json({
      status: 'success',
      count: queries.length,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      data: queries,
    });
  } catch (err) {
    console.error('Error fetching found queries:', err.message);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve found queries',
    });
  }
});

/**
 * GET /api/admin/media/:filename
 * Securely streams evidence photos exclusively to authenticated administrators.
 * Prevents path traversal and unreferenced file reads.
 */
router.get('/media/:filename', adminApiLimiter, verifyAdminToken, async (req, res) => {
  const { filename } = req.params;

  if (!isSafeFilename(filename)) {
    return res.status(400).json({
      status: 'fail',
      message: 'Invalid media identifier.',
    });
  }

  try {
    // Verify file is actively referenced by an operational record
    const [lostMatch, foundMatch] = await Promise.all([
      LostReport.exists({ itemImage: filename }),
      FoundQuery.exists({ $or: [{ itemImage: filename }, { locationImage: filename }] }),
    ]);

    if (!lostMatch && !foundMatch) {
      return res.status(404).json({
        status: 'fail',
        message: 'Requested evidence image was not found.',
      });
    }

    const filePath = resolveSafeUploadPath(uploadDir, filename);
    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(404).json({
        status: 'fail',
        message: 'Image file is unavailable in storage.',
      });
    }

    res.setHeader('Content-Type', mimeTypeFromFilename(filename));
    res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');

    const stream = fs.createReadStream(filePath);
    stream.on('error', (streamErr) => {
      console.error('Error streaming evidence image:', streamErr.message);
      if (!res.headersSent) {
        res.status(500).json({ status: 'error', message: 'Unable to load image.' });
      }
    });
    return stream.pipe(res);
  } catch (err) {
    console.error('Error retrieving media file:', err.message);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve evidence image.',
    });
  }
});

/**
 * PATCH /api/admin/lost-reports/:id
 * Updates case workflow status and/or confidential internal staff notes.
 */
router.patch('/lost-reports/:id', adminApiLimiter, verifyAdminToken, async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ status: 'fail', message: 'Invalid report identifier.' });
  }

  const { status, internalNotes } = req.body || {};
  const updates = { updatedBy: req.admin?.adminId || 'admin' };

  if (status !== undefined) {
    if (typeof status !== 'string' || !PATCHABLE_LOST_STATUSES.includes(status)) {
      return res.status(400).json({
        status: 'fail',
        message: 'Invalid status update. Use the Resolve workflow to mark a case as resolved.',
      });
    }
    updates.status = status;
  }

  if (internalNotes !== undefined) {
    if (typeof internalNotes !== 'string') {
      return res.status(400).json({ status: 'fail', message: 'Internal notes must be text.' });
    }
    if (internalNotes.length > FIELD_LIMITS.internalNotes) {
      return res.status(400).json({
        status: 'fail',
        message: `Internal notes must be ${FIELD_LIMITS.internalNotes} characters or fewer.`,
      });
    }
    updates.internalNotes = internalNotes.trim();
  }

  try {
    const updated = await LostReport.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true }
    );
    if (!updated) {
      return res.status(404).json({ status: 'fail', message: 'Lost report not found.' });
    }
    return res.status(200).json({
      status: 'success',
      message: 'Lost report updated.',
      data: updated,
    });
  } catch (err) {
    console.error('Error updating lost report:', err.message);
    return res.status(500).json({ status: 'error', message: 'Failed to update lost report.' });
  }
});

/**
 * PATCH /api/admin/found-queries/:id
 * Updates case workflow status and/or confidential internal staff notes.
 */
router.patch('/found-queries/:id', adminApiLimiter, verifyAdminToken, async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ status: 'fail', message: 'Invalid query identifier.' });
  }

  const { status, internalNotes } = req.body || {};
  const updates = { updatedBy: req.admin?.adminId || 'admin' };

  if (status !== undefined) {
    if (typeof status !== 'string' || !PATCHABLE_FOUND_STATUSES.includes(status)) {
      return res.status(400).json({
        status: 'fail',
        message: 'Invalid status update. Use the Resolve workflow to mark a case as resolved.',
      });
    }
    updates.status = status;
  }

  if (internalNotes !== undefined) {
    if (typeof internalNotes !== 'string') {
      return res.status(400).json({ status: 'fail', message: 'Internal notes must be text.' });
    }
    if (internalNotes.length > FIELD_LIMITS.internalNotes) {
      return res.status(400).json({
        status: 'fail',
        message: `Internal notes must be ${FIELD_LIMITS.internalNotes} characters or fewer.`,
      });
    }
    updates.internalNotes = internalNotes.trim();
  }

  try {
    const updated = await FoundQuery.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true }
    );
    if (!updated) {
      return res.status(404).json({ status: 'fail', message: 'Found query not found.' });
    }
    return res.status(200).json({
      status: 'success',
      message: 'Found query updated.',
      data: updated,
    });
  } catch (err) {
    console.error('Error updating found query:', err.message);
    return res.status(500).json({ status: 'error', message: 'Failed to update found query.' });
  }
});

/**
 * DELETE /api/admin/rejected/:kind/:id
 * Allows authorized staff to permanently purge a rejected case and its media,
 * leaving only a minimal anonymized audit entry.
 */
router.delete('/rejected/:kind/:id', adminApiLimiter, verifyAdminToken, async (req, res) => {
  const { kind, id } = req.params;
  if (!['lost', 'found'].includes(kind) || !mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ status: 'fail', message: 'Invalid case identifier or type.' });
  }

  const Model = kind === 'lost' ? LostReport : FoundQuery;
  try {
    const record = await Model.findOneAndDelete({ _id: id, status: 'rejected' });
    if (!record) {
      return res.status(404).json({
        status: 'fail',
        message: 'Only records marked as rejected can be purged individually.',
      });
    }

    const timeToResolveDays = record.createdAt
      ? Math.max(0, parseFloat(((Date.now() - new Date(record.createdAt).getTime()) / (1000 * 60 * 60 * 24)).toFixed(2)))
      : 0;

    await AuditLog.create({
      timestamp: new Date(),
      adminId: req.admin?.adminId || 'admin',
      eventType: 'rejected_purged',
      resolvedCategory: kind === 'lost' ? record.itemCategory : record.category,
      timeToResolveDays,
    });

    const files = [record.itemImage];
    if (kind === 'found' && record.locationImage) files.push(record.locationImage);
    const mediaCleanup = files.filter(Boolean).map((f) => safeUnlinkMedia(uploadDir, f));

    return res.status(200).json({
      status: 'success',
      message: 'Rejected record and associated media permanently purged.',
      mediaCleanup,
    });
  } catch (err) {
    console.error('Error purging rejected record:', err.message);
    return res.status(500).json({ status: 'error', message: 'Failed to purge rejected record.' });
  }
});

/**
 * GET /api/admin/metrics
 * Protected by verifyAdminToken.
 * Returns ONLY real database-backed aggregate metrics and anonymized recent activity.
 */
router.get('/metrics', adminApiLimiter, verifyAdminToken, async (req, res) => {
  try {
    const [
      totalResolutions,
      activeLostCount,
      pendingFoundCount,
      lostStatusCounts,
      foundStatusCounts,
      lostCategoryCounts,
      foundCategoryCounts,
      avgAgg,
      recentActivity,
    ] = await Promise.all([
      AuditLog.countDocuments({ $or: [{ eventType: 'resolved' }, { eventType: { $exists: false } }] }),
      LostReport.countDocuments({ status: { $in: OPEN_LOST_STATUSES } }),
      FoundQuery.countDocuments({ status: { $in: OPEN_FOUND_STATUSES } }),
      LostReport.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      FoundQuery.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      LostReport.aggregate([
        { $match: { status: { $in: OPEN_LOST_STATUSES } } },
        { $group: { _id: '$itemCategory', count: { $sum: 1 } } },
      ]),
      FoundQuery.aggregate([
        { $match: { status: { $in: OPEN_FOUND_STATUSES } } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
      ]),
      AuditLog.aggregate([
        {
          $match: {
            $or: [{ eventType: 'resolved' }, { eventType: { $exists: false } }],
            timeToResolveDays: { $type: 'number' },
          },
        },
        { $group: { _id: null, avgDays: { $avg: '$timeToResolveDays' } } },
      ]),
      AuditLog.find({})
        .sort({ timestamp: -1 })
        .limit(10)
        .select('timestamp adminId eventType resolvedCategory timeToResolveDays caseRefDigest -_id'),
    ]);

    const statusTotals = {};
    for (const row of lostStatusCounts.concat(foundStatusCounts)) {
      statusTotals[row._id] = (statusTotals[row._id] || 0) + row.count;
    }

    const categoryMap = {};
    for (const row of lostCategoryCounts) {
      if (!row._id) continue;
      if (!categoryMap[row._id]) categoryMap[row._id] = { category: row._id, lost: 0, found: 0 };
      categoryMap[row._id].lost += row.count;
    }
    for (const row of foundCategoryCounts) {
      if (!row._id) continue;
      if (!categoryMap[row._id]) categoryMap[row._id] = { category: row._id, lost: 0, found: 0 };
      categoryMap[row._id].found += row.count;
    }

    const avgTimeToResolveDays =
      avgAgg.length > 0 && typeof avgAgg[0].avgDays === 'number'
        ? parseFloat(avgAgg[0].avgDays.toFixed(1))
        : null;

    return res.status(200).json({
      status: 'success',
      totalResolutions,
      activeLostCount,
      pendingFoundCount,
      openCasesCount: activeLostCount + pendingFoundCount,
      underReviewCount: statusTotals.under_review || 0,
      potentialMatchCount: statusTotals.potential_match || 0,
      awaitingVerificationCount: statusTotals.awaiting_verification || 0,
      readyForHandoverCount: statusTotals.ready_for_handover || 0,
      rejectedCount: statusTotals.rejected || 0,
      avgTimeToResolveDays,
      categoryBreakdown: Object.values(categoryMap).sort((a, b) => b.lost + b.found - (a.lost + a.found)),
      recentActivity,
      transactionsSupported: supportsTransactions(mongoose),
    });
  } catch (err) {
    console.error('Error fetching admin metrics:', err.message);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve metrics',
    });
  }
});

/**
 * POST /api/admin/resolve
 * Protected by verifyAdminToken.
 * Preserves the flat & defensive nested payload fix.
 * Uses MongoDB transactions when supported (incl. Atlas 'ReplicaSetWithPrimary').
 * Falls back to status-conditioned atomic deletes with compensating rollback on standalone MongoDB.
 */
router.post('/resolve', adminApiLimiter, verifyAdminToken, async (req, res) => {
  let { lostReportId, foundQueryId, resolvedCategory } = req.body || {};

  // Preserved defensive fallback for inadvertently nested payloads
  if (lostReportId && typeof lostReportId === 'object') {
    foundQueryId = foundQueryId || lostReportId.foundQueryId;
    resolvedCategory = resolvedCategory || lostReportId.resolvedCategory;
    lostReportId = lostReportId.lostReportId;
  }

  // 1. Validate required fields
  if (
    !lostReportId ||
    !foundQueryId ||
    !resolvedCategory ||
    typeof lostReportId !== 'string' ||
    typeof foundQueryId !== 'string' ||
    typeof resolvedCategory !== 'string' ||
    !lostReportId.trim() ||
    !foundQueryId.trim() ||
    !resolvedCategory.trim()
  ) {
    return res.status(400).json({
      status: 'fail',
      message: 'Missing required resolution fields: lostReportId, foundQueryId, and resolvedCategory are all required.',
    });
  }

  lostReportId = lostReportId.trim();
  foundQueryId = foundQueryId.trim();
  resolvedCategory = resolvedCategory.trim();

  if (!mongoose.Types.ObjectId.isValid(lostReportId) || !mongoose.Types.ObjectId.isValid(foundQueryId)) {
    return res.status(400).json({
      status: 'fail',
      message: 'Invalid report or query identifier format.',
    });
  }

  // 2. Fetch records for eligibility checks and rollback snapshot
  let lostReport;
  let foundQuery;
  try {
    [lostReport, foundQuery] = await Promise.all([
      LostReport.findById(lostReportId).lean(),
      FoundQuery.findById(foundQueryId).lean(),
    ]);
  } catch (err) {
    console.error('Error finding operational records:', err.message);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to verify records for resolution.',
    });
  }

  if (!lostReport) {
    return res.status(404).json({
      status: 'fail',
      message: 'Lost report not found or has already been resolved and purged.',
    });
  }

  if (!foundQuery) {
    return res.status(404).json({
      status: 'fail',
      message: 'Found query not found or has already been resolved and purged.',
    });
  }

  if (!OPEN_LOST_STATUSES.includes(lostReport.status)) {
    return res.status(400).json({
      status: 'fail',
      message: 'Lost report is not eligible for resolution.',
    });
  }

  if (!OPEN_FOUND_STATUSES.includes(foundQuery.status)) {
    return res.status(400).json({
      status: 'fail',
      message: 'Found query is not eligible for resolution.',
    });
  }

  // 3. Compute anonymized audit metadata (zero PII)
  const earliestCreated = Math.min(
    lostReport.createdAt ? new Date(lostReport.createdAt).getTime() : Date.now(),
    foundQuery.createdAt ? new Date(foundQuery.createdAt).getTime() : Date.now()
  );
  const timeToResolveDays =
    earliestCreated && !Number.isNaN(earliestCreated)
      ? Math.max(0, parseFloat(((Date.now() - earliestCreated) / (1000 * 60 * 60 * 24)).toFixed(2)))
      : 0;

  const filesToPurge = [];
  if (lostReport.itemImage) filesToPurge.push(lostReport.itemImage);
  if (foundQuery.itemImage) filesToPurge.push(foundQuery.itemImage);
  if (foundQuery.locationImage) filesToPurge.push(foundQuery.locationImage);

  const adminId = req.admin?.adminId || 'admin';
  const caseRefDigest = createAuditDigest(lostReportId, foundQueryId);

  const useTransaction = supportsTransactions(mongoose);
  let session = null;
  let resolutionMode = useTransaction ? 'transaction' : 'compensating_rollback';

  try {
    if (useTransaction) {
      session = await mongoose.startSession();
      session.startTransaction();

      const deletedLost = await LostReport.findOneAndDelete(
        { _id: lostReportId, status: { $in: OPEN_LOST_STATUSES } },
        { session }
      );
      if (!deletedLost) {
        await session.abortTransaction();
        await session.endSession();
        return res.status(409).json({
          status: 'fail',
          message: 'Lost report was already resolved or modified by another action.',
        });
      }

      const deletedFound = await FoundQuery.findOneAndDelete(
        { _id: foundQueryId, status: { $in: OPEN_FOUND_STATUSES } },
        { session }
      );
      if (!deletedFound) {
        await session.abortTransaction();
        await session.endSession();
        return res.status(409).json({
          status: 'fail',
          message: 'Found query was already resolved or modified by another action.',
        });
      }

      const auditLog = new AuditLog({
        timestamp: new Date(),
        adminId,
        eventType: 'resolved',
        resolvedCategory,
        timeToResolveDays,
        caseRefDigest,
      });
      await auditLog.save({ session });

      await session.commitTransaction();
      await session.endSession();
      session = null;
    } else {
      // Standalone MongoDB fallback: atomic status-conditioned deletes + compensating rollback
      const deletedLost = await LostReport.findOneAndDelete({
        _id: lostReportId,
        status: { $in: OPEN_LOST_STATUSES },
      }).lean();

      if (!deletedLost) {
        return res.status(409).json({
          status: 'fail',
          message: 'Lost report was already resolved or modified by another action.',
        });
      }

      let deletedFound = null;
      try {
        deletedFound = await FoundQuery.findOneAndDelete({
          _id: foundQueryId,
          status: { $in: OPEN_FOUND_STATUSES },
        }).lean();
      } catch (foundDelErr) {
        await LostReport.collection.insertOne(deletedLost).catch((restoreErr) => {
          console.error('CRITICAL: Failed to restore LostReport during rollback:', restoreErr.message);
        });
        throw foundDelErr;
      }

      if (!deletedFound) {
        await LostReport.collection.insertOne(deletedLost).catch((restoreErr) => {
          console.error('CRITICAL: Failed to restore LostReport after conflict:', restoreErr.message);
        });
        return res.status(409).json({
          status: 'fail',
          message: 'Found query was already resolved or modified by another action.',
        });
      }

      try {
        const auditLog = new AuditLog({
          timestamp: new Date(),
          adminId,
          eventType: 'resolved',
          resolvedCategory,
          timeToResolveDays,
          caseRefDigest,
        });
        await auditLog.save();
      } catch (auditErr) {
        // Compensating rollback: restore both records if AuditLog fails
        await Promise.all([
          LostReport.collection.insertOne(deletedLost).catch((rErr) => {
            console.error('CRITICAL: Failed to restore LostReport:', rErr.message);
          }),
          FoundQuery.collection.insertOne(deletedFound).catch((rErr) => {
            console.error('CRITICAL: Failed to restore FoundQuery:', rErr.message);
          }),
        ]);
        throw auditErr;
      }
    }

    // 4. Purge private media files AFTER DB resolution succeeds
    const mediaResults = filesToPurge.map((filename) => safeUnlinkMedia(uploadDir, filename));
    const failedCleanups = mediaResults.filter((m) => m.failed);
    if (failedCleanups.length > 0) {
      console.error('Media cleanup warnings after resolution:', failedCleanups.length);
    }

    return res.status(200).json({
      status: 'success',
      message:
        failedCleanups.length > 0
          ? 'Match confirmed and records purged. Some media files could not be removed automatically and were flagged for maintenance.'
          : 'Match confirmed. Sensitive data purged. Audit log created.',
      resolutionMode,
      auditDigest: caseRefDigest,
      mediaCleanup: {
        total: mediaResults.length,
        deleted: mediaResults.filter((m) => m.deleted).length,
        missing: mediaResults.filter((m) => m.missing).length,
        failed: failedCleanups.length,
      },
    });
  } catch (err) {
    if (session) {
      try {
        await session.abortTransaction();
        await session.endSession();
      } catch (abortErr) {
        console.error('Transaction abort error:', abortErr.message);
      }
    }
    console.error('Error during resolution processing:', err.message);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to complete resolution. Operational data has been preserved where possible.',
    });
  }
});

module.exports = router;
