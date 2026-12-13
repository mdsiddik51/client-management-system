'use client';

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  FolderKanban,
  Calendar,
  CheckCircle2,
  Eye,
  Users,
  RefreshCw,
} from 'lucide-react';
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
import { formatDate } from '@/lib/utils';

export default function ClientProjectsPage() {
  const { data: res, loading, refetch } = useApi('/api/projects', { params: { limit: 100 } });
  const { data: tasksRes } = useApi('/api/tasks', { params: { limit: 100 } });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedProject, setSelectedProject] = useState(null);
  const [projectTasks, setProjectTasks] = useState([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const handledInitialRef = useRef(false);

  const projects = useMemo(() => res?.data || res || [], [res]);
  const allTasks = useMemo(() => tasksRes?.data || tasksRes || [], [tasksRes]);

  const handleOpenProject = useCallback(
    async (project) => {
      setSelectedProject(project);
      setProjectTasks(
        allTasks.filter((t) => String(t.project?._id || t.project) === String(project._id))
      );
      setLoadingDetail(true);
      const { data: detailRes, error } = await api.get(`/api/projects/${project._id}`);
      if (!error && detailRes?.data) {
        setSelectedProject(detailRes.data);
      }
      setLoadingDetail(false);
    },
    [allTasks]
  );

  useEffect(() => {
    if (handledInitialRef.current || projects.length === 0 || typeof window === 'undefined') return;
    const projectId = new URLSearchParams(window.location.search).get('projectId');
    if (!projectId) return;
    const match = projects.find((p) => String(p._id) === String(projectId));
    if (match) {
      handledInitialRef.current = true;
      handleOpenProject(match);
    }
  }, [projects, handleOpenProject]);

  const filteredProjects = projects.filter((p) => {
    const matchesSearch =
      !search ||
      p.title?.toLowerCase().includes(search.toLowerCase()) ||
      p.description?.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = !statusFilter || p.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const getTeamList = (project) => {
    if (!project) return [];
    if (Array.isArray(project.assignedEmployees) && project.assignedEmployees.length > 0) {
      return project.assignedEmployees.filter((e) => e && typeof e === 'object');
    }
    if (project.assignedEmployee && typeof project.assignedEmployee === 'object') {
      return [project.assignedEmployee];
    }
    return [];
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
            My Projects
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Review the progress, timelines, and milestones of your ongoing projects.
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
          placeholder="Search projects..."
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
            ]}
          />
        </div>
      </div>

      {/* Projects Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <SkeletonCard className="h-56" />
          <SkeletonCard className="h-56" />
          <SkeletonCard className="h-56" />
        </div>
      ) : filteredProjects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects found"
          description="You currently don't have any projects matching your filter criteria."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProjects.map((p) => {
            const isCompleted = p.status === 'Completed';
            const taskCount = p.taskCount ?? 0;
            const completedTaskCount = p.completedTaskCount ?? 0;
            const progress =
              typeof p.progress === 'number'
                ? p.progress
                : isCompleted
                ? 100
                : 0;
            const team = getTeamList(p);

            return (
              <Card key={p._id} className="flex flex-col justify-between hover:shadow-apple transition-all duration-300">
                <CardHeader className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={p.status}>{p.status}</Badge>
                    <span className="text-xs font-medium text-gray-400">
                      Priority: {p.priority}
                    </span>
                  </div>
                  <div>
                    {p.category && (
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FF3C00] mb-1">
                        {p.category}
                      </p>
                    )}
                    <CardTitle className="text-lg leading-snug">{p.title}</CardTitle>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 line-clamp-2 leading-relaxed">
                      {p.description || 'Deliverables and scope tracking active.'}
                    </p>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 pt-2">
                  {/* Assigned Team Summary */}
                  {team.length > 0 && (
                    <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                      <div className="flex -space-x-1.5 flex-shrink-0">
                        {team.slice(0, 3).map((emp) => (
                          <Avatar
                            key={emp._id}
                            name={emp.name}
                            src={emp.image}
                            size="xs"
                            className="ring-2 ring-[var(--surface)]"
                          />
                        ))}
                      </div>
                      <span className="truncate">
                        Team: {team.map((e) => e.name).join(', ')}
                      </span>
                    </div>
                  )}

                  {/* Progress bar */}
                  <div>
                    <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 font-medium mb-1.5">
                      <span>
                        {taskCount > 0
                          ? `Tasks (${completedTaskCount}/${taskCount})`
                          : 'Progress'}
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

                  {/* Dates & Details */}
                  <div className="pt-3 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      End: {formatDate(p.endDate)}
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

      {/* Client Project Detail Modal */}
      <Modal
        isOpen={!!selectedProject}
        onClose={() => setSelectedProject(null)}
        title="Project Progress & Details"
        size="lg"
      >
        {selectedProject && (
          <div className="space-y-5 max-h-[75vh] overflow-y-auto pr-1">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                {selectedProject.category && (
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#FF3C00] mb-1">
                    {selectedProject.category}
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
                {selectedProject.description || 'Deliverables and scope tracking active.'}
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
                  {selectedProject.progress ?? 0}% ({selectedProject.completedTaskCount || 0}/
                  {selectedProject.taskCount || 0} tasks)
                </p>
              </div>
            </div>

            {getTeamList(selectedProject).length > 0 && (
              <div className="p-3.5 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)]">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5 mb-2">
                  <Users className="w-3.5 h-3.5 text-[#FF3C00]" />
                  <span>Assigned Team</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {getTeamList(selectedProject).map((emp) => (
                    <div
                      key={emp._id}
                      className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs"
                    >
                      <Avatar name={emp.name} src={emp.image} size="xs" />
                      <span className="font-medium text-[var(--text-primary)]">{emp.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                Project Tasks &amp; Deliverables ({projectTasks.length})
              </h4>
              {loadingDetail ? (
                <p className="text-xs text-[var(--text-muted)] py-2">Loading latest project details...</p>
              ) : projectTasks.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-2">No tasks added to this project yet.</p>
              ) : (
                <div className="space-y-2 max-h-52 overflow-y-auto">
                  {projectTasks.map((t) => (
                    <div
                      key={t._id}
                      className="p-3 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                          {t.title}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          Due: {formatDate(t.dueDate)}
                          {t.assignedTo?.name ? ` · ${t.assignedTo.name}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <Badge variant={t.priority}>{t.priority}</Badge>
                        <Badge variant={t.status}>{t.status}</Badge>
                      </div>
                    </div>
                  ))}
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
