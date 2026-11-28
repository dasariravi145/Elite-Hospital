'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, LogOut, ShieldAlert } from 'lucide-react';
import { ADMIN_UI_COPY } from '@/features/admin/admin-localisation';
import { useLanguage } from '@/hooks/use-language';
import { logoutAdminStaff } from '@/lib/api/admin-client-contracts';
import { Button } from '@/components/ui/button';

export function AdminAccessDenied() {
  const { locale } = useLanguage();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await logoutAdminStaff();
    } catch {
      // Redirect cleanly to login even if cookie already cleared
    } finally {
      router.replace('/admin/login');
    }
  };

  return (
    <section
      aria-labelledby="admin-access-denied-heading"
      className="mx-auto max-w-reading rounded-panel border border-border-hairline bg-clinical-white p-6 shadow-editorial sm:p-8"
    >
      <div className="flex items-start gap-3.5 border-b border-border-hairline pb-5">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-editorial bg-gold-brand/15 text-gold-ink">
          <ShieldAlert className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <p className="text-caption font-semibold uppercase tracking-[0.08em] text-gold-ink">
            HTTP 403 · Access Restricted
          </p>
          <h1
            id="admin-access-denied-heading"
            className="mt-1 font-heading text-title-md font-semibold text-navy-brand"
          >
            {ADMIN_UI_COPY.accessDenied.heading[locale]}
          </h1>
        </div>
      </div>

      <p className="mt-4 text-body text-ink-secondary">
        {ADMIN_UI_COPY.accessDenied.explanation[locale]}
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Link
          href="/admin"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2"
        >
          <ArrowLeft className="h-4 w-4 text-gold-brand" aria-hidden="true" />
          <span>{ADMIN_UI_COPY.accessDenied.returnDashboard[locale]}</span>
        </Link>

        <Button
          variant="outline"
          size="md"
          isLoading={signingOut}
          onClick={() => {
            void handleLogout();
          }}
          leftIcon={<LogOut className="h-4 w-4" />}
        >
          {signingOut
            ? ADMIN_UI_COPY.brand.signingOut[locale]
            : ADMIN_UI_COPY.brand.signOut[locale]}
        </Button>
      </div>
    </section>
  );
}
