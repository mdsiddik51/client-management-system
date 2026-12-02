import mongoose from 'mongoose';
import Task from '../models/Task.js';
import Project from '../models/Project.js';
import Client from '../models/Client.js';
import Activity from '../models/Activity.js';
import Notification from '../models/Notification.js';
import { successResponse, errorResponse } from '../utils/response.js';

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

// Validate that assignedTo is a real EMPLOYEE user
const validateAssignee = async (assignedTo) => {
  if (!assignedTo) return { valid: true };
  if (!mongoose.Types.ObjectId.isValid(assignedTo)) {
    return { valid: false, message: 'Invalid employee ID format.' };
  }
  const col = mongoose.connection.collection('user');
  const user = await col.findOne({
    _id: new mongoose.Types.ObjectId(assignedTo),
    role: { $regex: /^employee$/i },
  });
  if (!user) {
    return { valid: false, message: 'Selected employee does not exist or does not have the EMPLOYEE role.' };
  }
  return { valid: true, user };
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
      if (req.query.project) filter.project = req.query.project;
      if (req.query.assignedTo) filter.assignedTo = req.query.assignedTo;
    }

    if (req.query.status) {
      filter.status = req.query.status;
    }

    if (req.query.priority) {
      filter.priority = req.query.priority;
    }

    if (req.query.search) {
      const searchRegex = { $regex: req.query.search, $options: 'i' };
      filter.$or = [{ title: searchRegex }, { description: searchRegex }];
    }

    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 20);
    const skip = (page - 1) * limit;

    const [tasks, total] = await Promise.all([
      Task.find(filter)
        .populate('project', 'title status endDate')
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
    const { assignedTo, project, ...rest } = req.body;

    if (!project || !mongoose.Types.ObjectId.isValid(project)) {
      return errorResponse(res, 'Valid project ID is required.', 400);
    }
    const existingProject = await Project.findById(project);
    if (!existingProject) {
      return errorResponse(res, 'Selected project does not exist.', 404);
    }

    if (assignedTo) {
      const check = await validateAssignee(assignedTo);
      if (!check.valid) return errorResponse(res, check.message, 400);
    }

    const task = await Task.create({
      ...rest,
      project,
      assignedTo: assignedTo || null,
      assignedBy: req.user.id,
    });
    const populated = await task.populate([
      { path: 'project', select: 'title' },
      { path: 'assignedTo', select: 'name email image jobTitle department' },
    ]);

    await logActivity('task_created', req.user.id, task._id, `Task ${task.title} created`);
    if (assignedTo) {
      await notifyAssignee(
        assignedTo,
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
    const task = await Task.findById(req.params.id);
    if (!task) return errorResponse(res, 'Task not found', 404);

    const role = (req.user.role || '').toUpperCase();

    if (role === 'CLIENT') {
      const projectIds = await getClientProjectIds(req.user);
      if (!projectIds.some((id) => String(id) === String(task.project))) {
        return errorResponse(res, 'Forbidden – deliverable does not belong to your projects', 403);
      }
      const { status } = req.body;
      if (!status) {
        return errorResponse(res, 'Only status can be updated by client', 400);
      }
      task.status = status;
      await task.save();
      await logActivity('task_updated', req.user.id, task._id, `Task status updated to ${status}`);
      return successResponse(res, task, 'Task status updated');
    }

    if (role === 'EMPLOYEE') {
      if (!task.assignedTo || String(task.assignedTo) !== String(req.user.id)) {
        return errorResponse(res, 'Forbidden – you can only update tasks assigned to you', 403);
      }
      const { status } = req.body;
      if (!status || !['Todo', 'In Progress', 'Review', 'Done', 'Cancelled'].includes(status)) {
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
      if (task.assignedBy && String(task.assignedBy) !== String(req.user.id)) {
        await Notification.create({
          userId: String(task.assignedBy),
          title: 'Task Status Updated',
          message: `${req.user.name || 'An employee'} updated "${task.title}" to ${status}.`,
          type: status === 'Done' ? 'success' : 'info',
          link: '/admin/tasks',
        }).catch(() => {});
      }
      return successResponse(res, populated, 'Task status updated');
    }

    // Admin can update all task fields
    const { assignedTo, ...rest } = req.body;
    const previousAssignee = task.assignedTo ? String(task.assignedTo) : null;

    if (assignedTo !== undefined) {
      if (assignedTo) {
        const check = await validateAssignee(assignedTo);
        if (!check.valid) return errorResponse(res, check.message, 400);
      }
      rest.assignedTo = assignedTo || null;
    }

    const updated = await Task.findByIdAndUpdate(req.params.id, rest, {
      new: true,
      runValidators: true,
    }).populate([
      { path: 'project', select: 'title' },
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
    const task = await Task.findById(req.params.id);
    if (!task) return errorResponse(res, 'Task not found', 404);

    await Task.findByIdAndDelete(req.params.id);
    await logActivity('task_deleted', req.user.id, task._id, `Task ${task.title} deleted`);
    return successResponse(res, null, 'Task deleted');
  } catch (err) {
    next(err);
  }
};
