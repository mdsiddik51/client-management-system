import './globals.css';
import { ThemeProvider } from '@/components/ui/ThemeProvider';
import { ToastProvider } from '@/components/ui/Toast';

function resolveMetadataBase() {
  const raw = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  try {
    return new URL(raw);
  } catch {
    return new URL('http://localhost:3000');
  }
}

export const metadata = {
  metadataBase: resolveMetadataBase(),
  applicationName: 'ClientHub',
  title: {
    default: 'ClientHub — Manage Clients Like a Pro',
    template: '%s | ClientHub',
  },
  description:
    'A premium client management system to streamline your workflow, manage projects, and track tasks.',
  keywords: [
    'ClientHub',
    'Client Management System',
    'CMS',
    'Project Management',
    'Task Tracking',
    'Client Portal',
  ],
  openGraph: {
    type: 'website',
    siteName: 'ClientHub',
    title: 'ClientHub — Manage Clients Like a Pro',
    description:
      'A premium client management system to streamline your workflow, manage projects, and track tasks.',
  },
  twitter: {
    card: 'summary',
    title: 'ClientHub — Manage Clients Like a Pro',
    description:
      'A premium client management system to streamline your workflow, manage projects, and track tasks.',
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FAF6F1' },
    { media: '(prefers-color-scheme: dark)', color: '#181818' },
  ],
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-[var(--background)] text-[var(--text-primary)] antialiased">
        <ThemeProvider>
          <ToastProvider>
            {children}
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
