'use client';

import React, { useState, useMemo } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import { useApi } from '@/hooks/useApi';
import { Button } from '@/components/ui/Button';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';
import { ProjectRequestFormModal } from '@/components/requests/ProjectRequestFormModal';
import { ClientRequestDetailModal } from '@/components/requests/ClientRequestDetailModal';
import { ClientRequestsList } from '@/components/requests/ClientRequestsList';
import { PROJECT_REQUEST_STATUSES } from '@/lib/projectRequests';

export default function ClientRequestsPage() {
  const { data: res, loading, error, refetch } = useApi('/api/project-requests', {
    params: { limit: 100 },
  });

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingRequest, setEditingRequest] = useState(null);
  const [selectedRequest, setSelectedRequest] = useState(null);

  const requests = useMemo(() => res?.data || [], [res]);

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      const matchesSearch =
        !q ||
        r.projectTitle?.toLowerCase().includes(q) ||
        r.category?.toLowerCase().includes(q) ||
        r.description?.toLowerCase().includes(q);
      const matchesStatus = !statusFilter || r.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [requests, search, statusFilter]);

  const handleOpenNew = () => {
    setEditingRequest(null);
    setIsFormOpen(true);
  };

  const handleEdit = (req) => {
    setEditingRequest(req);
    setIsFormOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
            My Project Requests
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Submit new project proposals, track review progress, and respond to feedback.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button variant="outline" size="sm" onClick={refetch} className="gap-1.5">
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </Button>
          <Button onClick={handleOpenNew} className="gap-2 shadow-sm">
            <Plus className="w-4 h-4" />
            <span>Request a Project</span>
          </Button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-[var(--surface)] p-4 rounded-xl border border-[var(--border)] shadow-subtle">
        <SearchInput
          placeholder="Search by project title or category..."
          onDebouncedChange={setSearch}
          className="max-w-md"
        />

        <div className="w-full sm:w-56">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { label: 'All Statuses', value: '' },
              ...PROJECT_REQUEST_STATUSES.map((s) => ({ label: s, value: s })),
            ]}
          />
        </div>
      </div>

      <ClientRequestsList
        requests={filteredRequests}
        loading={loading}
        error={error}
        onRetry={refetch}
        onRequestNew={handleOpenNew}
        onViewDetails={(req) => setSelectedRequest(req)}
        onEdit={handleEdit}
      />

      <ProjectRequestFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        initialRequest={editingRequest}
        onSaved={() => refetch()}
      />

      <ClientRequestDetailModal
        isOpen={!!selectedRequest}
        onClose={() => setSelectedRequest(null)}
        request={selectedRequest}
        onEdit={handleEdit}
        onUpdated={(updated) => {
          setSelectedRequest(updated);
          refetch();
        }}
        onDeleted={() => {
          setSelectedRequest(null);
          refetch();
        }}
      />
    </div>
  );
}
