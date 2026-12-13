import mongoose from 'mongoose';
import Task from '../models/Task.js';
import Project from '../models/Project.js';
import Activity from '../models/Activity.js';
import Notification from '../models/Notification.js';
import { successResponse, errorResponse } from '../utils/response.js';
import { escapeRegex } from '../utils/regex.js';
import { getProjectAssignedEmployeeIds } from '../utils/projectHelpers.js';

const getAssigneeObjectId = (userId) =>
  mongoose.Types.ObjectId.isValid(userId) ? new mongoose.Types.ObjectId(userId) : userId;

const getUserCollection = () => mongoose.connection.collection('user');

const buildUserFilter = (id) => {
  const filters = [{ _id: id }, { id: id }];
  if (mongoose.Types.ObjectId.isValid(id)) {
    filters.push({ _id: new mongoose.Types.ObjectId(id) });
  }
  return { $or: filters };
};

const sanitizeEmployeeProfile = (user) => {
  if (!user) return null;
  const { password, ...safe } = user;
  return {
    ...safe,
    role: String(safe.role || 'EMPLOYEE').toUpperCase(),
  };
};

const ALLOWED_TASK_STATUSES = ['Todo', 'In Progress', 'Review', 'Done', 'Cancelled'];

// GET /api/employee/dashboard  (EMPLOYEE only)
export const getEmployeeDashboard = async (req, res, next) => {
  try {
    const assigneeId = getAssigneeObjectId(req.user.id);
    const now = new Date();
    const col = getUserCollection();

    const [tasks, assignedProjects, unreadNotifications, recentNotifications, profileDoc] = await Promise.all([
      Task.find({ assignedTo: assigneeId })
        .populate({
          path: 'project',
          select: 'title status priority startDate endDate client assignedEmployee assignedEmployees',
          populate: { path: 'client', select: 'fullName company' },
        })
        .populate('assignedBy', 'name email')
        .sort({ dueDate: 1, createdAt: -1 }),
      Project.find({ $or: [{ assignedEmployees: assigneeId }, { assignedEmployee: assigneeId }] })
        .select('title description status priority startDate endDate client assignedEmployee assignedEmployees category')
        .populate('client', 'fullName company')
        .populate('assignedEmployees', 'name email image jobTitle department')
        .sort({ endDate: 1, createdAt: -1 }),
      Notification.countDocuments({ userId: String(req.user.id), isRead: false }),
      Notification.find({ userId: String(req.user.id) }).sort({ createdAt: -1 }).limit(5),
      col.findOne(buildUserFilter(req.user.id), { projection: { password: 0 } }),
    ]);

    const totalTasks = tasks.length;
    const pendingTasks = tasks.filter((t) => t.status === 'Todo' || t.status === 'Review').length;
    const inProgressTasks = tasks.filter((t) => t.status === 'In Progress').length;
    const completedTasks = tasks.filter((t) => t.status === 'Done').length;
    const overdueTasks = tasks.filter(
      (t) => t.dueDate && new Date(t.dueDate) < now && t.status !== 'Done' && t.status !== 'Cancelled'
    ).length;

    // Collect distinct projects from direct project assignment and assigned tasks
    const projectMap = new Map();
    for (const p of assignedProjects) {
      const pid = String(p._id);
      projectMap.set(pid, {
        _id: p._id,
        title: p.title,
        description: p.description,
        category: p.category || '',
        status: p.status,
        priority: p.priority,
        startDate: p.startDate,
        endDate: p.endDate,
        client: p.client || null,
        assignedEmployees: p.assignedEmployees || [],
        isDirectAssignment: true,
        assignedTasksCount: 0,
        completedTasksCount: 0,
        progress: 0,
      });
    }

    for (const t of tasks) {
      if (t.project && t.project._id) {
        const pid = String(t.project._id);
        if (!projectMap.has(pid)) {
          projectMap.set(pid, {
            _id: t.project._id,
            title: t.project.title,
            description: t.project.description,
            status: t.project.status,
            priority: t.project.priority,
            startDate: t.project.startDate,
            endDate: t.project.endDate,
            client: t.project.client || null,
            isDirectAssignment: getProjectAssignedEmployeeIds(t.project).includes(String(req.user.id)),
            assignedTasksCount: 0,
            completedTasksCount: 0,
            progress: 0,
          });
        }
        const entry = projectMap.get(pid);
        entry.assignedTasksCount += 1;
        if (t.status === 'Done') entry.completedTasksCount += 1;
        entry.progress =
          entry.assignedTasksCount > 0
            ? Math.round((entry.completedTasksCount / entry.assignedTasksCount) * 100)
            : 0;
      }
    }

    // For directly assigned projects without employee-specific tasks, include project-level task progress if tasks exist
    if (assignedProjects.length > 0) {
      const directIds = assignedProjects.map((p) => p._id);
      const projectTasks = await Task.find({ project: { $in: directIds } })
        .select('project status')
        .lean();
      const directStats = new Map();
      for (const pt of projectTasks) {
        const pid = String(pt.project);
        if (!directStats.has(pid)) directStats.set(pid, { total: 0, done: 0 });
        const s = directStats.get(pid);
        s.total += 1;
        if (pt.status === 'Done') s.done += 1;
      }
      for (const [pid, s] of directStats.entries()) {
        const entry = projectMap.get(pid);
        if (entry && entry.assignedTasksCount === 0 && s.total > 0) {
          entry.assignedTasksCount = s.total;
          entry.completedTasksCount = s.done;
          entry.progress = Math.round((s.done / s.total) * 100);
        }
      }
    }

    const projects = Array.from(projectMap.values());

    return successResponse(res, {
      profile: sanitizeEmployeeProfile(profileDoc) || {
        _id: req.user.id,
        name: req.user.name,
        email: req.user.email,
        image: req.user.image || '',
        role: 'EMPLOYEE',
      },
      summary: {
        totalTasks,
        pendingTasks,
        inProgressTasks,
        completedTasks,
        overdueTasks,
        totalProjects: projects.length,
        unreadNotifications,
      },
      recentTasks: tasks.slice(0, 6),
      projects,
      recentNotifications,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/employee/tasks  (EMPLOYEE only)
export const getEmployeeTasks = async (req, res, next) => {
  try {
    const assigneeId = getAssigneeObjectId(req.user.id);
    const filter = { assignedTo: assigneeId };

    if (typeof req.query.status === 'string' && req.query.status.trim()) {
      filter.status = req.query.status.trim();
    }
    if (typeof req.query.priority === 'string' && req.query.priority.trim()) {
      filter.priority = req.query.priority.trim();
    }
    if (typeof req.query.project === 'string' && mongoose.Types.ObjectId.isValid(req.query.project)) {
      filter.project = new mongoose.Types.ObjectId(req.query.project);
    }
    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const searchRegex = { $regex: escapeRegex(req.query.search.trim()), $options: 'i' };
      filter.$or = [{ title: searchRegex }, { description: searchRegex }];
    }

    const tasks = await Task.find(filter)
      .populate({
        path: 'project',
        select: 'title status priority startDate endDate client',
        populate: { path: 'client', select: 'fullName company' },
      })
      .populate('assignedTo', 'name email image jobTitle department')
      .populate('assignedBy', 'name email')
      .sort({ dueDate: 1, createdAt: -1 });

    return successResponse(res, tasks, 'Employee tasks fetched');
  } catch (err) {
    next(err);
  }
};

// GET /api/employee/tasks/:id  (EMPLOYEE only — own assigned task)
export const getEmployeeTask = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return errorResponse(res, 'Invalid task ID', 400);
    }

    const task = await Task.findById(req.params.id)
      .populate({
        path: 'project',
        select: 'title description status priority startDate endDate client',
        populate: { path: 'client', select: 'fullName company' },
      })
      .populate('assignedTo', 'name email image jobTitle department')
      .populate('assignedBy', 'name email');

    if (!task) return errorResponse(res, 'Task not found', 404);

    const assigneeId = task.assignedTo?._id || task.assignedTo;
    if (!assigneeId || String(assigneeId) !== String(req.user.id)) {
      return errorResponse(res, 'Forbidden – this task is not assigned to you', 403);
    }

    return successResponse(res, task, 'Task fetched');
  } catch (err) {
    next(err);
  }
};

// PATCH /api/employee/tasks/:id/status  (EMPLOYEE only — own assigned task status update)
export const updateEmployeeTaskStatus = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return errorResponse(res, 'Invalid task ID', 400);
    }

    const task = await Task.findById(req.params.id);
    if (!task) return errorResponse(res, 'Task not found', 404);

    if (!task.assignedTo || String(task.assignedTo) !== String(req.user.id)) {
      return errorResponse(res, 'Forbidden – you can only update tasks assigned to you', 403);
    }

    const { status } = req.body;
    if (!status || !ALLOWED_TASK_STATUSES.includes(status)) {
      return errorResponse(
        res,
        `Invalid status. Must be one of: ${ALLOWED_TASK_STATUSES.join(', ')}`,
        400
      );
    }

    task.status = status;
    await task.save();

    const populated = await task.populate([
      {
        path: 'project',
        select: 'title status priority startDate endDate client',
        populate: { path: 'client', select: 'fullName company' },
      },
      { path: 'assignedTo', select: 'name email image jobTitle department' },
      { path: 'assignedBy', select: 'name email' },
    ]);

    await Activity.create({
      type: 'task_updated',
      userId: req.user.id,
      targetId: task._id,
      targetModel: 'Task',
      description: `Employee updated task status to ${status}`,
    }).catch(() => {});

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
  } catch (err) {
    next(err);
  }
};

// GET /api/employee/projects  (EMPLOYEE only)
export const getEmployeeProjects = async (req, res, next) => {
  try {
    const assigneeId = getAssigneeObjectId(req.user.id);
    const [assignedProjects, myTasks] = await Promise.all([
      Project.find({ $or: [{ assignedEmployees: assigneeId }, { assignedEmployee: assigneeId }] })
        .select('_id')
        .lean(),
      Task.find({ assignedTo: assigneeId })
        .select('title status priority dueDate project assignedTo')
        .sort({ dueDate: 1, createdAt: -1 })
        .lean(),
    ]);

    const directlyAssignedIds = new Set(assignedProjects.map((p) => String(p._id)));
    const allProjectIds = new Set(directlyAssignedIds);
    for (const t of myTasks) {
      if (t.project) allProjectIds.add(String(t.project));
    }

    if (allProjectIds.size === 0) {
      return successResponse(res, [], 'No projects assigned');
    }

    const projectConditions = [
      { _id: { $in: Array.from(allProjectIds).map((id) => new mongoose.Types.ObjectId(id)) } },
    ];
    if (typeof req.query.status === 'string' && req.query.status.trim()) {
      projectConditions.push({ status: req.query.status.trim() });
    }
    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const searchRegex = { $regex: escapeRegex(req.query.search.trim()), $options: 'i' };
      projectConditions.push({ $or: [{ title: searchRegex }, { description: searchRegex }] });
    }

    const projects = await Project.find({ $and: projectConditions })
      .select(
        'title description category requirements client assignedEmployee assignedEmployees startDate endDate priority status tags createdAt updatedAt'
      )
      .populate('client', 'fullName company')
      .populate('assignedEmployee', 'name email image jobTitle department')
      .populate('assignedEmployees', 'name email image jobTitle department')
      .sort({ endDate: 1, createdAt: -1 })
      .lean();

    // For directly assigned projects, include all tasks associated with those projects
    const directProjectTasks =
      directlyAssignedIds.size > 0
        ? await Task.find({
            project: { $in: Array.from(directlyAssignedIds).map((id) => new mongoose.Types.ObjectId(id)) },
          })
            .select('title status priority dueDate project assignedTo')
            .populate('assignedTo', 'name email')
            .sort({ dueDate: 1, createdAt: -1 })
            .lean()
        : [];

    const statsByProject = new Map();
    const accumulateTask = (t) => {
      if (!t.project) return;
      const pid = String(t.project);
      if (!statsByProject.has(pid)) {
        statsByProject.set(pid, {
          total: 0,
          done: 0,
          inProgress: 0,
          pending: 0,
          tasks: [],
        });
      }
      const s = statsByProject.get(pid);
      s.total += 1;
      if (t.status === 'Done') s.done += 1;
      else if (t.status === 'In Progress') s.inProgress += 1;
      else if (t.status === 'Todo' || t.status === 'Review') s.pending += 1;
      s.tasks.push(t);
    };

    for (const t of directProjectTasks) {
      accumulateTask(t);
    }
    for (const t of myTasks) {
      if (!directlyAssignedIds.has(String(t.project))) {
        accumulateTask(t);
      }
    }

    const enriched = projects.map((p) => {
      const stats = statsByProject.get(String(p._id)) || {
        total: 0,
        done: 0,
        inProgress: 0,
        pending: 0,
        tasks: [],
      };
      const taskProgress = stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0;
      return {
        ...p,
        isDirectAssignment: directlyAssignedIds.has(String(p._id)),
        myTaskCount: stats.total,
        myCompletedTaskCount: stats.done,
        myInProgressTaskCount: stats.inProgress,
        myPendingTaskCount: stats.pending,
        myTaskProgress: taskProgress,
        myTasks: stats.tasks,
      };
    });

    return successResponse(res, enriched, 'Employee projects fetched');
  } catch (err) {
    next(err);
  }
};

// GET /api/employee/projects/:id  (EMPLOYEE only — authorized projects only)
export const getEmployeeProject = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return errorResponse(res, 'Invalid project ID', 400);
    }

    const project = await Project.findById(req.params.id)
      .select(
        'title description category requirements client assignedEmployee assignedEmployees startDate endDate priority status tags createdAt updatedAt'
      )
      .populate('client', 'fullName company')
      .populate('assignedEmployee', 'name email image jobTitle department')
      .populate('assignedEmployees', 'name email image jobTitle department')
      .lean();

    if (!project) return errorResponse(res, 'Project not found', 404);

    const assigneeId = getAssigneeObjectId(req.user.id);
    const isProjectAssignee = getProjectAssignedEmployeeIds(project).includes(String(req.user.id));

    const taskFilter = isProjectAssignee
      ? { project: req.params.id }
      : { project: req.params.id, assignedTo: assigneeId };

    const projectTasks = await Task.find(taskFilter)
      .select('title description status priority dueDate assignedTo createdAt updatedAt')
      .populate('assignedTo', 'name email')
      .sort({ dueDate: 1, createdAt: -1 })
      .lean();

    if (!isProjectAssignee && projectTasks.length === 0) {
      return errorResponse(res, 'Forbidden – you are not assigned to this project', 403);
    }

    const doneCount = projectTasks.filter((t) => t.status === 'Done').length;
    const progress = projectTasks.length > 0 ? Math.round((doneCount / projectTasks.length) * 100) : 0;

    return successResponse(res, {
      ...project,
      isDirectAssignment: Boolean(isProjectAssignee),
      myTaskCount: projectTasks.length,
      myCompletedTaskCount: doneCount,
      myTaskProgress: progress,
      myTasks: projectTasks,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/employee/profile  (EMPLOYEE only)
export const getEmployeeProfile = async (req, res, next) => {
  try {
    const col = getUserCollection();
    const user = await col.findOne(buildUserFilter(req.user.id), { projection: { password: 0 } });
    if (!user) return errorResponse(res, 'Employee profile not found', 404);
    return successResponse(res, sanitizeEmployeeProfile(user));
  } catch (err) {
    next(err);
  }
};

// PATCH /api/employee/profile  (EMPLOYEE only)
export const updateEmployeeProfile = async (req, res, next) => {
  try {
    if (req.body.role !== undefined) {
      return errorResponse(res, 'Forbidden – you cannot change your own role', 403);
    }

    const allowed = ['name', 'phone', 'jobTitle', 'department', 'image'];
    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        updates[key] = typeof req.body[key] === 'string' ? req.body[key].trim() : req.body[key];
      }
    }

    if (updates.name !== undefined && !updates.name) {
      return errorResponse(res, 'Name cannot be empty', 400);
    }

    if (Object.keys(updates).length === 0) {
      return errorResponse(res, 'No valid profile fields provided for update', 400);
    }

    const col = getUserCollection();
    const result = await col.findOneAndUpdate(
      buildUserFilter(req.user.id),
      { $set: { ...updates, updatedAt: new Date() } },
      { returnDocument: 'after', projection: { password: 0 } }
    );
    const updated = sanitizeEmployeeProfile(result?.value || result);
    if (!updated) return errorResponse(res, 'Employee profile not found', 404);

    await Activity.create({
      type: 'user_updated',
      userId: req.user.id,
      targetId: updated._id,
      targetModel: 'User',
      description: `Employee ${updated.name} updated profile`,
    }).catch(() => {});

    return successResponse(res, updated, 'Profile updated');
  } catch (err) {
    next(err);
  }
};
