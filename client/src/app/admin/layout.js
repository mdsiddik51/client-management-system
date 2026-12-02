'use client';

import React, { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { AdminSidebar } from '@/components/layout/AdminSidebar';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { ToastProvider } from '@/components/ui/Toast';

export default function AdminLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { isLoading, isAuthenticated, isAdmin, isEmployee } = useAuth();

  useEffect(() => {
    if (!isLoading) {
      if (!isAuthenticated) {
        const from = pathname || '/admin/dashboard';
        router.replace(`/login?from=${encodeURIComponent(from)}`);
      } else if (!isAdmin) {
        router.replace(isEmployee ? '/employee/dashboard' : '/client/dashboard');
      }
    }
  }, [isLoading, isAuthenticated, isAdmin, isEmployee, pathname, router]);

  if (isLoading || !isAuthenticated || !isAdmin) {
    return (
      <div className="min-h-screen bg-[var(--background)] flex flex-col items-center justify-center gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-[#FF3C00] border-t-transparent animate-spin" />
        <p className="text-xs text-[var(--text-muted)]">Verifying administrative access...</p>
      </div>
    );
  }

  return (
    <ToastProvider>
      <DashboardLayout sidebar={AdminSidebar}>
        {children}
      </DashboardLayout>
    </ToastProvider>
  );
}
