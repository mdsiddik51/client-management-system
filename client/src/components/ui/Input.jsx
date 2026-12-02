'use client';

import { forwardRef } from 'react';
import { cn } from '@/lib/utils';

export const Input = forwardRef(function Input(
  {
    label,
    error,
    helper,
    className,
    id,
    type = 'text',
    ...props
  },
  ref
) {
  const inputId = id || label?.toLowerCase().replace(/\s+/g, '-');

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-sm font-medium text-[var(--sidebar-text)] mb-1.5"
        >
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={inputId}
        type={type}
        className={cn(
          'w-full px-3.5 py-2.5 text-sm bg-[var(--surface)] border rounded-lg',
          'text-[var(--text-primary)] placeholder:text-[var(--text-muted)]',
          'transition-all duration-200 outline-none',
          'focus:ring-2 focus:ring-[#FF3C00]/20 focus:border-[#FF3C00]',
          error
            ? 'border-red-500 focus:ring-red-500/20 focus:border-red-500'
            : 'border-[var(--border)]',
          className
        )}
        {...props}
      />
      {error && (
        <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{error}</p>
      )}
      {helper && !error && (
        <p className="mt-1.5 text-xs text-[var(--text-secondary)]">{helper}</p>
      )}
    </div>
  );
});

export default Input;
