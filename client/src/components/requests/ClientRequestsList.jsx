'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  FilePlus2,
  Eye,
  Edit2,
  Calendar,
  DollarSign,
  MessageSquare,
  AlertTriangle,
  RefreshCw,
  ArrowRight,
  FolderKanban,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from '@/components/ui/Table';
import { formatDate, formatCurrency, getRelativeTime } from '@/lib/utils';

export function ClientRequestsList({
  requests = [],
  loading = false,
  error = null,
  onRetry,
  onRequestNew,
  onViewDetails,
  onEdit,
  compact = false,
}) {
  if (loading) {
    return (
      <div className="space-y-3">
        <SkeletonCard className="h-24" />
        <SkeletonCard className="h-24" />
        {!compact && <SkeletonCard className="h-24" />}
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8 rounded-2xl bg-[var(--surface)] border border-[var(--border)] text-center space-y-3">
        <AlertTriangle className="w-8 h-8 text-red-500 mx-auto" />
        <p className="text-sm font-medium text-[var(--text-primary)]">{error}</p>
        {onRetry && (
          <Button size="sm" variant="outline" onClick={onRetry} className="gap-1.5">
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </Button>
        )}
      </div>
    );
  }

  if (!requests || requests.length === 0) {
    return (
      <EmptyState
        icon={FilePlus2}
        title="No project requests yet"
        description="Have an idea or upcoming initiative? Submit a project request and our team will review it promptly."
        actionLabel={onRequestNew ? 'Request a Project' : undefined}
        onAction={onRequestNew}
      />
    );
  }

  const displayed = compact ? requests.slice(0, 5) : requests;

  return (
    <>
      {/* Desktop Table */}
      <div className="hidden lg:block bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden shadow-subtle">
        <Table>
          <TableHeader>
            <tr>
              <TableHead>Project Title</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Submitted</TableHead>
              <TableHead>Est. Budget</TableHead>
              <TableHead>Expected Deadline</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Admin Feedback</TableHead>
              <TableHead>Last Updated</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </tr>
          </TableHeader>
          <TableBody>
            {displayed.map((req) => {
              const converted = req.projectId && typeof req.projectId === 'object';
              return (
                <TableRow key={req._id} onClick={() => onViewDetails?.(req)}>
                  <TableCell className="font-semibold text-[var(--text-primary)] max-w-[220px]">
                    <div className="truncate">{req.projectTitle}</div>
                    {converted && (
                      <Link
                        href={`/client/projects?projectId=${req.projectId._id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:underline mt-0.5"
                      >
                        <FolderKanban className="w-3 h-3" />
                        <span>
                          Project: {req.projectId.title} ({req.projectId.status}
                          {typeof req.projectId.progress === 'number' ? ` · ${req.projectId.progress}%` : ''})
                        </span>
                      </Link>
                    )}
                  </TableCell>
                  <TableCell>
                    <span className="text-xs font-medium text-[var(--text-secondary)]">
                      {req.category}
                    </span>
                  </TableCell>
                  <TableCell className="text-xs text-[var(--text-secondary)]">
                    {formatDate(req.submittedAt || req.createdAt)}
                  </TableCell>
                  <TableCell className="text-xs font-medium text-[var(--text-primary)]">
                    {formatCurrency(req.estimatedBudget)}
                  </TableCell>
                  <TableCell className="text-xs text-[var(--text-secondary)]">
                    {formatDate(req.expectedDeadline)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={req.status}>{req.status}</Badge>
                  </TableCell>
                  <TableCell className="max-w-[200px]">
                    {req.adminFeedback ? (
                      <span className="text-xs text-[var(--text-secondary)] line-clamp-1">
                        {req.adminFeedback}
                      </span>
                    ) : (
                      <span className="text-xs text-[var(--text-muted)]">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-[var(--text-muted)]">
                    {getRelativeTime(req.updatedAt)}
                  </TableCell>
                  <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="inline-flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onViewDetails?.(req)}
                        className="px-2 text-xs gap-1 text-[#FF3C00]"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>
                          {req.status === 'More Information Required' ? 'Respond' : 'View'}
                        </span>
                      </Button>
                      {req.status === 'Pending' && !req.projectId && onEdit && (
                        <button
                          type="button"
                          onClick={() => onEdit(req)}
                          title="Edit pending request"
                          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[#FF3C00] hover:bg-[#FFF0EA] dark:hover:bg-[#FF3C00]/15 transition-colors"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {/* Mobile & Tablet Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:hidden">
        {displayed.map((req) => {
          const converted = req.projectId && typeof req.projectId === 'object';
          return (
            <div
              key={req._id}
              className="p-4 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-subtle space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#FF3C00]">
                    {req.category}
                  </span>
                  <h4 className="text-sm font-bold text-[var(--text-primary)] truncate mt-0.5">
                    {req.projectTitle}
                  </h4>
                </div>
                <Badge variant={req.status} className="flex-shrink-0">
                  {req.status}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs text-[var(--text-secondary)]">
                <div className="flex items-center gap-1.5">
                  <DollarSign className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  <span>{formatCurrency(req.estimatedBudget)}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  <span>Due: {formatDate(req.expectedDeadline)}</span>
                </div>
              </div>

              {req.adminFeedback && (
                <div className="p-2.5 rounded-lg bg-[var(--surface-secondary)] border border-[var(--border-light)] text-xs text-[var(--text-secondary)] flex items-start gap-2">
                  <MessageSquare className="w-3.5 h-3.5 text-[#FF3C00] flex-shrink-0 mt-0.5" />
                  <span className="line-clamp-2">{req.adminFeedback}</span>
                </div>
              )}

              {converted && (
                <Link
                  href={`/client/projects?projectId=${req.projectId._id}`}
                  className="flex items-center justify-between p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 text-xs text-emerald-700 dark:text-emerald-300 font-medium"
                >
                  <span className="truncate">
                    Project: {req.projectId.title} ({req.projectId.status}
                    {typeof req.projectId.progress === 'number' ? ` · ${req.projectId.progress}%` : ''})
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 flex-shrink-0" />
                </Link>
              )}

              <div className="pt-2 border-t border-[var(--border-light)] flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                <span>
                  Submitted {formatDate(req.submittedAt || req.createdAt)} · Updated {getRelativeTime(req.updatedAt)}
                </span>
                <div className="flex items-center gap-1.5">
                  {req.status === 'Pending' && !req.projectId && onEdit && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onEdit(req)}
                      className="px-2 py-1 text-xs"
                    >
                      Edit
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onViewDetails?.(req)}
                    className="px-2.5 py-1 text-xs"
                  >
                    {req.status === 'More Information Required' ? 'Respond' : 'Details'}
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

export default ClientRequestsList;
