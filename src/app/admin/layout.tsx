import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildRouteMetadata } from '@/lib/seo/metadata';

export const metadata: Metadata = buildRouteMetadata({ routeKey: 'admin' });

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-ivory-brand text-ink-primary">
      {children}
    </div>
  );
}
