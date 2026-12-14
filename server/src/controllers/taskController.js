import mongoose from 'mongoose';
import Task from '../models/Task.js';
import Project from '../models/Project.js';
import Client from '../models/Client.js';
import Activity from '../models/Activity.js';
import Notification from '../models/Notification.js';
import { successResponse, errorResponse } from '../utils/response.js';
import { escapeRegex } from '../utils/regex.js';
import {
  OBJECT_ID_REGEX,
  notifyTaskStatusUpdate,
  validateAssignedEmployee,
} from '../utils/projectHelpers.js';

const ALLOWED_TASK_STATUSES = ['Todo', 'In Progress', 'Review', 'Done', 'Cancelled'];

const TASK_PROJECT_POPULATE = {
  path: 'project',
  select: 'title status endDate client assignedEmployee assignedEmployees',
  populate: [
    { path: 'client', select: 'fullName company' },
    { path: 'assignedEmployee', select: 'name email' },
    { path: 'assignedEmployees', select: 'name email' },
  ],
};

const pickTaskFields = (body) => {
  const allowed = ['title', 'description', 'project', 'assignedTo', 'dueDate', 'priority', 'status'];
  const payload = {};
  for (const key of allowed) {
    if (body[key] !== undefined) {
      payload[key] = body[key];
    }
  }
  return payload;
};

const logActivity = async (type, userId, targetId, description, metadata = {}) => {
  try {
    await Activity.create({ type, userId, targetId, targetModel: 'Task', description, metadata });
  } catch (_) {}
};

const notifyAssignee = async (employeeId, title, message) => {
  if (!employeeId) return;
  try {
    await Notification.create({
      userId: String(employeeId),
      title,
      message,
      type: 'info',
      link: '/employee/tasks',
    });
  } catch (_) {}
};

// Validate that assignedTo is a real EMPLOYEE user via shared helper
const validateAssignee = async (assignedTo) => {
  const check = await validateAssignedEmployee(assignedTo);
  if (!check.valid) {
    return { valid: false, status: check.status || 400, message: check.message };
  }
  return { valid: true, employeeId: check.employeeId, user: check.user };
};

// Resolve project IDs for CLIENT role
const getClientProjectIds = async (user) => {
  let clientRecord = await Client.findOne({ userId: user.id });
  if (!clientRecord && user.email) {
    clientRecord = await Client.findOne({ email: user.email.toLowerCase() });
    if (clientRecord && !clientRecord.userId) {
      clientRecord.userId = user.id;
      await clientRecord.save().catch(() => {});
    }
  }
  if (!clientRecord) return [];
  const projects = await Project.find({ client: clientRecord._id }, '_id');
  return projects.map((p) => p._id);
};

// GET /api/tasks
export const getTasks = async (req, res, next) => {
  try {
    const role = (req.user.role || '').toUpperCase();
    let filter = {};

    if (role === 'CLIENT') {
      const projectIds = await getClientProjectIds(req.user);
      filter.project = { $in: projectIds };
    } else if (role === 'EMPLOYEE') {
      filter.assignedTo = mongoose.Types.ObjectId.isValid(req.user.id)
        ? new mongoose.Types.ObjectId(req.user.id)
        : req.user.id;
    } else {
      if (typeof req.query.project === 'string' && req.query.project.trim()) {
        if (!OBJECT_ID_REGEX.test(req.query.project.trim())) {
          return errorResponse(res, 'Invalid project filter ID', 400);
        }
        filter.project = req.query.project.trim();
      }
      if (typeof req.query.assignedTo === 'string' && req.query.assignedTo.trim()) {
        if (!OBJECT_ID_REGEX.test(req.query.assignedTo.trim())) {
          return errorResponse(res, 'Invalid assignee filter ID', 400);
        }
        filter.assignedTo = req.query.assignedTo.trim();
      }
    }

    if (typeof req.query.status === 'string' && req.query.status.trim()) {
      filter.status = req.query.status.trim();
    }

    if (typeof req.query.priority === 'string' && req.query.priority.trim()) {
      filter.priority = req.query.priority.trim();
    }

    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const searchRegex = { $regex: escapeRegex(req.query.search.trim()), $options: 'i' };
      filter.$or = [{ title: searchRegex }, { description: searchRegex }];
    }

    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 20);
    const skip = (page - 1) * limit;

    const [tasks, total] = await Promise.all([
      Task.find(filter)
        .populate({
          path: 'project',
          select: 'title status endDate client assignedEmployee assignedEmployees',
          populate: [
            { path: 'client', select: 'fullName company' },
            { path: 'assignedEmployee', select: 'name email' },
            { path: 'assignedEmployees', select: 'name email' },
          ],
        })
        .populate('assignedTo', 'name email image jobTitle department')
        .populate('assignedBy', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Task.countDocuments(filter),
    ]);

    return successResponse(res, tasks, 'Tasks fetched', 200, { total, page, limit });
  } catch (err) {
    next(err);
  }
};

// GET /api/tasks/:id
export const getTask = async (req, res, next) => {
  try {
    if (!OBJECT_ID_REGEX.test(String(req.params.id || ''))) {
      return errorResponse(res, 'Invalid task ID', 400);
    }
    const task = await Task.findById(req.params.id)
      .populate('project')
      .populate('assignedTo', 'name email image jobTitle department');
    if (!task) return errorResponse(res, 'Task not found', 404);

    const role = (req.user.role || '').toUpperCase();
    if (role === 'CLIENT') {
      const projectIds = await getClientProjectIds(req.user);
      if (!task.project || !projectIds.some((id) => String(id) === String(task.project._id))) {
        return errorResponse(res, 'Forbidden', 403);
      }
    } else if (role === 'EMPLOYEE') {
      const assigneeId = task.assignedTo?._id || task.assignedTo;
      if (!assigneeId || String(assigneeId) !== String(req.user.id)) {
        return errorResponse(res, 'Forbidden – this task is not assigned to you', 403);
      }
    }

    return successResponse(res, task);
  } catch (err) {
    next(err);
  }
};

// POST /api/tasks
export const createTask = async (req, res, next) => {
  try {
    const payload = pickTaskFields(req.body);
    const { assignedTo, project } = payload;

    if (!payload.title || !String(payload.title).trim()) {
      return errorResponse(res, 'Task title is required.', 400);
    }
    payload.title = String(payload.title).trim();

    if (typeof project !== 'string' || !OBJECT_ID_REGEX.test(project.trim())) {
      return errorResponse(res, 'Valid project ID is required.', 400);
    }
    const projectId = project.trim();
    payload.project = projectId;
    const existingProject = await Project.findById(projectId);
    if (!existingProject) {
      return errorResponse(res, 'Selected project does not exist.', 404);
    }

    if (payload.dueDate !== undefined) {
      if (payload.dueDate === null || payload.dueDate === '') {
        payload.dueDate = null;
      } else {
        const parsedDue = new Date(payload.dueDate);
        if (Number.isNaN(parsedDue.getTime())) {
          return errorResponse(res, 'Invalid due date format.', 400);
        }
        payload.dueDate = parsedDue;
      }
    }

    if (assignedTo !== undefined && assignedTo !== null && assignedTo !== '') {
      const check = await validateAssignee(assignedTo);
      if (!check.valid) return errorResponse(res, check.message, check.status || 400);
      payload.assignedTo = check.employeeId;
    } else {
      payload.assignedTo = null;
    }

    const task = await Task.create({
      ...payload,
      assignedBy: req.user.id,
    });
    const populated = await task.populate([
      TASK_PROJECT_POPULATE,
      { path: 'assignedTo', select: 'name email image jobTitle department' },
    ]);

    await logActivity('task_created', req.user.id, task._id, `Task ${task.title} created`);
    if (payload.assignedTo) {
      await notifyAssignee(
        payload.assignedTo,
        'New Task Assigned',
        `You have been assigned "${task.title}" on project "${existingProject.title}".`
      );
    }

    return successResponse(res, populated, 'Task created', 201);
  } catch (err) {
    next(err);
  }
};

// PUT /api/tasks/:id
export const updateTask = async (req, res, next) => {
  try {
    if (!OBJECT_ID_REGEX.test(String(req.params.id || ''))) {
      return errorResponse(res, 'Invalid task ID', 400);
    }
    const task = await Task.findById(req.params.id);
    if (!task) return errorResponse(res, 'Task not found', 404);

    const role = (req.user.role || '').toUpperCase();

    if (role === 'CLIENT') {
      const projectIds = await getClientProjectIds(req.user);
      if (!projectIds.some((id) => String(id) === String(task.project))) {
        return errorResponse(res, 'Forbidden – deliverable does not belong to your projects', 403);
      }
      const { status } = req.body;
      if (!status || !ALLOWED_TASK_STATUSES.includes(status)) {
        return errorResponse(
          res,
          `Only a valid status may be updated by client (${ALLOWED_TASK_STATUSES.join(', ')})`,
          400
        );
      }
      task.status = status;
      await task.save();
      const populated = await task.populate([
        { path: 'project', select: 'title status endDate' },
        { path: 'assignedTo', select: 'name email image jobTitle department' },
        { path: 'assignedBy', select: 'name email' },
      ]);
      await logActivity('task_updated', req.user.id, task._id, `Task status updated to ${status}`);
      return successResponse(res, populated, 'Task status updated');
    }

    if (role === 'EMPLOYEE') {
      if (!task.assignedTo || String(task.assignedTo) !== String(req.user.id)) {
        return errorResponse(res, 'Forbidden – you can only update tasks assigned to you', 403);
      }
      const { status } = req.body;
      if (!status || !ALLOWED_TASK_STATUSES.includes(status)) {
        return errorResponse(res, 'Employees may only update task status to a valid status', 400);
      }
      task.status = status;
      await task.save();
      const populated = await task.populate([
        { path: 'project', select: 'title status endDate' },
        { path: 'assignedTo', select: 'name email image jobTitle department' },
        { path: 'assignedBy', select: 'name email' },
      ]);
      await logActivity('task_updated', req.user.id, task._id, `Employee updated task status to ${status}`);
      await notifyTaskStatusUpdate({
        task: populated,
        project: populated.project,
        actorUser: req.user,
        newStatus: status,
      });
      return successResponse(res, populated, 'Task status updated');
    }

    // Admin can update whitelisted task fields
    const payload = pickTaskFields(req.body);
    const { assignedTo, project } = payload;
    const previousAssignee = task.assignedTo ? String(task.assignedTo) : null;

    if (payload.title !== undefined) {
      if (!String(payload.title).trim()) {
        return errorResponse(res, 'Task title cannot be empty.', 400);
      }
      payload.title = String(payload.title).trim();
    }

    if (project !== undefined) {
      if (typeof project !== 'string' || !OBJECT_ID_REGEX.test(project.trim())) {
        return errorResponse(res, 'Valid project ID is required.', 400);
      }
      payload.project = project.trim();
      const existingProject = await Project.findById(payload.project);
      if (!existingProject) {
        return errorResponse(res, 'Selected project does not exist.', 404);
      }
    }

    if (payload.dueDate !== undefined) {
      if (payload.dueDate === null || payload.dueDate === '') {
        payload.dueDate = null;
      } else {
        const parsedDue = new Date(payload.dueDate);
        if (Number.isNaN(parsedDue.getTime())) {
          return errorResponse(res, 'Invalid due date format.', 400);
        }
        payload.dueDate = parsedDue;
      }
    }

    if (assignedTo !== undefined) {
      if (assignedTo !== null && assignedTo !== '') {
        const check = await validateAssignee(assignedTo);
        if (!check.valid) return errorResponse(res, check.message, check.status || 400);
        payload.assignedTo = check.employeeId;
      } else {
        payload.assignedTo = null;
      }
    }

    const updated = await Task.findByIdAndUpdate(req.params.id, payload, {
      new: true,
      runValidators: true,
    }).populate([
      TASK_PROJECT_POPULATE,
      { path: 'assignedTo', select: 'name email image jobTitle department' },
    ]);

    await logActivity('task_updated', req.user.id, updated._id, `Task ${updated.title} updated`);
    if (assignedTo && String(assignedTo) !== previousAssignee) {
      await notifyAssignee(
        assignedTo,
        'Task Assigned to You',
        `You have been assigned "${updated.title}".`
      );
    }

    return successResponse(res, updated, 'Task updated');
  } catch (err) {
    next(err);
  }
};

// DELETE /api/tasks/:id
export const deleteTask = async (req, res, next) => {
  try {
    if (!OBJECT_ID_REGEX.test(String(req.params.id || ''))) {
      return errorResponse(res, 'Invalid task ID', 400);
    }
    const task = await Task.findById(req.params.id);
    if (!task) return errorResponse(res, 'Task not found', 404);

    await Task.findByIdAndDelete(req.params.id);
    await logActivity('task_deleted', req.user.id, task._id, `Task ${task.title} deleted`);
    return successResponse(res, null, 'Task deleted');
  } catch (err) {
    next(err);
  }
};
