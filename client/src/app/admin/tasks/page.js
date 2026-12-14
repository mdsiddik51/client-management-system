'use client';

import React, { useState } from 'react';
import { Plus, Search, Calendar, Edit2, Trash2, CheckCircle2, Clock } from 'lucide-react';
import { useApi } from '@/hooks/useApi';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { Modal } from '@/components/ui/Modal';
import { EmployeeSearchSelect } from '@/components/ui/EmployeeSearchSelect';
import { ProjectSearchSelect } from '@/components/ui/ProjectSearchSelect';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { formatDate } from '@/lib/utils';

export default function TasksPage() {
  const { success: toastSuccess, error: toastError } = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch tasks
  const { data: response, loading, refetch } = useApi('/api/tasks', { params: { limit: 100 } });
  const tasks = response?.data || [];

  // Fetch assignable users for filter dropdown
  const { data: assignableRes } = useApi('/api/users/assignable', { params: { limit: 100 } });
  const assignableUsers = assignableRes?.data || [];

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    project: '',
    assignedTo: '',
    priority: 'Medium',
    status: 'Todo',
    dueDate: '',
  });
  const [selectedProjectObj, setSelectedProjectObj] = useState(null);
  const [selectedEmployeeObj, setSelectedEmployeeObj] = useState(null);
  const [formErrors, setFormErrors] = useState({});

  const handleOpenCreate = () => {
    setEditingTask(null);
    setSelectedProjectObj(null);
    setSelectedEmployeeObj(null);
    setFormErrors({});
    setFormData({
      title: '',
      description: '',
      project: '',
      assignedTo: '',
      priority: 'Medium',
      status: 'Todo',
      dueDate: '',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (task) => {
    setEditingTask(task);
    setFormErrors({});
    const projObj = task.project && typeof task.project === 'object' ? task.project : null;
    const empObj = task.assignedTo && typeof task.assignedTo === 'object' ? task.assignedTo : null;
    setSelectedProjectObj(projObj);
    setSelectedEmployeeObj(empObj);
    setFormData({
      title: task.title || '',
      description: task.description || '',
      project: projObj?._id || task.project || '',
      assignedTo: empObj?._id || task.assignedTo || '',
      priority: task.priority || 'Medium',
      status: task.status || 'Todo',
      dueDate: task.dueDate ? new Date(task.dueDate).toISOString().split('T')[0] : '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const nextErrors = {};
    if (!formData.title.trim()) {
      nextErrors.title = 'Task title is required.';
    }
    if (!formData.project) {
      nextErrors.project = 'Please select an existing project from the dropdown.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setFormErrors(nextErrors);
      toastError('Validation', nextErrors.title || nextErrors.project);
      return;
    }

    setIsSubmitting(true);
    try {
      const submitPayload = {
        ...formData,
        title: formData.title.trim(),
        assignedTo: formData.assignedTo || null,
      };
      if (editingTask) {
        const { error } = await api.put(`/api/tasks/${editingTask._id}`, submitPayload);
        if (error) throw new Error(error);
        toastSuccess('Updated', `Task updated successfully.`);
      } else {
        const { error } = await api.post('/api/tasks', submitPayload);
        if (error) throw new Error(error);
        toastSuccess('Created', `Task "${submitPayload.title}" created.`);
      }
      setIsModalOpen(false);
      refetch();
    } catch (err) {
      toastError('Operation Failed', err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (task) => {
    const nextStatus = task.status === 'Done' ? 'Todo' : 'Done';
    try {
      const { error } = await api.put(`/api/tasks/${task._id}`, { status: nextStatus });
      if (error) throw new Error(error);
      toastSuccess('Status Changed', `Task marked as ${nextStatus}.`);
      refetch();
    } catch (err) {
      toastError('Error', err.message);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const { error } = await api.delete(`/api/tasks/${deleteTarget._id}`);
      if (error) throw new Error(error);
      toastSuccess('Deleted', `Task "${deleteTarget.title}" was deleted.`);
      setDeleteTarget(null);
      refetch();
    } catch (err) {
      toastError('Delete Failed', err.message);
    }
  };

  const filteredTasks = tasks.filter((t) => {
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      t.title.toLowerCase().includes(q) ||
      (t.description || '').toLowerCase().includes(q) ||
      (t.project?.title || '').toLowerCase().includes(q);
    const matchesStatus = statusFilter ? t.status === statusFilter : true;
    const assignedId = t.assignedTo?._id || t.assignedTo || '';
    const matchesAssignee =
      assigneeFilter === 'UNASSIGNED'
        ? !assignedId
        : assigneeFilter
        ? String(assignedId) === String(assigneeFilter)
        : true;
    return matchesSearch && matchesStatus && matchesAssignee;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
            Tasks
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Oversee deliverables, team priorities, deadlines, and task execution.
          </p>
        </div>
        <Button onClick={handleOpenCreate} className="gap-2 shadow-sm">
          <Plus className="w-4 h-4" />
          <span>New Task</span>
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-subtle flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search tasks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-sm rounded-lg bg-[var(--surface-secondary)] border border-[var(--border)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[#FF3C00]/20 focus:border-[#FF3C00]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          <select
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg bg-[var(--surface-secondary)] border border-[var(--border)] text-[var(--sidebar-text)] focus:outline-none focus:ring-2 focus:ring-[#FF3C00]/20 focus:border-[#FF3C00]"
          >
            <option value="">All Employees</option>
            <option value="UNASSIGNED">Unassigned</option>
            {assignableUsers.map((u) => (
              <option key={u._id} value={u._id}>
                {u.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg bg-[var(--surface-secondary)] border border-[var(--border)] text-[var(--sidebar-text)] focus:outline-none focus:ring-2 focus:ring-[#FF3C00]/20 focus:border-[#FF3C00]"
          >
            <option value="">All Statuses</option>
            <option value="Todo">Todo</option>
            <option value="In Progress">In Progress</option>
            <option value="Review">Review</option>
            <option value="Done">Done</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Tasks Table / List */}
      <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-subtle overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            <SkeletonCard className="h-14" />
            <SkeletonCard className="h-14" />
            <SkeletonCard className="h-14" />
          </div>
        ) : filteredTasks.length === 0 ? (
          <EmptyState
            title="No tasks found"
            description="Create tasks to organize your project deliverables."
            actionLabel="New Task"
            onAction={handleOpenCreate}
          />
        ) : (
          <div className="divide-y divide-[var(--border-light)]">
            {filteredTasks.map((task) => {
              const isDone = task.status === 'Done';
              return (
                <div
                  key={task._id}
                  className="p-4 flex items-center justify-between gap-4 hover:bg-[#FFF0EA]/40 dark:hover:bg-[#302C2A]/60 transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <button
                      onClick={() => handleToggleStatus(task)}
                      className={`w-5 h-5 flex-shrink-0 rounded-md border flex items-center justify-center transition-all ${
                        isDone
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'border-[var(--border)] hover:border-[#FF3C00]'
                      }`}
                    >
                      {isDone && <CheckCircle2 className="w-3.5 h-3.5" />}
                    </button>
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-semibold truncate ${
                          isDone
                            ? 'line-through text-gray-400 dark:text-gray-500'
                            : 'text-gray-900 dark:text-white'
                        }`}
                      >
                        {task.title}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                        {task.project?.title || 'General Project'}
                      </p>
                      {task.assignedTo?.name && (
                        <div className="mt-1 flex lg:hidden items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                          <Avatar name={task.assignedTo.name} src={task.assignedTo.image} size="xs" />
                          <span className="truncate">{task.assignedTo.name}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 flex-shrink-0">
                    <Badge variant={task.status}>{task.status}</Badge>
                    <span className="hidden sm:inline-block text-xs text-gray-500">
                      Priority: <strong className="text-gray-700 dark:text-gray-300">{task.priority}</strong>
                    </span>
                    {task.dueDate && (
                      <span className="hidden md:inline-flex items-center gap-1 text-xs text-gray-400">
                        <Clock className="w-3.5 h-3.5" />
                        {formatDate(task.dueDate)}
                      </span>
                    )}
                    {/* Assignee */}
                    <span className="hidden lg:inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                      {task.assignedTo?.name ? (
                        <>
                          <Avatar name={task.assignedTo.name} src={task.assignedTo.image} size="xs" />
                          <span className="text-[var(--text-secondary)] font-medium">
                            {task.assignedTo.name}
                          </span>
                        </>
                      ) : (
                        <em>Unassigned</em>
                      )}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleOpenEdit(task)}
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[#FF3C00] hover:bg-[#FFF0EA] dark:hover:bg-[#FF3C00]/15 transition-colors"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setDeleteTarget(task)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingTask ? 'Edit Task' : 'Create New Task'}
        size="lg"
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <Input
            label="Task Title *"
            required
            value={formData.title}
            error={formErrors.title}
            onChange={(e) => {
              setFormData({ ...formData, title: e.target.value });
              if (formErrors.title) setFormErrors((prev) => ({ ...prev, title: '' }));
            }}
            placeholder="Review contract terms and prepare kickoff deck"
          />

          <ProjectSearchSelect
            label="Project *"
            value={selectedProjectObj}
            error={formErrors.project}
            onChange={(proj) => {
              setSelectedProjectObj(proj);
              setFormData((prev) => ({ ...prev, project: proj ? proj._id || proj.id : '' }));
              if (formErrors.project) setFormErrors((prev) => ({ ...prev, project: '' }));
            }}
          />

          <div>
            <label className="block text-xs font-semibold text-[var(--sidebar-text)] mb-1">
              Description
            </label>
            <textarea
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Action items, criteria for done, and notes..."
              className="w-full px-3 py-2 text-sm rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[#FF3C00]/20 focus:border-[#FF3C00]"
            />
          </div>

          <EmployeeSearchSelect
            label="Assign Employee (Optional)"
            value={selectedEmployeeObj}
            onChange={(emp) => {
              setSelectedEmployeeObj(emp);
              setFormData((prev) => ({ ...prev, assignedTo: emp ? emp._id || emp.id : '' }));
            }}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Priority
              </label>
              <select
                value={formData.priority}
                onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                Status
              </label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white"
              >
                <option value="Todo">Todo</option>
                <option value="In Progress">In Progress</option>
                <option value="Review">Review</option>
                <option value="Done">Done</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          <Input
            label="Due Date"
            type="date"
            value={formData.dueDate}
            onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
          />

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
            <Button variant="ghost" type="button" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting}>
              {editingTask ? 'Save Changes' : 'Create Task'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Delete Task"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Are you sure you want to delete task{' '}
            <strong className="text-gray-900 dark:text-white">{deleteTarget?.title}</strong>?
          </p>
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete}>
              Confirm Delete
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
