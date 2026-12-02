'use client';

import { useState, useEffect } from 'react';
import { useSession } from '@/lib/auth';

export function useAuth() {
  const { data: session, isPending, refetch } = useSession();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const user = session?.user || null;
  const isLoading = !mounted || isPending;
  const isAuthenticated = !!user;
  const role = (user?.role || '').toUpperCase();
  const isAdmin = role === 'ADMIN';
  const isEmployee = role === 'EMPLOYEE';
  const isClient = role === 'CLIENT';

  return {
    user,
    session,
    role,
    isLoading,
    isAuthenticated,
    isAdmin,
    isEmployee,
    isClient,
    refetchSession: refetch,
  };
}

export default useAuth;
