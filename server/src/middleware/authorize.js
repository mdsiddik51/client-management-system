import { errorResponse } from '../utils/response.js';

/**
 * authorize(...roles) – returns middleware that rejects if req.user.role is not in roles.
 * @param  {...string} roles  Allowed roles, e.g. authorize('ADMIN') or authorize('ADMIN','CLIENT')
 */
export const authorize = (...roles) => {
  const allowedRoles = roles.map((r) => String(r).toUpperCase());
  return (req, res, next) => {
    const userRole = String(req.user?.role || '').toUpperCase();
    if (!req.user || !allowedRoles.includes(userRole)) {
      return errorResponse(res, 'Forbidden – insufficient permissions', 403);
    }
    next();
  };
};
