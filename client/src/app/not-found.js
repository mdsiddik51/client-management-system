'use client';

import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[var(--background)] flex items-center justify-center px-4">
      <div className="text-center max-w-md">
        <div className="text-[120px] font-bold text-[#EAE4DD] dark:text-[#2E2A27] leading-none select-none">
          404
        </div>
        <h1 className="text-2xl font-semibold text-[var(--text-primary)] mt-4">
          Page not found
        </h1>
        <p className="text-[var(--text-secondary)] mt-2 text-sm leading-relaxed">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>
        <div className="mt-8 flex items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center px-5 py-2.5 bg-[#FF3C00] text-white text-sm font-medium rounded-lg hover:bg-[#E63500] transition-all duration-200"
          >
            Go Home
          </Link>
          <button
            onClick={() => history.back()}
            className="inline-flex items-center px-5 py-2.5 bg-[var(--surface)] border border-[var(--border)] text-[var(--text-primary)] text-sm font-medium rounded-lg hover:bg-[var(--surface-secondary)] transition-all duration-200"
          >
            Go Back
          </button>
        </div>
      </div>
    </div>
  );
}
