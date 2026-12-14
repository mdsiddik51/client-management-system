'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Calendar,
  DollarSign,
  FileText,
  ExternalLink,
  MessageSquare,
  AlertTriangle,
  Edit2,
  Trash2,
  Send,
  FolderKanban,
  ArrowRight,
  Clock,
} from 'lucide-react';
import { api } from '@/lib/api';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { formatDate, formatCurrency, getRelativeTime } from '@/lib/utils';
import { formatFileSize } from '@/lib/projectRequests';

export function ClientRequestDetailModal({
  isOpen,
  onClose,
  request,
  onEdit,
  onUpdated,
  onDeleted,
}) {
  const { success: toastSuccess, error: toastError } = useToast();
  const [additionalInfo, setAdditionalInfo] = useState('');
  const [submittingInfo, setSubmittingInfo] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setAdditionalInfo('');
      setConfirmCancelOpen(false);
    }
  }, [isOpen, request?._id]);

  if (!request) return null;

  const isPending = request.status === 'Pending' && !request.projectId;
  const needsMoreInfo = request.status === 'More Information Required';
  const convertedProject =
    request.projectId && typeof request.projectId === 'object' ? request.projectId : null;

  const handleProvideMoreInfo = async (e) => {
    e.preventDefault();
    const trimmed = additionalInfo.trim();
    if (!trimmed) {
      toastError('Validation', 'Please enter the additional information requested by the admin.');
      return;
    }

    setSubmittingInfo(true);
    try {
      const { data: res, error } = await api.put(`/api/project-requests/${request._id}`, {
        additionalInformation: trimmed,
      });
      if (error) throw new Error(error);
      toastSuccess(
        'Response Submitted',
        'Your additional information has been sent to the admin team.'
      );
      setAdditionalInfo('');
      onUpdated?.(res?.data || res);
    } catch (err) {
      toastError('Failed to Submit', err?.message || 'Could not submit additional information.');
    } finally {
      setSubmittingInfo(false);
    }
  };

  const handleCancelRequest = async () => {
    setCancelling(true);
    try {
      const { error } = await api.delete(`/api/project-requests/${request._id}`);
      if (error) throw new Error(error);
      toastSuccess('Request Cancelled', `"${request.projectTitle}" has been cancelled.`);
      setConfirmCancelOpen(false);
      onDeleted?.(request._id);
      onClose?.();
    } catch (err) {
      toastError('Cancel Failed', err?.message || 'Unable to cancel this request.');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <>
      <Modal isOpen={isOpen} onClose={onClose} title="Project Request Details" size="lg">
        <div className="space-y-5 max-h-[75vh] overflow-y-auto pr-1">
          {/* Header summary */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#FF3C00]">
                {request.category}
              </span>
              <h3 className="text-lg font-bold text-[var(--text-primary)] mt-0.5">
                {request.projectTitle}
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-1 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                Submitted {formatDate(request.submittedAt || request.createdAt)} · Updated {getRelativeTime(request.updatedAt)}
              </p>
            </div>
            <Badge variant={request.status}>{request.status}</Badge>
          </div>

          {/* Approved Project Banner */}
          {convertedProject && (
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center flex-shrink-0">
                  <FolderKanban className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                    Approved Active Project
                  </p>
                  <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-0.5">
                    Project: <strong>{convertedProject.title}</strong> ({convertedProject.status}
                    {typeof convertedProject.progress === 'number'
                      ? ` · ${convertedProject.progress}% complete`
                      : ''}
                    )
                  </p>
                </div>
              </div>
              <Link href={`/client/projects?projectId=${convertedProject._id}`} onClick={onClose}>
                <Button size="sm" variant="secondary" className="gap-1.5">
                  <span>View in My Projects</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            </div>
          )}

          {/* Admin Feedback Callout */}
          {request.adminFeedback && (
            <div
              className={`p-4 rounded-xl border ${
                request.status === 'Rejected'
                  ? 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800/60'
                  : request.status === 'More Information Required'
                  ? 'bg-orange-50 dark:bg-orange-950/30 border-orange-200 dark:border-orange-800/60'
                  : 'bg-[var(--surface-secondary)] border-[var(--border)]'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)] mb-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-[#FF3C00]" />
                <span>Admin Feedback</span>
              </div>
              <p className="text-sm text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed">
                {request.adminFeedback}
              </p>
            </div>
          )}

          {/* Provide More Information Form */}
          {needsMoreInfo && (
            <form
              onSubmit={handleProvideMoreInfo}
              className="p-4 rounded-xl bg-orange-50/60 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-800/50 space-y-3"
            >
              <label
                htmlFor="client-more-info"
                className="block text-xs font-semibold uppercase tracking-wider text-orange-800 dark:text-orange-300"
              >
                Provide Additional Information
              </label>
              <textarea
                id="client-more-info"
                rows={3}
                required
                value={additionalInfo}
                onChange={(e) => setAdditionalInfo(e.target.value)}
                placeholder="Write your response or clarification for our review team..."
                className="w-full px-3.5 py-2.5 text-sm bg-[var(--surface)] border border-[var(--border)] rounded-lg text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[#FF3C00]/20 focus:border-[#FF3C00]"
              />
              <div className="flex justify-end">
                <Button type="submit" size="sm" loading={submittingInfo} className="gap-1.5">
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Information</span>
                </Button>
              </div>
            </form>
          )}

          {/* Key metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)]">
              <span className="text-[11px] text-[var(--text-muted)] flex items-center gap-1">
                <DollarSign className="w-3 h-3" /> Estimated Budget
              </span>
              <p className="text-sm font-semibold text-[var(--text-primary)] mt-1">
                {formatCurrency(request.estimatedBudget)}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)]">
              <span className="text-[11px] text-[var(--text-muted)] flex items-center gap-1">
                <Calendar className="w-3 h-3" /> Submitted On
              </span>
              <p className="text-sm font-semibold text-[var(--text-primary)] mt-1">
                {formatDate(request.submittedAt || request.createdAt)}
              </p>
              {request.projectId?.startDate && (
                <p className="text-[11px] text-emerald-700 dark:text-emerald-300 mt-0.5">
                  Project Started: <strong>{formatDate(request.projectId.startDate)}</strong>
                </p>
              )}
            </div>
            <div className="p-3 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)]">
              <span className="text-[11px] text-[var(--text-muted)] flex items-center gap-1">
                <Calendar className="w-3 h-3" /> Requested Completion
              </span>
              <p className="text-sm font-semibold text-[var(--text-primary)] mt-1">
                {formatDate(request.expectedDeadline)}
              </p>
            </div>
          </div>

          {/* Description & Details */}
          <div className="space-y-3">
            <div className="p-4 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)]">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Project Description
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
              <div className="p-4 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)] space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Clarification History
                </p>
                {request.infoHistory.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-lg bg-[var(--surface)] border border-[var(--border-light)] text-xs"
                  >
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] mb-1">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {item.role === 'ADMIN' ? 'Admin Team' : 'You'}
                      </span>
                      <span>{formatDate(item.createdAt)}</span>
                    </div>
                    <p className="text-[var(--text-secondary)] whitespace-pre-wrap">{item.message}</p>
                  </div>
                ))}
              </div>
            )}

            {Array.isArray(request.attachments) && request.attachments.length > 0 && (
              <div className="p-4 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-light)]">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                  Attachments ({request.attachments.length})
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

          {/* Footer actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--border-light)]">
            <div className="flex items-center gap-2">
              {isPending && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      onClose?.();
                      onEdit?.(request);
                    }}
                    className="gap-1.5"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Edit Request</span>
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => setConfirmCancelOpen(true)}
                    className="gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Cancel Request</span>
                  </Button>
                </>
              )}
            </div>
            <Button variant="ghost" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </Modal>

      {/* Cancel confirmation dialog */}
      <Modal
        isOpen={confirmCancelOpen}
        onClose={() => setConfirmCancelOpen(false)}
        title="Cancel Project Request"
        size="sm"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-[var(--text-secondary)]">
              Are you sure you want to cancel your project request{' '}
              <strong className="text-[var(--text-primary)]">{request.projectTitle}</strong>? This
              action cannot be undone.
            </p>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-light)]">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setConfirmCancelOpen(false)}
              disabled={cancelling}
            >
              Keep Request
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={cancelling}
              onClick={handleCancelRequest}
            >
              Confirm Cancel
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}

export default ClientRequestDetailModal;
