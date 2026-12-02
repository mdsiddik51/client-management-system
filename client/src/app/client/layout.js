'use client';

import React, { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { ClientSidebar } from '@/components/layout/ClientSidebar';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { ToastProvider } from '@/components/ui/Toast';

export default function ClientLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { isLoading, isAuthenticated, isClient, isAdmin, isEmployee } = useAuth();

  useEffect(() => {
    if (!isLoading) {
      if (!isAuthenticated) {
        const from = pathname || '/client/dashboard';
        router.replace(`/login?from=${encodeURIComponent(from)}`);
      } else if (!isClient) {
        router.replace(isAdmin ? '/admin/dashboard' : '/employee/dashboard');
      }
    }
  }, [isLoading, isAuthenticated, isClient, isAdmin, isEmployee, pathname, router]);

  if (isLoading || !isAuthenticated || !isClient) {
    return (
      <div className="min-h-screen bg-[var(--background)] flex flex-col items-center justify-center gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-[#FF3C00] border-t-transparent animate-spin" />
        <p className="text-xs text-[var(--text-muted)]">Loading client portal...</p>
      </div>
    );
  }

  return (
    <ToastProvider>
      <DashboardLayout sidebar={ClientSidebar}>
        {children}
      </DashboardLayout>
    </ToastProvider>
  );
}
