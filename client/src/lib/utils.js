import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export function formatDate(date) {
  if (!date) return '—';
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(date));
}

export function formatCurrency(amount, currency = 'USD') {
  if (amount === null || amount === undefined) return '—';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
  }).format(amount);
}

export function truncate(str, n = 50) {
  if (!str) return '';
  return str.length > n ? str.slice(0, n) + '…' : str;
}

export function getInitials(name) {
  if (!name) return '?';
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('');
}

export function capitalize(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

export function getStatusColor(status) {
  const map = {
    // Client statuses
    Lead: 'bg-[#FFF0EA] text-[#FF3C00] dark:bg-[#FF3C00]/20 dark:text-[#FF764D]',
    Active: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400',
    Inactive: 'bg-[#F3F3F1] text-[#767270] dark:bg-[#302C2A] dark:text-[#B5AFA9]',
    // Task statuses
    Todo: 'bg-[#F3F3F1] text-[#767270] dark:bg-[#302C2A] dark:text-[#B5AFA9]',
    'In Progress': 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400',
    Review: 'bg-[#FFF0EA] text-[#E63500] dark:bg-[#FF3C00]/20 dark:text-[#FF764D]',
    Done: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400',
    Cancelled: 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400',
    // Project statuses
    Planning: 'bg-[#FFF0EA] text-[#E63500] dark:bg-[#FF3C00]/20 dark:text-[#FF764D]',
    'On Hold': 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400',
    Completed: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400',
    // Priority
    Low: 'bg-[#F3F3F1] text-[#767270] dark:bg-[#302C2A] dark:text-[#B5AFA9]',
    Medium: 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
    High: 'bg-[#FFF0EA] text-[#FF3C00] dark:bg-[#FF3C00]/20 dark:text-[#FF764D]',
    Critical: 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400',
    // Project Request statuses
    Pending: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
    'Under Review': 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300',
    Approved: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
    Rejected: 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300',
    'More Information Required': 'bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300',
  };
  return map[status] || 'bg-[#F3F3F1] text-[#767270] dark:bg-[#302C2A] dark:text-[#B5AFA9]';
}

export function getRelativeTime(date) {
  if (!date) return '—';
  const now = new Date();
  const then = new Date(date);
  const diff = now - then;
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (seconds < 60) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return formatDate(date);
}
