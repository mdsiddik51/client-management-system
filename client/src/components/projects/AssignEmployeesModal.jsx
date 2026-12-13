'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Search,
  Users,
  X,
  Check,
  Loader2,
  AlertCircle,
  RefreshCw,
  Calendar,
  Building2,
} from 'lucide-react';
import { api } from '@/lib/api';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { useToast } from '@/components/ui/Toast';
import { formatDate, cn } from '@/lib/utils';

const getInitialSelected = (project) => {
  if (!project) return [];
  const list = [];
  const seen = new Set();

  if (Array.isArray(project.assignedEmployees)) {
    for (const emp of project.assignedEmployees) {
      if (emp && typeof emp === 'object' && (emp._id || emp.id)) {
        const id = String(emp._id || emp.id);
        if (!seen.has(id)) {
          seen.add(id);
          list.push(emp);
        }
      }
    }
  }
  if (project.assignedEmployee && typeof project.assignedEmployee === 'object') {
    const id = String(project.assignedEmployee._id || project.assignedEmployee.id || '');
    if (id && !seen.has(id)) {
      seen.add(id);
      list.unshift(project.assignedEmployee);
    }
  }
  return list;
};

export function AssignEmployeesModal({ isOpen, onClose, project, onUpdated }) {
  const { success: toastSuccess, error: toastError } = useToast();

  const [query, setQuery] = useState('');
  const [employees, setEmployees] = useState([]);
  const [selectedEmployees, setSelectedEmployees] = useState([]);
  const [loadingList, setLoadingList] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);

  const requestIdRef = useRef(0);

  useEffect(() => {
    if (isOpen && project) {
      setSelectedEmployees(getInitialSelected(project));
      setQuery('');
      setLoadError('');
    }
  }, [isOpen, project]);

  const fetchEmployees = useCallback(async (searchTerm = '') => {
    const currentId = ++requestIdRef.current;
    setLoadingList(true);
    setLoadError('');

    const trimmed = searchTerm.trim();
    const qs = trimmed
      ? `?search=${encodeURIComponent(trimmed)}&limit=100`
      : '?limit=100';

    const { data: res, error } = await api.get(`/api/users/assignable${qs}`);
    if (currentId !== requestIdRef.current) return;

    if (error) {
      setLoadError(error || 'Failed to load employees.');
      setEmployees([]);
    } else {
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      setEmployees(list);
    }
    setLoadingList(false);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const delay = query.trim() === '' ? 0 : 250;
    const timer = setTimeout(() => {
      fetchEmployees(query);
    }, delay);
    return () => clearTimeout(timer);
  }, [isOpen, query, fetchEmployees]);

  if (!project) return null;

  const selectedIds = new Set(selectedEmployees.map((e) => String(e._id || e.id)));

  const toggleEmployee = (emp) => {
    const empId = String(emp._id || emp.id);
    setSelectedEmployees((prev) => {
      if (prev.some((e) => String(e._id || e.id) === empId)) {
        return prev.filter((e) => String(e._id || e.id) !== empId);
      }
      return [...prev, emp];
    });
  };

  const handleRemoveSelected = (empId) => {
    setSelectedEmployees((prev) => prev.filter((e) => String(e._id || e.id) !== String(empId)));
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const ids = selectedEmployees.map((e) => String(e._id || e.id));
      const { data: res, error } = await api.patch(
        `/api/projects/${project._id}/assign-employees`,
        { assignedEmployees: ids }
      );
      if (error) throw new Error(error);

      const updatedProject = res?.data || res;
      toastSuccess(
        'Employees Assigned',
        ids.length > 0
          ? `Updated team assignments (${ids.length} employee${ids.length === 1 ? '' : 's'}) for "${project.title}".`
          : `Cleared employee assignments for "${project.title}".`
      );
      onUpdated?.(updatedProject);
      onClose?.();
    } catch (err) {
      toastError('Assignment Failed', err?.message || 'Unable to update employee assignments.');
    } finally {
      setSaving(false);
    }
  };

  const clientName = project.client?.fullName || project.client?.name || '';
  const clientCompany = project.client?.company || '';

  return (
    <Modal isOpen={isOpen} onClose={() => !saving && onClose?.()} title="Assign Employees to Project" size="lg">
      <div className="space-y-4 max-h-[78vh] flex flex-col">
        {/* Project Summary Banner */}
        <div className="p-3.5 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-sm font-bold text-[var(--text-primary)] truncate">
                {project.title}
              </h4>
              <Badge variant={project.status}>{project.status}</Badge>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)] mt-1">
              {(clientName || clientCompany) && (
                <span className="flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5 text-[#FF3C00]" />
                  <span>{clientCompany ? `${clientName} · ${clientCompany}` : clientName}</span>
                </span>
              )}
              {project.endDate && (
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  <span>Due: {formatDate(project.endDate)}</span>
                </span>
              )}
            </div>
          </div>
          <span className="text-xs font-semibold text-[#FF3C00] whitespace-nowrap">
            {selectedEmployees.length} selected
          </span>
        </div>

        {/* Currently Selected Employees */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Assigned Team Members ({selectedEmployees.length})
            </span>
            {selectedEmployees.length > 0 && (
              <button
                type="button"
                disabled={saving}
                onClick={() => setSelectedEmployees([])}
                className="text-xs font-medium text-red-600 dark:text-red-400 hover:underline disabled:opacity-50"
              >
                Clear all
              </button>
            )}
          </div>

          {selectedEmployees.length === 0 ? (
            <div className="p-3 rounded-xl border border-dashed border-[var(--border)] text-xs text-[var(--text-muted)] text-center">
              No employees currently assigned. Select one or more employees below.
            </div>
          ) : (
            <div className="flex flex-wrap gap-2 max-h-28 overflow-y-auto p-2 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)]">
              {selectedEmployees.map((emp) => {
                const empId = String(emp._id || emp.id);
                return (
                  <div
                    key={empId}
                    className="inline-flex items-center gap-2 pl-2 pr-1.5 py-1 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs"
                  >
                    <Avatar name={emp.name} src={emp.image} size="xs" />
                    <div className="min-w-0 max-w-[180px]">
                      <p className="font-semibold text-[var(--text-primary)] truncate">{emp.name}</p>
                      <p className="text-[10px] text-[var(--text-muted)] truncate">{emp.email}</p>
                    </div>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleRemoveSelected(empId)}
                      aria-label={`Remove ${emp.name}`}
                      className="p-1 rounded-md text-[var(--text-muted)] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search employees by name or email..."
            aria-label="Search employees by name or email"
            className="w-full pl-9 pr-9 py-2.5 text-sm rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[#FF3C00]/20 focus:border-[#FF3C00]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Employee List */}
        <div className="flex-1 min-h-[200px] max-h-64 overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border-light)]">
          {loadingList ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
              <Loader2 className="w-4 h-4 animate-spin text-[#FF3C00]" />
              <span>Loading employees...</span>
            </div>
          ) : loadError ? (
            <div className="py-8 px-4 text-center space-y-2">
              <div className="flex items-center justify-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400">
                <AlertCircle className="w-4 h-4" />
                <span>{loadError}</span>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => fetchEmployees(query)}
                className="gap-1"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Retry</span>
              </Button>
            </div>
          ) : employees.length === 0 ? (
            <div className="py-10 px-4 text-center space-y-1">
              <Users className="w-6 h-6 text-[var(--text-muted)] mx-auto" />
              <p className="text-xs font-medium text-[var(--text-primary)]">No employees found</p>
              <p className="text-[11px] text-[var(--text-muted)]">
                {query
                  ? 'No employee matches your search query.'
                  : 'Create employee accounts in Users & Permissions first.'}
              </p>
            </div>
          ) : (
            employees.map((emp) => {
              const empId = String(emp._id || emp.id);
              const isSelected = selectedIds.has(empId);
              return (
                <button
                  key={empId}
                  type="button"
                  disabled={saving}
                  onClick={() => toggleEmployee(emp)}
                  className={cn(
                    'w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-3 transition-colors',
                    isSelected
                      ? 'bg-[#FFF0EA]/70 dark:bg-[#FF3C00]/15'
                      : 'hover:bg-[var(--surface-secondary)]'
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={emp.name} src={emp.image} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {emp.name}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)] truncate">{emp.email}</p>
                      {(emp.jobTitle || emp.department) && (
                        <p className="text-[11px] text-[var(--text-muted)] truncate">
                          {[emp.jobTitle, emp.department].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </div>
                  </div>

                  <div
                    className={cn(
                      'w-5 h-5 rounded-md border flex items-center justify-center flex-shrink-0 transition-colors',
                      isSelected
                        ? 'bg-[#FF3C00] border-[#FF3C00] text-white'
                        : 'border-[var(--border)] bg-[var(--surface)]'
                    )}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5" />}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--border-light)]">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="button" loading={saving} onClick={handleSave} className="gap-1.5">
            <Users className="w-4 h-4" />
            <span>Save Assignments</span>
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default AssignEmployeesModal;
