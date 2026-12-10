import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { id as copy } from '@/i18n/id';

export const metadata: Metadata = {
  title: copy.admin.title,
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-screen bg-surface text-ink">{children}</div>;
}
