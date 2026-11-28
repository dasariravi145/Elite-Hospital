'use client';

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  CalendarClock,
  CalendarDays,
  ChevronRight,
  Clock,
  FileText,
  Globe,
  HeartHandshake,
  Laptop,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Scale,
  ScrollText,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  UserCircle,
  Users,
  Workflow,
  X,
  BarChart3,
} from 'lucide-react';
import {
  type AdminNavItem,
  getPermittedAdminNavigation,
} from '@/config/admin-navigation';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import { ADMIN_UI_COPY } from '@/features/admin/admin-localisation';
import { useLanguage } from '@/hooks/use-language';
import {
  logoutAdminStaff,
  searchAdminWorkspace,
} from '@/lib/api/admin-client-contracts';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/button';

export interface AdminBreadcrumb {
  readonly label: string;
  readonly href?: string;
}

export interface AdminApplicationShellProps {
  readonly context: AuthenticatedStaffContext;
  readonly pageTitle: string;
  readonly pageSubtitle?: string;
  readonly breadcrumbs?: ReadonlyArray<AdminBreadcrumb>;
  readonly children: ReactNode;
}

function renderNavIcon(iconName: AdminNavItem['iconName']) {
  const cls = 'h-4 w-4 shrink-0';
  switch (iconName) {
    case 'layout-dashboard':
      return <LayoutDashboard className={cls} aria-hidden="true" />;
    case 'calendar-clock':
      return <CalendarClock className={cls} aria-hidden="true" />;
    case 'calendar-days':
      return <CalendarDays className={cls} aria-hidden="true" />;
    case 'message-square':
      return <MessageSquare className={cls} aria-hidden="true" />;
    case 'stethoscope':
      return <Stethoscope className={cls} aria-hidden="true" />;
    case 'building-2':
      return <Building2 className={cls} aria-hidden="true" />;
    case 'clock':
      return <Clock className={cls} aria-hidden="true" />;
    case 'file-text':
      return <FileText className={cls} aria-hidden="true" />;
    case 'book-open':
      return <BookOpen className={cls} aria-hidden="true" />;
    case 'heart-handshake':
      return <HeartHandshake className={cls} aria-hidden="true" />;
    case 'briefcase':
      return <Briefcase className={cls} aria-hidden="true" />;
    case 'scale':
      return <Scale className={cls} aria-hidden="true" />;
    case 'sparkles':
      return <Sparkles className={cls} aria-hidden="true" />;
    case 'bell':
      return <Bell className={cls} aria-hidden="true" />;
    case 'workflow':
      return <Workflow className={cls} aria-hidden="true" />;
    case 'bar-chart-3':
      return <BarChart3 className={cls} aria-hidden="true" />;
    case 'users':
      return <Users className={cls} aria-hidden="true" />;
    case 'shield-check':
      return <ShieldCheck className={cls} aria-hidden="true" />;
    case 'scroll-text':
      return <ScrollText className={cls} aria-hidden="true" />;
    case 'settings':
      return <Settings className={cls} aria-hidden="true" />;
    case 'user-circle':
      return <UserCircle className={cls} aria-hidden="true" />;
    case 'lock-keyhole':
      return <LockKeyhole className={cls} aria-hidden="true" />;
    case 'laptop':
      return <Laptop className={cls} aria-hidden="true" />;
  }
}

/**
 * Enterprise "Elite Operations Workspace" shell providing permission-aware navigation,
 * collapsible sidebar, mobile drawer, deterministic internal search foundation,
 * bilingual language switch, and immediate session termination.
 */
export function AdminApplicationShell({
  context,
  pageTitle,
  pageSubtitle,
  breadcrumbs,
  children,
}: AdminApplicationShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { locale, toggleLocale } = useLanguage();
  const isTe = locale === 'te';

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<Awaited<
    ReturnType<typeof searchAdminWorkspace>
  > | null>(null);
  const [searching, setSearching] = useState(false);

  const navGroups = getPermittedAdminNavigation(context.permissions);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const handleLogout = useCallback(async () => {
    setSigningOut(true);
    try {
      await logoutAdminStaff();
    } catch {
      // Redirect cleanly to login even if cookie already cleared
    } finally {
      router.replace('/admin/login?reason=signed_out');
    }
  }, [router]);

  const handleSearchSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleaned = searchTerm.trim();
    if (cleaned.length < 2) {
      setSearchResults(null);
      return;
    }
    setSearching(true);
    try {
      const res = await searchAdminWorkspace(cleaned);
      setSearchResults(res);
    } catch {
      setSearchResults(null);
    } finally {
      setSearching(false);
    }
  };

  const primaryRole = context.roles[0] ?? 'STAFF';

  const renderSidebarLinks = (compact: boolean) => (
    <nav aria-label="Administrative modules" className="space-y-5 px-3 py-4">
      {navGroups.map((group) => (
        <div key={group.id}>
          {!compact && (
            <p className="px-3 pb-1.5 text-[0.7rem] font-semibold uppercase tracking-[0.09em] text-ivory-brand/60">
              {group.label[locale]}
            </p>
          )}
          <ul className="space-y-1">
            {group.items.map((item) => {
              const isActive =
                item.href === '/admin' || item.href === '/admin/appointments'
                  ? pathname === item.href
                  : pathname.startsWith(item.href);
              return (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    title={item.label[locale]}
                    className={cn(
                      'flex min-h-[42px] items-center gap-3 rounded-editorial px-3 py-2 text-body-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand',
                      isActive
                        ? 'bg-emerald-brand text-clinical-white shadow-sm'
                        : 'text-ivory-brand/85 hover:bg-clinical-white/10 hover:text-clinical-white',
                      compact && 'justify-center px-2',
                    )}
                  >
                    <span className={isActive ? 'text-gold-brand' : 'text-ivory-brand/75'}>
                      {renderNavIcon(item.iconName)}
                    </span>
                    {!compact && <span className="truncate">{item.label[locale]}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-ivory-brand text-ink-primary lg:flex">
      {/* Desktop Left Sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 flex-col border-r border-navy-brand/20 bg-navy-brand text-clinical-white transition-[width] duration-150 lg:flex',
          sidebarCollapsed ? 'w-[76px]' : 'w-[272px]',
        )}
      >
        <div className="flex min-h-[64px] items-center justify-between border-b border-clinical-white/10 px-4 py-3">
          {!sidebarCollapsed && (
            <Link href="/admin" className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-editorial bg-emerald-brand text-gold-brand">
                <Shield className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate font-heading text-body-sm font-semibold text-clinical-white">
                  Elite Operations
                </p>
                <p className="truncate text-[0.7rem] text-ivory-brand/70">
                  Tirupati Campus
                </p>
              </div>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((v) => !v)}
            aria-label={sidebarCollapsed ? 'Expand navigation' : 'Collapse navigation'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-editorial text-ivory-brand/80 hover:bg-clinical-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">{renderSidebarLinks(sidebarCollapsed)}</div>

        <div className="border-t border-clinical-white/10 p-3">
          <button
            type="button"
            disabled={signingOut}
            onClick={() => {
              void handleLogout();
            }}
            className={cn(
              'flex min-h-[42px] w-full items-center gap-2.5 rounded-editorial px-3 py-2 text-body-sm font-medium text-ivory-brand/90 hover:bg-clinical-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand',
              sidebarCollapsed && 'justify-center px-2',
            )}
          >
            <LogOut className="h-4 w-4 shrink-0 text-gold-brand" aria-hidden="true" />
            {!sidebarCollapsed && (
              <span>
                {signingOut
                  ? ADMIN_UI_COPY.brand.signingOut[locale]
                  : ADMIN_UI_COPY.brand.signOut[locale]}
              </span>
            )}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[var(--eh-z-mobile-drawer)] flex lg:hidden">
          <div
            className="fixed inset-0 bg-navy-brand/60"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Mobile workspace navigation"
            className="relative flex w-80 max-w-[85vw] flex-col bg-navy-brand text-clinical-white shadow-elevated"
          >
            <div className="flex min-h-[60px] items-center justify-between border-b border-clinical-white/10 px-4 py-3">
              <span className="font-heading text-body font-semibold">
                {ADMIN_UI_COPY.brand.workspaceName[locale]}
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-editorial text-ivory-brand hover:bg-clinical-white/10"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{renderSidebarLinks(false)}</div>
            <div className="border-t border-clinical-white/10 p-4">
              <Button
                variant="outline"
                size="md"
                className="w-full border-ivory-brand/25 bg-transparent text-ivory-brand hover:bg-clinical-white/10 hover:text-clinical-white"
                onClick={() => {
                  void handleLogout();
                }}
                leftIcon={<LogOut className="h-4 w-4 text-gold-brand" />}
              >
                {ADMIN_UI_COPY.brand.signOut[locale]}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact Enterprise Top Bar */}
        <header className="sticky top-0 z-[var(--eh-z-sticky-header)] border-b border-border-hairline bg-clinical-white">
          <div className="flex min-h-[64px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open administrative menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-editorial border border-border-hairline text-navy-brand lg:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>

              {/* Permission-aware deterministic workspace search foundation */}
              <div className="relative hidden sm:block">
                <form onSubmit={handleSearchSubmit} className="flex items-center">
                  <label htmlFor="admin-workspace-search" className="sr-only">
                    Search permitted records
                  </label>
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                      aria-hidden="true"
                    />
                    <input
                      id="admin-workspace-search"
                      type="search"
                      value={searchTerm}
                      onChange={(e) => {
                        setSearchTerm(e.target.value);
                        if (e.target.value.trim().length < 2) setSearchResults(null);
                      }}
                      placeholder={
                        isTe
                          ? 'రిఫరెన్స్ లేదా సిబ్బందిని వెతకండి…'
                          : 'Search references, consultants, staff…'
                      }
                      className="min-h-[38px] w-64 rounded-editorial border border-border-hairline bg-ivory-elevated pl-9 pr-3 text-body-sm text-navy-brand placeholder:text-ink-muted focus:border-emerald-brand focus:outline-none focus:ring-2 focus:ring-emerald-brand/30 lg:w-80"
                    />
                  </div>
                </form>

                {searchResults && (
                  <div
                    role="region"
                    aria-label="Permitted search results"
                    className="absolute left-0 top-full z-40 mt-2 w-96 rounded-panel border border-border-hairline bg-clinical-white p-4 text-body-sm shadow-elevated"
                  >
                    <div className="flex items-center justify-between border-b border-border-hairline pb-2">
                      <span className="font-heading text-caption font-semibold uppercase tracking-wide text-ink-muted">
                        {searching ? 'Searching…' : `Permitted Matches (${searchResults.query})`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSearchResults(null)}
                        className="text-caption font-medium text-emerald-brand hover:underline"
                      >
                        Close
                      </button>
                    </div>
                    <div className="mt-2.5 max-h-72 space-y-3 overflow-y-auto">
                      {searchResults.staff.length > 0 && (
                        <div>
                          <p className="text-caption font-semibold text-navy-brand">Staff Accounts</p>
                          <ul className="mt-1 space-y-1">
                            {searchResults.staff.map((st) => (
                              <li key={st.id}>
                                <Link
                                  href={`/admin/staff/${st.id}`}
                                  onClick={() => setSearchResults(null)}
                                  className="block rounded px-2 py-1 hover:bg-ivory-brand"
                                >
                                  {st.fullName} · <span className="text-ink-muted">{st.workEmail}</span>
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {searchResults.appointments.length > 0 && (
                        <div>
                          <p className="text-caption font-semibold text-navy-brand">
                            Appointment References
                          </p>
                          <ul className="mt-1 space-y-1">
                            {searchResults.appointments.map((a) => (
                              <li key={a.id}>
                                <Link
                                  href={`/admin/appointments/${a.id}`}
                                  onClick={() => setSearchResults(null)}
                                  className="block rounded px-2 py-1 text-caption text-ink-secondary hover:bg-ivory-brand"
                                >
                                  <span className="font-mono font-semibold text-navy-brand">
                                    {a.referenceCode}
                                  </span>{' '}
                                  · {a.status} ({a.preferredDate})
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {searchResults.enquiries.length > 0 && (
                        <div>
                          <p className="text-caption font-semibold text-navy-brand">
                            Patient Enquiries
                          </p>
                          <ul className="mt-1 space-y-1">
                            {searchResults.enquiries.map((eqItem) => (
                              <li key={eqItem.id}>
                                <Link
                                  href={`/admin/enquiries/${eqItem.id}`}
                                  onClick={() => setSearchResults(null)}
                                  className="block rounded px-2 py-1 text-caption text-ink-secondary hover:bg-ivory-brand"
                                >
                                  <span className="font-mono font-semibold text-navy-brand">
                                    {eqItem.referenceCode}
                                  </span>{' '}
                                  · {eqItem.status}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {searchResults.consultants.length > 0 && (
                        <div>
                          <p className="text-caption font-semibold text-navy-brand">Consultants</p>
                          <ul className="mt-1 space-y-1">
                            {searchResults.consultants.map((c) => (
                              <li key={c.id}>
                                <Link
                                  href={`/admin/consultants/${c.id}`}
                                  onClick={() => setSearchResults(null)}
                                  className="block rounded px-2 py-1 text-caption text-ink-secondary hover:bg-ivory-brand"
                                >
                                  <span className="font-semibold text-navy-brand">{c.fullName}</span>{' '}
                                  · {c.verificationStatus} / {c.publicationStatus}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {searchResults.specialities.length > 0 && (
                        <div>
                          <p className="text-caption font-semibold text-navy-brand">Specialities</p>
                          <ul className="mt-1 space-y-1">
                            {searchResults.specialities.map((sp) => (
                              <li key={sp.id}>
                                <Link
                                  href={`/admin/specialities/${sp.id}`}
                                  onClick={() => setSearchResults(null)}
                                  className="block rounded px-2 py-1 text-caption text-ink-secondary hover:bg-ivory-brand"
                                >
                                  <span className="font-semibold text-navy-brand">{sp.nameEn}</span>
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {searchResults.staff.length === 0 &&
                        searchResults.appointments.length === 0 &&
                        searchResults.consultants.length === 0 &&
                        searchResults.specialities.length === 0 &&
                        searchResults.enquiries.length === 0 && (
                          <p className="text-caption text-ink-muted">
                            No matching permitted records found.
                          </p>
                        )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={toggleLocale}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-editorial border border-border-hairline px-3 py-1.5 text-caption font-semibold text-navy-brand hover:border-emerald-brand"
              >
                <Globe className="h-3.5 w-3.5 text-emerald-brand" aria-hidden="true" />
                <span>{locale === 'en' ? 'తెలుగు' : 'English'}</span>
              </button>

              <Link
                href="/admin/profile"
                className="flex items-center gap-2 rounded-editorial border border-border-hairline bg-ivory-elevated px-3 py-1.5 text-left hover:border-emerald-brand"
              >
                <UserCircle className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
                <div className="hidden leading-tight md:block">
                  <p className="text-caption font-semibold text-navy-brand">
                    {context.staff.fullName}
                  </p>
                  <p className="text-[0.7rem] text-ink-muted">
                    {primaryRole} · {context.session.assuranceLevel}
                  </p>
                </div>
              </Link>
            </div>
          </div>
        </header>

        {/* Main Operational Workspace */}
        <main id="main-content" className="flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <div className="mx-auto max-w-editorial space-y-6">
            {/* Breadcrumbs & Contextual Header */}
            <div className="border-b border-border-hairline pb-5">
              {breadcrumbs && breadcrumbs.length > 0 && (
                <nav aria-label="Breadcrumb" className="mb-2 flex items-center gap-1.5 text-caption text-ink-muted">
                  <Link href="/admin" className="hover:text-emerald-brand">
                    {ADMIN_UI_COPY.brand.workspaceName[locale]}
                  </Link>
                  {breadcrumbs.map((crumb, idx) => (
                    <span key={idx} className="inline-flex items-center gap-1.5">
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      {crumb.href ? (
                        <Link href={crumb.href} className="hover:text-emerald-brand">
                          {crumb.label}
                        </Link>
                      ) : (
                        <span className="font-medium text-navy-brand">{crumb.label}</span>
                      )}
                    </span>
                  ))}
                </nav>
              )}

              <h1 className="font-heading text-title-lg font-semibold text-navy-brand">
                {pageTitle}
              </h1>
              {pageSubtitle && (
                <p className="mt-1.5 max-w-reading text-body-sm text-ink-secondary">
                  {pageSubtitle}
                </p>
              )}
            </div>

            {isTe && (
              <p className="rounded-editorial border border-gold-brand/35 bg-ivory-elevated px-4 py-2 text-caption text-ink-secondary">
                {ADMIN_UI_COPY.brand.draftTranslationNotice.te}
              </p>
            )}

            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
