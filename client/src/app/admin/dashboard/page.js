'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Users2,
  FolderKanban,
  CheckSquare,
  Sparkles,
  Plus,
  ArrowRight,
  Clock,
  Activity,
} from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { useApi } from '@/hooks/useApi';
import { StatCard } from '@/components/ui/StatCard';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { SkeletonCard, SkeletonLine } from '@/components/ui/Skeleton';
import { formatDate, getRelativeTime } from '@/lib/utils';

const COLORS = ['#FF3C00', '#16A34A', '#D97706', '#DC2626', '#FF764D', '#767270'];

export default function AdminDashboardPage() {
  const [mounted, setMounted] = useState(false);
  const { data: response, loading, error, refetch } = useApi('/api/analytics/dashboard');
  const stats = response?.data || {};

  useEffect(() => {
    setMounted(true);
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <SkeletonLine className="w-48 h-6" />
            <SkeletonLine className="w-64 h-4" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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

  // Format client status data for PieChart (real DB data only)
  const clientStatusData = Array.isArray(stats.clientsByStatus)
    ? stats.clientsByStatus.map(({ _id, count }) => ({ name: _id || 'Unknown', value: count }))
    : stats.clientsByStatus && typeof stats.clientsByStatus === 'object'
    ? Object.entries(stats.clientsByStatus).map(([name, value]) => ({ name, value }))
    : [];

  // Format projects data for BarChart (real DB data only)
  const projectStatusData = Array.isArray(stats.projectsByStatus)
    ? stats.projectsByStatus.map(({ _id, count }) => ({ name: _id || 'Unknown', value: count }))
    : stats.projectsByStatus && typeof stats.projectsByStatus === 'object'
    ? Object.entries(stats.projectsByStatus).map(([name, value]) => ({ name, value }))
    : [];

  const recentActivities = stats.recentActivities || [];

  return (
    <div className="space-y-8">
      {/* Page Title & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
            Dashboard
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Overview of your active clients, projects, and recent activity.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/admin/clients">
            <Button size="sm" className="gap-1.5 shadow-sm">
              <Plus className="w-4 h-4" />
              <span>Add Client</span>
            </Button>
          </Link>
          <Link href="/admin/projects">
            <Button variant="secondary" size="sm" className="gap-1.5">
              <FolderKanban className="w-4 h-4" />
              <span>New Project</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* 4 Stat Cards (Real DB Metrics) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Clients"
          value={stats.totalClients ?? 0}
          icon={Users2}
          description={`${stats.newClientsThisMonth ?? 0} new this month · ${stats.activeClients ?? 0} active`}
        />
        <StatCard
          title="Projects"
          value={stats.totalProjects ?? 0}
          icon={FolderKanban}
          description={`${stats.completedProjects ?? 0} completed · ${stats.pendingProjectRequests ?? 0} pending requests`}
        />
        <StatCard
          title="Open Tasks"
          value={stats.activeTasks ?? 0}
          icon={CheckSquare}
          description={`${stats.completedTasks ?? 0}/${stats.totalTasks ?? 0} done (${stats.taskCompletionRate ?? 0}%)`}
        />
        <StatCard
          title="Team Employees"
          value={stats.totalEmployees ?? 0}
          icon={Sparkles}
          description={`${stats.newProjectsThisMonth ?? 0} new projects this month`}
        />
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Projects Overview BarChart */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle>Projects Overview</CardTitle>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                Distribution of projects across lifecycle stages
              </p>
            </div>
            <Link href="/admin/projects" className="text-xs text-[#FF3C00] hover:text-[#E63500] hover:underline flex items-center gap-1">
              View all <ArrowRight className="w-3 h-3" />
            </Link>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full pt-4">
              {!mounted ? (
                <div className="h-full flex items-center justify-center text-xs text-gray-400">
                  Loading metrics chart...
                </div>
              ) : projectStatusData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-[var(--text-muted)]">
                  No projects recorded yet.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={projectStatusData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="#767270" />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} stroke="#767270" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderRadius: '8px',
                        border: '1px solid #DBD4CF',
                        boxShadow: '0 4px 12px rgba(24,24,24,0.06)',
                      }}
                    />
                    <Bar dataKey="value" fill="#FF3C00" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Clients By Status PieChart */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Clients by Status</CardTitle>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              Breakdown of lead vs active relationships
            </p>
          </CardHeader>
          <CardContent className="flex flex-col items-center">
            <div className="h-48 w-full">
              {!mounted ? (
                <div className="h-full flex items-center justify-center text-xs text-gray-400">
                  Loading status chart...
                </div>
              ) : clientStatusData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-[var(--text-muted)]">
                  No clients recorded yet.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={clientStatusData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={75}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {clientStatusData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 mt-3">
              {clientStatusData.map((item, index) => (
                <div key={item.name} className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-400">
                  <div
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: COLORS[index % COLORS.length] }}
                  />
                  <span>
                    {item.name} ({item.value})
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity List & Quick Links */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#FF3C00]" />
              <span>Recent Activity</span>
            </CardTitle>
            <span className="text-xs text-gray-400">Latest operations</span>
          </CardHeader>
          <CardContent>
            {recentActivities.length === 0 ? (
              <div className="py-8 text-center text-sm text-gray-400">
                No recent activity recorded yet.
              </div>
            ) : (
              <div className="space-y-4">
                {recentActivities.slice(0, 6).map((act, idx) => (
                  <div
                    key={act._id || idx}
                    className="flex items-start justify-between py-2 border-b border-gray-100 dark:border-gray-800 last:border-0"
                  >
                    <div className="space-y-0.5">
                      <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
                        {act.description || `${act.type} on ${act.targetModel}`}
                      </p>
                      <p className="text-xs text-gray-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {getRelativeTime(act.createdAt)}
                      </p>
                    </div>
                    {act.targetModel && (
                      <Badge variant="outline" className="text-[10px]">
                        {act.targetModel}
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick Shortcut Card */}
        <Card className="flex flex-col justify-between">
          <CardHeader>
            <CardTitle>System Shortcuts</CardTitle>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Jump straight to core management modules.
            </p>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <Link
              href="/admin/clients"
              className="flex items-center justify-between p-3 rounded-xl bg-[var(--surface-secondary)] hover:bg-[var(--primary-soft)] border border-[var(--border-light)] transition-colors group"
            >
              <span className="text-sm font-medium text-[var(--sidebar-text)] group-hover:text-[#FF3C00]">Client Directory</span>
              <ArrowRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[#FF3C00]" />
            </Link>
            <Link
              href="/admin/tasks"
              className="flex items-center justify-between p-3 rounded-xl bg-[var(--surface-secondary)] hover:bg-[var(--primary-soft)] border border-[var(--border-light)] transition-colors group"
            >
              <span className="text-sm font-medium text-[var(--sidebar-text)] group-hover:text-[#FF3C00]">Task Boards</span>
              <ArrowRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[#FF3C00]" />
            </Link>
            <Link
              href="/admin/users"
              className="flex items-center justify-between p-3 rounded-xl bg-[var(--surface-secondary)] hover:bg-[var(--primary-soft)] border border-[var(--border-light)] transition-colors group"
            >
              <span className="text-sm font-medium text-[var(--sidebar-text)] group-hover:text-[#FF3C00]">User Permissions</span>
              <ArrowRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[#FF3C00]" />
            </Link>
            <Link
              href="/admin/analytics"
              className="flex items-center justify-between p-3 rounded-xl bg-[var(--surface-secondary)] hover:bg-[var(--primary-soft)] border border-[var(--border-light)] transition-colors group"
            >
              <span className="text-sm font-medium text-[var(--sidebar-text)] group-hover:text-[#FF3C00]">Detailed Analytics</span>
              <ArrowRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[#FF3C00]" />
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
