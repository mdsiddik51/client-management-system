'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Camera,
  UploadCloud,
  Lock,
  Moon,
  Sun,
  Shield,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { useTheme } from '@/components/ui/ThemeProvider';
import { useToast } from '@/components/ui/Toast';

export default function EmployeeProfilePage() {
  const { user, refetchSession } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { success, error: toastError } = useToast();
  const fileInputRef = useRef(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [department, setDepartment] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [role, setRole] = useState('EMPLOYEE');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    async function loadProfile() {
      setLoading(true);
      const { data: res, error } = await api.get('/api/employee/profile');
      const profile = res?.data || res;

      if (!error && profile) {
        setName(profile.name || user?.name || '');
        setEmail(profile.email || user?.email || '');
        setPhone(profile.phone || '');
        setJobTitle(profile.jobTitle || '');
        setDepartment(profile.department || '');
        setAvatarUrl(profile.image || user?.image || '');
        setRole((profile.role || 'EMPLOYEE').toUpperCase());
      } else if (user) {
        setName(user.name || '');
        setEmail(user.email || '');
        setPhone(user.phone || '');
        setJobTitle(user.jobTitle || '');
        setDepartment(user.department || '');
        setAvatarUrl(user.image || '');
        setRole((user.role || 'EMPLOYEE').toUpperCase());
      }
      setLoading(false);
    }

    loadProfile();
  }, [user]);

  const handleImageChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toastError('Invalid File', 'Please upload an image file (PNG, JPG, WebP).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toastError('File Too Large', 'Profile photo must be 5MB or smaller.');
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append('image', file);

    const { data: uploadRes, error: uploadErr } = await api.upload('/api/upload/image', formData);

    if (uploadErr) {
      toastError('Upload Failed', uploadErr);
      setUploading(false);
      return;
    }

    const uploadedUrl = uploadRes?.data?.url || uploadRes?.url;
    if (!uploadedUrl) {
      toastError('Upload Failed', 'Upload succeeded without returning an image URL.');
      setUploading(false);
      return;
    }

    const { error: saveErr } = await api.patch('/api/employee/profile', { image: uploadedUrl });
    if (saveErr) {
      toastError('Profile Update Failed', saveErr);
    } else {
      setAvatarUrl(uploadedUrl);
      await refetchSession?.();
      success('Avatar Updated', 'Profile photo uploaded successfully.');
    }
    setUploading(false);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      toastError('Validation', 'Full name cannot be empty.');
      return;
    }
    setSaving(true);

    const { error } = await api.patch('/api/employee/profile', {
      name: name.trim(),
      phone: phone.trim(),
      jobTitle: jobTitle.trim(),
      department: department.trim(),
    });

    if (error) {
      toastError('Update Failed', error);
    } else {
      await refetchSession?.();
      success('Profile Saved', 'Your employee profile has been updated.');
    }
    setSaving(false);
  };

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    if (!currentPassword || !newPassword) {
      toastError('Missing fields', 'Please enter your current and new password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      toastError('Mismatch', 'New passwords do not match.');
      return;
    }
    if (newPassword.length < 8) {
      toastError('Weak password', 'New password must be at least 8 characters.');
      return;
    }

    setSavingPassword(true);
    const { error } = await api.post('/api/auth/change-password', {
      currentPassword,
      newPassword,
    });

    if (error) {
      toastError('Password Change Failed', error);
    } else {
      success('Password Updated', 'Your password has been changed successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    }
    setSavingPassword(false);
  };

  if (loading) {
    return (
      <div className="space-y-6 max-w-3xl">
        <SkeletonCard className="h-64" />
        <SkeletonCard className="h-48" />
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
          My Profile
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Manage your employee details, profile photo, password, and theme preferences.
        </p>
      </div>

      {/* Profile Details Card */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Employee Information</CardTitle>
          <div className="flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <Badge variant={role}>{role}</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Avatar Section */}
          <div className="flex items-center gap-6 pb-6 border-b border-[var(--border-light)]">
            <div className="relative group">
              <Avatar name={name || 'Employee'} src={avatarUrl} size="xl" />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <Camera className="w-5 h-5" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleImageChange}
              />
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Profile Photo
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                PNG, JPG, or WebP up to 5MB.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3 gap-1.5"
                loading={uploading}
                onClick={() => fileInputRef.current?.click()}
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span>Upload New Photo</span>
              </Button>
            </div>
          </div>

          {/* Profile Form */}
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Full Name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
              />
              <Input
                label="Email Address"
                value={email}
                disabled
                helper="Account email cannot be modified directly"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Job Title"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="e.g. Product Designer"
              />
              <Input
                label="Department"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. Engineering"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Phone Number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 (555) 000-0000"
              />
              <Input
                label="Assigned Role"
                value={role}
                disabled
                helper="Role permissions are managed by administrators"
              />
            </div>

            <div className="flex justify-end pt-4 border-t border-[var(--border-light)]">
              <Button type="submit" loading={saving} size="sm">
                Save Changes
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Change Password */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#FF3C00]" />
            <span>Security &amp; Password</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUpdatePassword} className="space-y-4">
            <Input
              label="Current Password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="••••••••"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="New Password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
              />
              <Input
                label="Confirm New Password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
              />
            </div>
            <div className="flex justify-end pt-2">
              <Button type="submit" loading={savingPassword} size="sm">
                Update Password
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Appearance */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {theme === 'dark' ? (
              <Moon className="w-4 h-4 text-[#FF764D]" />
            ) : (
              <Sun className="w-4 h-4 text-amber-500" />
            )}
            <span>Theme Preference</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between py-1">
            <div>
              <p className="text-sm font-medium text-[var(--text-primary)]">Interface Mode</p>
              <p className="text-xs text-[var(--text-secondary)]">
                Switch between dark mode and light mode
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={toggleTheme}>
              {theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
