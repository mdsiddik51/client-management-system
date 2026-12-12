import { cn } from '@/lib/utils';

const variants = {
  Lead: 'bg-[#FFF0EA] text-[#FF3C00] dark:bg-[#FF3C00]/20 dark:text-[#FF764D]',
  Active: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400',
  Inactive: 'bg-[#F3F3F1] text-[#767270] dark:bg-[#302C2A] dark:text-[#B5AFA9]',
  Todo: 'bg-[#F3F3F1] text-[#767270] dark:bg-[#302C2A] dark:text-[#B5AFA9]',
  'In Progress': 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400',
  Review: 'bg-[#FFF0EA] text-[#E63500] dark:bg-[#FF3C00]/20 dark:text-[#FF764D]',
  Done: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400',
  Cancelled: 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400',
  Planning: 'bg-[#FFF0EA] text-[#E63500] dark:bg-[#FF3C00]/20 dark:text-[#FF764D]',
  'On Hold': 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400',
  Completed: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400',
  Low: 'bg-[#F3F3F1] text-[#767270] dark:bg-[#302C2A] dark:text-[#B5AFA9]',
  Medium: 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
  High: 'bg-[#FFF0EA] text-[#FF3C00] dark:bg-[#FF3C00]/20 dark:text-[#FF764D]',
  Critical: 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400',
  ADMIN: 'bg-[#FFF0EA] text-[#FF3C00] dark:bg-[#FF3C00]/20 dark:text-[#FF764D]',
  EMPLOYEE: 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400',
  CLIENT: 'bg-[#F3F3F1] text-[#312E2E] dark:bg-[#302C2A] dark:text-[#E5E0DA]',
  // Project Request statuses
  Pending: 'bg-amber-50 text-amber-700 border border-amber-200/70 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/50',
  'Under Review': 'bg-blue-50 text-blue-700 border border-blue-200/70 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/50',
  Approved: 'bg-emerald-50 text-emerald-700 border border-emerald-200/70 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50',
  Rejected: 'bg-red-50 text-red-700 border border-red-200/70 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800/50',
  'More Information Required': 'bg-orange-50 text-orange-700 border border-orange-200/70 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800/50',
  outline: 'bg-[var(--surface-secondary)] text-[var(--text-secondary)] border border-[var(--border)]',
};

export function Badge({ children, variant, className, ...props }) {
  const colorClass = variants[variant || children] || 'bg-[#F3F3F1] text-[#767270] dark:bg-[#302C2A] dark:text-[#B5AFA9]';
  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium',
        colorClass,
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}

export default Badge;
