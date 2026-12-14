'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldAlert,
  Trash2,
  Shield,
  UserPlus,
  Briefcase,
  Edit2,
} from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { SearchInput } from '@/components/ui/SearchInput';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonTable } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { formatDate } from '@/lib/utils';

export default function AdminUsersPage() {
  const { success, error: toastError } = useToast();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  // Modals
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'EMPLOYEE',
    jobTitle: '',
    department: '',
    phone: '',
  });
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({
    name: '',
    jobTitle: '',
    department: '',
    phone: '',
  });
  const [roleModalTarget, setRoleModalTarget] = useState(null);
  const [newRole, setNewRole] = useState('CLIENT');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    const { data: res, error } = await api.get('/api/users?limit=100');
    if (error) {
      toastError('Failed to load users', error);
    } else {
      setUsers(res.data || res || []);
    }
    setLoading(false);
  }, [toastError]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleOpenCreate = () => {
    setCreateForm({
      name: '',
      email: '',
      password: '',
      role: 'EMPLOYEE',
      jobTitle: '',
      department: '',
      phone: '',
    });
    setIsCreateOpen(true);
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    if (!createForm.name || !createForm.email || !createForm.password) {
      toastError('Validation', 'Name, email, and password are required.');
      return;
    }
    if (createForm.password.length < 8) {
      toastError('Validation', 'Password must be at least 8 characters long.');
      return;
    }

    setSubmitting(true);
    const { error } = await api.post('/api/users', createForm);
    if (error) {
      toastError('Failed to create user', error);
    } else {
      success('Account Created', `${createForm.name} (${createForm.role}) has been created.`);
      setIsCreateOpen(false);
      fetchUsers();
    }
    setSubmitting(false);
  };

  const handleOpenEdit = (u) => {
    setEditTarget(u);
    setEditForm({
      name: u.name || '',
      jobTitle: u.jobTitle || '',
      department: u.department || '',
      phone: u.phone || '',
    });
  };

  const handleEditUser = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    if (!editForm.name.trim()) {
      toastError('Validation', 'Name cannot be empty.');
      return;
    }
    setSubmitting(true);
    const { error } = await api.patch(`/api/users/${editTarget._id || editTarget.id}`, {
      name: editForm.name.trim(),
      jobTitle: editForm.jobTitle.trim(),
      department: editForm.department.trim(),
      phone: editForm.phone.trim(),
    });
    if (error) {
      toastError('Failed to update user', error);
    } else {
      success('User Updated', `${editForm.name.trim()} has been updated.`);
      setEditTarget(null);
      fetchUsers();
    }
    setSubmitting(false);
  };

  const handleUpdateRole = async (e) => {
    e.preventDefault();
    if (!roleModalTarget) return;
    setSubmitting(true);

    const { error } = await api.patch(`/api/users/${roleModalTarget._id || roleModalTarget.id}/role`, {
      role: newRole,
    });

    if (error) {
      toastError('Failed to update role', error);
    } else {
      success('Role Updated', `${roleModalTarget.name}'s role changed to ${newRole}.`);
      setRoleModalTarget(null);
      fetchUsers();
    }
    setSubmitting(false);
  };

  const handleDeleteUser = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);

    const { error } = await api.delete(`/api/users/${deleteTarget._id || deleteTarget.id}`);
    if (error) {
      toastError('Failed to delete user', error);
    } else {
      success('User Removed', 'User account successfully deleted.');
      setDeleteTarget(null);
      fetchUsers();
    }
    setSubmitting(false);
  };

  const filteredUsers = users.filter((u) => {
    const normalizedRole = String(u.role || 'CLIENT').toUpperCase();
    const matchesSearch =
      !search ||
      u.name?.toLowerCase().includes(search.toLowerCase()) ||
      u.email?.toLowerCase().includes(search.toLowerCase()) ||
      u.jobTitle?.toLowerCase().includes(search.toLowerCase()) ||
      u.department?.toLowerCase().includes(search.toLowerCase());
    const matchesRole = !roleFilter || normalizedRole === roleFilter;
    return matchesSearch && matchesRole;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
            Users &amp; Permissions
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Create employee accounts, review system users, and manage role-based access.
          </p>
        </div>
        <Button onClick={handleOpenCreate} className="gap-2 shadow-sm">
          <UserPlus className="w-4 h-4" />
          <span>Add Employee / User</span>
        </Button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-[var(--surface)] p-4 rounded-xl border border-[var(--border)] shadow-subtle">
        <SearchInput
          placeholder="Search by name, email, title, or department..."
          onDebouncedChange={setSearch}
          className="max-w-md"
        />

        <div className="w-full sm:w-44">
          <Select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            options={[
              { label: 'All Roles', value: '' },
              { label: 'ADMIN', value: 'ADMIN' },
              { label: 'EMPLOYEE', value: 'EMPLOYEE' },
              { label: 'CLIENT', value: 'CLIENT' },
            ]}
          />
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <SkeletonTable rows={5} cols={5} />
      ) : filteredUsers.length === 0 ? (
        <EmptyState
          icon={ShieldAlert}
          title="No users found"
          description="Try clearing your search query or role filter, or add a new employee."
          actionLabel="Add Employee / User"
          onAction={handleOpenCreate}
        />
      ) : (
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden shadow-subtle">
          <Table>
            <TableHeader>
              <tr>
                <TableHead>User</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Title / Department</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </tr>
            </TableHeader>
            <TableBody>
              {filteredUsers.map((u) => {
                const roleLabel = String(u.role || 'CLIENT').toUpperCase();
                return (
                  <TableRow key={u._id || u.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar name={u.name} src={u.image} size="sm" />
                        <div>
                          <div className="font-semibold text-gray-900 dark:text-gray-100">{u.name}</div>
                          <div className="text-xs text-gray-400">{u.email}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={roleLabel}>{roleLabel}</Badge>
                    </TableCell>
                    <TableCell>
                      {u.jobTitle || u.department ? (
                        <div className="text-xs">
                          <div className="font-medium text-[var(--text-primary)]">{u.jobTitle || '—'}</div>
                          {u.department && (
                            <div className="text-[var(--text-muted)]">{u.department}</div>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-[var(--text-muted)]">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="text-xs text-gray-500">{formatDate(u.createdAt)}</span>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleOpenEdit(u)}
                          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[#FF3C00] hover:bg-[#FFF0EA] dark:hover:bg-[#FF3C00]/15 transition-colors"
                          title="Edit details"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            setRoleModalTarget(u);
                            setNewRole(roleLabel);
                          }}
                          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[#FF3C00] hover:bg-[#FFF0EA] dark:hover:bg-[#FF3C00]/15 transition-colors"
                          title="Change role"
                        >
                          <Shield className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(u)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                          title="Delete user"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Create Employee / User Modal */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title="Create Employee / User Account"
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Full Name *"
              required
              value={createForm.name}
              onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
              placeholder="Alex Morgan"
            />
            <Input
              label="Email Address *"
              type="email"
              required
              value={createForm.email}
              onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
              placeholder="alex@company.com"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Initial Password *"
              type="password"
              required
              value={createForm.password}
              onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
              placeholder="At least 8 characters"
            />
            <Select
              label="Assigned Role *"
              value={createForm.role}
              onChange={(e) => setCreateForm({ ...createForm, role: e.target.value })}
              options={[
                { label: 'EMPLOYEE — Assigned tasks & projects', value: 'EMPLOYEE' },
                { label: 'CLIENT — Client portal access', value: 'CLIENT' },
                { label: 'ADMIN — Full system management', value: 'ADMIN' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Job Title"
              value={createForm.jobTitle}
              onChange={(e) => setCreateForm({ ...createForm, jobTitle: e.target.value })}
              placeholder="Senior Developer"
            />
            <Input
              label="Department"
              value={createForm.department}
              onChange={(e) => setCreateForm({ ...createForm, department: e.target.value })}
              placeholder="Engineering"
            />
          </div>

          <Input
            label="Phone Number"
            value={createForm.phone}
            onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
            placeholder="+1 (555) 000-0000"
          />

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
            <Button variant="outline" type="button" onClick={() => setIsCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting} className="gap-1.5">
              <Briefcase className="w-4 h-4" />
              <span>Create Account</span>
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit User Modal */}
      <Modal
        isOpen={!!editTarget}
        onClose={() => setEditTarget(null)}
        title="Edit Employee / User Details"
      >
        <form onSubmit={handleEditUser} className="space-y-4">
          <Input
            label="Full Name *"
            required
            value={editForm.name}
            onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
            placeholder="Alex Morgan"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Job Title"
              value={editForm.jobTitle}
              onChange={(e) => setEditForm({ ...editForm, jobTitle: e.target.value })}
              placeholder="Senior Developer"
            />
            <Input
              label="Department"
              value={editForm.department}
              onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
              placeholder="Engineering"
            />
          </div>
          <Input
            label="Phone Number"
            value={editForm.phone}
            onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
            placeholder="+1 (555) 000-0000"
          />
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
            <Button variant="outline" type="button" onClick={() => setEditTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      {/* Role Change Modal */}
      <Modal
        isOpen={!!roleModalTarget}
        onClose={() => setRoleModalTarget(null)}
        title="Change User Role"
        size="sm"
      >
        <form onSubmit={handleUpdateRole} className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Select access privilege level for{' '}
            <strong className="text-gray-900 dark:text-white">{roleModalTarget?.name}</strong>:
          </p>

          <Select
            label="System Role"
            value={newRole}
            onChange={(e) => setNewRole(e.target.value)}
            options={[
              { label: 'ADMIN — Full system access & management', value: 'ADMIN' },
              { label: 'EMPLOYEE — Assigned tasks & project work', value: 'EMPLOYEE' },
              { label: 'CLIENT — Portal & commissioned projects only', value: 'CLIENT' },
            ]}
          />

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
            <Button variant="outline" type="button" onClick={() => setRoleModalTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Update Role
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete User Modal */}
      <Modal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Delete User"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Are you sure you want to delete <strong className="text-gray-900 dark:text-white">{deleteTarget?.name}</strong>?
            This will terminate their session and remove their login credentials.
          </p>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" loading={submitting} onClick={handleDeleteUser}>
              Delete Account
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
