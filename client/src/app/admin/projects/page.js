'use client';

import React, { useState, useEffect } from 'react';
import { Plus, Search, FolderKanban, Calendar, Clock, Edit2, Trash2, User, Users } from 'lucide-react';
import { useApi } from '@/hooks/useApi';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { EmployeeSearchSelect } from '@/components/ui/EmployeeSearchSelect';
import { AssignEmployeesModal } from '@/components/projects/AssignEmployeesModal';
import { useToast } from '@/components/ui/Toast';
import { formatDate } from '@/lib/utils';

export default function ProjectsPage() {
  const { success: toastSuccess, error: toastError } = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [assignTarget, setAssignTarget] = useState(null);
  const [highlightedId, setHighlightedId] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch projects
  const { data: response, loading, refetch } = useApi('/api/projects', { params: { limit: 100 } });
  const projects = response?.data || [];

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const pid = new URLSearchParams(window.location.search).get('projectId');
    if (pid) setHighlightedId(pid);
  }, []);

  // Fetch clients for dropdown selector
  const { data: clientsRes, refetch: refetchClients } = useApi('/api/clients', { params: { limit: 100 } });
  const clients = clientsRes?.data || [];

  // Quick client creation state
  const [isQuickClientOpen, setIsQuickClientOpen] = useState(false);
  const [quickClientSubmitting, setQuickClientSubmitting] = useState(false);
  const [quickClientData, setQuickClientData] = useState({
    fullName: '',
    email: '',
    company: '',
    status: 'Active',
  });

  const [selectedEmployee, setSelectedEmployee] = useState(null);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    client: '',
    assignedEmployee: '',
    priority: 'Medium',
    status: 'Planning',
    startDate: '',
    endDate: '',
  });

  const handleOpenCreate = () => {
    setEditingProject(null);
    setSelectedEmployee(null);
    setFormData({
      title: '',
      description: '',
      client: clients[0]?._id || '',
      assignedEmployee: '',
      priority: 'Medium',
      status: 'Planning',
      startDate: new Date().toISOString().split('T')[0],
      endDate: '',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (project) => {
    setEditingProject(project);
    const empObj =
      project.assignedEmployee && typeof project.assignedEmployee === 'object'
        ? project.assignedEmployee
        : null;
    setSelectedEmployee(empObj);
    setFormData({
      title: project.title || '',
      description: project.description || '',
      client: project.client?._id || project.client || '',
      assignedEmployee: empObj?._id || project.assignedEmployee || '',
      priority: project.priority || 'Medium',
      status: project.status || 'Planning',
      startDate: project.startDate ? new Date(project.startDate).toISOString().split('T')[0] : '',
      endDate: project.endDate ? new Date(project.endDate).toISOString().split('T')[0] : '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.title?.trim() || !formData.client) {
      toastError('Validation', 'Project title and client are required.');
      return;
    }
    if (formData.startDate && formData.endDate && new Date(formData.endDate) < new Date(formData.startDate)) {
      toastError('Validation', 'Target end date cannot be earlier than start date.');
      return;
    }

    const payload = {
      title: formData.title.trim(),
      description: formData.description,
      client: formData.client,
      priority: formData.priority,
      status: formData.status,
      startDate: formData.startDate,
      endDate: formData.endDate,
    };

    if (!editingProject) {
      payload.assignedEmployees = formData.assignedEmployee ? [formData.assignedEmployee] : [];
      payload.assignedEmployee = formData.assignedEmployee || null;
    } else {
      const initialEmpId =
        editingProject.assignedEmployee?._id || editingProject.assignedEmployee || '';
      if (String(formData.assignedEmployee || '') !== String(initialEmpId || '')) {
        payload.assignedEmployee = formData.assignedEmployee || null;
      }
    }

    setIsSubmitting(true);
    try {
      if (editingProject) {
        const { error } = await api.put(`/api/projects/${editingProject._id}`, payload);
        if (error) throw new Error(error);
        toastSuccess('Updated', `Project ${formData.title} has been updated.`);
      } else {
        const { error } = await api.post('/api/projects', payload);
        if (error) throw new Error(error);
        toastSuccess('Created', `Project ${formData.title} has been created.`);
      }
      setIsModalOpen(false);
      refetch();
    } catch (err) {
      toastError('Operation Failed', err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickClientSubmit = async (e) => {
    e.preventDefault();
    if (!quickClientData.fullName || !quickClientData.email) {
      toastError('Validation', 'Client full name and email are required.');
      return;
    }
    setQuickClientSubmitting(true);
    try {
      const { data: newClientRes, error } = await api.post('/api/clients', quickClientData);
      if (error) throw new Error(error);
      const createdClient = newClientRes?.data || newClientRes;
      toastSuccess('Client Added', `${quickClientData.fullName} was created and selected.`);
      await refetchClients();
      if (createdClient?._id) {
        setFormData((prev) => ({ ...prev, client: createdClient._id }));
      }
      setIsQuickClientOpen(false);
      setQuickClientData({ fullName: '', email: '', company: '', status: 'Active' });
    } catch (err) {
      toastError('Failed to create client', err.message);
    } finally {
      setQuickClientSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const { error } = await api.delete(`/api/projects/${deleteTarget._id}`);
      if (error) throw new Error(error);
      toastSuccess('Deleted', `Project ${deleteTarget.title} was removed.`);
      setDeleteTarget(null);
      refetch();
    } catch (err) {
      toastError('Delete Failed', err.message);
    }
  };

  const filteredProjects = projects.filter((p) => {
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      p.title.toLowerCase().includes(q) ||
      (p.client?.fullName || '').toLowerCase().includes(q) ||
      (p.client?.company || '').toLowerCase().includes(q);
    const matchesStatus = statusFilter ? p.status === statusFilter : true;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
            Projects
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Track client deliverables, active phases, milestones, and deadlines.
          </p>
        </div>
        <Button onClick={handleOpenCreate} className="gap-2 shadow-sm">
          <Plus className="w-4 h-4" />
          <span>New Project</span>
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-subtle flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search projects..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-sm rounded-lg bg-[var(--surface-secondary)] border border-[var(--border)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[#FF3C00]/20 focus:border-[#FF3C00]"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg bg-[var(--surface-secondary)] border border-[var(--border)] text-[var(--sidebar-text)] focus:outline-none focus:ring-2 focus:ring-[#FF3C00]/20 focus:border-[#FF3C00]"
          >
            <option value="">All Statuses</option>
            <option value="Planning">Planning</option>
            <option value="Active">Active</option>
            <option value="On Hold">On Hold</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>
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
        <div className="bg-[var(--surface)] rounded-2xl border border-[var(--border)] p-8 shadow-subtle">
          <EmptyState
            title="No projects found"
            description="Create your first client project to organize tasks and deliverables."
            actionLabel="New Project"
            onAction={handleOpenCreate}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProjects.map((project) => {
            const clientName = project.client?.fullName || project.client?.name || 'Client';
            const assignedList =
              Array.isArray(project.assignedEmployees) && project.assignedEmployees.length > 0
                ? project.assignedEmployees.filter((e) => e && typeof e === 'object')
                : project.assignedEmployee && typeof project.assignedEmployee === 'object'
                ? [project.assignedEmployee]
                : [];
            const isHighlighted = highlightedId && String(highlightedId) === String(project._id);
            return (
              <div
                key={project._id}
                className={`p-5 rounded-2xl bg-[var(--surface)] border shadow-subtle hover:shadow-apple transition-all flex flex-col justify-between ${
                  isHighlighted
                    ? 'border-[#FF3C00] ring-2 ring-[#FF3C00]/20'
                    : 'border-[var(--border)]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-[#FF3C00] tracking-wide uppercase">
                        {clientName}
                      </span>
                      {project.sourceRequestId && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                          From Request
                        </span>
                      )}
                    </div>
                    <Badge variant={project.status}>{project.status}</Badge>
                  </div>

                  <h3 className="mt-2 text-base font-bold text-[var(--text-primary)] line-clamp-1">
                    {project.title}
                  </h3>

                  <p className="mt-1.5 text-xs text-[var(--text-secondary)] line-clamp-2">
                    {project.description || 'No description provided.'}
                  </p>

                  <div className="mt-3 pt-3 border-t border-[var(--border-light)] space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      {assignedList.length === 1 ? (
                        <div className="flex items-center gap-2 min-w-0">
                          <Avatar name={assignedList[0].name} src={assignedList[0].image} size="xs" />
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                              {assignedList[0].name}
                            </p>
                            <p className="text-[11px] text-[var(--text-muted)] truncate">
                              {assignedList[0].email}
                            </p>
                          </div>
                        </div>
                      ) : assignedList.length > 1 ? (
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="flex -space-x-2 flex-shrink-0">
                            {assignedList.slice(0, 3).map((emp) => (
                              <Avatar
                                key={emp._id}
                                name={emp.name}
                                src={emp.image}
                                size="xs"
                                className="ring-2 ring-[var(--surface)]"
                              />
                            ))}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                              {assignedList.length} employees assigned
                            </p>
                            <p className="text-[11px] text-[var(--text-muted)] truncate">
                              {assignedList.map((e) => e.name).join(', ')}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                          <User className="w-3.5 h-3.5" />
                          <span>Unassigned</span>
                        </div>
                      )}

                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setAssignTarget(project)}
                        className="gap-1 px-2 py-1 text-[11px] flex-shrink-0"
                      >
                        <Users className="w-3 h-3" />
                        <span>Assign Employees</span>
                      </Button>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] mb-1">
                        <span>
                          Tasks ({project.completedTaskCount ?? 0}/{project.taskCount ?? 0})
                        </span>
                        <span>{project.progress ?? 0}%</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                        <div
                          className="h-full bg-[#FF3C00] rounded-full transition-all duration-300"
                          style={{ width: `${project.progress ?? 0}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-[var(--border-light)] flex items-center justify-between text-xs text-[var(--text-secondary)]">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                      <span>
                        <strong className="text-[var(--text-primary)]">{project.priority}</strong>
                      </span>
                    </div>
                    {project.endDate && (
                      <span className="flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                        <Calendar className="w-3 h-3" />
                        {formatDate(project.endDate)}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleOpenEdit(project)}
                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[#FF3C00] hover:bg-[#FFF0EA] dark:hover:bg-[#FF3C00]/15 transition-colors"
                      title="Edit"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(project)}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Project Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingProject ? 'Edit Project' : 'Create New Project'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Project Title *"
            required
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            placeholder="Website Redesign & Brand Sprint"
          />

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-[var(--sidebar-text)]">
                Client *
              </label>
              <button
                type="button"
                onClick={() => setIsQuickClientOpen(true)}
                className="text-xs text-[#FF3C00] hover:underline flex items-center gap-1 font-medium"
              >
                <Plus className="w-3 h-3" /> Add New Client
              </button>
            </div>
            <select
              required
              value={formData.client}
              onChange={(e) => setFormData({ ...formData, client: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[#FF3C00]/20 focus:border-[#FF3C00]"
            >
              <option value="">Select a Client...</option>
              {clients.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.fullName || c.name} ({c.company || 'No Company'})
                </option>
              ))}
            </select>
          </div>

          <EmployeeSearchSelect
            label="Assign Employee"
            value={selectedEmployee}
            onChange={(emp) => {
              setSelectedEmployee(emp);
              setFormData((prev) => ({ ...prev, assignedEmployee: emp?._id || '' }));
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
              placeholder="Scope, key deliverables, and client objectives..."
              className="w-full px-3 py-2 text-sm rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[#FF3C00]/20 focus:border-[#FF3C00]"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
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
                <option value="Planning">Planning</option>
                <option value="Active">Active</option>
                <option value="On Hold">On Hold</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Start Date"
              type="date"
              value={formData.startDate}
              onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
            />
            <Input
              label="Target End Date"
              type="date"
              value={formData.endDate}
              onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
            <Button variant="ghost" type="button" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting}>
              {editingProject ? 'Save Changes' : 'Create Project'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Quick Add Client Modal */}
      <Modal
        isOpen={isQuickClientOpen}
        onClose={() => setIsQuickClientOpen(false)}
        title="Add New Client"
      >
        <form onSubmit={handleQuickClientSubmit} className="space-y-4">
          <Input
            label="Full Name *"
            required
            value={quickClientData.fullName}
            onChange={(e) =>
              setQuickClientData({ ...quickClientData, fullName: e.target.value })
            }
            placeholder="Jane Doe"
          />
          <Input
            label="Email Address *"
            type="email"
            required
            value={quickClientData.email}
            onChange={(e) =>
              setQuickClientData({ ...quickClientData, email: e.target.value })
            }
            placeholder="jane@company.com"
          />
          <Input
            label="Company"
            value={quickClientData.company}
            onChange={(e) =>
              setQuickClientData({ ...quickClientData, company: e.target.value })
            }
            placeholder="Acme Corp"
          />
          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Status
            </label>
            <select
              value={quickClientData.status}
              onChange={(e) =>
                setQuickClientData({ ...quickClientData, status: e.target.value })
              }
              className="w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white"
            >
              <option value="Active">Active</option>
              <option value="Lead">Lead</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
            <Button
              variant="ghost"
              type="button"
              onClick={() => setIsQuickClientOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={quickClientSubmitting}>
              Save & Select Client
            </Button>
          </div>
        </form>
      </Modal>

      {/* Assign Employees Modal */}
      <AssignEmployeesModal
        isOpen={!!assignTarget}
        onClose={() => setAssignTarget(null)}
        project={assignTarget}
        onUpdated={() => refetch()}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Delete Project"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Are you sure you want to delete project{' '}
            <strong className="text-gray-900 dark:text-white">{deleteTarget?.title}</strong>? All
            associated tasks may be archived or removed.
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
