import mongoose from 'mongoose';
import Client from '../models/Client.js';
import Notification from '../models/Notification.js';
import Activity from '../models/Activity.js';

export const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;
export const EMPLOYEE_POPULATE_FIELDS = 'name email image jobTitle department';

export const parseOptionalDate = (val, label) => {
  if (val === undefined) return { provided: false, value: undefined };
  if (val === null || val === '') return { provided: true, value: null };
  const parsed = new Date(val);
  if (Number.isNaN(parsed.getTime())) {
    return { error: `Invalid ${label} date format.` };
  }
  return { provided: true, value: parsed };
};

export const validateDateRange = (
  startInput,
  endInput,
  { existingStart = null, existingEnd = null, startLabel = 'start', endLabel = 'end', errorMessage } = {}
) => {
  const s = parseOptionalDate(startInput, startLabel);
  if (s.error) return { valid: false, message: s.error };
  const e = parseOptionalDate(endInput, endLabel);
  if (e.error) return { valid: false, message: e.error };

  const effectiveStart = s.provided ? s.value : existingStart;
  const effectiveEnd = e.provided ? e.value : existingEnd;

  if (effectiveStart && effectiveEnd && new Date(effectiveEnd) < new Date(effectiveStart)) {
    return {
      valid: false,
      message: errorMessage || `Target ${endLabel} date cannot be earlier than ${startLabel} date.`,
    };
  }
  return {
    valid: true,
    ...(s.provided ? { startDate: s.value } : {}),
    ...(e.provided ? { endDate: e.value } : {}),
  };
};

export const validateAssignedEmployee = async (assignedEmployee) => {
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

export const validateAssignedEmployees = async (assignedEmployees) => {
  if (assignedEmployees === undefined) {
    return { valid: true, provided: false, employeeIds: [], users: [] };
  }
  if (assignedEmployees === null) {
    return { valid: true, provided: true, employeeIds: [], users: [] };
  }
  if (!Array.isArray(assignedEmployees)) {
    return {
      valid: false,
      status: 400,
      message: 'Assigned employees must be provided as an array of employee IDs.',
    };
  }

  const dedupedIds = [];
  const seen = new Set();

  for (const item of assignedEmployees) {
    const rawId =
      typeof item === 'string'
        ? item.trim()
        : item && typeof item === 'object' && (item._id || item.id)
        ? String(item._id || item.id).trim()
        : '';

    if (!rawId || !OBJECT_ID_REGEX.test(rawId)) {
      return { valid: false, status: 400, message: 'One or more employee IDs have an invalid format.' };
    }
    if (!seen.has(rawId)) {
      seen.add(rawId);
      dedupedIds.push(rawId);
    }
  }

  if (dedupedIds.length === 0) {
    return { valid: true, provided: true, employeeIds: [], users: [] };
  }

  const objectIds = dedupedIds.map((id) => new mongoose.Types.ObjectId(id));
  const col = mongoose.connection.collection('user');
  const users = await col.find({ _id: { $in: objectIds } }).toArray();

  if (users.length !== dedupedIds.length) {
    return {
      valid: false,
      status: 404,
      message: 'One or more selected employees do not exist.',
    };
  }

  const invalidRoleUser = users.find((u) => String(u.role || '').toUpperCase() !== 'EMPLOYEE');
  if (invalidRoleUser) {
    return {
      valid: false,
      status: 400,
      message: `User "${invalidRoleUser.name || invalidRoleUser.email}" does not have the EMPLOYEE role and cannot be assigned.`,
    };
  }

  const userMap = new Map(users.map((u) => [String(u._id), u]));
  const orderedUsers = dedupedIds.map((id) => userMap.get(id)).filter(Boolean);

  return {
    valid: true,
    provided: true,
    employeeIds: orderedUsers.map((u) => u._id),
    users: orderedUsers,
  };
};

export const getProjectAssignedEmployeeIds = (project) => {
  if (!project) return [];
  const ids = [];
  const seen = new Set();
  if (Array.isArray(project.assignedEmployees)) {
    for (const emp of project.assignedEmployees) {
      const id = emp?._id || emp;
      if (id && !seen.has(String(id))) {
        seen.add(String(id));
        ids.push(String(id));
      }
    }
  }
  if (project.assignedEmployee) {
    const id = project.assignedEmployee?._id || project.assignedEmployee;
    if (id && !seen.has(String(id))) {
      seen.add(String(id));
      ids.push(String(id));
    }
  }
  return ids;
};

/**
 * Resolves the Client document for an authenticated CLIENT user.
 * Links userId if matched by email, or optionally creates one if missing.
 */
export const resolveClientForUser = async (user, { createIfMissing = false } = {}) => {
  if (!user?.id) return null;
  let clientRecord = await Client.findOne({ userId: String(user.id) });
  if (!clientRecord && mongoose.Types.ObjectId.isValid(user.id)) {
    clientRecord = await Client.findOne({ userId: new mongoose.Types.ObjectId(user.id) });
  }
  if (!clientRecord && user.email) {
    clientRecord = await Client.findOne({ email: String(user.email).toLowerCase() });
    if (clientRecord && !clientRecord.userId) {
      clientRecord.userId = String(user.id);
      await clientRecord.save().catch(() => {});
    }
  }
  if (!clientRecord && createIfMissing && user.email) {
    clientRecord = await Client.create({
      fullName: String(user.name || user.email.split('@')[0] || 'Client User').trim(),
      email: String(user.email).toLowerCase(),
      userId: String(user.id),
      status: 'Active',
    });
  }
  return clientRecord;
};

export const notifyUser = async ({ userId, title, message, type = 'info', link = '' }) => {
  if (!userId) return;
  try {
    await Notification.create({
      userId: String(userId),
      title,
      message,
      type,
      link,
    });
  } catch (_) {}
};

export const notifyAllAdmins = async ({ title, message, type = 'info', link = '/admin/project-requests' }) => {
  try {
    const col = mongoose.connection.collection('user');
    const admins = await col
      .find({ role: { $regex: /^admin$/i } }, { projection: { _id: 1 } })
      .toArray();
    if (admins.length === 0) return;
    await Notification.insertMany(
      admins.map((admin) => ({
        userId: String(admin._id),
        title,
        message,
        type,
        link,
      }))
    );
  } catch (_) {}
};

export const logSystemActivity = async (type, userId, targetId, targetModel, description, metadata = {}) => {
  try {
    await Activity.create({ type, userId, targetId, targetModel, description, metadata });
  } catch (_) {}
};

/**
 * Notifies the assigning Admin and the project's Client when an employee updates task status.
 * Looks up Client internally so sensitive client fields never leak into employee HTTP responses.
 */
export const notifyTaskStatusUpdate = async ({ task, project, actorUser, newStatus }) => {
  if (!task || !actorUser) return;
  try {
    const actorId = String(actorUser.id || '');
    const actorName = actorUser.name || 'Assigned team member';
    const projectObj = project && typeof project === 'object' ? project : null;
    const projectId = projectObj?._id || task.project?._id || task.project;
    let projectTitle = projectObj?.title || '';
    let clientRef = projectObj?.client?._id || projectObj?.client || null;

    if ((!projectTitle || !clientRef) && projectId) {
      const ProjectModel = mongoose.models.Project;
      if (ProjectModel) {
        const loadedProj = await ProjectModel.findById(projectId).select('title client').lean();
        if (loadedProj) {
          projectTitle = projectTitle || loadedProj.title;
          clientRef = clientRef || loadedProj.client;
        }
      }
    }
    projectTitle = projectTitle || 'Project';

    const updatedAtLabel =
      new Date().toLocaleString('en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'UTC',
      }) + ' UTC';
    const notifType = newStatus === 'Done' ? 'success' : 'info';
    const notifiedIds = new Set();

    // 1. Notify assigning Admin (or all admins if assignedBy is missing)
    const assignedById = task.assignedBy?._id || task.assignedBy;
    if (assignedById && String(assignedById) !== actorId) {
      const adminId = String(assignedById);
      notifiedIds.add(adminId);
      await notifyUser({
        userId: adminId,
        title: 'Task Status Updated',
        message: `${actorName} updated "${task.title}" on "${projectTitle}" to ${newStatus} (${updatedAtLabel}).`,
        type: notifType,
        link: '/admin/tasks',
      });
    } else if (!assignedById) {
      await notifyAllAdmins({
        title: 'Task Status Updated',
        message: `${actorName} updated "${task.title}" on "${projectTitle}" to ${newStatus} (${updatedAtLabel}).`,
        type: notifType,
        link: '/admin/tasks',
      });
    }

    // 2. Notify associated Client
    if (clientRef) {
      const clientDoc = await Client.findById(clientRef).select('userId email').lean();
      let clientUserId = clientDoc?.userId ? String(clientDoc.userId) : null;

      if (!clientUserId && clientDoc?.email) {
        const col = mongoose.connection.collection('user');
        const matchedUser = await col.findOne(
          { email: String(clientDoc.email).toLowerCase() },
          { projection: { _id: 1, id: 1 } }
        );
        if (matchedUser) {
          clientUserId = String(matchedUser._id || matchedUser.id);
        }
      }

      if (clientUserId && clientUserId !== actorId && !notifiedIds.has(clientUserId)) {
        notifiedIds.add(clientUserId);
        await notifyUser({
          userId: clientUserId,
          title: 'Project Task Updated',
          message: `${actorName} updated "${task.title}" on project "${projectTitle}" to ${newStatus} (${updatedAtLabel}).`,
          type: notifType,
          link: projectId ? `/client/projects?projectId=${projectId}` : '/client/tasks',
        });
      }
    }
  } catch (_) {}
};
