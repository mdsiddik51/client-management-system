import { cn } from '@/lib/utils';
import { ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-react';

export function Table({ children, className }) {
  return (
    <div className="w-full overflow-x-auto">
      <table className={cn('w-full text-sm', className)}>
        {children}
      </table>
    </div>
  );
}

export function TableHeader({ children, className }) {
  return (
    <thead className={cn('bg-[var(--surface-secondary)] border-b border-[var(--border)]', className)}>
      {children}
    </thead>
  );
}

export function TableHead({ children, className, sortable, sortDir, onSort }) {
  return (
    <th
      className={cn(
        'px-4 py-3 text-left text-xs font-medium text-[var(--text-secondary)] uppercase tracking-wider whitespace-nowrap',
        sortable && 'cursor-pointer hover:text-[var(--text-primary)] select-none',
        className
      )}
      onClick={sortable ? onSort : undefined}
    >
      <span className="inline-flex items-center gap-1">
        {children}
        {sortable && (
          <span className="text-[var(--text-muted)]">
            {sortDir === 'asc' ? (
              <ChevronUp size={12} />
            ) : sortDir === 'desc' ? (
              <ChevronDown size={12} />
            ) : (
              <ChevronsUpDown size={12} />
            )}
          </span>
        )}
      </span>
    </th>
  );
}

export function TableBody({ children, className }) {
  return (
    <tbody className={cn('divide-y divide-[var(--border-light)] bg-[var(--surface)]', className)}>
      {children}
    </tbody>
  );
}

export function TableRow({ children, className, onClick }) {
  return (
    <tr
      className={cn(
        'transition-colors',
        onClick ? 'cursor-pointer hover:bg-[#FFF0EA]/40 dark:hover:bg-[#302C2A]/60' : 'hover:bg-[var(--surface-secondary)]/70',
        className
      )}
      onClick={onClick}
    >
      {children}
    </tr>
  );
}

export function TableCell({ children, className, ...props }) {
  return (
    <td
      className={cn('px-4 py-3.5 text-[var(--sidebar-text)] whitespace-nowrap', className)}
      {...props}
    >
      {children}
    </td>
  );
}

export default Table;
