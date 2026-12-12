'use client';

import React, { Suspense, useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import { signIn, getSession, getRoleDashboard } from '@/lib/auth';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';

const OAUTH_ERROR_MESSAGES = {
  access_denied: 'Google sign-in was cancelled. You can try again or sign in with email and password.',
  account_not_linked:
    'An account with this email already exists using email and password. Please sign in with your password.',
  account_already_linked_to_different_user:
    'This Google account is already linked to a different user account.',
  email_does_not_match:
    'The Google account email does not match your signed-in account.',
  provider_not_found:
    'Google sign-in is not configured yet. Please add Google OAuth credentials on the server or sign in with email and password.',
  oauth_provider_not_found:
    'Google sign-in is not configured yet. Please add Google OAuth credentials on the server or sign in with email and password.',
  email_not_found: 'Google did not provide an email address for this account.',
  email_not_verified: 'Your Google account email address must be verified before signing in.',
  oauth_session_missing: 'Could not verify your Google sign-in session. Please try again.',
  state_not_found: 'Your sign-in session expired or state was missing. Please try again.',
  state_mismatch: 'Security verification failed (OAuth state mismatch). Please try signing in again.',
  please_restart_the_process: 'Your sign-in session expired. Please restart Google sign-in.',
  invalid_callback_request: 'Invalid OAuth callback parameters received. Please try again.',
  no_code: 'Google did not return an authorization code. Please try again.',
  no_callback_url: 'Missing redirect destination after sign-in. Please try again.',
  invalid_code: 'Google authorization failed or expired. Please try again.',
  unable_to_get_user_info: 'Unable to retrieve your Google profile information. Please try again.',
  unable_to_link_account: 'Unable to link your Google account. Please try again.',
  unable_to_create_user: 'Unable to create your account from Google profile. Please try again.',
  signup_disabled: 'New account registration is currently disabled.',
  service_unavailable: 'Authentication server is temporarily unavailable. Please try again shortly.',
  internal_server_error: 'Authentication server encountered an error. Please try again.',
};

function getFriendlyAuthError(code, description) {
  if (!code && !description) return '';
  const normalized = String(code || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  if (OAUTH_ERROR_MESSAGES[normalized]) {
    return OAUTH_ERROR_MESSAGES[normalized];
  }
  if (description) return description;
  return 'Authentication could not be completed. Please try again.';
}

function GoogleLogo() {
  return (
    <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const from = searchParams.get('from');
  const oauthError = searchParams.get('error');
  const oauthErrorDescription = searchParams.get('error_description');
  const { error: toastError, success: toastSuccess } = useToast();
  const { isAuthenticated, isLoading, role: sessionRole } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const handledErrorRef = useRef('');

  const isBusy = loading || googleLoading;

  // Redirect already-authenticated users to their actual role dashboard
  useEffect(() => {
    if (!isLoading && isAuthenticated && sessionRole) {
      router.replace(getRoleDashboard(sessionRole, from));
    }
  }, [isLoading, isAuthenticated, sessionRole, from, router]);

  // Surface OAuth cancellation or callback errors cleanly
  useEffect(() => {
    if (!oauthError && !oauthErrorDescription) return;
    const key = `${oauthError || ''}:${oauthErrorDescription || ''}`;
    if (handledErrorRef.current === key) return;
    handledErrorRef.current = key;

    const friendlyMsg = getFriendlyAuthError(oauthError, oauthErrorDescription);
    setError(friendlyMsg);
    toastError('Google Sign-In', friendlyMsg);
  }, [oauthError, oauthErrorDescription, toastError]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isBusy) return;

    if (!email || !password) {
      setError('Please provide both email and password.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await signIn.email({
        email: email.trim(),
        password,
        rememberMe,
      });

      if (res?.error) {
        const errorMsg = res.error.message || res.error.statusText || 'Invalid credentials.';
        setError(errorMsg);
        toastError('Authentication Failed', errorMsg);
        setLoading(false);
        return;
      }

      // Retrieve authenticated session from backend to determine actual role
      const session = await getSession();
      const actualRole = (session?.data?.user?.role || '').toUpperCase();
      if (!actualRole) {
        setError('Signed in, but could not verify user session. Please try again.');
        setLoading(false);
        return;
      }

      toastSuccess('Signed in successfully', 'Welcome back!');
      router.replace(getRoleDashboard(actualRole, from));
    } catch (err) {
      setError(err?.message || 'An error occurred during sign in.');
      toastError('Error', err?.message || 'An unexpected error occurred.');
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (isBusy) return;

    setGoogleLoading(true);
    setError('');

    try {
      const origin = window.location.origin;
      const callbackPath = from
        ? `/auth/callback?from=${encodeURIComponent(from)}`
        : '/auth/callback';
      const errorPath = from
        ? `/login?from=${encodeURIComponent(from)}`
        : '/login';

      const res = await signIn.social({
        provider: 'google',
        callbackURL: `${origin}${callbackPath}`,
        errorCallbackURL: `${origin}${errorPath}`,
      });

      if (res?.error) {
        const code =
          res.error.code ||
          (res.error.status === 404
            ? 'oauth_provider_not_found'
            : res.error.status === 503
            ? 'service_unavailable'
            : '');
        const friendlyMsg = getFriendlyAuthError(
          code,
          res.error.message || res.error.statusText
        );
        setError(friendlyMsg);
        toastError('Google Sign-In Unavailable', friendlyMsg);
        setGoogleLoading(false);
      }
    } catch (err) {
      const rawMessage = err?.message || '';
      const friendlyMsg =
        !rawMessage || /failed to fetch|networkerror|load failed/i.test(rawMessage)
          ? 'Cannot reach the authentication server. Please verify the backend is running and try again.'
          : rawMessage;
      setError(friendlyMsg);
      toastError('Google Sign-In Error', friendlyMsg);
      setGoogleLoading(false);
    }
  };

  return (
    <div>
      <div className="mb-6 text-center">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white tracking-tight">
          Welcome back
        </h2>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
          Enter your credentials to access your account
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-600 dark:text-red-400"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          required
          disabled={isBusy}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="name@company.com"
        />

        <div className="relative">
          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            required
            disabled={isBusy}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
          <button
            type="button"
            disabled={isBusy}
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-3 top-[34px] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors focus:outline-none disabled:opacity-50"
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>

        <div className="flex items-center justify-between text-xs">
          <label className="flex items-center gap-2 cursor-pointer select-none text-[var(--text-secondary)]">
            <input
              type="checkbox"
              disabled={isBusy}
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="rounded border-[var(--border)] text-[#FF3C00] focus:ring-[#FF3C00] accent-[#FF3C00] w-4 h-4 disabled:opacity-50"
            />
            <span>Remember me</span>
          </label>
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              toastError('Password Reset', 'Please contact your administrator to reset credentials.');
            }}
            className="text-[#FF3C00] hover:text-[#E63500] hover:underline font-medium"
          >
            Forgot password?
          </a>
        </div>

        <Button
          type="submit"
          loading={loading}
          disabled={isBusy}
          className="w-full mt-2 font-semibold shadow-sm"
        >
          Sign in
        </Button>
      </form>

      {/* Subtle OR divider */}
      <div className="relative my-5">
        <div className="absolute inset-0 flex items-center" aria-hidden="true">
          <div className="w-full border-t border-[var(--border-light)]" />
        </div>
        <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
          <span className="bg-[var(--surface)] px-3 font-medium text-[var(--text-muted)]">
            Or
          </span>
        </div>
      </div>

      {/* Continue with Google */}
      <Button
        type="button"
        variant="outline"
        loading={googleLoading}
        disabled={isBusy}
        onClick={handleGoogleSignIn}
        className="w-full bg-white text-[#181818] border border-[#DBD4CF] hover:bg-gray-50 hover:border-[#C9C1BB] active:bg-gray-100 dark:bg-white dark:text-[#181818] dark:border-white/25 dark:hover:bg-gray-100 font-medium shadow-subtle gap-2.5"
      >
        {!googleLoading && <GoogleLogo />}
        <span>{googleLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
      </Button>

      <div className="mt-6 text-center text-xs text-[var(--text-secondary)]">
        Don&apos;t have an account?{' '}
        <Link href="/register" className="text-[#FF3C00] hover:text-[#E63500] font-medium hover:underline">
          Create an account
        </Link>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 flex flex-col items-center justify-center gap-3">
          <div className="w-7 h-7 rounded-full border-2 border-[#FF3C00] border-t-transparent animate-spin" />
          <p className="text-xs text-[var(--text-muted)]">Loading sign-in...</p>
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
