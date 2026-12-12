import mongoose from 'mongoose';
import ProjectRequest, { PROJECT_REQUEST_STATUSES } from '../models/ProjectRequest.js';
import Project from '../models/Project.js';
import Client from '../models/Client.js';
import { successResponse, errorResponse } from '../utils/response.js';
import { escapeRegex } from '../utils/regex.js';
import {
  OBJECT_ID_REGEX,
  EMPLOYEE_POPULATE_FIELDS,
  validateDateRange,
  validateAssignedEmployee,
  resolveClientForUser,
  notifyUser,
  notifyAllAdmins,
  logSystemActivity,
} from '../utils/projectHelpers.js';

const ALLOWED_PROJECT_PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];
const ALLOWED_PROJECT_STATUSES = ['Planning', 'Active', 'On Hold', 'Completed', 'Cancelled'];

const sanitizeString = (val) => (typeof val === 'string' ? val.trim() : '');

const parseOptionalBudget = (val) => {
  if (val === undefined) return { provided: false, value: undefined };
  if (val === null || val === '') return { provided: true, value: null };
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) {
    return { error: 'Estimated budget must be a valid non-negative number.' };
  }
  return { provided: true, value: num };
};

const sanitizeAttachments = (attachments) => {
  if (attachments === undefined) return { provided: false };
  if (!Array.isArray(attachments)) {
    return { error: 'Attachments must be an array.' };
  }
  const clean = [];
  for (const item of attachments.slice(0, 10)) {
    if (!item || typeof item !== 'object') continue;
    const name = sanitizeString(item.name);
    const url = sanitizeString(item.url);
    if (!name || !url || !/^https?:\/\//i.test(url)) {
      return { error: 'Each attachment must include a valid file name and URL.' };
    }
    clean.push({
      name: name.slice(0, 200),
      url,
      publicId: sanitizeString(item.publicId),
      mimeType: sanitizeString(item.mimeType),
      size: Number.isFinite(Number(item.size)) && Number(item.size) >= 0 ? Number(item.size) : 0,
    });
  }
  return { provided: true, value: clean };
};

const stripInternalFields = (doc) => {
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  delete obj.internalNotes;
  return obj;
};

const resolveReviewerMap = async (docs) => {
  const reviewerIds = Array.from(
    new Set(
      docs
        .map((d) => d.reviewedBy)
        .filter(Boolean)
        .map((id) => String(id))
    )
  );
  if (reviewerIds.length === 0) return new Map();

  const objectIds = reviewerIds
    .filter((id) => OBJECT_ID_REGEX.test(id))
    .map((id) => new mongoose.Types.ObjectId(id));

  const users = await mongoose.connection
    .collection('user')
    .find(
      { $or: [{ _id: { $in: objectIds } }, { id: { $in: reviewerIds } }] },
      { projection: { _id: 1, id: 1, name: 1, email: 1 } }
    )
    .toArray();

  const map = new Map();
  for (const u of users) {
    const info = { _id: u._id, name: u.name, email: u.email };
    map.set(String(u._id), info);
    if (u.id) map.set(String(u.id), info);
  }
  return map;
};

const enrichReviewers = async (docs) => {
  const list = Array.isArray(docs) ? docs : [docs];
  const reviewerMap = await resolveReviewerMap(list);
  return list.map((doc) => {
    const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
    if (obj.reviewedBy && reviewerMap.has(String(obj.reviewedBy))) {
      obj.reviewedByUser = reviewerMap.get(String(obj.reviewedBy));
    }
    return obj;
  });
};

const isRequestOwner = (doc, user, clientRecord) => {
  if (!doc || !user) return false;
  if (String(doc.userId) === String(user.id)) return true;
  if (clientRecord) {
    const docClientId = doc.clientId?._id || doc.clientId;
    if (docClientId && String(docClientId) === String(clientRecord._id)) {
      return true;
    }
  }
  return false;
};

const getClientTargetUserId = async (doc) => {
  if (doc.userId) return String(doc.userId);
  if (doc.clientId) {
    const client = await Client.findById(doc.clientId).select('userId');
    if (client?.userId) return String(client.userId);
  }
  return null;
};

const validateClientPayload = (body, existingDoc = null) => {
  const payload = {};
  const isCreate = !existingDoc;

  if (isCreate || body.projectTitle !== undefined) {
    const title = sanitizeString(body.projectTitle);
    if (!title || title.length < 3) {
      return { error: 'Project title is required and must be at least 3 characters.' };
    }
    if (title.length > 200) {
      return { error: 'Project title cannot exceed 200 characters.' };
    }
    payload.projectTitle = title;
  }

  if (isCreate || body.category !== undefined) {
    const category = sanitizeString(body.category);
    if (!category) {
      return { error: 'Project category is required.' };
    }
    payload.category = category.slice(0, 100);
  }

  if (isCreate || body.description !== undefined) {
    const description = sanitizeString(body.description);
    if (!description || description.length < 10) {
      return { error: 'Project description is required and must be at least 10 characters.' };
    }
    payload.description = description;
  }

  for (const field of ['goals', 'requiredFeatures', 'additionalRequirements']) {
    if (body[field] !== undefined) {
      payload[field] = sanitizeString(body[field]);
    }
  }

  const budgetCheck = parseOptionalBudget(body.estimatedBudget);
  if (budgetCheck.error) return { error: budgetCheck.error };
  if (budgetCheck.provided) payload.estimatedBudget = budgetCheck.value;

  const dateCheck = validateDateRange(body.preferredStartDate, body.expectedDeadline, {
    existingStart: existingDoc?.preferredStartDate || null,
    existingEnd: existingDoc?.expectedDeadline || null,
    startLabel: 'preferred start',
    endLabel: 'expected deadline',
    errorMessage: 'Expected deadline cannot be earlier than preferred start date.',
  });
  if (!dateCheck.valid) return { error: dateCheck.message };
  if (dateCheck.startDate !== undefined) payload.preferredStartDate = dateCheck.startDate;
  if (dateCheck.endDate !== undefined) payload.expectedDeadline = dateCheck.endDate;

  const attachmentsCheck = sanitizeAttachments(body.attachments);
  if (attachmentsCheck.error) return { error: attachmentsCheck.error };
  if (attachmentsCheck.provided) payload.attachments = attachmentsCheck.value;

  return { payload };
};

// POST /api/project-requests  (CLIENT only)
export const createProjectRequest = async (req, res, next) => {
  try {
    const { payload, error } = validateClientPayload(req.body);
    if (error) {
      return errorResponse(res, error, 400);
    }

    const clientRecord = await resolveClientForUser(req.user, { createIfMissing: true });
    if (!clientRecord) {
      return errorResponse(res, 'Could not resolve your client account. Please update your profile.', 400);
    }

    const created = await ProjectRequest.create({
      ...payload,
      clientId: clientRecord._id,
      userId: String(req.user.id),
      status: 'Pending',
    });

    const populated = await created.populate([
      { path: 'clientId', select: 'fullName email company phone status' },
    ]);

    await logSystemActivity(
      'project_request_created',
      req.user.id,
      created._id,
      'ProjectRequest',
      `Client ${clientRecord.fullName} requested project "${created.projectTitle}"`
    );

    await notifyAllAdmins({
      title: 'New Project Request',
      message: `${clientRecord.fullName} submitted a new request: "${created.projectTitle}" (${created.category}).`,
      type: 'info',
      link: '/admin/project-requests',
    });

    return successResponse(
      res,
      stripInternalFields(populated),
      'Project request submitted successfully',
      201
    );
  } catch (err) {
    next(err);
  }
};

// GET /api/project-requests  (ADMIN or CLIENT)
export const getProjectRequests = async (req, res, next) => {
  try {
    const role = String(req.user.role || '').toUpperCase();
    const conditions = [];

    if (role === 'CLIENT') {
      const clientRecord = await resolveClientForUser(req.user, { createIfMissing: false });
      const ownerOr = [{ userId: String(req.user.id) }];
      if (clientRecord) {
        ownerOr.push({ clientId: clientRecord._id });
      }
      conditions.push({ $or: ownerOr });
    }

    if (typeof req.query.status === 'string' && PROJECT_REQUEST_STATUSES.includes(req.query.status)) {
      conditions.push({ status: req.query.status });
    }

    if (typeof req.query.category === 'string' && req.query.category.trim()) {
      conditions.push({ category: req.query.category.trim() });
    }

    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const regex = { $regex: escapeRegex(req.query.search.trim()), $options: 'i' };
      const matchingClients =
        role === 'ADMIN'
          ? await Client.find(
              { $or: [{ fullName: regex }, { email: regex }, { company: regex }] },
              '_id'
            )
          : [];
      const clientIds = matchingClients.map((c) => c._id);

      conditions.push({
        $or: [
          { projectTitle: regex },
          { category: regex },
          { description: regex },
          ...(clientIds.length > 0 ? [{ clientId: { $in: clientIds } }] : []),
        ],
      });
    }

    const filter = conditions.length > 0 ? { $and: conditions } : {};
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 50));
    const skip = (page - 1) * limit;
    const sortDir = req.query.sort === 'oldest' ? 1 : -1;

    const [docs, total, statusCountsAgg] = await Promise.all([
      ProjectRequest.find(filter)
        .populate('clientId', 'fullName email company phone status')
        .populate('projectId', 'title status priority startDate endDate')
        .sort({ createdAt: sortDir })
        .skip(skip)
        .limit(limit),
      ProjectRequest.countDocuments(filter),
      role === 'ADMIN'
        ? ProjectRequest.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }])
        : Promise.resolve([]),
    ]);

    let resultData;
    if (role === 'CLIENT') {
      resultData = docs.map(stripInternalFields);
    } else {
      resultData = await enrichReviewers(docs);
    }

    const counts = {};
    for (const item of statusCountsAgg) {
      counts[item._id] = item.count;
    }

    return successResponse(res, resultData, 'Project requests fetched', 200, {
      total,
      page,
      limit,
      ...(role === 'ADMIN' ? { counts } : {}),
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/project-requests/:id  (ADMIN or owning CLIENT)
export const getProjectRequest = async (req, res, next) => {
  try {
    if (!OBJECT_ID_REGEX.test(String(req.params.id || ''))) {
      return errorResponse(res, 'Invalid project request ID', 400);
    }

    const doc = await ProjectRequest.findById(req.params.id)
      .populate('clientId', 'fullName email company phone status userId')
      .populate('projectId', 'title status priority startDate endDate');

    if (!doc) {
      return errorResponse(res, 'Project request not found', 404);
    }

    const role = String(req.user.role || '').toUpperCase();
    if (role === 'CLIENT') {
      const clientRecord = await resolveClientForUser(req.user, { createIfMissing: false });
      if (!isRequestOwner(doc, req.user, clientRecord)) {
        return errorResponse(res, 'Forbidden – you can only access your own project requests', 403);
      }
      return successResponse(res, stripInternalFields(doc));
    }

    const [enriched] = await enrichReviewers([doc]);
    return successResponse(res, enriched);
  } catch (err) {
    next(err);
  }
};

// PUT /api/project-requests/:id  (CLIENT — edit Pending request or respond to More Information Required)
export const updateProjectRequest = async (req, res, next) => {
  try {
    if (!OBJECT_ID_REGEX.test(String(req.params.id || ''))) {
      return errorResponse(res, 'Invalid project request ID', 400);
    }

    const doc = await ProjectRequest.findById(req.params.id);
    if (!doc) {
      return errorResponse(res, 'Project request not found', 404);
    }

    const clientRecord = await resolveClientForUser(req.user, { createIfMissing: false });
    if (!isRequestOwner(doc, req.user, clientRecord)) {
      return errorResponse(res, 'Forbidden – you can only update your own project requests', 403);
    }

    if (doc.projectId || doc.status === 'Approved' || doc.status === 'Rejected') {
      return errorResponse(
        res,
        `Requests with status "${doc.status}" can no longer be edited.`,
        400
      );
    }

    // Case 1: Client providing additional information when requested
    if (doc.status === 'More Information Required') {
      const infoMessage = sanitizeString(
        req.body.additionalInformation ?? req.body.clientAdditionalInfo
      );

      const attachmentsCheck = sanitizeAttachments(req.body.attachments);
      if (attachmentsCheck.error) {
        return errorResponse(res, attachmentsCheck.error, 400);
      }

      const { payload: optionalUpdates, error: fieldErr } = validateClientPayload(req.body, doc);
      if (fieldErr) {
        return errorResponse(res, fieldErr, 400);
      }

      if (!infoMessage && Object.keys(optionalUpdates).length === 0) {
        return errorResponse(
          res,
          'Please provide the requested additional information before submitting.',
          400
        );
      }

      Object.assign(doc, optionalUpdates);
      if (infoMessage) {
        doc.clientAdditionalInfo = infoMessage;
        doc.infoHistory.push({
          message: infoMessage,
          submittedBy: String(req.user.id),
          role: 'CLIENT',
          createdAt: new Date(),
        });
      }
      if (attachmentsCheck.provided) {
        doc.attachments = attachmentsCheck.value;
      }
      doc.status = 'Under Review';

      await doc.save();
      await doc.populate([
        { path: 'clientId', select: 'fullName email company phone status' },
      ]);

      await logSystemActivity(
        'project_request_updated',
        req.user.id,
        doc._id,
        'ProjectRequest',
        `Client provided additional info for "${doc.projectTitle}"`
      );

      await notifyAllAdmins({
        title: 'Additional Information Provided',
        message: `${doc.clientId?.fullName || req.user.name || 'A client'} responded to your information request for "${doc.projectTitle}".`,
        type: 'info',
        link: '/admin/project-requests',
      });

      return successResponse(
        res,
        stripInternalFields(doc),
        'Additional information submitted and request moved back to Under Review'
      );
    }

    // Case 2: Standard edit only allowed while Pending
    if (doc.status !== 'Pending') {
      return errorResponse(
        res,
        'Only Pending requests can be edited unless additional information is requested.',
        400
      );
    }

    const { payload, error } = validateClientPayload(req.body, doc);
    if (error) {
      return errorResponse(res, error, 400);
    }

    Object.assign(doc, payload);
    await doc.save();
    await doc.populate([
      { path: 'clientId', select: 'fullName email company phone status' },
    ]);

    await logSystemActivity(
      'project_request_updated',
      req.user.id,
      doc._id,
      'ProjectRequest',
      `Client updated pending request "${doc.projectTitle}"`
    );

    return successResponse(res, stripInternalFields(doc), 'Project request updated');
  } catch (err) {
    next(err);
  }
};

// DELETE /api/project-requests/:id  (CLIENT for Pending own request, or ADMIN for unconverted request)
export const deleteProjectRequest = async (req, res, next) => {
  try {
    if (!OBJECT_ID_REGEX.test(String(req.params.id || ''))) {
      return errorResponse(res, 'Invalid project request ID', 400);
    }

    const doc = await ProjectRequest.findById(req.params.id);
    if (!doc) {
      return errorResponse(res, 'Project request not found', 404);
    }

    const role = String(req.user.role || '').toUpperCase();
    if (role === 'CLIENT') {
      const clientRecord = await resolveClientForUser(req.user, { createIfMissing: false });
      if (!isRequestOwner(doc, req.user, clientRecord)) {
        return errorResponse(res, 'Forbidden – you can only cancel your own project requests', 403);
      }
      if (doc.status !== 'Pending' || doc.projectId) {
        return errorResponse(
          res,
          'Only Pending project requests can be cancelled.',
          400
        );
      }
    } else if (role === 'ADMIN') {
      if (doc.projectId) {
        return errorResponse(
          res,
          'Cannot delete a project request that has already been converted into a project.',
          400
        );
      }
    }

    await ProjectRequest.findByIdAndDelete(doc._id);
    await logSystemActivity(
      'project_request_deleted',
      req.user.id,
      doc._id,
      'ProjectRequest',
      `Project request "${doc.projectTitle}" cancelled/deleted`
    );

    return successResponse(res, null, 'Project request cancelled');
  } catch (err) {
    next(err);
  }
};

// PATCH /api/project-requests/:id/review  (ADMIN only)
export const reviewProjectRequest = async (req, res, next) => {
  try {
    if (!OBJECT_ID_REGEX.test(String(req.params.id || ''))) {
      return errorResponse(res, 'Invalid project request ID', 400);
    }

    const doc = await ProjectRequest.findById(req.params.id);
    if (!doc) {
      return errorResponse(res, 'Project request not found', 404);
    }

    const { status, adminFeedback, internalNotes } = req.body;
    const previousStatus = doc.status;

    if (status === undefined && adminFeedback === undefined && internalNotes === undefined) {
      return errorResponse(res, 'No review updates provided.', 400);
    }

    if (internalNotes !== undefined) {
      doc.internalNotes = sanitizeString(internalNotes);
    }

    const trimmedFeedback = adminFeedback !== undefined ? sanitizeString(adminFeedback) : undefined;
    if (trimmedFeedback !== undefined) {
      doc.adminFeedback = trimmedFeedback;
    }

    let statusChanged = false;
    if (status !== undefined) {
      if (!PROJECT_REQUEST_STATUSES.includes(status)) {
        return errorResponse(
          res,
          `Invalid status. Must be one of: ${PROJECT_REQUEST_STATUSES.join(', ')}`,
          400
        );
      }
      if (doc.projectId && status !== 'Approved') {
        return errorResponse(
          res,
          'Cannot change status of a request that has already been converted into a project.',
          400
        );
      }

      const effectiveFeedback =
        trimmedFeedback !== undefined ? trimmedFeedback : sanitizeString(doc.adminFeedback);

      if (status === 'Rejected' && !effectiveFeedback) {
        return errorResponse(res, 'Please provide a rejection reason in Admin Feedback.', 400);
      }
      if (status === 'More Information Required' && !effectiveFeedback) {
        return errorResponse(
          res,
          'Please specify what additional information is required from the client.',
          400
        );
      }

      if (status !== previousStatus) {
        statusChanged = true;
      }
      doc.status = status;
      doc.reviewedBy = String(req.user.id);
      doc.reviewedAt = new Date();

      if (status === 'More Information Required' && effectiveFeedback) {
        doc.infoHistory.push({
          message: effectiveFeedback,
          submittedBy: String(req.user.id),
          role: 'ADMIN',
          createdAt: new Date(),
        });
      }
    } else if (trimmedFeedback !== undefined) {
      doc.reviewedBy = String(req.user.id);
      doc.reviewedAt = new Date();
    }

    await doc.save();
    await doc.populate([
      { path: 'clientId', select: 'fullName email company phone status' },
      { path: 'projectId', select: 'title status priority startDate endDate' },
    ]);

    if (statusChanged || trimmedFeedback !== undefined) {
      await logSystemActivity(
        'project_request_reviewed',
        req.user.id,
        doc._id,
        'ProjectRequest',
        `Project request "${doc.projectTitle}" reviewed (Status: ${doc.status})`
      );
    }

    // Notify client on meaningful status transitions
    if (statusChanged) {
      const targetUserId = await getClientTargetUserId(doc);
      if (targetUserId) {
        const notificationConfig = {
          'Under Review': {
            title: 'Project Request Under Review',
            message: `Your project request "${doc.projectTitle}" is now being reviewed by our team.`,
            type: 'info',
          },
          Approved: {
            title: 'Project Request Approved',
            message: `Great news! Your project request "${doc.projectTitle}" has been approved.${
              doc.adminFeedback ? ` Note: ${doc.adminFeedback}` : ''
            }`,
            type: 'success',
          },
          Rejected: {
            title: 'Project Request Declined',
            message: `Your project request "${doc.projectTitle}" was not approved.${
              doc.adminFeedback ? ` Reason: ${doc.adminFeedback}` : ''
            }`,
            type: 'error',
          },
          'More Information Required': {
            title: 'Additional Information Requested',
            message: `More information is needed for "${doc.projectTitle}": ${doc.adminFeedback}`,
            type: 'warning',
          },
        }[doc.status];

        if (notificationConfig) {
          await notifyUser({
            userId: targetUserId,
            ...notificationConfig,
            link: '/client/requests',
          });
        }
      }
    }

    const [enriched] = await enrichReviewers([doc]);
    return successResponse(res, enriched, 'Project request updated');
  } catch (err) {
    next(err);
  }
};

// POST /api/project-requests/:id/convert  (ADMIN only)
export const convertProjectRequest = async (req, res, next) => {
  try {
    if (!OBJECT_ID_REGEX.test(String(req.params.id || ''))) {
      return errorResponse(res, 'Invalid project request ID', 400);
    }

    const requestDoc = await ProjectRequest.findById(req.params.id);
    if (!requestDoc) {
      return errorResponse(res, 'Project request not found', 404);
    }

    if (requestDoc.projectId) {
      return errorResponse(
        res,
        'This project request has already been converted into a project.',
        409
      );
    }

    if (requestDoc.status !== 'Approved') {
      return errorResponse(
        res,
        'Only Approved project requests can be converted into a project.',
        400
      );
    }

    const title = sanitizeString(req.body.title ?? requestDoc.projectTitle);
    if (!title) {
      return errorResponse(res, 'Project title is required.', 400);
    }

    const clientIdRaw = req.body.client || (requestDoc.clientId ? String(requestDoc.clientId) : '');
    if (!clientIdRaw || !OBJECT_ID_REGEX.test(String(clientIdRaw).trim())) {
      return errorResponse(res, 'Valid client ID is required.', 400);
    }
    const existingClient = await Client.findById(String(clientIdRaw).trim());
    if (!existingClient) {
      return errorResponse(
        res,
        'Associated client record does not exist. Please restore or select a valid client.',
        404
      );
    }

    const dateCheck = validateDateRange(
      req.body.startDate !== undefined ? req.body.startDate : requestDoc.preferredStartDate,
      req.body.endDate !== undefined ? req.body.endDate : requestDoc.expectedDeadline,
      {
        startLabel: 'start',
        endLabel: 'end',
        errorMessage: 'Target end date cannot be earlier than start date.',
      }
    );
    if (!dateCheck.valid) {
      return errorResponse(res, dateCheck.message, 400);
    }

    const budgetCheck = parseOptionalBudget(
      req.body.budget !== undefined ? req.body.budget : requestDoc.estimatedBudget
    );
    if (budgetCheck.error) {
      return errorResponse(res, budgetCheck.error, 400);
    }

    const priority = req.body.priority || 'Medium';
    if (!ALLOWED_PROJECT_PRIORITIES.includes(priority)) {
      return errorResponse(res, 'Invalid project priority.', 400);
    }

    const status = req.body.status || 'Planning';
    if (!ALLOWED_PROJECT_STATUSES.includes(status)) {
      return errorResponse(res, 'Invalid project status.', 400);
    }

    const employeeCheck = await validateAssignedEmployee(req.body.assignedEmployee);
    if (!employeeCheck.valid) {
      return errorResponse(res, employeeCheck.message, employeeCheck.status);
    }

    const combinedRequirements =
      req.body.requirements !== undefined
        ? sanitizeString(req.body.requirements)
        : [
            requestDoc.goals ? `Goals:\n${requestDoc.goals}` : '',
            requestDoc.requiredFeatures ? `Required Features:\n${requestDoc.requiredFeatures}` : '',
            requestDoc.additionalRequirements
              ? `Additional Requirements:\n${requestDoc.additionalRequirements}`
              : '',
            requestDoc.clientAdditionalInfo
              ? `Client Follow-up Info:\n${requestDoc.clientAdditionalInfo}`
              : '',
          ]
            .filter(Boolean)
            .join('\n\n');

    const project = await Project.create({
      title,
      description: sanitizeString(
        req.body.description !== undefined ? req.body.description : requestDoc.description
      ),
      client: existingClient._id,
      assignedEmployee: employeeCheck.employeeId,
      startDate: dateCheck.startDate ?? null,
      endDate: dateCheck.endDate ?? null,
      priority,
      status,
      budget: budgetCheck.provided ? budgetCheck.value : null,
      category: sanitizeString(req.body.category ?? requestDoc.category),
      requirements: combinedRequirements,
      attachments: requestDoc.attachments || [],
      sourceRequestId: requestDoc._id,
      tags: requestDoc.category ? [requestDoc.category] : [],
    });

    // Atomic guard prevents duplicate project creation on concurrent requests
    const updatedRequest = await ProjectRequest.findOneAndUpdate(
      { _id: requestDoc._id, projectId: null },
      {
        $set: {
          projectId: project._id,
          convertedAt: new Date(),
          convertedBy: String(req.user.id),
          status: 'Approved',
        },
      },
      { new: true }
    )
      .populate('clientId', 'fullName email company phone status')
      .populate('projectId', 'title status priority startDate endDate');

    if (!updatedRequest) {
      await Project.findByIdAndDelete(project._id).catch(() => {});
      return errorResponse(
        res,
        'This project request has already been converted into a project.',
        409
      );
    }

    const populatedProject = await project.populate([
      { path: 'client', select: 'fullName email company' },
      { path: 'assignedEmployee', select: EMPLOYEE_POPULATE_FIELDS },
    ]);

    await Promise.all([
      logSystemActivity(
        'project_created',
        req.user.id,
        project._id,
        'Project',
        `Project "${project.title}" created from request`
      ),
      logSystemActivity(
        'project_request_converted',
        req.user.id,
        requestDoc._id,
        'ProjectRequest',
        `Request "${requestDoc.projectTitle}" converted to project "${project.title}"`
      ),
    ]);

    if (employeeCheck.employeeId) {
      await notifyUser({
        userId: employeeCheck.employeeId,
        title: 'New Project Assigned',
        message: `You have been assigned to project "${project.title}".`,
        type: 'info',
        link: `/employee/projects?projectId=${project._id}`,
      });
    }

    const targetClientUserId = await getClientTargetUserId(requestDoc);
    if (targetClientUserId) {
      await notifyUser({
        userId: targetClientUserId,
        title: 'Project Created from Your Request',
        message: `Your approved request "${requestDoc.projectTitle}" has been converted into active project "${project.title}".`,
        type: 'success',
        link: '/client/projects',
      });
    }

    const [enrichedRequest] = await enrichReviewers([updatedRequest]);
    return successResponse(
      res,
      { request: enrichedRequest, project: populatedProject },
      'Project request converted into project successfully',
      201
    );
  } catch (err) {
    next(err);
  }
};
