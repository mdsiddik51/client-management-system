import mongoose from 'mongoose';
import Activity from '../models/Activity.js';
import Project from '../models/Project.js';
import Task from '../models/Task.js';
import { getAuth } from '../lib/betterAuth.js';
import { successResponse, errorResponse } from '../utils/response.js';
import { escapeRegex } from '../utils/regex.js';

// Better Auth stores users in the 'user' collection (singular)
const getUserCollection = () => mongoose.connection.collection('user');

// Never expose password or sensitive fields in API responses
const sanitizeUser = (user) => {
  if (!user) return null;
  const { password, ...safeUser } = user;
  return {
    ...safeUser,
    role: String(safeUser.role || 'CLIENT').toUpperCase(),
  };
};

const buildUserFilter = (id) => {
  const filters = [{ _id: id }, { id: id }];
  try {
    if (mongoose.Types.ObjectId.isValid(id)) {
      filters.push({ _id: new mongoose.Types.ObjectId(id) });
    }
  } catch {}
  return { $or: filters };
};

// GET /api/users  (ADMIN only)
export const listUsers = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 20);
    const skip = (page - 1) * limit;

    const col = getUserCollection();
    const [users, total] = await Promise.all([
      col.find({}, { projection: { password: 0 } }).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),
      col.countDocuments({}),
    ]);

    return successResponse(res, users.map(sanitizeUser), 'Users fetched', 200, { total, page, limit });
  } catch (err) {
    next(err);
  }
};

// POST /api/users  (ADMIN only — create Employee / Team Member / User)
export const createUser = async (req, res, next) => {
  try {
    const { name, email, password, role = 'EMPLOYEE', jobTitle = '', department = '', phone = '' } = req.body;

    if (!String(name || '').trim() || !String(email || '').trim() || !password) {
      return errorResponse(res, 'Name, email, and password are required', 400);
    }
    if (password.length < 8) {
      return errorResponse(res, 'Password must be at least 8 characters long', 400);
    }

    const normalizedRole = String(role).toUpperCase();
    if (!['ADMIN', 'EMPLOYEE', 'CLIENT'].includes(normalizedRole)) {
      return errorResponse(res, 'Invalid role. Must be ADMIN, EMPLOYEE, or CLIENT', 400);
    }

    const normalizedEmail = email.trim().toLowerCase();
    const col = getUserCollection();
    const existing = await col.findOne({ email: normalizedEmail });
    if (existing) {
      return errorResponse(res, 'A user with this email already exists', 409);
    }

    const auth = getAuth();
    if (!auth) {
      return errorResponse(res, 'Auth service unavailable', 503);
    }

    try {
      await auth.api.signUpEmail({
        body: {
          name: name.trim(),
          email: normalizedEmail,
          password,
        },
      });
    } catch (authErr) {
      const status = authErr?.statusCode || authErr?.status || 400;
      return errorResponse(res, authErr?.message || 'Could not create user account', status);
    }

    const result = await col.findOneAndUpdate(
      { email: normalizedEmail },
      {
        $set: {
          role: normalizedRole,
          jobTitle: jobTitle.trim(),
          department: department.trim(),
          phone: phone.trim(),
          updatedAt: new Date(),
        },
      },
      { returnDocument: 'after', projection: { password: 0 } }
    );
    const createdUser = sanitizeUser(result?.value || result);

    await Activity.create({
      type: 'user_created',
      userId: req.user.id,
      targetId: createdUser?._id,
      targetModel: 'User',
      description: `Created ${normalizedRole} account for ${normalizedEmail}`,
    }).catch(() => {});

    return successResponse(res, createdUser, `${normalizedRole} account created`, 201);
  } catch (err) {
    next(err);
  }
};

// GET /api/users/:id  (ADMIN only)
export const getUser = async (req, res, next) => {
  try {
    const col = getUserCollection();
    const user = await col.findOne(buildUserFilter(req.params.id), { projection: { password: 0 } });
    if (!user) return errorResponse(res, 'User not found', 404);
    return successResponse(res, sanitizeUser(user));
  } catch (err) {
    next(err);
  }
};

// PATCH /api/users/:id  (ADMIN only — update employee/user profile details)
export const updateUser = async (req, res, next) => {
  try {
    const col = getUserCollection();
    const targetUser = await col.findOne(buildUserFilter(req.params.id));
    if (!targetUser) return errorResponse(res, 'User not found', 404);

    const allowed = ['name', 'jobTitle', 'department', 'phone'];
    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        updates[key] = typeof req.body[key] === 'string' ? req.body[key].trim() : req.body[key];
      }
    }

    if (updates.name !== undefined && !updates.name) {
      return errorResponse(res, 'Name cannot be empty', 400);
    }

    if (req.body.role !== undefined) {
      const normalizedRole = String(req.body.role || '').toUpperCase();
      if (!['ADMIN', 'EMPLOYEE', 'CLIENT'].includes(normalizedRole)) {
        return errorResponse(res, 'Invalid role. Must be ADMIN, EMPLOYEE, or CLIENT', 400);
      }
      if (
        (String(targetUser._id) === String(req.user.id) || String(targetUser.id) === String(req.user.id)) &&
        normalizedRole !== String(targetUser.role || '').toUpperCase()
      ) {
        return errorResponse(res, 'You cannot change your own role', 400);
      }
      updates.role = normalizedRole;
    }

    if (Object.keys(updates).length === 0) {
      return errorResponse(res, 'No valid fields provided for update', 400);
    }

    const result = await col.findOneAndUpdate(
      buildUserFilter(req.params.id),
      { $set: { ...updates, updatedAt: new Date() } },
      { returnDocument: 'after', projection: { password: 0 } }
    );
    const updatedUser = sanitizeUser(result?.value || result);
    if (!updatedUser) return errorResponse(res, 'User not found', 404);

    await Activity.create({
      type: 'user_updated',
      userId: req.user.id,
      targetId: updatedUser._id,
      targetModel: 'User',
      description: `Admin updated user ${updatedUser.name}`,
    }).catch(() => {});

    return successResponse(res, updatedUser, 'User updated');
  } catch (err) {
    next(err);
  }
};

// PATCH /api/users/:id/role  (ADMIN only)
export const updateUserRole = async (req, res, next) => {
  try {
    const role = String(req.body.role || '').toUpperCase();
    if (!['ADMIN', 'EMPLOYEE', 'CLIENT'].includes(role)) {
      return errorResponse(res, 'Invalid role. Must be ADMIN, EMPLOYEE, or CLIENT', 400);
    }

    const col = getUserCollection();
    const targetUser = await col.findOne(buildUserFilter(req.params.id));
    if (!targetUser) return errorResponse(res, 'User not found', 404);

    if (String(targetUser._id) === String(req.user.id) || String(targetUser.id) === String(req.user.id)) {
      return errorResponse(res, 'You cannot change your own role', 400);
    }

    const result = await col.findOneAndUpdate(
      buildUserFilter(req.params.id),
      { $set: { role, updatedAt: new Date() } },
      { returnDocument: 'after', projection: { password: 0 } }
    );
    const updatedUser = sanitizeUser(result?.value || result);
    if (!updatedUser) return errorResponse(res, 'User not found', 404);

    await Activity.create({
      type: 'user_updated',
      userId: req.user.id,
      targetId: updatedUser._id,
      targetModel: 'User',
      description: `Role updated to ${role}`,
    });

    return successResponse(res, updatedUser, 'User role updated');
  } catch (err) {
    next(err);
  }
};

// DELETE /api/users/:id  (ADMIN only)
export const deleteUser = async (req, res, next) => {
  try {
    const col = getUserCollection();
    const targetUser = await col.findOne(buildUserFilter(req.params.id));
    if (!targetUser) return errorResponse(res, 'User not found', 404);

    if (String(targetUser._id) === String(req.user.id) || String(targetUser.id) === String(req.user.id)) {
      return errorResponse(res, 'You cannot delete your own account', 400);
    }

    await col.deleteOne({ _id: targetUser._id });

    // Clean up Better Auth sessions/accounts and unassign tasks & projects
    const userIdFilter = { $in: [targetUser._id, String(targetUser._id)] };
    await Promise.all([
      mongoose.connection.collection('session').deleteMany({ userId: userIdFilter }).catch(() => {}),
      mongoose.connection.collection('account').deleteMany({ userId: userIdFilter }).catch(() => {}),
      Task.updateMany({ assignedTo: targetUser._id }, { $set: { assignedTo: null } }).catch(() => {}),
      Project.updateMany({ assignedEmployee: targetUser._id }, { $set: { assignedEmployee: null } }).catch(() => {}),
      Project.updateMany(
        { assignedEmployees: targetUser._id },
        { $pull: { assignedEmployees: targetUser._id } }
      ).catch(() => {}),
    ]);

    return successResponse(res, null, 'User deleted');
  } catch (err) {
    next(err);
  }
};

// GET /api/users/assignable  (ADMIN only) — returns EMPLOYEE users eligible for assignment
export const getAssignableUsers = async (req, res, next) => {
  try {
    const col = getUserCollection();
    const filter = { role: { $regex: /^employee$/i } };

    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    if (search) {
      const regex = { $regex: escapeRegex(search), $options: 'i' };
      filter.$or = [{ name: regex }, { email: regex }, { jobTitle: regex }, { department: regex }];
    }

    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 50));

    const users = await col
      .find(filter, {
        projection: { _id: 1, name: 1, email: 1, image: 1, role: 1, jobTitle: 1, department: 1 },
      })
      .sort({ name: 1 })
      .limit(limit)
      .toArray();
    return successResponse(res, users.map(sanitizeUser), 'Assignable employees fetched');
  } catch (err) {
    next(err);
  }
};

// GET /api/users/profile  (any authenticated)
export const getProfile = async (req, res, next) => {
  try {
    const col = getUserCollection();
    const user = await col.findOne(buildUserFilter(req.user.id), { projection: { password: 0 } });
    if (!user) return errorResponse(res, 'User not found', 404);
    return successResponse(res, sanitizeUser(user));
  } catch (err) {
    next(err);
  }
};

// PATCH /api/users/profile  (any authenticated)
export const updateProfile = async (req, res, next) => {
  try {
    if (req.body.role !== undefined) {
      return errorResponse(res, 'Forbidden – you cannot change your own role', 403);
    }
    // Only allow safe profile fields; never allow changing role, email, password, or id
    const allowedFields = ['name', 'image', 'phone', 'jobTitle', 'department'];
    const updates = {};
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        updates[key] = typeof req.body[key] === 'string' ? req.body[key].trim() : req.body[key];
      }
    }
    if (updates.name !== undefined && !updates.name) {
      return errorResponse(res, 'Name cannot be empty', 400);
    }

    const col = getUserCollection();
    const result = await col.findOneAndUpdate(
      buildUserFilter(req.user.id),
      { $set: { ...updates, updatedAt: new Date() } },
      { returnDocument: 'after', projection: { password: 0 } }
    );
    const updatedUser = sanitizeUser(result?.value || result);
    if (!updatedUser) return errorResponse(res, 'User not found', 404);
    return successResponse(res, updatedUser, 'Profile updated');
  } catch (err) {
    next(err);
  }
};
