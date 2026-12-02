'use client';

import React, { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { EmployeeSidebar } from '@/components/layout/EmployeeSidebar';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { ToastProvider } from '@/components/ui/Toast';

export default function EmployeeLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { isLoading, isAuthenticated, isEmployee, isAdmin } = useAuth();

  useEffect(() => {
    if (!isLoading) {
      if (!isAuthenticated) {
        const from = pathname || '/employee/dashboard';
        router.replace(`/login?from=${encodeURIComponent(from)}`);
      } else if (!isEmployee) {
        router.replace(isAdmin ? '/admin/dashboard' : '/client/dashboard');
      }
    }
  }, [isLoading, isAuthenticated, isEmployee, isAdmin, pathname, router]);

  if (isLoading || !isAuthenticated || !isEmployee) {
    return (
      <div className="min-h-screen bg-[var(--background)] flex flex-col items-center justify-center gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-[#FF3C00] border-t-transparent animate-spin" />
        <p className="text-xs text-[var(--text-muted)]">Loading employee workspace...</p>
      </div>
    );
  }

  return (
    <ToastProvider>
      <DashboardLayout sidebar={EmployeeSidebar}>
        {children}
      </DashboardLayout>
    </ToastProvider>
  );
}
