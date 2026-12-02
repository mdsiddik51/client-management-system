'use client';

import React, { Suspense, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { getSession, getRoleDashboard } from '@/lib/auth';
import { useToast } from '@/components/ui/Toast';

function OAuthCallbackHandler() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const from = searchParams.get('from');
  const error = searchParams.get('error');
  const errorDescription = searchParams.get('error_description');
  const { success: toastSuccess } = useToast();
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    async function completeOAuth() {
      if (error) {
        const params = new URLSearchParams({ error });
        if (errorDescription) params.set('error_description', errorDescription);
        if (from) params.set('from', from);
        router.replace(`/login?${params.toString()}`);
        return;
      }

      try {
        const session = await getSession();
        const user = session?.data?.user;

        if (!user) {
          const params = new URLSearchParams({ error: 'oauth_session_missing' });
          if (from) params.set('from', from);
          router.replace(`/login?${params.toString()}`);
          return;
        }

        const role = (user.role || 'CLIENT').toUpperCase();
        toastSuccess('Signed in successfully', `Welcome, ${user.name || 'back'}!`);
        router.replace(getRoleDashboard(role, from));
      } catch {
        const params = new URLSearchParams({ error: 'oauth_session_missing' });
        if (from) params.set('from', from);
        router.replace(`/login?${params.toString()}`);
      }
    }

    completeOAuth();
  }, [error, errorDescription, from, router, toastSuccess]);

  return (
    <div className="py-10 flex flex-col items-center justify-center text-center gap-3">
      <div className="w-8 h-8 rounded-full border-2 border-[#FF3C00] border-t-transparent animate-spin" />
      <div>
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          Completing sign-in...
        </h2>
        <p className="text-xs text-[var(--text-muted)] mt-1">
          Verifying your Google account and preparing your workspace.
        </p>
      </div>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="py-10 flex flex-col items-center justify-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-[#FF3C00] border-t-transparent animate-spin" />
          <p className="text-xs text-[var(--text-muted)]">Completing sign-in...</p>
        </div>
      }
    >
      <OAuthCallbackHandler />
    </Suspense>
  );
}
