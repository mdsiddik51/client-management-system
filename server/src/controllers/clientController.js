import Client from '../models/Client.js';
import Activity from '../models/Activity.js';
import { successResponse, errorResponse } from '../utils/response.js';
import { escapeRegex } from '../utils/regex.js';
import { OBJECT_ID_REGEX, resolveClientForUser } from '../utils/projectHelpers.js';

const ALLOWED_CLIENT_STATUSES = ['Lead', 'Active', 'Inactive'];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const pickAdminClientFields = (body) => {
  const allowed = [
    'fullName',
    'email',
    'phone',
    'company',
    'industry',
    'profileImage',
    'address',
    'status',
    'notes',
    'assignedAdmin',
  ];
  const payload = {};
  for (const key of allowed) {
    if (body[key] !== undefined) {
      payload[key] = body[key];
    }
  }
  return payload;
};

// Helper: log activity
const logActivity = async (type, userId, targetId, description, metadata = {}) => {
  try {
    await Activity.create({ type, userId, targetId, targetModel: 'Client', description, metadata });
  } catch (_) {
    // non-fatal
  }
};

// GET /api/clients
export const getClients = async (req, res, next) => {
  try {
    const role = String(req.user.role || '').toUpperCase();
    const conditions = [];

    if (role === 'CLIENT') {
      await resolveClientForUser(req.user, { createIfMissing: true });
      conditions.push({
        $or: [
          { userId: req.user.id },
          ...(req.user.email ? [{ email: req.user.email.toLowerCase() }] : []),
        ],
      });
    }
    if (typeof req.query.status === 'string' && ALLOWED_CLIENT_STATUSES.includes(req.query.status)) {
      conditions.push({ status: req.query.status });
    }
    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const searchRegex = { $regex: escapeRegex(req.query.search.trim()), $options: 'i' };
      conditions.push({
        $or: [
          { fullName: searchRegex },
          { email: searchRegex },
          { company: searchRegex },
        ],
      });
    }

    const filter = conditions.length > 0 ? { $and: conditions } : {};
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const [clients, total] = await Promise.all([
      Client.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Client.countDocuments(filter),
    ]);

    return successResponse(res, clients, 'Clients fetched', 200, { total, page, limit });
  } catch (err) {
    next(err);
  }
};

// GET /api/clients/:id
export const getClient = async (req, res, next) => {
  try {
    if (!OBJECT_ID_REGEX.test(String(req.params.id || ''))) {
      return errorResponse(res, 'Invalid client ID', 400);
    }

    const client = await Client.findById(req.params.id);
    if (!client) return errorResponse(res, 'Client not found', 404);

    if (String(req.user.role || '').toUpperCase() === 'CLIENT') {
      const isOwner =
        String(client.userId) === String(req.user.id) ||
        (req.user.email && client.email?.toLowerCase() === req.user.email.toLowerCase());
      if (!isOwner) {
        return errorResponse(res, 'Forbidden', 403);
      }
    }

    return successResponse(res, client);
  } catch (err) {
    next(err);
  }
};

// POST /api/clients
export const createClient = async (req, res, next) => {
  try {
    const payload = pickAdminClientFields(req.body);
    if (!payload.fullName || !String(payload.fullName).trim()) {
      return errorResponse(res, 'Client full name is required.', 400);
    }
    if (!payload.email || !EMAIL_REGEX.test(String(payload.email).trim())) {
      return errorResponse(res, 'Valid client email is required.', 400);
    }

    payload.fullName = String(payload.fullName).trim();
    payload.email = String(payload.email).trim().toLowerCase();

    if (payload.status && !ALLOWED_CLIENT_STATUSES.includes(payload.status)) {
      return errorResponse(res, 'Invalid client status.', 400);
    }

    const client = await Client.create(payload);
    await logActivity('client_created', req.user.id, client._id, `Client ${client.fullName} created`);
    return successResponse(res, client, 'Client created', 201);
  } catch (err) {
    next(err);
  }
};

// PUT /api/clients/:id
export const updateClient = async (req, res, next) => {
  try {
    if (!OBJECT_ID_REGEX.test(String(req.params.id || ''))) {
      return errorResponse(res, 'Invalid client ID', 400);
    }

    const client = await Client.findById(req.params.id);
    if (!client) return errorResponse(res, 'Client not found', 404);

    let updateData;

    if (String(req.user.role || '').toUpperCase() === 'CLIENT') {
      const isOwner =
        String(client.userId) === String(req.user.id) ||
        (req.user.email && client.email?.toLowerCase() === req.user.email.toLowerCase());
      if (!isOwner) {
        return errorResponse(res, 'Forbidden', 403);
      }
      // Restrict client updates to non-sensitive profile fields
      const { fullName, phone, company, address, profileImage } = req.body;
      updateData = {};
      if (fullName !== undefined) {
        if (!String(fullName).trim()) {
          return errorResponse(res, 'Full name cannot be empty.', 400);
        }
        updateData.fullName = String(fullName).trim();
      }
      if (phone !== undefined) updateData.phone = phone;
      if (company !== undefined) updateData.company = company;
      if (address !== undefined) updateData.address = address;
      if (profileImage !== undefined) updateData.profileImage = profileImage;
    } else {
      updateData = pickAdminClientFields(req.body);
      if (updateData.fullName !== undefined && !String(updateData.fullName).trim()) {
        return errorResponse(res, 'Client full name cannot be empty.', 400);
      }
      if (updateData.email !== undefined) {
        if (!EMAIL_REGEX.test(String(updateData.email).trim())) {
          return errorResponse(res, 'Valid client email is required.', 400);
        }
        updateData.email = String(updateData.email).trim().toLowerCase();
      }
    }

    const updated = await Client.findByIdAndUpdate(req.params.id, updateData, {
      new: true,
      runValidators: true,
    });
    await logActivity('client_updated', req.user.id, updated._id, `Client ${updated.fullName} updated`);
    return successResponse(res, updated, 'Client updated');
  } catch (err) {
    next(err);
  }
};

// DELETE /api/clients/:id
export const deleteClient = async (req, res, next) => {
  try {
    if (!OBJECT_ID_REGEX.test(String(req.params.id || ''))) {
      return errorResponse(res, 'Invalid client ID', 400);
    }

    const client = await Client.findById(req.params.id);
    if (!client) return errorResponse(res, 'Client not found', 404);

    await Client.findByIdAndDelete(req.params.id);
    await logActivity('client_deleted', req.user.id, client._id, `Client ${client.fullName} deleted`);
    return successResponse(res, null, 'Client deleted');
  } catch (err) {
    next(err);
  }
};

// GET /api/clients/stats  (admin only)
export const getClientStats = async (req, res, next) => {
  try {
    const stats = await Client.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);
    return successResponse(res, stats, 'Client stats fetched');
  } catch (err) {
    next(err);
  }
};
