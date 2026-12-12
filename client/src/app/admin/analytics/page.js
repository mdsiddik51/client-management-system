'use client';

import React, { useState, useEffect } from 'react';
import {
  Users2,
  FolderKanban,
  CheckSquare,
  TrendingUp,
  Download,
  Calendar,
} from 'lucide-react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { useApi } from '@/hooks/useApi';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { StatCard } from '@/components/ui/StatCard';
import { Button } from '@/components/ui/Button';
import { SkeletonCard, SkeletonLine } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';

const COLORS = ['#FF3C00', '#16A34A', '#D97706', '#DC2626', '#FF764D'];

export default function AdminAnalyticsPage() {
  const [mounted, setMounted] = useState(false);
  const { success: toastSuccess } = useToast();
  const { data: response, loading } = useApi('/api/analytics/dashboard');
  const stats = response?.data || {};

  useEffect(() => {
    setMounted(true);
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <SkeletonLine className="w-48 h-6" />
          <SkeletonLine className="w-64 h-4" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SkeletonCard className="h-80" />
          <SkeletonCard className="h-80" />
        </div>
      </div>
    );
  }

  const clientGrowthData = Array.isArray(stats.clientGrowth) ? stats.clientGrowth : [];
  const projectDeliveryData = Array.isArray(stats.projectVelocity) ? stats.projectVelocity : [];
  const taskStatusData = Array.isArray(stats.tasksByStatus)
    ? stats.tasksByStatus.map(({ _id, count }) => ({ name: _id || 'Unknown', value: count }))
    : stats.tasksByStatus && typeof stats.tasksByStatus === 'object'
    ? Object.entries(stats.tasksByStatus).map(([name, value]) => ({ name, value }))
    : [];

  const handleExportCsv = () => {
    const rows = [
      ['Metric', 'Value'],
      ['Total Clients', stats.totalClients ?? 0],
      ['Active Clients', stats.activeClients ?? 0],
      ['New Clients This Month', stats.newClientsThisMonth ?? 0],
      ['Total Projects', stats.totalProjects ?? 0],
      ['Total Tasks', stats.totalTasks ?? 0],
      ['Completed Tasks', stats.completedTasks ?? 0],
      ['Active Tasks', stats.activeTasks ?? 0],
      ['Task Completion Rate (%)', stats.taskCompletionRate ?? 0],
      [],
      ['Task Status', 'Count'],
      ...taskStatusData.map((t) => [t.name, t.value]),
    ];
    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `cms-analytics-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toastSuccess('Report Exported', 'Analytics CSV report downloaded.');
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
            Analytics & Reports
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Data-driven insights across client volume, project velocities, and deliverables.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={handleExportCsv}
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </Button>
        </div>
      </div>

      {/* Top Stat Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Total Directory Clients"
          value={stats.totalClients ?? 0}
          icon={Users2}
          description={`${stats.activeClients ?? 0} active clients`}
        />
        <StatCard
          title="Total Projects"
          value={stats.totalProjects ?? 0}
          icon={FolderKanban}
          description={`${stats.newProjectsThisMonth ?? 0} created this month`}
        />
        <StatCard
          title="Task Completion Rate"
          value={`${stats.taskCompletionRate ?? 0}%`}
          trend={(stats.taskCompletionRate ?? 0) >= 50 ? 'up' : 'neutral'}
          icon={TrendingUp}
          description={`${stats.completedTasks ?? 0}/${stats.totalTasks ?? 0} tasks done`}
        />
      </div>

      {/* Line Chart: Clients Growth */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Client Growth Curve</CardTitle>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              Monthly client acquisitions over the past 6 months
            </p>
          </div>
          <span className="text-xs text-gray-400">Past 6 Months</span>
        </CardHeader>
        <CardContent>
          <div className="h-72 w-full pt-4">
            {!mounted ? (
              <div className="h-full flex items-center justify-center text-xs text-gray-400">
                Loading client growth chart...
              </div>
            ) : clientGrowthData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[var(--text-muted)]">
                No client acquisition data yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={clientGrowthData} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#DBD4CF" opacity={0.6} />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="#767270" />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} stroke="#767270" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: '8px',
                      border: '1px solid #DBD4CF',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="clients"
                    stroke="#FF3C00"
                    strokeWidth={3}
                    dot={{ r: 4, fill: '#FF3C00' }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Bottom Grid: Projects BarChart + Tasks PieChart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Projects Velocity BarChart */}
        <Card>
          <CardHeader>
            <CardTitle>Project Velocity</CardTitle>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              New project kickoffs vs completed projects (past 6 months)
            </p>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full pt-4">
              {!mounted ? (
                <div className="h-full flex items-center justify-center text-xs text-gray-400">
                  Loading velocity chart...
                </div>
              ) : projectDeliveryData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-[var(--text-muted)]">
                  No project activity data yet.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={projectDeliveryData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#DBD4CF" opacity={0.6} />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="#767270" />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} stroke="#767270" />
                    <Tooltip />
                    <Bar dataKey="started" name="Started" fill="#FF764D" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="completed" name="Completed" fill="#FF3C00" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Task Status Breakdown PieChart */}
        <Card>
          <CardHeader>
            <CardTitle>Task Distribution</CardTitle>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              Live status partition of all team tasks
            </p>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center">
            <div className="h-56 w-full">
              {!mounted ? (
                <div className="h-full flex items-center justify-center text-xs text-gray-400">
                  Loading task distribution chart...
                </div>
              ) : taskStatusData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-[var(--text-muted)]">
                  No tasks recorded yet.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={taskStatusData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={75}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {taskStatusData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-4 mt-2">
              {taskStatusData.map((item, index) => (
                <div key={item.name} className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-400">
                  <div
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: COLORS[index % COLORS.length] }}
                  />
                  <span>
                    {item.name}: <strong>{item.value}</strong>
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
