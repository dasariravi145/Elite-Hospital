import type { ReactNode } from 'react';
import Link from 'next/link';
import { Shield } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { Container } from '@/components/ui/container';
import { StatusIndicator } from '@/components/ui/badge';

export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-ivory-brand text-ink-primary">
      <header className="border-b border-border-hairline bg-navy-brand text-clinical-white">
        <Container className="flex min-h-[68px] items-center justify-between gap-4 py-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-editorial bg-emerald-brand text-gold-brand">
              <Shield className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-heading text-body font-semibold text-clinical-white">
                {HOSPITAL_CONFIG.brandName} · Staff Boundary
              </p>
              <p className="text-caption text-ivory-brand/75">
                Protected Administrative Workspace
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <StatusIndicator label="RBAC Enforced" tone="gold" />
            <Link
              href="/"
              className="inline-flex min-h-[40px] items-center rounded-editorial border border-ivory-brand/25 px-3.5 py-1.5 text-body-sm font-medium text-ivory-brand hover:bg-clinical-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand"
            >
              Public Site
            </Link>
          </div>
        </Container>
      </header>

      <main id="main-content" className="py-12 sm:py-16">
        <Container>{children}</Container>
      </main>
    </div>
  );
}
