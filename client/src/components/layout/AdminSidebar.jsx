'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Users2,
  FolderKanban,
  ClipboardList,
  CheckSquare,
  ShieldAlert,
  BarChart3,
  Settings,
  LogOut,
  Layers,
  X,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { signOut } from '@/lib/auth';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/utils';

const navItems = [
  { name: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard },
  { name: 'Clients', href: '/admin/clients', icon: Users2 },
  { name: 'Projects', href: '/admin/projects', icon: FolderKanban },
  { name: 'Project Requests', href: '/admin/project-requests', icon: ClipboardList },
  { name: 'Tasks', href: '/admin/tasks', icon: CheckSquare },
  { name: 'Users', href: '/admin/users', icon: ShieldAlert },
  { name: 'Analytics', href: '/admin/analytics', icon: BarChart3 },
  { name: 'Settings', href: '/admin/settings', icon: Settings },
];

export function AdminSidebar({ isOpen, onClose }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAuth();

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch {
      // Ignore
    } finally {
      router.replace('/login');
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[var(--sidebar-background)] border-r border-[var(--border)] select-none">
      {/* Brand Header */}
      <div className="h-16 flex items-center justify-between px-6 border-b border-[var(--border-light)]">
        <Link href="/admin/dashboard" className="flex items-center gap-2.5 font-semibold text-[var(--text-primary)]">
          <div className="w-8 h-8 rounded-lg bg-[#FF3C00] flex items-center justify-center text-white shadow-sm">
            <Layers className="w-4 h-4" />
          </div>
          <span className="tracking-tight text-base font-bold">ClientHub</span>
          <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-[#FFF0EA] text-[#FF3C00] dark:bg-[#FF3C00]/20 dark:text-[#FF764D]">
            Admin
          </span>
        </Link>
        {onClose && (
          <button
            onClick={onClose}
            className="md:hidden p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-muted)]"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Nav List */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <p className="px-3 pb-2 text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
          Menu
        </p>
        {navItems.map((item) => {
          const isActive = pathname === item.href || pathname?.startsWith(item.href + '/');
          const Icon = item.icon;

          return (
            <Link
              key={item.name}
              href={item.href}
              onClick={onClose}
              className={cn(
                'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150',
                isActive
                  ? 'bg-[var(--sidebar-active)] text-[var(--sidebar-active-text)] font-semibold'
                  : 'text-[var(--sidebar-text)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-muted)]'
              )}
            >
              <Icon className={cn('w-4 h-4 transition-colors', isActive ? 'text-[#FF3C00]' : 'text-[var(--text-secondary)]')} />
              <span>{item.name}</span>
            </Link>
          );
        })}
      </div>

      {/* User profile footer */}
      <div className="p-3 border-t border-[var(--border-light)]">
        <div className="p-2.5 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-subtle flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <Avatar name={user?.name || 'Admin'} src={user?.image} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                {user?.name || 'Administrator'}
              </p>
              <div className="flex items-center gap-1 mt-0.5">
                <Badge variant="ADMIN" className="text-[10px] px-1.5 py-0 leading-none">
                  ADMIN
                </Badge>
              </div>
            </div>
          </div>
          <button
            onClick={handleSignOut}
            title="Sign out"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden md:flex flex-col w-[260px] flex-shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
          <div className="relative w-[280px] max-w-[80vw] h-full z-50">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}

export default AdminSidebar;
