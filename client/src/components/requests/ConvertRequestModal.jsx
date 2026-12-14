'use client';

import React, { useState, useEffect } from 'react';
import { AlertTriangle, Building2, Rocket } from 'lucide-react';
import { api } from '@/lib/api';
import { useApi } from '@/hooks/useApi';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { EmployeeSearchSelect } from '@/components/ui/EmployeeSearchSelect';
import { useToast } from '@/components/ui/Toast';
import { PROJECT_CATEGORIES } from '@/lib/projectRequests';

const toDateInput = (val, fallbackToday = false) => {
  if (val) {
    try {
      return new Date(val).toISOString().split('T')[0];
    } catch {
      return '';
    }
  }
  return fallbackToday ? new Date().toISOString().split('T')[0] : '';
};

export function ConvertRequestModal({ isOpen, onClose, request, onConverted }) {
  const { success: toastSuccess, error: toastError } = useToast();
  const { data: clientsRes } = useApi('/api/clients', {
    immediate: isOpen,
    params: { limit: 100 },
  });
  const clients = clientsRes?.data || [];

  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    requirements: '',
    category: '',
    client: '',
    assignedEmployee: '',
    budget: '',
    startDate: '',
    endDate: '',
    priority: 'Medium',
    status: 'Planning',
  });

  useEffect(() => {
    if (!isOpen || !request) return;
    setErrorMsg('');
    setSelectedEmployee(null);

    const combinedRequirements = [
      request.goals ? `Goals:\n${request.goals}` : '',
      request.requiredFeatures ? `Required Features:\n${request.requiredFeatures}` : '',
      request.additionalRequirements
        ? `Additional Requirements:\n${request.additionalRequirements}`
        : '',
      request.clientAdditionalInfo
        ? `Client Follow-up Info:\n${request.clientAdditionalInfo}`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    setFormData({
      title: request.projectTitle || '',
      description: request.description || '',
      requirements: combinedRequirements,
      category: request.category || '',
      client: request.clientId?._id || request.clientId || '',
      assignedEmployee: '',
      budget:
        request.estimatedBudget !== null && request.estimatedBudget !== undefined
          ? String(request.estimatedBudget)
          : '',
      startDate: toDateInput(request.preferredStartDate || new Date(), true),
      endDate: toDateInput(request.expectedDeadline, false),
      priority: 'Medium',
      status: 'Planning',
    });
  }, [isOpen, request]);

  if (!request) return null;

  const linkedClientObj =
    request.clientId && typeof request.clientId === 'object' ? request.clientId : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!formData.title.trim()) {
      setErrorMsg('Project title is required.');
      toastError('Validation', 'Project title is required.');
      return;
    }
    if (!formData.client) {
      setErrorMsg('A valid client record is required to create the project.');
      toastError('Validation', 'Please select a client.');
      return;
    }
    if (formData.budget !== '' && (!Number.isFinite(Number(formData.budget)) || Number(formData.budget) < 0)) {
      setErrorMsg('Budget must be a non-negative number.');
      toastError('Validation', 'Budget must be a non-negative number.');
      return;
    }
    if (
      formData.startDate &&
      formData.endDate &&
      new Date(formData.endDate) < new Date(formData.startDate)
    ) {
      setErrorMsg('Target deadline cannot be earlier than start date.');
      toastError('Validation', 'Target deadline cannot be earlier than start date.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: formData.title.trim(),
        description: formData.description.trim(),
        requirements: formData.requirements.trim(),
        category: formData.category.trim(),
        client: formData.client,
        assignedEmployee: formData.assignedEmployee || null,
        budget: formData.budget === '' ? null : Number(formData.budget),
        startDate: formData.startDate || null,
        endDate: formData.endDate || null,
        priority: formData.priority,
        status: formData.status,
      };

      const { data: res, error } = await api.post(
        `/api/project-requests/${request._id}/convert`,
        payload
      );
      if (error) throw new Error(error);

      toastSuccess(
        'Project Created',
        `"${payload.title}" has been created and linked to the original request.`
      );
      onConverted?.(res?.data || res);
      onClose?.();
    } catch (err) {
      const msg = err?.message || 'Failed to convert project request.';
      setErrorMsg(msg);
      toastError('Conversion Failed', msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Convert Request to Project" size="lg">
      <form onSubmit={handleSubmit} className="space-y-4 max-h-[76vh] overflow-y-auto pr-1">
        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 flex items-start gap-2.5 text-xs text-red-700 dark:text-red-300">
            <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Linked Client Info */}
        <div className="p-3.5 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border)]">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-1.5">
            <Building2 className="w-3.5 h-3.5 text-[#FF3C00]" />
            <span>Client Record</span>
          </div>
          {linkedClientObj ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  {linkedClientObj.fullName}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  {linkedClientObj.email}
                  {linkedClientObj.company ? ` · ${linkedClientObj.company}` : ''}
                </p>
              </div>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                Auto-linked
              </span>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs text-amber-700 dark:text-amber-300">
                Original client record is missing. Select an existing client to link this project:
              </p>
              <Select
                value={formData.client}
                onChange={(e) => setFormData({ ...formData, client: e.target.value })}
                placeholder="Select a client..."
                options={clients.map((c) => ({
                  label: `${c.fullName} (${c.email})`,
                  value: c._id,
                }))}
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Project Title *"
            required
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            placeholder="Project title"
          />

          <Select
            label="Category"
            value={formData.category}
            onChange={(e) => setFormData({ ...formData, category: e.target.value })}
            placeholder="Select category..."
            options={PROJECT_CATEGORIES.map((c) => ({ label: c, value: c }))}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-[var(--sidebar-text)] mb-1.5">
            Project Description
          </label>
          <textarea
            rows={3}
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder="Project scope and description..."
            className="w-full px-3.5 py-2.5 text-sm bg-[var(--surface)] border border-[var(--border)] rounded-lg text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[#FF3C00]/20 focus:border-[#FF3C00]"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-[var(--sidebar-text)] mb-1.5">
            Goals &amp; Requirements
          </label>
          <textarea
            rows={4}
            value={formData.requirements}
            onChange={(e) => setFormData({ ...formData, requirements: e.target.value })}
            placeholder="Populated from client goals, required features, and notes..."
            className="w-full px-3.5 py-2.5 text-sm bg-[var(--surface)] border border-[var(--border)] rounded-lg text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[#FF3C00]/20 focus:border-[#FF3C00]"
          />
        </div>

        <EmployeeSearchSelect
          label="Assign Employee"
          value={selectedEmployee}
          onChange={(emp) => {
            setSelectedEmployee(emp);
            setFormData((prev) => ({ ...prev, assignedEmployee: emp?._id || '' }));
          }}
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Input
            label="Project Budget (USD)"
            type="number"
            min="0"
            step="100"
            value={formData.budget}
            onChange={(e) => setFormData({ ...formData, budget: e.target.value })}
            placeholder="e.g., 5000"
          />
          <Select
            label="Project Status"
            value={formData.status}
            onChange={(e) => setFormData({ ...formData, status: e.target.value })}
            options={[
              { label: 'Planning', value: 'Planning' },
              { label: 'Active', value: 'Active' },
              { label: 'On Hold', value: 'On Hold' },
              { label: 'Completed', value: 'Completed' },
              { label: 'Cancelled', value: 'Cancelled' },
            ]}
          />
          <Select
            label="Priority"
            value={formData.priority}
            onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
            options={[
              { label: 'Low', value: 'Low' },
              { label: 'Medium', value: 'Medium' },
              { label: 'High', value: 'High' },
              { label: 'Critical', value: 'Critical' },
            ]}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Start Date"
            type="date"
            value={formData.startDate}
            onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
          />
          <Input
            label="Deadline"
            type="date"
            value={formData.endDate}
            onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
          />
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-[var(--border-light)] sticky bottom-0 bg-[var(--surface)]">
          <Button type="button" variant="ghost" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting} className="gap-1.5">
            <Rocket className="w-4 h-4" />
            <span>Create Project</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default ConvertRequestModal;
