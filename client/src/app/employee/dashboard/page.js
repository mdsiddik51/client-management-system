'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  CheckSquare,
  Clock,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  FolderKanban,
  Calendar,
  ArrowRight,
  Briefcase,
  Bell,
  Mail,
  Building2,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useApi } from '@/hooks/useApi';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { StatCard } from '@/components/ui/StatCard';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonCard, SkeletonLine } from '@/components/ui/Skeleton';
import { formatDate, getRelativeTime } from '@/lib/utils';

export default function EmployeeDashboardPage() {
  const { user } = useAuth();
  const { data: res, loading, error, refetch } = useApi('/api/employee/dashboard');

  const payload = res?.data || {};
  const profile = payload.profile || user || {};
  const summary = payload.summary || {
    totalTasks: 0,
    pendingTasks: 0,
    inProgressTasks: 0,
    completedTasks: 0,
    overdueTasks: 0,
    totalProjects: 0,
    unreadNotifications: 0,
  };
  const recentTasks = payload.recentTasks || [];
  const projects = payload.projects || [];
  const recentNotifications = payload.recentNotifications || [];

  const isOverdue = (task) =>
    task?.dueDate &&
    new Date(task.dueDate) < new Date() &&
    task.status !== 'Done' &&
    task.status !== 'Cancelled';

  if (loading) {
    return (
      <div className="space-y-6">
        <SkeletonCard className="h-32" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <SkeletonCard className="lg:col-span-2 h-72" />
          <SkeletonCard className="h-72" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <Card className="p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            Unable to load Employee Dashboard
          </h2>
          <p className="text-sm text-[var(--text-secondary)] mt-1">{error}</p>
        </div>
        <Button onClick={refetch} size="sm" className="gap-2">
          <RefreshCw className="w-4 h-4" />
          <span>Try Again</span>
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-8">
      {/* Welcome Banner + Employee Profile Card */}
      <div className="p-6 sm:p-8 rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-subtle relative overflow-hidden">
        <div className="absolute right-0 top-0 w-72 h-72 bg-[#FFF0EA] dark:bg-[#FF3C00]/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3 pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#FF3C00] uppercase tracking-wider mb-2">
              <Briefcase className="w-4 h-4" />
              <span>Employee Workspace</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] tracking-tight">
              Welcome back, {profile?.name || 'Team Member'}!
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mt-1 max-w-xl">
              Track your assigned deliverables, active project timelines, and upcoming deadlines in one place.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Link href="/employee/tasks">
                <Button size="sm" className="gap-1.5 shadow-sm">
                  <CheckSquare className="w-4 h-4" />
                  <span>View My Tasks</span>
                </Button>
              </Link>
              <Link href="/employee/projects">
                <Button variant="outline" size="sm" className="gap-1.5">
                  <FolderKanban className="w-4 h-4" />
                  <span>My Projects ({summary.totalProjects})</span>
                </Button>
              </Link>
            </div>
          </div>

          {/* Employee Profile Info Strip */}
          <div className="p-4 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)] flex items-center gap-3.5 min-w-[260px]">
            <Avatar name={profile?.name || 'Employee'} src={profile?.image} size="lg" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="text-sm font-bold text-[var(--text-primary)] truncate">
                  {profile?.name || 'Employee'}
                </p>
                <Badge variant="EMPLOYEE" className="text-[10px] px-1.5 py-0">
                  EMPLOYEE
                </Badge>
              </div>
              <p className="text-xs text-[var(--text-secondary)] truncate flex items-center gap-1 mt-0.5">
                <Mail className="w-3 h-3 flex-shrink-0" />
                <span className="truncate">{profile?.email}</span>
              </p>
              {(profile?.jobTitle || profile?.department) && (
                <p className="text-xs text-[var(--text-muted)] truncate flex items-center gap-1 mt-0.5">
                  <Building2 className="w-3 h-3 flex-shrink-0" />
                  <span className="truncate">
                    {[profile?.jobTitle, profile?.department].filter(Boolean).join(' · ')}
                  </span>
                </p>
              )}
            </div>
            <Link
              href="/employee/profile"
              className="text-xs font-medium text-[#FF3C00] hover:underline flex-shrink-0"
            >
              Edit
            </Link>
          </div>
        </div>
      </div>

      {/* 5 Task Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="Total Assigned"
          value={summary.totalTasks}
          icon={CheckSquare}
          description="all assigned tasks"
        />
        <StatCard
          title="Pending"
          value={summary.pendingTasks}
          icon={Clock}
          description="todo & in review"
        />
        <StatCard
          title="In Progress"
          value={summary.inProgressTasks}
          icon={Loader2}
          description="actively working"
        />
        <StatCard
          title="Completed"
          value={summary.completedTasks}
          trend={summary.completedTasks > 0 ? 'up' : 'neutral'}
          icon={CheckCircle2}
          description="finished deliverables"
        />
        <StatCard
          title="Overdue"
          value={summary.overdueTasks}
          trend={summary.overdueTasks > 0 ? 'down' : 'neutral'}
          icon={AlertTriangle}
          description={summary.overdueTasks > 0 ? 'requires attention' : 'all on schedule'}
        />
      </div>

      {/* Main Content Grid: Recent Tasks + My Projects */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Assigned Tasks */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <CheckSquare className="w-4 h-4 text-[#FF3C00]" />
                <span>Assigned Tasks</span>
              </CardTitle>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Upcoming and recently assigned work items
              </p>
            </div>
            <Link
              href="/employee/tasks"
              className="text-xs font-medium text-[#FF3C00] hover:text-[#E63500] hover:underline flex items-center gap-1"
            >
              All tasks <ArrowRight className="w-3 h-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {recentTasks.length === 0 ? (
              <EmptyState
                icon={CheckSquare}
                title="No tasks assigned yet"
                description="Tasks assigned to you by an administrator will appear here."
              />
            ) : (
              <div className="space-y-3">
                {recentTasks.map((t) => {
                  const overdue = isOverdue(t);
                  return (
                    <Link
                      key={t._id}
                      href="/employee/tasks"
                      className="block p-4 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)] hover:border-[#FF3C00]/40 transition-all"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h4 className="text-sm font-semibold text-[var(--text-primary)] truncate">
                              {t.title}
                            </h4>
                            {overdue && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400">
                                Overdue
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[var(--text-secondary)] mt-0.5 truncate">
                            {t.project?.title || 'Project'}
                            {t.project?.client?.company || t.project?.client?.fullName
                              ? ` · ${t.project.client.company || t.project.client.fullName}`
                              : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <Badge variant={t.priority}>{t.priority}</Badge>
                          <Badge variant={t.status}>{t.status}</Badge>
                          {t.dueDate && (
                            <span
                              className={`text-xs flex items-center gap-1 ${
                                overdue ? 'text-red-500 font-medium' : 'text-[var(--text-muted)]'
                              }`}
                            >
                              <Calendar className="w-3 h-3" />
                              {formatDate(t.dueDate)}
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Assigned Projects Summary */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <FolderKanban className="w-4 h-4 text-[#FF3C00]" />
                <span>My Projects</span>
              </CardTitle>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Projects assigned to you or linked to your tasks
              </p>
            </div>
            <Link
              href="/employee/projects"
              className="text-xs font-medium text-[#FF3C00] hover:text-[#E63500] hover:underline flex items-center gap-1"
            >
              View all <ArrowRight className="w-3 h-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {projects.length === 0 ? (
              <EmptyState
                icon={FolderKanban}
                title="No active projects"
                description="Projects assigned to you by an administrator will appear here."
              />
            ) : (
              <div className="space-y-3">
                {projects.slice(0, 4).map((p) => (
                  <Link
                    key={p._id}
                    href={`/employee/projects?projectId=${p._id}`}
                    className="block p-4 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)] hover:border-[#FF3C00]/40 transition-all space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="text-sm font-semibold text-[var(--text-primary)] truncate">
                          {p.title}
                        </h4>
                        <p className="text-xs text-[var(--text-muted)] mt-0.5 truncate">
                          {p.client?.company || p.client?.fullName
                            ? `${p.client.company || p.client.fullName} · `
                            : ''}
                          {p.completedTasksCount}/{p.assignedTasksCount} tasks completed
                        </p>
                      </div>
                      <Badge variant={p.status}>{p.status}</Badge>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                      <div
                        className="h-full bg-[#FF3C00] rounded-full transition-all duration-500"
                        style={{ width: `${p.progress || 0}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                      <span>Progress: {p.progress || 0}%</span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {formatDate(p.endDate)}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Notifications */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <CardTitle className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#FF3C00]" />
              <span>Recent Notifications</span>
            </CardTitle>
            {summary.unreadNotifications > 0 && (
              <Badge variant="ADMIN" className="text-[10px]">
                {summary.unreadNotifications} unread
              </Badge>
            )}
          </div>
          <Link
            href="/employee/notifications"
            className="text-xs font-medium text-[#FF3C00] hover:text-[#E63500] hover:underline flex items-center gap-1"
          >
            All notifications <ArrowRight className="w-3 h-3" />
          </Link>
        </CardHeader>
        <CardContent>
          {recentNotifications.length === 0 ? (
            <div className="py-6 text-center text-sm text-[var(--text-muted)]">
              You have no notifications right now.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-light)]">
              {recentNotifications.map((n) => (
                <div key={n._id} className="py-3 flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${
                        n.isRead ? 'bg-[var(--border)]' : 'bg-[#FF3C00]'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--text-primary)]">{n.title}</p>
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5">{n.message}</p>
                    </div>
                  </div>
                  <span className="text-[11px] text-[var(--text-muted)] flex-shrink-0">
                    {getRelativeTime(n.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
