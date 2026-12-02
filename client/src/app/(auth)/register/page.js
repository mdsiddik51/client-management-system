'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import { signUp, getSession, getRoleDashboard } from '@/lib/auth';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';

export default function RegisterPage() {
  const router = useRouter();
  const { error: toastError, success: toastSuccess } = useToast();
  const { isAuthenticated, isLoading, role: sessionRole } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  useEffect(() => {
    if (!isLoading && isAuthenticated && sessionRole) {
      router.replace(getRoleDashboard(sessionRole));
    }
  }, [isLoading, isAuthenticated, sessionRole, router]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!name || !email || !password || !confirmPassword) {
      setError('Please fill in all required fields.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await signUp.email({
        name: name.trim(),
        email: email.trim(),
        password,
      });

      if (res?.error) {
        const errorMsg = res.error.message || res.error.statusText || 'Registration failed.';
        setError(errorMsg);
        toastError('Registration Failed', errorMsg);
        setLoading(false);
        return;
      }

      const session = await getSession();
      const role = (session?.data?.user?.role || 'CLIENT').toUpperCase();

      toastSuccess('Account Created!', 'Welcome to ClientHub. Redirecting to your portal...');
      router.replace(getRoleDashboard(role));
    } catch (err) {
      setError(err?.message || 'An error occurred during registration.');
      toastError('Error', err?.message || 'Failed to complete sign up.');
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="mb-6 text-center">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white tracking-tight">
          Create an account
        </h2>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
          Get started with your client portal in seconds
        </p>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Full Name"
          type="text"
          autoComplete="name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Jane Doe"
        />

        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="jane@company.com"
        />

        <div className="relative">
          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-3 top-[34px] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors focus:outline-none"
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>

        <div className="relative">
          <Input
            label="Confirm Password"
            type={showConfirmPassword ? 'text' : 'password'}
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter your password"
          />
          <button
            type="button"
            onClick={() => setShowConfirmPassword((v) => !v)}
            aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
            className="absolute right-3 top-[34px] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors focus:outline-none"
          >
            {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>

        <div className="text-xs text-[var(--text-secondary)] leading-normal">
          By signing up, you agree to our{' '}
          <a href="#" className="text-[#FF3C00] hover:text-[#E63500] hover:underline">
            Terms of Service
          </a>{' '}
          and{' '}
          <a href="#" className="text-[#FF3C00] hover:text-[#E63500] hover:underline">
            Privacy Policy
          </a>
          .
        </div>

        <Button
          type="submit"
          loading={loading}
          className="w-full mt-2 font-semibold shadow-sm"
        >
          Create account
        </Button>
      </form>

      <div className="mt-6 text-center text-xs text-[var(--text-secondary)]">
        Already have an account?{' '}
        <Link href="/login" className="text-[#FF3C00] hover:text-[#E63500] font-medium hover:underline">
          Sign in
        </Link>
      </div>
    </div>
  );
}
