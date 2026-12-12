export const PROJECT_CATEGORIES = [
  'Web Application',
  'Mobile App',
  'UI/UX Design',
  'E-Commerce',
  'API & Backend',
  'Data & Analytics',
  'Branding & Marketing',
  'Consulting',
  'Other',
];

export const PROJECT_REQUEST_STATUSES = [
  'Pending',
  'Under Review',
  'More Information Required',
  'Approved',
  'Rejected',
];

export const formatFileSize = (bytes) => {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};
