/**
 * Escapes special regular-expression characters in user-supplied search queries
 * to prevent invalid regex errors and ReDoS in MongoDB $regex queries.
 */
export const escapeRegex = (str) => String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
