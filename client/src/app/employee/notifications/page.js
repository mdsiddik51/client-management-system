'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Bell,
  Check,
  CheckCheck,
  ArrowRight,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { getRelativeTime } from '@/lib/utils';

export default function EmployeeNotificationsPage() {
  const { success, error: toastError } = useToast();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState('all'); // 'all' | 'unread'
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    setError('');
    const { data: res, error: err } = await api.get('/api/notifications?limit=50');
    if (err) {
      setError(err);
      toastError('Failed to load notifications', err);
    } else {
      const list = res?.data || [];
      setNotifications(list);
      setUnreadCount(
        res?.meta?.unreadCount ?? list.filter((n) => !n.isRead).length
      );
    }
    setLoading(false);
  }, [toastError]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const handleMarkRead = async (id) => {
    const { error: err } = await api.put(`/api/notifications/${id}/read`);
    if (err) {
      toastError('Error', err);
      return;
    }
    setNotifications((prev) =>
      prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
  };

  const handleMarkAllRead = async () => {
    const { error: err } = await api.put('/api/notifications/read-all');
    if (err) {
      toastError('Error', err);
      return;
    }
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    success('Notifications Cleared', 'All notifications marked as read.');
  };

  const visibleNotifications =
    filter === 'unread' ? notifications.filter((n) => !n.isRead) : notifications;

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
              Notifications
            </h1>
            {unreadCount > 0 && (
              <Badge variant="ADMIN">{unreadCount} unread</Badge>
            )}
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Task assignments and project updates related to your work.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={fetchNotifications} className="gap-1.5">
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </Button>
          {unreadCount > 0 && (
            <Button size="sm" onClick={handleMarkAllRead} className="gap-1.5">
              <CheckCheck className="w-4 h-4" />
              <span>Mark all read</span>
            </Button>
          )}
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
            filter === 'all'
              ? 'bg-[#FF3C00] text-white'
              : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          All ({notifications.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter('unread')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
            filter === 'unread'
              ? 'bg-[#FF3C00] text-white'
              : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          Unread ({unreadCount})
        </button>
      </div>

      {/* Notifications List */}
      {loading ? (
        <div className="space-y-3">
          <SkeletonCard className="h-20" />
          <SkeletonCard className="h-20" />
          <SkeletonCard className="h-20" />
        </div>
      ) : error ? (
        <div className="p-8 rounded-2xl bg-[var(--surface)] border border-[var(--border)] text-center space-y-3">
          <AlertTriangle className="w-8 h-8 text-red-500 mx-auto" />
          <p className="text-sm font-medium text-[var(--text-primary)]">{error}</p>
          <Button size="sm" onClick={fetchNotifications}>
            Retry
          </Button>
        </div>
      ) : visibleNotifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
          description={
            filter === 'unread'
              ? 'You have read all of your notifications.'
              : 'When tasks are assigned or updated, notifications will appear here.'
          }
        />
      ) : (
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl divide-y divide-[var(--border-light)] shadow-subtle overflow-hidden">
          {visibleNotifications.map((n) => (
            <div
              key={n._id}
              className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                !n.isRead ? 'bg-[#FFF0EA]/40 dark:bg-[#FF3C00]/10' : ''
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <span
                  className={`w-2.5 h-2.5 rounded-full mt-1.5 flex-shrink-0 ${
                    n.isRead ? 'bg-[var(--border)]' : 'bg-[#FF3C00]'
                  }`}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                      {n.title}
                    </h3>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {getRelativeTime(n.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                    {n.message}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-shrink-0">
                {n.link && (
                  <Link href={n.link} onClick={() => !n.isRead && handleMarkRead(n._id)}>
                    <Button variant="outline" size="sm" className="gap-1">
                      <span>Open</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Button>
                  </Link>
                )}
                {!n.isRead && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleMarkRead(n._id)}
                    className="gap-1 text-[#FF3C00]"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Mark read</span>
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
