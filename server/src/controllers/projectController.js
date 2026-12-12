import mongoose from 'mongoose';
import Project from '../models/Project.js';
import Client from '../models/Client.js';
import Task from '../models/Task.js';
import Activity from '../models/Activity.js';
import Notification from '../models/Notification.js';
import { successResponse, errorResponse } from '../utils/response.js';
import { escapeRegex } from '../utils/regex.js';

const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;
const EMPLOYEE_POPULATE_FIELDS = 'name email image jobTitle department';

const parseOptionalDate = (val, label) => {
  if (val === undefined) return { provided: false, value: undefined };
  if (val === null || val === '') return { provided: true, value: null };
  const parsed = new Date(val);
  if (Number.isNaN(parsed.getTime())) {
    return { error: `Invalid ${label} date format.` };
  }
  return { provided: true, value: parsed };
};

const validateProjectDates = (startInput, endInput, existingProject = null) => {
  const s = parseOptionalDate(startInput, 'start');
  if (s.error) return { valid: false, message: s.error };
  const e = parseOptionalDate(endInput, 'end');
  if (e.error) return { valid: false, message: e.error };

  const effectiveStart = s.provided ? s.value : existingProject?.startDate || null;
  const effectiveEnd = e.provided ? e.value : existingProject?.endDate || null;

  if (effectiveStart && effectiveEnd && new Date(effectiveEnd) < new Date(effectiveStart)) {
    return { valid: false, message: 'Target end date cannot be earlier than start date.' };
  }
  return {
    valid: true,
    ...(s.provided ? { startDate: s.value } : {}),
    ...(e.provided ? { endDate: e.value } : {}),
  };
};

const attachTaskProgress = async (projects) => {
  if (!Array.isArray(projects) || projects.length === 0) return [];
  const projectIds = projects.map((p) => p._id);
  const stats = await Task.aggregate([
    { $match: { project: { $in: projectIds } } },
    {
      $group: {
        _id: '$project',
        taskCount: { $sum: 1 },
        completedTaskCount: {
          $sum: { $cond: [{ $eq: ['$status', 'Done'] }, 1, 0] },
        },
      },
    },
  ]);
  const statsMap = new Map(stats.map((s) => [String(s._id), s]));
  return projects.map((proj) => {
    const obj = typeof proj.toObject === 'function' ? proj.toObject() : proj;
    const s = statsMap.get(String(obj._id));
    const taskCount = s?.taskCount || 0;
    const completedTaskCount = s?.completedTaskCount || 0;
    const progress =
      taskCount > 0
        ? Math.round((completedTaskCount / taskCount) * 100)
        : obj.status === 'Completed'
        ? 100
        : 0;
    return {
      ...obj,
      taskCount,
      completedTaskCount,
      progress,
    };
  });
};

const logActivity = async (type, userId, targetId, description, metadata = {}) => {
  try {
    await Activity.create({ type, userId, targetId, targetModel: 'Project', description, metadata });
  } catch (_) {}
};

const notifyEmployee = async (employeeId, title, message) => {
  if (!employeeId) return;
  try {
    await Notification.create({
      userId: String(employeeId),
      title,
      message,
      type: 'info',
      link: '/employee/projects',
    });
  } catch (_) {}
};

const validateAssignedEmployee = async (assignedEmployee) => {
  if (assignedEmployee === undefined || assignedEmployee === null || assignedEmployee === '') {
    return { valid: true, employeeId: null };
  }
  if (typeof assignedEmployee !== 'string') {
    return { valid: false, status: 400, message: 'Invalid employee ID format.' };
  }
  const trimmed = assignedEmployee.trim();
  if (!OBJECT_ID_REGEX.test(trimmed)) {
    return { valid: false, status: 400, message: 'Invalid employee ID format.' };
  }

  const col = mongoose.connection.collection('user');
  const user = await col.findOne({ _id: new mongoose.Types.ObjectId(trimmed) });
  if (!user) {
    return { valid: false, status: 404, message: 'Selected employee does not exist.' };
  }
  if (String(user.role || '').toUpperCase() !== 'EMPLOYEE') {
    return {
      valid: false,
      status: 400,
      message: 'Selected user is not an employee and cannot be assigned to a project.',
    };
  }
  return { valid: true, employeeId: user._id, user };
};

const pickProjectFields = (body) => {
  const allowed = ['title', 'description', 'client', 'startDate', 'endDate', 'priority', 'status', 'tags'];
  const payload = {};
  for (const key of allowed) {
    if (body[key] !== undefined) {
      payload[key] = body[key];
    }
  }
  return payload;
};

// GET /api/projects
export const getProjects = async (req, res, next) => {
  try {
    const role = (req.user.role || '').toUpperCase();
    const conditions = [];

    if (role === 'CLIENT') {
      let clientRecord = await Client.findOne({ userId: req.user.id });
      if (!clientRecord && req.user.email) {
        clientRecord = await Client.findOne({ email: req.user.email.toLowerCase() });
        if (clientRecord && !clientRecord.userId) {
          clientRecord.userId = req.user.id;
          await clientRecord.save().catch(() => {});
        }
      }
      if (!clientRecord) return successResponse(res, [], 'No projects found', 200, { total: 0 });
      conditions.push({ client: clientRecord._id });
    } else if (role === 'EMPLOYEE') {
      const assigneeId = mongoose.Types.ObjectId.isValid(req.user.id)
        ? new mongoose.Types.ObjectId(req.user.id)
        : req.user.id;
      const taskProjectIds = await Task.distinct('project', { assignedTo: assigneeId });
      conditions.push({
        $or: [
          { assignedEmployee: assigneeId },
          ...(taskProjectIds.length > 0 ? [{ _id: { $in: taskProjectIds } }] : []),
        ],
      });
    } else if (req.query.client) {
      conditions.push({ client: req.query.client });
    }

    if (req.query.status) {
      conditions.push({ status: req.query.status });
    }

    if (req.query.search) {
      const searchRegex = { $regex: escapeRegex(req.query.search.trim()), $options: 'i' };
      conditions.push({ $or: [{ title: searchRegex }, { description: searchRegex }] });
    }

    const filter = conditions.length > 0 ? { $and: conditions } : {};
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 20);
    const skip = (page - 1) * limit;

    const clientFields = role === 'EMPLOYEE' ? 'fullName company' : 'fullName email';
    const [projects, total] = await Promise.all([
      Project.find(filter)
        .populate('client', clientFields)
        .populate('assignedEmployee', EMPLOYEE_POPULATE_FIELDS)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Project.countDocuments(filter),
    ]);

    const enrichedProjects = await attachTaskProgress(projects);

    return successResponse(res, enrichedProjects, 'Projects fetched', 200, { total, page, limit });
  } catch (err) {
    next(err);
  }
};

// GET /api/projects/:id
export const getProject = async (req, res, next) => {
  try {
    if (!OBJECT_ID_REGEX.test(String(req.params.id || ''))) {
      return errorResponse(res, 'Invalid project ID', 400);
    }

    const role = (req.user.role || '').toUpperCase();
    const clientFields = role === 'EMPLOYEE' ? 'fullName company' : 'fullName email userId';
    const project = await Project.findById(req.params.id)
      .populate('client', clientFields)
      .populate('assignedEmployee', EMPLOYEE_POPULATE_FIELDS);
    if (!project) return errorResponse(res, 'Project not found', 404);

    if (role === 'CLIENT') {
      const isOwner =
        String(project.client?.userId) === String(req.user.id) ||
        (req.user.email && project.client?.email?.toLowerCase() === req.user.email.toLowerCase());
      if (!isOwner) {
        return errorResponse(res, 'Forbidden', 403);
      }
    } else if (role === 'EMPLOYEE') {
      const assigneeId = mongoose.Types.ObjectId.isValid(req.user.id)
        ? new mongoose.Types.ObjectId(req.user.id)
        : req.user.id;
      const isProjectAssignee =
        project.assignedEmployee &&
        String(project.assignedEmployee._id || project.assignedEmployee) === String(req.user.id);
      const hasAssignedTask = await Task.exists({ project: project._id, assignedTo: assigneeId });
      if (!isProjectAssignee && !hasAssignedTask) {
        return errorResponse(res, 'Forbidden – you are not assigned to this project', 403);
      }
    }

    const [enriched] = await attachTaskProgress([project]);
    return successResponse(res, enriched);
  } catch (err) {
    next(err);
  }
};

// POST /api/projects
export const createProject = async (req, res, next) => {
  try {
    const payload = pickProjectFields(req.body);

    if (!payload.title || !String(payload.title).trim()) {
      return errorResponse(res, 'Project title is required.', 400);
    }
    if (!payload.client || !OBJECT_ID_REGEX.test(String(payload.client).trim())) {
      return errorResponse(res, 'Valid client ID is required.', 400);
    }
    const existingClient = await Client.findById(payload.client);
    if (!existingClient) {
      return errorResponse(res, 'Selected client does not exist.', 404);
    }

    const dateCheck = validateProjectDates(req.body.startDate, req.body.endDate);
    if (!dateCheck.valid) {
      return errorResponse(res, dateCheck.message, 400);
    }
    if (dateCheck.startDate !== undefined) payload.startDate = dateCheck.startDate;
    if (dateCheck.endDate !== undefined) payload.endDate = dateCheck.endDate;

    const employeeCheck = await validateAssignedEmployee(req.body.assignedEmployee);
    if (!employeeCheck.valid) {
      return errorResponse(res, employeeCheck.message, employeeCheck.status);
    }
    payload.assignedEmployee = employeeCheck.employeeId;

    const project = await Project.create(payload);
    const populated = await project.populate([
      { path: 'client', select: 'fullName email company' },
      { path: 'assignedEmployee', select: EMPLOYEE_POPULATE_FIELDS },
    ]);

    await logActivity('project_created', req.user.id, project._id, `Project ${project.title} created`);

    if (employeeCheck.employeeId) {
      await notifyEmployee(
        employeeCheck.employeeId,
        'New Project Assigned',
        `You have been assigned to project "${project.title}".`
      );
    }

    return successResponse(res, populated, 'Project created', 201);
  } catch (err) {
    next(err);
  }
};

// PUT /api/projects/:id
export const updateProject = async (req, res, next) => {
  try {
    if (!OBJECT_ID_REGEX.test(String(req.params.id || ''))) {
      return errorResponse(res, 'Invalid project ID', 400);
    }

    const project = await Project.findById(req.params.id);
    if (!project) return errorResponse(res, 'Project not found', 404);

    const payload = pickProjectFields(req.body);

    if (payload.title !== undefined && !String(payload.title).trim()) {
      return errorResponse(res, 'Project title cannot be empty.', 400);
    }

    const dateCheck = validateProjectDates(req.body.startDate, req.body.endDate, project);
    if (!dateCheck.valid) {
      return errorResponse(res, dateCheck.message, 400);
    }
    if (dateCheck.startDate !== undefined) payload.startDate = dateCheck.startDate;
    if (dateCheck.endDate !== undefined) payload.endDate = dateCheck.endDate;

    if (payload.client !== undefined) {
      if (!payload.client || !OBJECT_ID_REGEX.test(String(payload.client).trim())) {
        return errorResponse(res, 'Valid client ID is required.', 400);
      }
      const existingClient = await Client.findById(payload.client);
      if (!existingClient) {
        return errorResponse(res, 'Selected client does not exist.', 404);
      }
    }

    const previousEmployeeId = project.assignedEmployee ? String(project.assignedEmployee) : null;
    let employeeChanged = false;
    let newEmployeeId = previousEmployeeId;

    if (req.body.assignedEmployee !== undefined) {
      const employeeCheck = await validateAssignedEmployee(req.body.assignedEmployee);
      if (!employeeCheck.valid) {
        return errorResponse(res, employeeCheck.message, employeeCheck.status);
      }
      payload.assignedEmployee = employeeCheck.employeeId;
      newEmployeeId = employeeCheck.employeeId ? String(employeeCheck.employeeId) : null;
      employeeChanged = newEmployeeId !== previousEmployeeId;
    }

    const updated = await Project.findByIdAndUpdate(req.params.id, payload, {
      new: true,
      runValidators: true,
    }).populate([
      { path: 'client', select: 'fullName email company' },
      { path: 'assignedEmployee', select: EMPLOYEE_POPULATE_FIELDS },
    ]);

    await logActivity('project_updated', req.user.id, updated._id, `Project ${updated.title} updated`);

    if (employeeChanged && newEmployeeId) {
      await notifyEmployee(
        newEmployeeId,
        'Project Assigned to You',
        `You have been assigned to project "${updated.title}".`
      );
    }

    // Notify employees who have assigned tasks or project ownership (excluding newly notified assignee to avoid duplicate alert)
    try {
      const taskAssignees = await Task.distinct('assignedTo', {
        project: updated._id,
        assignedTo: { $ne: null },
      });
      const recipientIds = new Set(taskAssignees.map((uid) => String(uid)));
      if (newEmployeeId && !employeeChanged) {
        recipientIds.add(newEmployeeId);
      } else if (employeeChanged && newEmployeeId) {
        recipientIds.delete(newEmployeeId);
      }
      if (recipientIds.size > 0) {
        await Notification.insertMany(
          Array.from(recipientIds).map((uid) => ({
            userId: uid,
            title: 'Project Updated',
            message: `Project "${updated.title}" was updated (Status: ${updated.status}).`,
            type: 'info',
            link: '/employee/projects',
          }))
        );
      }
    } catch (_) {}

    return successResponse(res, updated, 'Project updated');
  } catch (err) {
    next(err);
  }
};

// DELETE /api/projects/:id
export const deleteProject = async (req, res, next) => {
  try {
    if (!OBJECT_ID_REGEX.test(String(req.params.id || ''))) {
      return errorResponse(res, 'Invalid project ID', 400);
    }

    const project = await Project.findById(req.params.id);
    if (!project) return errorResponse(res, 'Project not found', 404);

    await Project.findByIdAndDelete(req.params.id);
    await Task.deleteMany({ project: req.params.id });
    await logActivity('project_deleted', req.user.id, project._id, `Project ${project.title} deleted`);
    return successResponse(res, null, 'Project deleted');
  } catch (err) {
    next(err);
  }
};
