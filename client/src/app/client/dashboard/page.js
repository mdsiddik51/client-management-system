'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  FolderKanban,
  CheckSquare,
  Clock,
  Calendar,
  ArrowRight,
  Sparkles,
  FilePlus2,
  Plus,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useApi } from '@/hooks/useApi';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { StatCard } from '@/components/ui/StatCard';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { SkeletonCard, SkeletonLine } from '@/components/ui/Skeleton';
import { ProjectRequestFormModal } from '@/components/requests/ProjectRequestFormModal';
import { ClientRequestDetailModal } from '@/components/requests/ClientRequestDetailModal';
import { ClientRequestsList } from '@/components/requests/ClientRequestsList';
import { formatDate } from '@/lib/utils';

export default function ClientDashboardPage() {
  const { user } = useAuth();
  const { data: projData, loading: projLoading } = useApi('/api/projects');
  const { data: taskData, loading: taskLoading } = useApi('/api/tasks');
  const {
    data: reqData,
    loading: reqLoading,
    error: reqError,
    refetch: refetchRequests,
  } = useApi('/api/project-requests');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingRequest, setEditingRequest] = useState(null);
  const [selectedRequest, setSelectedRequest] = useState(null);

  const loading = projLoading || taskLoading;
  const projects = projData?.data || projData || [];
  const tasks = taskData?.data || taskData || [];
  const requests = reqData?.data || [];

  const completedTasks = tasks.filter((t) => t.status === 'Done');
  const pendingTasks = tasks.filter((t) => t.status !== 'Done' && t.status !== 'Cancelled');
  const upcomingDeadlines = [...tasks]
    .filter((t) => t.dueDate && t.status !== 'Done')
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
    .slice(0, 4);

  const handleOpenNewRequest = () => {
    setEditingRequest(null);
    setIsFormOpen(true);
  };

  const handleEditRequest = (req) => {
    setEditingRequest(req);
    setIsFormOpen(true);
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <SkeletonLine className="w-64 h-8" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SkeletonCard className="h-64" />
          <SkeletonCard className="h-64" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Welcome Banner with Prominent Request a Project CTA */}
      <div className="p-6 sm:p-8 rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-subtle relative overflow-hidden">
        <div className="absolute right-0 top-0 w-64 h-64 bg-[#FFF0EA] dark:bg-[#FF3C00]/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3 pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#FF3C00] uppercase tracking-wider mb-2">
              <Sparkles className="w-4 h-4" />
              <span>Client Portal</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] tracking-tight">
              Welcome back, {user?.name || 'Partner'}!
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mt-1 max-w-xl">
              Here is a real-time overview of your active projects, deliverables, and project requests.
            </p>
          </div>

          <div className="flex-shrink-0">
            <Button
              size="lg"
              onClick={handleOpenNewRequest}
              className="gap-2 shadow-sm w-full md:w-auto"
            >
              <Plus className="w-5 h-5" />
              <span>Request a Project</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Quick Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Active Projects"
          value={projects.length}
          icon={FolderKanban}
          description="Commissioned deliverables"
        />
        <StatCard
          title="Project Requests"
          value={requests.length}
          icon={FilePlus2}
          description="Submitted proposals"
        />
        <StatCard
          title="Open Tasks"
          value={pendingTasks.length}
          icon={CheckSquare}
          description="In review or active"
        />
        <StatCard
          title="Completed Deliverables"
          value={completedTasks.length}
          trend="up"
          icon={Sparkles}
          description="Successfully completed"
        />
      </div>

      {/* Dedicated My Project Requests Section */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
              <FilePlus2 className="w-5 h-5 text-[#FF3C00]" />
              <span>My Project Requests</span>
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Track the review status of your proposals and respond to feedback.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/client/requests"
              className="text-xs font-medium text-[#FF3C00] hover:text-[#E63500] hover:underline flex items-center gap-1"
            >
              <span>Manage all requests</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <ClientRequestsList
          requests={requests}
          loading={reqLoading}
          error={reqError}
          onRetry={refetchRequests}
          onRequestNew={handleOpenNewRequest}
          onViewDetails={(req) => setSelectedRequest(req)}
          onEdit={handleEditRequest}
          compact
        />
      </section>

      {/* Grid: Active Projects + Recent Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Active Projects Preview */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <FolderKanban className="w-4 h-4 text-[#FF3C00]" />
              <span>My Projects</span>
            </CardTitle>
            <Link href="/client/projects" className="text-xs text-[#FF3C00] hover:text-[#E63500] hover:underline flex items-center gap-1">
              View all <ArrowRight className="w-3 h-3" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {projects.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)] py-6 text-center">No projects assigned yet.</p>
            ) : (
              projects.slice(0, 3).map((p) => (
                <Link
                  key={p._id}
                  href={`/client/projects?projectId=${p._id}`}
                  className="block p-4 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)] hover:border-[#FF3C00]/40 transition-all space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="min-w-0 pr-3">
                      <h4 className="text-sm font-semibold text-gray-900 dark:text-gray-100 truncate">
                        {p.title}
                      </h4>
                      <p className="text-xs text-gray-400 mt-0.5 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5" />
                        Target: {formatDate(p.endDate)}
                      </p>
                    </div>
                    <Badge variant={p.status}>{p.status}</Badge>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                    <div
                      className="h-full bg-[#FF3C00] rounded-full transition-all duration-300"
                      style={{ width: `${typeof p.progress === 'number' ? p.progress : p.status === 'Completed' ? 100 : 0}%` }}
                    />
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        {/* Upcoming Deadlines */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#FF3C00]" />
              <span>Upcoming Milestones</span>
            </CardTitle>
            <Link href="/client/tasks" className="text-xs text-[#FF3C00] hover:text-[#E63500] hover:underline flex items-center gap-1">
              All tasks <ArrowRight className="w-3 h-3" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {upcomingDeadlines.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)] py-6 text-center">No upcoming deadlines.</p>
            ) : (
              upcomingDeadlines.map((t) => (
                <div
                  key={t._id}
                  className="p-4 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)] flex items-center justify-between"
                >
                  <div className="min-w-0 pr-3">
                    <h4 className="text-sm font-semibold text-gray-900 dark:text-gray-100 truncate">
                      {t.title}
                    </h4>
                    <span className="text-xs text-red-500 font-medium">
                      Due {formatDate(t.dueDate)}
                    </span>
                  </div>
                  <Badge variant={t.priority}>{t.priority}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Create / Edit Request Modal */}
      <ProjectRequestFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        initialRequest={editingRequest}
        onSaved={() => {
          refetchRequests();
        }}
      />

      {/* Detail & Additional Info Modal */}
      <ClientRequestDetailModal
        isOpen={!!selectedRequest}
        onClose={() => setSelectedRequest(null)}
        request={selectedRequest}
        onEdit={handleEditRequest}
        onUpdated={(updated) => {
          setSelectedRequest(updated);
          refetchRequests();
        }}
        onDeleted={() => {
          setSelectedRequest(null);
          refetchRequests();
        }}
      />
    </div>
  );
}
