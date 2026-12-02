'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  CheckSquare,
  Calendar,
  Eye,
  AlertTriangle,
  RefreshCw,
  FolderKanban,
  User,
  Clock,
} from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from '@/components/ui/Table';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonTable } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { formatDate } from '@/lib/utils';

const STATUS_OPTIONS = [
  { label: 'Todo', value: 'Todo' },
  { label: 'In Progress', value: 'In Progress' },
  { label: 'Review', value: 'Review' },
  { label: 'Done', value: 'Done' },
  { label: 'Cancelled', value: 'Cancelled' },
];

export default function EmployeeTasksPage() {
  const { success, error: toastError } = useToast();

  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [projectFilter, setProjectFilter] = useState('');

  const [updatingId, setUpdatingId] = useState(null);
  const [selectedTask, setSelectedTask] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    const [tasksRes, projectsRes] = await Promise.all([
      api.get('/api/employee/tasks'),
      api.get('/api/employee/projects'),
    ]);

    if (tasksRes.error) {
      setLoadError(tasksRes.error);
      toastError('Failed to load tasks', tasksRes.error);
    } else {
      setTasks(tasksRes.data?.data || tasksRes.data || []);
    }

    if (!projectsRes.error) {
      setProjects(projectsRes.data?.data || projectsRes.data || []);
    }
    setLoading(false);
  }, [toastError]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleOpenDetail = async (task) => {
    setSelectedTask(task);
    setLoadingDetail(true);
    const { data: res, error } = await api.get(`/api/employee/tasks/${task._id}`);
    if (!error && res?.data) {
      setSelectedTask(res.data);
    }
    setLoadingDetail(false);
  };

  const handleStatusChange = async (taskId, newStatus) => {
    setUpdatingId(taskId);
    const { data: res, error } = await api.patch(`/api/employee/tasks/${taskId}/status`, {
      status: newStatus,
    });

    if (error) {
      toastError('Update Failed', error);
    } else {
      const updated = res?.data;
      success('Status Updated', `Task status updated to "${newStatus}".`);
      setTasks((prev) =>
        prev.map((t) => (t._id === taskId ? updated || { ...t, status: newStatus } : t))
      );
      if (selectedTask && selectedTask._id === taskId) {
        setSelectedTask(updated || { ...selectedTask, status: newStatus });
      }
    }
    setUpdatingId(null);
  };

  const isOverdue = (task) =>
    task?.dueDate &&
    new Date(task.dueDate) < new Date() &&
    task.status !== 'Done' &&
    task.status !== 'Cancelled';

  const filteredTasks = tasks.filter((t) => {
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      t.title?.toLowerCase().includes(q) ||
      t.description?.toLowerCase().includes(q) ||
      t.project?.title?.toLowerCase().includes(q);
    const matchesStatus = !statusFilter || t.status === statusFilter;
    const matchesPriority = !priorityFilter || t.priority === priorityFilter;
    const matchesProject = !projectFilter || String(t.project?._id || t.project) === projectFilter;
    return matchesSearch && matchesStatus && matchesPriority && matchesProject;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
            My Assigned Tasks
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            View tasks assigned to you, inspect deliverables, and update task progress.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchData} className="gap-1.5 self-start sm:self-auto">
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </Button>
      </div>

      {/* Filters Bar */}
      <div className="bg-[var(--surface)] p-4 rounded-xl border border-[var(--border)] shadow-subtle grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <SearchInput
          placeholder="Search tasks or projects..."
          onDebouncedChange={setSearch}
        />

        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          options={[
            { label: 'All Statuses', value: '' },
            ...STATUS_OPTIONS,
          ]}
        />

        <Select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          options={[
            { label: 'All Priorities', value: '' },
            { label: 'Low', value: 'Low' },
            { label: 'Medium', value: 'Medium' },
            { label: 'High', value: 'High' },
            { label: 'Critical', value: 'Critical' },
          ]}
        />

        <Select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          options={[
            { label: 'All Projects', value: '' },
            ...projects.map((p) => ({ label: p.title, value: p._id })),
          ]}
        />
      </div>

      {/* Tasks List */}
      {loading ? (
        <SkeletonTable rows={5} cols={6} />
      ) : loadError ? (
        <div className="p-8 rounded-2xl bg-[var(--surface)] border border-[var(--border)] text-center space-y-3">
          <AlertTriangle className="w-8 h-8 text-red-500 mx-auto" />
          <p className="text-sm font-medium text-[var(--text-primary)]">{loadError}</p>
          <Button size="sm" onClick={fetchData}>
            Retry
          </Button>
        </div>
      ) : filteredTasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No assigned tasks found"
          description={
            tasks.length === 0
              ? 'You currently have no tasks assigned to your account.'
              : 'No tasks match your current search or filter criteria.'
          }
        />
      ) : (
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden shadow-subtle">
          <Table>
            <TableHeader>
              <tr>
                <TableHead>Task</TableHead>
                <TableHead>Project</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Details</TableHead>
              </tr>
            </TableHeader>
            <TableBody>
              {filteredTasks.map((t) => {
                const overdue = isOverdue(t);
                return (
                  <TableRow key={t._id}>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => handleOpenDetail(t)}
                        className="text-left group"
                      >
                        <div className="font-semibold text-[var(--text-primary)] group-hover:text-[#FF3C00] transition-colors">
                          {t.title}
                        </div>
                        {t.description && (
                          <p className="text-xs text-[var(--text-muted)] truncate max-w-xs mt-0.5">
                            {t.description}
                          </p>
                        )}
                      </button>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm font-medium text-[var(--text-primary)]">
                        {t.project?.title || 'Project'}
                      </div>
                      {(t.project?.client?.company || t.project?.client?.fullName) && (
                        <div className="text-xs text-[var(--text-muted)]">
                          {t.project.client.company || t.project.client.fullName}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={t.priority}>{t.priority}</Badge>
                    </TableCell>
                    <TableCell>
                      <div
                        className={`text-xs flex items-center gap-1.5 ${
                          overdue ? 'text-red-500 font-semibold' : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        <span>{formatDate(t.dueDate)}</span>
                        {overdue && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-50 dark:bg-red-950/40">
                            Overdue
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <select
                          value={t.status}
                          disabled={updatingId === t._id}
                          onChange={(e) => handleStatusChange(t._id, e.target.value)}
                          aria-label={`Update status for ${t.title}`}
                          className="text-xs px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[#FF3C00]/20 focus:border-[#FF3C00]"
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <Badge variant={t.status} className="hidden lg:inline-flex">
                          {t.status}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleOpenDetail(t)}
                        className="gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View</span>
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Task Details Modal */}
      <Modal
        isOpen={!!selectedTask}
        onClose={() => setSelectedTask(null)}
        title="Task Details"
        size="lg"
      >
        {selectedTask && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-[var(--text-primary)]">
                  {selectedTask.title}
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-1 flex items-center gap-1.5">
                  <FolderKanban className="w-3.5 h-3.5 text-[#FF3C00]" />
                  <span>{selectedTask.project?.title || 'Project'}</span>
                  {selectedTask.project?.client && (
                    <span>
                      · {selectedTask.project.client.company || selectedTask.project.client.fullName}
                    </span>
                  )}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={selectedTask.priority}>{selectedTask.priority}</Badge>
                <Badge variant={selectedTask.status}>{selectedTask.status}</Badge>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)]">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                Description
              </p>
              <p className="text-sm text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed">
                {selectedTask.description || 'No description provided for this task.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)] space-y-1">
                <span className="text-[var(--text-muted)] flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" /> Due Date
                </span>
                <p
                  className={`text-sm font-semibold ${
                    isOverdue(selectedTask) ? 'text-red-500' : 'text-[var(--text-primary)]'
                  }`}
                >
                  {formatDate(selectedTask.dueDate)}
                  {isOverdue(selectedTask) ? ' (Overdue)' : ''}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)] space-y-1">
                <span className="text-[var(--text-muted)] flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5" /> Assigned By
                </span>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  {selectedTask.assignedBy?.name || 'Administrator'}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)] space-y-1">
                <span className="text-[var(--text-muted)] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" /> Created
                </span>
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  {formatDate(selectedTask.createdAt)}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)] space-y-1">
                <span className="text-[var(--text-muted)] flex items-center gap-1.5">
                  <FolderKanban className="w-3.5 h-3.5" /> Project Deadline
                </span>
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  {formatDate(selectedTask.project?.endDate)}
                </p>
              </div>
            </div>

            {loadingDetail && (
              <p className="text-xs text-[var(--text-muted)]">Refreshing latest task details...</p>
            )}

            <div className="pt-4 border-t border-[var(--border-light)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[var(--sidebar-text)]">
                  Update Status:
                </span>
                <select
                  value={selectedTask.status}
                  disabled={updatingId === selectedTask._id}
                  onChange={(e) => handleStatusChange(selectedTask._id, e.target.value)}
                  className="text-xs px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[#FF3C00]/20 focus:border-[#FF3C00]"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <Button variant="outline" size="sm" onClick={() => setSelectedTask(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
