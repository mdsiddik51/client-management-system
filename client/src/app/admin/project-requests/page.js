'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  ClipboardList,
  Eye,
  Rocket,
  RefreshCw,
  AlertTriangle,
  Calendar,
  DollarSign,
  FolderKanban,
  Mail,
} from 'lucide-react';
import { useApi } from '@/hooks/useApi';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonTable } from '@/components/ui/Skeleton';
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from '@/components/ui/Table';
import { AdminRequestDetailModal } from '@/components/requests/AdminRequestDetailModal';
import { ConvertRequestModal } from '@/components/requests/ConvertRequestModal';
import { formatDate, formatCurrency } from '@/lib/utils';
import { PROJECT_CATEGORIES, PROJECT_REQUEST_STATUSES } from '@/lib/projectRequests';

export default function AdminProjectRequestsPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sortOrder, setSortOrder] = useState('newest');

  const [selectedRequest, setSelectedRequest] = useState(null);
  const [convertTarget, setConvertTarget] = useState(null);

  const { data: res, loading, error, refetch } = useApi('/api/project-requests', {
    params: {
      limit: 100,
      search: search || undefined,
      status: statusFilter || undefined,
      category: categoryFilter || undefined,
      sort: sortOrder,
    },
  });

  const requests = useMemo(() => res?.data || [], [res]);
  const counts = res?.meta?.counts || {};
  const totalAll = Object.values(counts).reduce((sum, n) => sum + (Number(n) || 0), 0);

  const handleRequestUpdated = (updated) => {
    if (updated?._id && selectedRequest?._id === updated._id) {
      setSelectedRequest(updated);
    }
    refetch();
  };

  const handleConverted = (result) => {
    const updatedReq = result?.request;
    if (updatedReq?._id && selectedRequest?._id === updatedReq._id) {
      setSelectedRequest(updatedReq);
    }
    refetch();
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
            Project Requests
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Review incoming client proposals, request clarifications, and convert approved requests into active projects.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={refetch}
          className="gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </Button>
      </div>

      {/* Status Quick Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setStatusFilter('')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
            statusFilter === ''
              ? 'bg-[#FF3C00] text-white'
              : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          All ({totalAll})
        </button>
        {PROJECT_REQUEST_STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setStatusFilter(statusFilter === status ? '' : status)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              statusFilter === status
                ? 'bg-[#FF3C00] text-white'
                : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {status} ({counts[status] || 0})
          </button>
        ))}
      </div>

      {/* Search, Filter & Sort Bar */}
      <div className="bg-[var(--surface)] p-4 rounded-xl border border-[var(--border)] shadow-subtle grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <SearchInput
          placeholder="Search by title or client name..."
          onDebouncedChange={setSearch}
        />

        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          options={[
            { label: 'All Statuses', value: '' },
            ...PROJECT_REQUEST_STATUSES.map((s) => ({ label: s, value: s })),
          ]}
        />

        <Select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          options={[
            { label: 'All Categories', value: '' },
            ...PROJECT_CATEGORIES.map((c) => ({ label: c, value: c })),
          ]}
        />

        <Select
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value)}
          options={[
            { label: 'Newest First', value: 'newest' },
            { label: 'Oldest First', value: 'oldest' },
          ]}
        />
      </div>

      {/* Content */}
      {loading ? (
        <SkeletonTable rows={6} cols={8} />
      ) : error ? (
        <div className="p-8 rounded-2xl bg-[var(--surface)] border border-[var(--border)] text-center space-y-3">
          <AlertTriangle className="w-8 h-8 text-red-500 mx-auto" />
          <p className="text-sm font-medium text-[var(--text-primary)]">{error}</p>
          <Button size="sm" onClick={refetch}>
            Retry
          </Button>
        </div>
      ) : requests.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No project requests found"
          description="No client project requests match your current search or filter criteria."
        />
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden lg:block bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden shadow-subtle">
            <Table>
              <TableHeader>
                <tr>
                  <TableHead>Project Title</TableHead>
                  <TableHead>Client</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Est. Budget</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead>Expected Deadline</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </tr>
              </TableHeader>
              <TableBody>
                {requests.map((req) => {
                  const clientObj =
                    req.clientId && typeof req.clientId === 'object' ? req.clientId : null;
                  const converted = req.projectId && typeof req.projectId === 'object';

                  return (
                    <TableRow key={req._id} onClick={() => setSelectedRequest(req)}>
                      <TableCell className="max-w-[230px]">
                        <div className="font-semibold text-[var(--text-primary)] truncate">
                          {req.projectTitle}
                        </div>
                        {converted && (
                          <Link
                            href="/admin/projects"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:underline mt-0.5"
                          >
                            <FolderKanban className="w-3 h-3" />
                            <span>Converted: {req.projectId.title}</span>
                          </Link>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-[var(--text-primary)]">
                          {clientObj?.fullName || 'Unknown Client'}
                        </div>
                        <div className="text-xs text-[var(--text-muted)]">
                          {clientObj?.email || '—'}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs font-medium text-[var(--text-secondary)]">
                        {req.category}
                      </TableCell>
                      <TableCell className="text-xs font-semibold text-[var(--text-primary)]">
                        {formatCurrency(req.estimatedBudget)}
                      </TableCell>
                      <TableCell className="text-xs text-[var(--text-secondary)]">
                        {formatDate(req.createdAt)}
                      </TableCell>
                      <TableCell className="text-xs text-[var(--text-secondary)]">
                        {formatDate(req.expectedDeadline)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={req.status}>{req.status}</Badge>
                      </TableCell>
                      <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSelectedRequest(req)}
                            className="gap-1 px-2.5 py-1 text-xs"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Review</span>
                          </Button>
                          {req.status === 'Approved' && !req.projectId && (
                            <Button
                              size="sm"
                              onClick={() => setConvertTarget(req)}
                              className="gap-1 px-2.5 py-1 text-xs"
                            >
                              <Rocket className="w-3.5 h-3.5" />
                              <span>Convert</span>
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* Mobile & Tablet Card Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:hidden">
            {requests.map((req) => {
              const clientObj =
                req.clientId && typeof req.clientId === 'object' ? req.clientId : null;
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
                      <h3 className="text-sm font-bold text-[var(--text-primary)] truncate mt-0.5">
                        {req.projectTitle}
                      </h3>
                    </div>
                    <Badge variant={req.status} className="flex-shrink-0">
                      {req.status}
                    </Badge>
                  </div>

                  <div className="text-xs text-[var(--text-secondary)] space-y-1">
                    <p className="font-medium text-[var(--text-primary)]">
                      {clientObj?.fullName || 'Unknown Client'}
                    </p>
                    <p className="flex items-center gap-1.5 text-[var(--text-muted)]">
                      <Mail className="w-3 h-3" />
                      <span>{clientObj?.email || '—'}</span>
                    </p>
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

                  {converted && (
                    <Link
                      href="/admin/projects"
                      className="flex items-center gap-1.5 p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 text-xs text-emerald-700 dark:text-emerald-300 font-medium"
                    >
                      <FolderKanban className="w-3.5 h-3.5 flex-shrink-0" />
                      <span className="truncate">Project: {req.projectId.title}</span>
                    </Link>
                  )}

                  <div className="pt-2 border-t border-[var(--border-light)] flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Submitted {formatDate(req.createdAt)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedRequest(req)}
                        className="text-xs px-2.5 py-1"
                      >
                        Review
                      </Button>
                      {req.status === 'Approved' && !req.projectId && (
                        <Button
                          size="sm"
                          onClick={() => setConvertTarget(req)}
                          className="text-xs px-2.5 py-1 gap-1"
                        >
                          <Rocket className="w-3 h-3" />
                          <span>Convert</span>
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Admin Detail & Review Modal */}
      <AdminRequestDetailModal
        isOpen={!!selectedRequest}
        onClose={() => setSelectedRequest(null)}
        request={selectedRequest}
        onUpdated={handleRequestUpdated}
        onOpenConvert={(req) => {
          setSelectedRequest(null);
          setConvertTarget(req);
        }}
      />

      {/* Convert Approved Request to Project Modal */}
      <ConvertRequestModal
        isOpen={!!convertTarget}
        onClose={() => setConvertTarget(null)}
        request={convertTarget}
        onConverted={handleConverted}
      />
    </div>
  );
}
