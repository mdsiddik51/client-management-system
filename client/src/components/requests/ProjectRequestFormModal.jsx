'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  UploadCloud,
  Paperclip,
  X,
  Loader2,
  AlertCircle,
  FileText,
} from 'lucide-react';
import { api } from '@/lib/api';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { PROJECT_CATEGORIES, formatFileSize } from '@/lib/projectRequests';

const EMPTY_FORM = {
  projectTitle: '',
  category: '',
  description: '',
  goals: '',
  requiredFeatures: '',
  estimatedBudget: '',
  expectedDeadline: '',
  additionalRequirements: '',
};

const toDateInputValue = (val) => {
  if (!val) return '';
  try {
    return new Date(val).toISOString().split('T')[0];
  } catch {
    return '';
  }
};

const getTodayInputValue = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export function ProjectRequestFormModal({
  isOpen,
  onClose,
  initialRequest = null,
  onSaved,
}) {
  const { success: toastSuccess, error: toastError } = useToast();
  const fileInputRef = useRef(null);
  const isEditing = Boolean(initialRequest?._id);

  const [formData, setFormData] = useState(EMPTY_FORM);
  const [attachments, setAttachments] = useState([]);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setFieldErrors({});
    setSubmitError('');
    setUploadError('');

    if (initialRequest) {
      setFormData({
        projectTitle: initialRequest.projectTitle || '',
        category: initialRequest.category || '',
        description: initialRequest.description || '',
        goals: initialRequest.goals || '',
        requiredFeatures: initialRequest.requiredFeatures || '',
        estimatedBudget:
          initialRequest.estimatedBudget !== null && initialRequest.estimatedBudget !== undefined
            ? String(initialRequest.estimatedBudget)
            : '',
        expectedDeadline: toDateInputValue(initialRequest.expectedDeadline),
        additionalRequirements: initialRequest.additionalRequirements || '',
      });
      setAttachments(Array.isArray(initialRequest.attachments) ? initialRequest.attachments : []);
    } else {
      setFormData(EMPTY_FORM);
      setAttachments([]);
    }
  }, [isOpen, initialRequest]);

  const handleFieldChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }));
    }
    if (submitError) setSubmitError('');
  };

  const validate = () => {
    const errors = {};
    const title = formData.projectTitle.trim();
    const category = formData.category.trim();
    const description = formData.description.trim();

    if (!title) {
      errors.projectTitle = 'Project title is required.';
    } else if (title.length < 3) {
      errors.projectTitle = 'Project title must be at least 3 characters.';
    } else if (title.length > 200) {
      errors.projectTitle = 'Project title cannot exceed 200 characters.';
    }

    if (!category) {
      errors.category = 'Please select a project category.';
    }

    if (!description) {
      errors.description = 'Project description is required.';
    } else if (description.length < 10) {
      errors.description = 'Please provide at least 10 characters describing your project.';
    }

    if (formData.estimatedBudget !== '') {
      const budgetNum = Number(formData.estimatedBudget);
      if (!Number.isFinite(budgetNum) || budgetNum < 0) {
        errors.estimatedBudget = 'Estimated budget must be a valid non-negative amount.';
      }
    }

    const todayStr = getTodayInputValue();
    const origDeadline = initialRequest ? toDateInputValue(initialRequest.expectedDeadline) : '';
    if (!formData.expectedDeadline) {
      errors.expectedDeadline = 'Required completion date is required.';
    } else if (formData.expectedDeadline < todayStr && (!isEditing || formData.expectedDeadline !== origDeadline)) {
      errors.expectedDeadline = 'Required completion date cannot be in the past.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleFileSelect = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    if (attachments.length + files.length > 10) {
      const msg = 'You can attach up to 10 files per project request.';
      setUploadError(msg);
      toastError('Upload Limit', msg);
      return;
    }

    setUploadError('');
    setUploadingFiles(true);

    try {
      for (const file of files) {
        if (file.size > 5 * 1024 * 1024) {
          throw new Error(`"${file.name}" exceeds the 5MB file size limit.`);
        }
        const fd = new FormData();
        fd.append('file', file);
        const { data: res, error } = await api.upload('/api/upload/attachment', fd);
        if (error) {
          throw new Error(error);
        }
        const uploaded = res?.data || res;
        if (!uploaded?.url) {
          throw new Error(`Failed to upload "${file.name}".`);
        }
        setAttachments((prev) => [...prev, uploaded]);
      }
      toastSuccess('File Uploaded', 'Attachment added to your project request.');
    } catch (err) {
      const msg = err?.message || 'File upload failed. You can still submit your request without attachments.';
      setUploadError(msg);
      toastError('Upload Failed', msg);
    } finally {
      setUploadingFiles(false);
    }
  };

  const handleRemoveAttachment = (idx) => {
    setAttachments((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) {
      toastError('Validation Error', 'Please fix the highlighted fields before submitting.');
      return;
    }
    if (uploadingFiles) {
      toastError('Upload in Progress', 'Please wait for file uploads to finish.');
      return;
    }

    const payload = {
      projectTitle: formData.projectTitle.trim(),
      category: formData.category.trim(),
      description: formData.description.trim(),
      goals: formData.goals.trim(),
      requiredFeatures: formData.requiredFeatures.trim(),
      estimatedBudget: formData.estimatedBudget === '' ? null : Number(formData.estimatedBudget),
      expectedDeadline: formData.expectedDeadline || null,
      additionalRequirements: formData.additionalRequirements.trim(),
      attachments,
    };

    setSubmitting(true);
    setSubmitError('');

    try {
      const { data: res, error } = isEditing
        ? await api.put(`/api/project-requests/${initialRequest._id}`, payload)
        : await api.post('/api/project-requests', payload);

      if (error) {
        throw new Error(error);
      }

      toastSuccess(
        isEditing ? 'Request Updated' : 'Project Request Submitted',
        isEditing
          ? `"${payload.projectTitle}" has been updated.`
          : 'Your request has been sent to our team for review.'
      );
      onSaved?.(res?.data || res);
      onClose?.();
    } catch (err) {
      const msg = err?.message || 'Unable to submit project request. Please try again.';
      setSubmitError(msg);
      toastError('Submission Failed', msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Project Request' : 'Request a New Project'}
      size="lg"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
        {submitError && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 flex items-start gap-2.5 text-xs text-red-700 dark:text-red-300">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{submitError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Project Title *"
            required
            value={formData.projectTitle}
            onChange={(e) => handleFieldChange('projectTitle', e.target.value)}
            placeholder="e.g., Customer Portal Redesign"
            error={fieldErrors.projectTitle}
          />

          <Select
            label="Project Category *"
            required
            value={formData.category}
            onChange={(e) => handleFieldChange('category', e.target.value)}
            placeholder="Select a category..."
            options={PROJECT_CATEGORIES.map((cat) => ({ label: cat, value: cat }))}
            error={fieldErrors.category}
          />
        </div>

        <div>
          <label
            htmlFor="req-description"
            className="block text-sm font-medium text-[var(--sidebar-text)] mb-1.5"
          >
            Project Description *
          </label>
          <textarea
            id="req-description"
            rows={3}
            required
            value={formData.description}
            onChange={(e) => handleFieldChange('description', e.target.value)}
            placeholder="Describe what you want to build, target audience, and overall vision..."
            className={`w-full px-3.5 py-2.5 text-sm bg-[var(--surface)] border rounded-lg text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-all outline-none focus:ring-2 focus:ring-[#FF3C00]/20 focus:border-[#FF3C00] ${
              fieldErrors.description
                ? 'border-red-500 focus:ring-red-500/20 focus:border-red-500'
                : 'border-[var(--border)]'
            }`}
          />
          {fieldErrors.description && (
            <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
              {fieldErrors.description}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="req-goals"
              className="block text-sm font-medium text-[var(--sidebar-text)] mb-1.5"
            >
              Project Goals
            </label>
            <textarea
              id="req-goals"
              rows={3}
              value={formData.goals}
              onChange={(e) => handleFieldChange('goals', e.target.value)}
              placeholder="e.g., Increase online conversions by 30%, streamline onboarding..."
              className="w-full px-3.5 py-2.5 text-sm bg-[var(--surface)] border border-[var(--border)] rounded-lg text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-all outline-none focus:ring-2 focus:ring-[#FF3C00]/20 focus:border-[#FF3C00]"
            />
          </div>

          <div>
            <label
              htmlFor="req-features"
              className="block text-sm font-medium text-[var(--sidebar-text)] mb-1.5"
            >
              Required Features
            </label>
            <textarea
              id="req-features"
              rows={3}
              value={formData.requiredFeatures}
              onChange={(e) => handleFieldChange('requiredFeatures', e.target.value)}
              placeholder="e.g., User authentication, Stripe payments, admin analytics..."
              className="w-full px-3.5 py-2.5 text-sm bg-[var(--surface)] border border-[var(--border)] rounded-lg text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-all outline-none focus:ring-2 focus:ring-[#FF3C00]/20 focus:border-[#FF3C00]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Estimated Budget (USD)"
            type="number"
            min="0"
            step="100"
            value={formData.estimatedBudget}
            onChange={(e) => handleFieldChange('estimatedBudget', e.target.value)}
            placeholder="e.g., 5000"
            error={fieldErrors.estimatedBudget}
          />
          <Input
            label="Required Completion Date / Deadline *"
            type="date"
            required
            min={getTodayInputValue()}
            value={formData.expectedDeadline}
            onChange={(e) => handleFieldChange('expectedDeadline', e.target.value)}
            error={fieldErrors.expectedDeadline}
            helper="Request submission date is recorded automatically. Project start date begins upon admin approval."
          />
        </div>

        <div>
          <label
            htmlFor="req-additional"
            className="block text-sm font-medium text-[var(--sidebar-text)] mb-1.5"
          >
            Additional Requirements
          </label>
          <textarea
            id="req-additional"
            rows={2}
            value={formData.additionalRequirements}
            onChange={(e) => handleFieldChange('additionalRequirements', e.target.value)}
            placeholder="Any branding guidelines, integrations, compliance, or hosting preferences..."
            className="w-full px-3.5 py-2.5 text-sm bg-[var(--surface)] border border-[var(--border)] rounded-lg text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-all outline-none focus:ring-2 focus:ring-[#FF3C00]/20 focus:border-[#FF3C00]"
          />
        </div>

        {/* File Attachments */}
        <div>
          <label className="block text-sm font-medium text-[var(--sidebar-text)] mb-1.5">
            File Attachments (Optional)
          </label>
          <div className="p-4 rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-secondary)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#FFF0EA] dark:bg-[#FF3C00]/15 text-[#FF3C00] flex items-center justify-center flex-shrink-0">
                  {uploadingFiles ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <UploadCloud className="w-4 h-4" />
                  )}
                </div>
                <div>
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    Attach briefs, wireframes, or reference documents
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Images, PDF, Word, Excel, TXT, CSV, or ZIP (max 5MB per file)
                  </p>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={uploadingFiles}
                onClick={() => fileInputRef.current?.click()}
                className="flex-shrink-0 gap-1.5"
              >
                <Paperclip className="w-3.5 h-3.5" />
                <span>Add Files</span>
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip"
                onChange={handleFileSelect}
                className="hidden"
              />
            </div>

            {uploadError && (
              <p className="mt-2.5 text-xs text-red-600 dark:text-red-400 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                <span>{uploadError}</span>
              </p>
            )}

            {attachments.length > 0 && (
              <div className="mt-3 space-y-1.5">
                {attachments.map((att, idx) => (
                  <div
                    key={`${att.url}-${idx}`}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[var(--surface)] border border-[var(--border-light)] text-xs"
                  >
                    <a
                      href={att.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 min-w-0 text-[var(--text-primary)] hover:text-[#FF3C00] truncate"
                    >
                      <FileText className="w-3.5 h-3.5 flex-shrink-0 text-[#FF3C00]" />
                      <span className="truncate font-medium">{att.name}</span>
                      {att.size > 0 && (
                        <span className="text-[11px] text-[var(--text-muted)] flex-shrink-0">
                          ({formatFileSize(att.size)})
                        </span>
                      )}
                    </a>
                    <button
                      type="button"
                      onClick={() => handleRemoveAttachment(idx)}
                      aria-label={`Remove ${att.name}`}
                      className="p-1 rounded text-[var(--text-muted)] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex justify-end gap-3 pt-4 border-t border-[var(--border-light)] sticky bottom-0 bg-[var(--surface)]">
          <Button type="button" variant="ghost" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting} disabled={uploadingFiles}>
            {isEditing ? 'Save Changes' : 'Submit Request'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default ProjectRequestFormModal;
