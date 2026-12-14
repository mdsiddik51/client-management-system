'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Calendar,
  DollarSign,
  FileText,
  ExternalLink,
  Mail,
  Building2,
  CheckCircle2,
  XCircle,
  HelpCircle,
  SearchCheck,
  Users,
  FolderKanban,
  ArrowRight,
  Lock,
  Save,
  AlertTriangle,
  Clock,
} from 'lucide-react';
import { api } from '@/lib/api';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Avatar } from '@/components/ui/Avatar';
import { useToast } from '@/components/ui/Toast';
import { formatDate, formatCurrency, getRelativeTime } from '@/lib/utils';
import { PROJECT_REQUEST_STATUSES, formatFileSize } from '@/lib/projectRequests';

const CONFIRM_COPY = {
  'Under Review': {
    title: 'Move Request to Under Review',
    description:
      'The client will be notified that their project request is now actively under review.',
    variant: 'primary',
    confirmLabel: 'Start Review',
  },
  Approved: {
    title: 'Approve Project Request',
    description:
      'Approving this request will immediately activate it as a project (or reuse the existing linked project) and notify the client. You can assign employees right after approval.',
    variant: 'primary',
    confirmLabel: 'Approve Project',
  },
  Rejected: {
    title: 'Reject Project Request',
    description:
      'Are you sure you want to reject this project request? The rejection reason in Admin Feedback will be shared with the client.',
    variant: 'danger',
    confirmLabel: 'Confirm Rejection',
  },
  'More Information Required': {
    title: 'Request Additional Information',
    description:
      'The client will be notified with your Admin Feedback and asked to provide additional details.',
    variant: 'primary',
    confirmLabel: 'Send Info Request',
  },
  Pending: {
    title: 'Set Status to Pending',
    description: 'Are you sure you want to revert this request back to Pending?',
    variant: 'primary',
    confirmLabel: 'Confirm Update',
  },
};

export function AdminRequestDetailModal({
  isOpen,
  onClose,
  request,
  onUpdated,
  onOpenAssignEmployees,
}) {
  const { success: toastSuccess, error: toastError } = useToast();

  const [adminFeedback, setAdminFeedback] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [pendingActionStatus, setPendingActionStatus] = useState(null);

  useEffect(() => {
    if (isOpen && request) {
      setAdminFeedback(request.adminFeedback || '');
      setInternalNotes(request.internalNotes || '');
      setSelectedStatus(request.status || 'Pending');
      setPendingActionStatus(null);
    }
  }, [isOpen, request]);

  if (!request) return null;

  const clientObj =
    request.clientId && typeof request.clientId === 'object' ? request.clientId : null;
  const convertedProject =
    request.projectId && typeof request.projectId === 'object' ? request.projectId : null;
  const isConverted = Boolean(request.projectId);

  const handleSaveInternalNotes = async () => {
    setSavingNotes(true);
    try {
      const { data: res, error } = await api.patch(`/api/project-requests/${request._id}/review`, {
        internalNotes,
      });
      if (error) throw new Error(error);
      toastSuccess('Internal Notes Saved', 'Your internal notes have been updated.');
      onUpdated?.(res?.data || res);
    } catch (err) {
      toastError('Save Failed', err?.message || 'Unable to save internal notes.');
    } finally {
      setSavingNotes(false);
    }
  };

  const requestStatusChange = (targetStatus) => {
    if (
      (targetStatus === 'Rejected' || targetStatus === 'More Information Required') &&
      !adminFeedback.trim()
    ) {
      toastError(
        'Feedback Required',
        targetStatus === 'Rejected'
          ? 'Please enter a rejection reason in Admin Feedback before rejecting.'
          : 'Please explain what additional information is required in Admin Feedback.'
      );
      return;
    }
    setPendingActionStatus(targetStatus);
  };

  const handleConfirmStatusChange = async () => {
    if (!pendingActionStatus || submittingReview) return;
    setSubmittingReview(true);
    try {
      if (pendingActionStatus === 'Approved') {
        const { data: res, error } = await api.post(`/api/project-requests/${request._id}/approve`, {
          adminFeedback: adminFeedback.trim(),
          internalNotes,
        });
        if (error) throw new Error(error);
        const updatedReq = res?.data?.request || res?.data || res;
        const alreadyConverted = res?.data?.alreadyConverted;
        toastSuccess(
          alreadyConverted ? 'Project Already Active' : 'Project Approved',
          alreadyConverted
            ? `"${request.projectTitle}" is already linked to an active project.`
            : `"${request.projectTitle}" has been approved and is ready for employee assignment.`
        );
        setPendingActionStatus(null);
        onUpdated?.(updatedReq);
      } else {
        const { data: res, error } = await api.patch(`/api/project-requests/${request._id}/review`, {
          status: pendingActionStatus,
          adminFeedback: adminFeedback.trim(),
          internalNotes,
        });
        if (error) throw new Error(error);

        toastSuccess(
          'Status Updated',
          `Request "${request.projectTitle}" is now "${pendingActionStatus}".`
        );
        setPendingActionStatus(null);
        onUpdated?.(res?.data || res);
      }
    } catch (err) {
      toastError('Update Failed', err?.message || 'Failed to update request status.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const confirmMeta = pendingActionStatus ? CONFIRM_COPY[pendingActionStatus] : null;

  return (
    <>
      <Modal isOpen={isOpen} onClose={onClose} title="Review Project Request" size="xl">
        <div className="space-y-5 max-h-[78vh] overflow-y-auto pr-1">
          {/* Header & Status */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#FF3C00]">
                {request.category}
              </span>
              <h3 className="text-xl font-bold text-[var(--text-primary)] mt-0.5">
                {request.projectTitle}
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-1 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                Submitted {formatDate(request.submittedAt || request.createdAt)} · Last updated{' '}
                {getRelativeTime(request.updatedAt)}
                {request.reviewedByUser?.name && (
                  <span>· Reviewed by {request.reviewedByUser.name}</span>
                )}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Badge variant={request.status}>{request.status}</Badge>
              {convertedProject && onOpenAssignEmployees && (
                <Button
                  size="sm"
                  onClick={() =>
                    onOpenAssignEmployees({
                      ...convertedProject,
                      client: clientObj,
                    })
                  }
                  className="gap-1.5 shadow-sm"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Assign Employees</span>
                </Button>
              )}
            </div>
          </div>

          {/* Linked Approved Project Card */}
          {convertedProject && (
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center flex-shrink-0">
                  <FolderKanban className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                    Active Project Linked
                  </p>
                  <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-0.5">
                    <strong>{convertedProject.title}</strong> · Status: {convertedProject.status}
                  </p>
                  {Array.isArray(convertedProject.assignedEmployees) &&
                  convertedProject.assignedEmployees.length > 0 ? (
                    <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                      <span className="text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
                        Assigned:
                      </span>
                      {convertedProject.assignedEmployees.map((emp) => (
                        <span
                          key={emp._id || emp}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/80 dark:bg-black/20 text-[11px] text-emerald-900 dark:text-emerald-200"
                        >
                          <Avatar name={emp.name || 'Staff'} src={emp.image} size="xs" />
                          <span>{emp.name || 'Employee'}</span>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-1">
                      No employees assigned yet — click Assign Employees to assign your team.
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                {onOpenAssignEmployees && (
                  <Button
                    size="sm"
                    onClick={() =>
                      onOpenAssignEmployees({
                        ...convertedProject,
                        client: clientObj,
                      })
                    }
                    className="gap-1.5"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Assign Employees</span>
                  </Button>
                )}
                <Link href={`/admin/projects?projectId=${convertedProject._id}`} onClick={onClose}>
                  <Button size="sm" variant="secondary" className="gap-1.5">
                    <span>Open Projects</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              </div>
            </div>
          )}

          {/* Client & Timeline Summary */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="md:col-span-2 p-3.5 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)]">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Client
              </span>
              {clientObj ? (
                <div className="mt-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {clientObj.fullName}
                    </p>
                    <Link
                      href={`/admin/clients/${clientObj._id}`}
                      onClick={onClose}
                      className="text-[11px] text-[#FF3C00] hover:underline"
                    >
                      Client profile
                    </Link>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] flex items-center gap-1.5">
                    <Mail className="w-3 h-3" /> {clientObj.email}
                  </p>
                  {clientObj.company && (
                    <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
                      <Building2 className="w-3 h-3" /> {clientObj.company}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                  Client record not found
                </p>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)]">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1">
                <DollarSign className="w-3 h-3" /> Est. Budget
              </span>
              <p className="text-base font-bold text-[var(--text-primary)] mt-1">
                {formatCurrency(request.estimatedBudget)}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)]">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1">
                <Calendar className="w-3 h-3" /> Timeline
              </span>
              <p className="text-xs text-[var(--text-primary)] mt-1">
                Submitted: <strong>{formatDate(request.submittedAt || request.createdAt)}</strong>
              </p>
              <p className="text-xs text-[var(--text-primary)] mt-0.5">
                Deadline: <strong>{formatDate(request.expectedDeadline)}</strong>
              </p>
              {(request.projectId?.startDate || request.preferredStartDate) && (
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {request.projectId?.startDate ? 'Project Start' : 'Legacy Start'}:{' '}
                  <strong>{formatDate(request.projectId?.startDate || request.preferredStartDate)}</strong>
                </p>
              )}
            </div>
          </div>

          {/* Client Requirements */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-3">
              <div className="p-4 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)]">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Description
                </p>
                <p className="text-sm text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed">
                  {request.description}
                </p>
              </div>

              {request.goals && (
                <div className="p-4 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)]">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                    Project Goals
                  </p>
                  <p className="text-sm text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed">
                    {request.goals}
                  </p>
                </div>
              )}

              {request.requiredFeatures && (
                <div className="p-4 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)]">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                    Required Features
                  </p>
                  <p className="text-sm text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed">
                    {request.requiredFeatures}
                  </p>
                </div>
              )}

              {request.additionalRequirements && (
                <div className="p-4 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)]">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                    Additional Requirements
                  </p>
                  <p className="text-sm text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed">
                    {request.additionalRequirements}
                  </p>
                </div>
              )}

              {Array.isArray(request.infoHistory) && request.infoHistory.length > 0 && (
                <div className="p-4 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)] space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Clarification Thread
                  </p>
                  {request.infoHistory.map((item, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-lg bg-[var(--surface)] border border-[var(--border-light)] text-xs"
                    >
                      <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] mb-1">
                        <span className="font-semibold text-[var(--text-primary)]">
                          {item.role === 'ADMIN' ? 'Admin' : 'Client'}
                        </span>
                        <span>{formatDate(item.createdAt)}</span>
                      </div>
                      <p className="text-[var(--text-secondary)] whitespace-pre-wrap">
                        {item.message}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {Array.isArray(request.attachments) && request.attachments.length > 0 && (
                <div className="p-4 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)]">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                    Client Attachments ({request.attachments.length})
                  </p>
                  <div className="space-y-1.5">
                    {request.attachments.map((att, idx) => (
                      <a
                        key={`${att.url}-${idx}`}
                        href={att.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[var(--surface)] border border-[var(--border-light)] text-xs hover:border-[#FF3C00] transition-colors"
                      >
                        <span className="flex items-center gap-2 min-w-0 font-medium text-[var(--text-primary)] truncate">
                          <FileText className="w-3.5 h-3.5 text-[#FF3C00] flex-shrink-0" />
                          <span className="truncate">{att.name}</span>
                          {att.size > 0 && (
                            <span className="text-[11px] text-[var(--text-muted)]">
                              ({formatFileSize(att.size)})
                            </span>
                          )}
                        </span>
                        <ExternalLink className="w-3.5 h-3.5 text-[var(--text-muted)] flex-shrink-0" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Admin Review Controls */}
            <div className="space-y-4">
              {/* Internal Notes */}
              <div className="p-4 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border)] space-y-2.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="admin-internal-notes"
                    className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)] flex items-center gap-1.5"
                  >
                    <Lock className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    <span>Internal Notes (Admin Only)</span>
                  </label>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    loading={savingNotes}
                    onClick={handleSaveInternalNotes}
                    className="gap-1 px-2.5 py-1 text-xs"
                  >
                    <Save className="w-3 h-3" />
                    <span>Save Notes</span>
                  </Button>
                </div>
                <textarea
                  id="admin-internal-notes"
                  rows={3}
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  placeholder="Private feasibility notes, resource estimates, or internal discussion..."
                  className="w-full px-3 py-2 text-sm bg-[var(--surface)] border border-[var(--border)] rounded-lg text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[#FF3C00]/20 focus:border-[#FF3C00]"
                />
              </div>

              {/* Client-Visible Admin Feedback & Decision Actions */}
              <div className="p-4 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border)] space-y-4">
                <div>
                  <label
                    htmlFor="admin-client-feedback"
                    className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)] mb-1.5"
                  >
                    Admin Feedback (Visible to Client)
                  </label>
                  <textarea
                    id="admin-client-feedback"
                    rows={3}
                    value={adminFeedback}
                    onChange={(e) => setAdminFeedback(e.target.value)}
                    placeholder="Provide review comments, rejection reason, or specify what additional information you need..."
                    className="w-full px-3 py-2 text-sm bg-[var(--surface)] border border-[var(--border)] rounded-lg text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[#FF3C00]/20 focus:border-[#FF3C00]"
                  />
                  <p className="text-[11px] text-[var(--text-muted)] mt-1">
                    Required when rejecting a request or requesting more information.
                  </p>
                </div>

                {/* Quick Decision Buttons */}
                {!isConverted && (
                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Review Actions
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {request.status === 'Pending' && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => requestStatusChange('Under Review')}
                          className="gap-1.5 justify-center border-blue-200 text-blue-700 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-300 dark:hover:bg-blue-950/30"
                        >
                          <SearchCheck className="w-4 h-4" />
                          <span>Start Review</span>
                        </Button>
                      )}

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => requestStatusChange('More Information Required')}
                        className="gap-1.5 justify-center border-orange-200 text-orange-700 hover:bg-orange-50 dark:border-orange-800 dark:text-orange-300 dark:hover:bg-orange-950/30"
                      >
                        <HelpCircle className="w-4 h-4" />
                        <span>Request Info</span>
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        disabled={submittingReview}
                        onClick={() => requestStatusChange('Approved')}
                        className="gap-1.5 justify-center bg-emerald-600 hover:bg-emerald-700 text-white"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Approve Project</span>
                      </Button>

                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        onClick={() => requestStatusChange('Rejected')}
                        className="gap-1.5 justify-center"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>Reject Request</span>
                      </Button>
                    </div>
                  </div>
                )}

                {/* Direct Status Selector */}
                {!isConverted && (
                  <div className="pt-3 border-t border-[var(--border-light)] flex flex-col sm:flex-row sm:items-end gap-2">
                    <div className="flex-1">
                      <Select
                        label="Or Set Custom Status"
                        value={selectedStatus}
                        onChange={(e) => setSelectedStatus(e.target.value)}
                        options={PROJECT_REQUEST_STATUSES.map((s) => ({ label: s, value: s }))}
                      />
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="md"
                      onClick={() => requestStatusChange(selectedStatus)}
                      disabled={selectedStatus === request.status}
                    >
                      Update Status
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Modal Footer */}
          <div className="flex justify-between items-center pt-4 border-t border-[var(--border-light)]">
            <div>
              {convertedProject && onOpenAssignEmployees && (
                <Button
                  size="sm"
                  onClick={() =>
                    onOpenAssignEmployees({
                      ...convertedProject,
                      client: clientObj,
                    })
                  }
                  className="gap-1.5"
                >
                  <Users className="w-4 h-4" />
                  <span>Assign Employees</span>
                </Button>
              )}
            </div>
            <Button variant="ghost" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </Modal>

      {/* Confirmation Dialog for Important Actions */}
      <Modal
        isOpen={!!pendingActionStatus}
        onClose={() => !submittingReview && setPendingActionStatus(null)}
        title={confirmMeta?.title || 'Confirm Status Update'}
        size="sm"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <AlertTriangle
              className={`w-5 h-5 flex-shrink-0 mt-0.5 ${
                pendingActionStatus === 'Rejected' ? 'text-red-500' : 'text-[#FF3C00]'
              }`}
            />
            <div className="space-y-2 text-sm text-[var(--text-secondary)]">
              <p>{confirmMeta?.description}</p>
              {adminFeedback.trim() && (
                <div className="p-2.5 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-light)] text-xs text-[var(--text-primary)]">
                  <span className="font-semibold block mb-0.5">Feedback to client:</span>
                  {adminFeedback.trim()}
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-light)]">
            <Button
              variant="ghost"
              size="sm"
              disabled={submittingReview}
              onClick={() => setPendingActionStatus(null)}
            >
              Cancel
            </Button>
            <Button
              variant={confirmMeta?.variant || 'primary'}
              size="sm"
              loading={submittingReview}
              onClick={handleConfirmStatusChange}
            >
              {confirmMeta?.confirmLabel || 'Confirm'}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}

export default AdminRequestDetailModal;
