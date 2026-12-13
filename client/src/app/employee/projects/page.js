'use client';

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  FolderKanban,
  Calendar,
  CheckCircle2,
  Eye,
  AlertTriangle,
  RefreshCw,
  Building2,
  Users,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useApi } from '@/hooks/useApi';
import { api } from '@/lib/api';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { formatDate } from '@/lib/utils';

const TASK_STATUS_OPTIONS = ['Todo', 'In Progress', 'Review', 'Done', 'Cancelled'];

export default function EmployeeProjectsPage() {
  const { user } = useAuth();
  const { success: toastSuccess, error: toastError } = useToast();
  const { data: res, loading, error, refetch } = useApi('/api/employee/projects');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedProject, setSelectedProject] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [updatingTaskId, setUpdatingTaskId] = useState(null);
  const handledInitialProjectRef = useRef(false);

  const projects = useMemo(() => res?.data || res || [], [res]);

  const handleOpenProject = useCallback(async (project) => {
    setSelectedProject(project);
    setLoadingDetail(true);
    const { data: detailRes, error: detailErr } = await api.get(
      `/api/employee/projects/${project._id}`
    );
    if (!detailErr && detailRes?.data) {
      setSelectedProject(detailRes.data);
    }
    setLoadingDetail(false);
  }, []);

  const handleTaskStatusChange = async (taskId, newStatus) => {
    if (!selectedProject) return;
    setUpdatingTaskId(taskId);
    const { error: updateErr } = await api.patch(`/api/employee/tasks/${taskId}/status`, {
      status: newStatus,
    });
    if (updateErr) {
      toastError('Update Failed', updateErr);
    } else {
      toastSuccess('Status Updated', `Task updated to "${newStatus}".`);
      const { data: detailRes, error: detailErr } = await api.get(
        `/api/employee/projects/${selectedProject._id}`
      );
      if (!detailErr && detailRes?.data) {
        setSelectedProject(detailRes.data);
      }
      refetch();
    }
    setUpdatingTaskId(null);
  };

  useEffect(() => {
    if (handledInitialProjectRef.current || projects.length === 0 || typeof window === 'undefined') return;
    const projectId = new URLSearchParams(window.location.search).get('projectId');
    if (!projectId) return;
    const match = projects.find((p) => String(p._id) === String(projectId));
    if (match) {
      handledInitialProjectRef.current = true;
      handleOpenProject(match);
    }
  }, [projects, handleOpenProject]);

  const filteredProjects = projects.filter((p) => {
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      p.title?.toLowerCase().includes(q) ||
      p.description?.toLowerCase().includes(q) ||
      p.client?.company?.toLowerCase().includes(q) ||
      p.client?.fullName?.toLowerCase().includes(q);
    const matchesStatus = !statusFilter || p.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
            My Projects
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Projects assigned to you, deadlines, and deliverable progress.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={refetch} className="gap-1.5 self-start sm:self-auto">
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </Button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-[var(--surface)] p-4 rounded-xl border border-[var(--border)] shadow-subtle">
        <SearchInput
          placeholder="Search projects or clients..."
          onDebouncedChange={setSearch}
          className="max-w-md"
        />

        <div className="w-full sm:w-44">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { label: 'All Statuses', value: '' },
              { label: 'Planning', value: 'Planning' },
              { label: 'Active', value: 'Active' },
              { label: 'On Hold', value: 'On Hold' },
              { label: 'Completed', value: 'Completed' },
              { label: 'Cancelled', value: 'Cancelled' },
            ]}
          />
        </div>
      </div>

      {/* Projects Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <SkeletonCard className="h-60" />
          <SkeletonCard className="h-60" />
          <SkeletonCard className="h-60" />
        </div>
      ) : error ? (
        <div className="p-8 rounded-2xl bg-[var(--surface)] border border-[var(--border)] text-center space-y-3">
          <AlertTriangle className="w-8 h-8 text-red-500 mx-auto" />
          <p className="text-sm font-medium text-[var(--text-primary)]">{error}</p>
          <Button size="sm" onClick={refetch}>
            Retry
          </Button>
        </div>
      ) : filteredProjects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects found"
          description={
            projects.length === 0
              ? 'You will see projects here once an administrator assigns a project or task to you.'
              : 'No projects match your current search or filter criteria.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProjects.map((p) => {
            const isCompleted = p.status === 'Completed';
            const progress = p.myTaskProgress ?? 0;

            return (
              <Card
                key={p._id}
                className="flex flex-col justify-between hover:shadow-apple transition-all duration-300"
              >
                <CardHeader className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={p.status}>{p.status}</Badge>
                    <Badge variant={p.priority}>{p.priority}</Badge>
                  </div>

                  <div>
                    {(p.client?.company || p.client?.fullName) && (
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FF3C00] flex items-center gap-1 mb-1">
                        <Building2 className="w-3 h-3" />
                        <span>{p.client.company || p.client.fullName}</span>
                      </p>
                    )}
                    <CardTitle className="text-lg leading-snug">{p.title}</CardTitle>
                    <p className="text-xs text-[var(--text-secondary)] mt-2 line-clamp-2 leading-relaxed">
                      {p.description || 'Active project deliverables.'}
                    </p>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 pt-2">
                  {/* Task Completion Progress */}
                  <div>
                    <div className="flex justify-between text-xs text-[var(--text-secondary)] font-medium mb-1.5">
                      <span>
                        My Tasks ({p.myCompletedTaskCount || 0}/{p.myTaskCount || 0})
                      </span>
                      <span>{progress}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                      <div
                        className="h-full bg-[#FF3C00] rounded-full transition-all duration-500"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>

                  {/* Dates & View */}
                  <div className="pt-3 border-t border-[var(--border-light)] flex items-center justify-between text-xs text-[var(--text-secondary)]">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      Due: {formatDate(p.endDate)}
                    </span>

                    <div className="flex items-center gap-2">
                      {isCompleted && (
                        <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </span>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleOpenProject(p)}
                        className="gap-1 text-[#FF3C00] hover:text-[#E63500] px-2"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Details</span>
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Project Details Modal */}
      <Modal
        isOpen={!!selectedProject}
        onClose={() => setSelectedProject(null)}
        title="Project Details"
        size="lg"
      >
        {selectedProject && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                {(selectedProject.client?.company || selectedProject.client?.fullName) && (
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#FF3C00] mb-1">
                    {selectedProject.client.company || selectedProject.client.fullName}
                  </p>
                )}
                <h3 className="text-lg font-bold text-[var(--text-primary)]">
                  {selectedProject.title}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={selectedProject.priority}>{selectedProject.priority}</Badge>
                <Badge variant={selectedProject.status}>{selectedProject.status}</Badge>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)] space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Scope &amp; Description
              </p>
              <p className="text-sm text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed">
                {selectedProject.description || 'No project description provided.'}
              </p>
              {selectedProject.requirements && (
                <div className="pt-2 border-t border-[var(--border-light)]">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                    Requirements
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] whitespace-pre-wrap leading-relaxed">
                    {selectedProject.requirements}
                  </p>
                </div>
              )}
            </div>

            {Array.isArray(selectedProject.assignedEmployees) &&
              selectedProject.assignedEmployees.length > 0 && (
                <div className="p-3.5 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)]">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5 mb-2">
                    <Users className="w-3.5 h-3.5 text-[#FF3C00]" />
                    <span>Assigned Team ({selectedProject.assignedEmployees.length})</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {selectedProject.assignedEmployees.map((emp) => (
                      <div
                        key={emp._id || emp}
                        className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs"
                      >
                        <Avatar name={emp.name} src={emp.image} size="xs" />
                        <span className="font-medium text-[var(--text-primary)]">{emp.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)]">
                <span className="text-[var(--text-muted)]">Start Date</span>
                <p className="text-sm font-semibold text-[var(--text-primary)] mt-0.5">
                  {formatDate(selectedProject.startDate)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)]">
                <span className="text-[var(--text-muted)]">Target Deadline</span>
                <p className="text-sm font-semibold text-[var(--text-primary)] mt-0.5">
                  {formatDate(selectedProject.endDate)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)]">
                <span className="text-[var(--text-muted)]">Completion</span>
                <p className="text-sm font-semibold text-[var(--text-primary)] mt-0.5">
                  {selectedProject.myTaskProgress ?? 0}% ({selectedProject.myCompletedTaskCount || 0}/
                  {selectedProject.myTaskCount || 0})
                </p>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                Associated Tasks in This Project
              </h4>
              {loadingDetail ? (
                <p className="text-xs text-[var(--text-muted)] py-2">Loading tasks...</p>
              ) : (selectedProject.myTasks || []).length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-2">No tasks created for this project yet.</p>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {selectedProject.myTasks.map((task) => {
                    const taskAssigneeId = task.assignedTo?._id || task.assignedTo;
                    const isMyTask = taskAssigneeId && user?.id && String(taskAssigneeId) === String(user.id);
                    return (
                      <div
                        key={task._id}
                        className="p-3 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                            {task.title}
                          </p>
                          <p className="text-xs text-[var(--text-muted)]">
                            Due: {formatDate(task.dueDate)}
                            {task.assignedTo?.name ? ` · Assigned to: ${task.assignedTo.name}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <Badge variant={task.priority}>{task.priority}</Badge>
                          {isMyTask ? (
                            <select
                              value={task.status}
                              disabled={updatingTaskId === task._id}
                              onChange={(e) => handleTaskStatusChange(task._id, e.target.value)}
                              aria-label={`Update status for ${task.title}`}
                              className="text-xs px-2 py-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[#FF3C00]/20 focus:border-[#FF3C00]"
                            >
                              {TASK_STATUS_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <Badge variant={task.status}>{task.status}</Badge>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex justify-end pt-3 border-t border-[var(--border-light)]">
              <Button variant="outline" size="sm" onClick={() => setSelectedProject(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
