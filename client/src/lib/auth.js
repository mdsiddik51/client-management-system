import { createAuthClient } from 'better-auth/react';

const rawUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
const baseURL = rawUrl.replace(/\/api\/?$/, '').replace(/\/$/, '') || 'http://localhost:5000';

export const authClient = createAuthClient({
  baseURL,
});

export const { signIn, signUp, signOut, useSession, getSession } = authClient;

/**
 * Resolves the safe dashboard route for an authenticated user's role.
 * Honors an internal `from` path only when it belongs to the user's role prefix.
 */
export function getRoleDashboard(role, from) {
  const normalized = String(role || '').toUpperCase();
  const safeFrom = typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : null;

  if (normalized === 'ADMIN') {
    return safeFrom && (safeFrom === '/admin' || safeFrom.startsWith('/admin/')) ? safeFrom : '/admin/dashboard';
  }
  if (normalized === 'EMPLOYEE') {
    return safeFrom && (safeFrom === '/employee' || safeFrom.startsWith('/employee/')) ? safeFrom : '/employee/dashboard';
  }
  return safeFrom && (safeFrom === '/client' || safeFrom.startsWith('/client/')) ? safeFrom : '/client/dashboard';
}
