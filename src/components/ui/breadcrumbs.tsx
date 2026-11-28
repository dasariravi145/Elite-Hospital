import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { getPublicEnv } from '@/config/env';
import { cn } from '@/lib/cn';
import { serializeStructuredDataJsonLd } from '@/lib/seo/structured-data';

export interface BreadcrumbItem {
  label: string;
  href?: string;
  isImplemented?: boolean;
}

export interface BreadcrumbsProps {
  items: ReadonlyArray<BreadcrumbItem>;
  isHomepage?: boolean;
  includeStructuredData?: boolean;
  className?: string;
}

/**
 * Semantic accessible breadcrumb navigation for internal pages.
 * Suppressed automatically on the homepage and emits BreadcrumbList JSON-LD
 * only when valid implemented URLs and NEXT_PUBLIC_SITE_URL are present.
 */
export function Breadcrumbs({
  items,
  isHomepage = false,
  includeStructuredData = false,
  className,
}: BreadcrumbsProps) {
  if (isHomepage || items.length === 0) {
    return null;
  }

  const { NEXT_PUBLIC_SITE_URL } = getPublicEnv();
  const baseUrl = NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');

  const validLinkedItems = items.filter(
    (item) => item.href && item.isImplemented !== false && !item.href.includes('['),
  );

  const structuredData =
    includeStructuredData && baseUrl && validLinkedItems.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: validLinkedItems.map((item, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: item.label,
            item: `${baseUrl}${item.href === '/' ? '' : item.href}`,
          })),
        }
      : null;

  return (
    <>
      {structuredData && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeStructuredDataJsonLd(structuredData),
          }}
        />
      )}
      <nav aria-label="Breadcrumb" className={cn('text-body-sm text-ink-muted', className)}>
        <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
          {items.map((item, index) => {
            const isLast = index === items.length - 1;
            const canLink = Boolean(item.href && item.isImplemented !== false && !isLast);

            return (
              <li
                key={`${item.label}-${index}`}
                className="inline-flex items-center gap-1.5"
              >
                {index > 0 && (
                  <ChevronRight
                    className="h-3.5 w-3.5 shrink-0 text-ink-muted/70"
                    aria-hidden="true"
                  />
                )}
                {canLink && item.href ? (
                  <Link
                    href={item.href}
                    className="inline-flex min-h-[44px] items-center rounded-sm text-ink-secondary underline-offset-4 hover:text-emerald-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
                  >
                    {item.label}
                  </Link>
                ) : (
                  <span
                    aria-current={isLast ? 'page' : undefined}
                    className={cn(
                      'inline-flex min-h-[44px] items-center',
                      isLast ? 'font-semibold text-navy-brand' : 'text-ink-muted',
                    )}
                  >
                    {item.label}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}
