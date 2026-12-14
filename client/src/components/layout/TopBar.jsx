'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Menu, Bell, User, Settings, LogOut, Check } from 'lucide-react';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { Avatar } from '@/components/ui/Avatar';
import { Dropdown, DropdownItem, DropdownDivider } from '@/components/ui/Dropdown';
import { useAuth } from '@/hooks/useAuth';
import { signOut } from '@/lib/auth';
import { useApi } from '@/hooks/useApi';
import { api } from '@/lib/api';

export function TopBar({ onMenuClick, title }) {
  const router = useRouter();
  const { user, isAdmin, isEmployee } = useAuth();
  
  // Fetch user notifications only while authenticated
  const { data: notificationsData, refetch: refetchNotifications } = useApi('/api/notifications', { immediate: !!user });
  const notifications = notificationsData?.data || [];
  const unreadCount = notificationsData?.meta?.unreadCount ?? (
    Array.isArray(notifications) ? notifications.filter((n) => !n.isRead).length : 0
  );

  useEffect(() => {
    if (!user) return;
    const onFocus = () => refetchNotifications();
    const interval = setInterval(() => {
      refetchNotifications();
    }, 30000);
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [user, refetchNotifications]);

  const handleMarkAsRead = async (n) => {
    if (!n.isRead) {
      await api.put(`/api/notifications/${n._id}/read`);
      refetchNotifications();
    }
    if (n.link) {
      router.push(n.link);
    }
  };

  const handleMarkAllRead = async () => {
    await api.put('/api/notifications/read-all');
    refetchNotifications();
  };

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch {
      // Ignore
    } finally {
      router.replace('/login');
    }
  };

  const profileHref = isAdmin ? '/admin/settings' : isEmployee ? '/employee/profile' : '/client/profile';
  const settingsHref = isAdmin ? '/admin/settings' : isEmployee ? '/employee/notifications' : '/client/settings';
  const settingsLabel = isEmployee ? 'Notifications' : 'Settings';

  return (
    <header className="h-16 bg-[var(--surface)]/90 backdrop-blur-md border-b border-[var(--border)] sticky top-0 z-30 px-4 sm:px-6 flex items-center justify-between">
      <div className="flex items-center gap-3">
        {onMenuClick && (
          <button
            onClick={onMenuClick}
            className="md:hidden p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-muted)] transition-colors"
            aria-label="Open sidebar"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        {title && (
          <h1 className="text-lg font-semibold text-[var(--text-primary)] tracking-tight">
            {title}
          </h1>
        )}
      </div>

      <div className="flex items-center gap-2">
        <ThemeToggle />

        {/* Notification Bell Dropdown */}
        <Dropdown
          align="right"
          trigger={
            <button
              className="relative p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-muted)] transition-colors"
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#FF3C00] ring-2 ring-[var(--surface)]" />
              )}
            </button>
          }
        >
          <div className="p-3 border-b border-[var(--border-light)] flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              Notifications {unreadCount > 0 && `(${unreadCount})`}
            </span>
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllRead}
                className="text-[11px] font-medium text-[#FF3C00] hover:underline flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Check className="w-3 h-3" />
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-64 overflow-y-auto divide-y divide-[var(--border-light)]">
            {notifications.length === 0 ? (
              <div className="p-4 text-center text-xs text-[var(--text-muted)]">
                No notifications
              </div>
            ) : (
              notifications.slice(0, 5).map((n) => (
                <button
                  key={n._id}
                  type="button"
                  onClick={() => handleMarkAsRead(n)}
                  className={`w-full text-left p-3 hover:bg-[var(--surface-secondary)] text-xs transition-colors ${
                    !n.isRead ? 'bg-[#FFF0EA]/40 dark:bg-[#FF3C00]/10' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium text-[var(--text-primary)]">{n.title}</p>
                    {!n.isRead && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#FF3C00] mt-1 flex-shrink-0" />
                    )}
                  </div>
                  <p className="text-[var(--text-secondary)] mt-0.5 line-clamp-2">{n.message}</p>
                </button>
              ))
            )}
          </div>
          {isEmployee && (
            <div className="p-2 border-t border-[var(--border-light)] text-center">
              <Link
                href="/employee/notifications"
                className="text-xs font-medium text-[#FF3C00] hover:underline block py-1"
              >
                View all notifications
              </Link>
            </div>
          )}
        </Dropdown>

        {/* User Avatar Menu */}
        <Dropdown
          align="right"
          trigger={
            <button className="flex items-center gap-2 p-1 rounded-full hover:ring-2 hover:ring-[#FF3C00]/25 transition-all">
              <Avatar name={user?.name || 'User'} src={user?.image} size="sm" />
            </button>
          }
        >
          <div className="px-3.5 py-2.5 border-b border-[var(--border-light)]">
            <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
              {user?.name || 'User'}
            </p>
            <p className="text-xs text-[var(--text-secondary)] truncate">
              {user?.email || ''}
            </p>
          </div>
          <DropdownItem onClick={() => router.push(profileHref)}>
            <User className="w-4 h-4 text-[var(--text-secondary)]" />
            <span>Profile</span>
          </DropdownItem>
          <DropdownItem onClick={() => router.push(settingsHref)}>
            <Settings className="w-4 h-4 text-[var(--text-secondary)]" />
            <span>{settingsLabel}</span>
          </DropdownItem>
          <DropdownDivider />
          <DropdownItem destructive onClick={handleSignOut}>
            <LogOut className="w-4 h-4 text-red-500" />
            <span>Sign out</span>
          </DropdownItem>
        </Dropdown>
      </div>
    </header>
  );
}

export default TopBar;
