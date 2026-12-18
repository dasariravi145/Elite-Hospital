'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useLanguage } from '@/hooks/use-language';
import { cn } from '@/lib/cn';
import { Container } from '@/components/ui/container';
import { HospitalBrand } from '@/components/layout/hospital-brand';
import { DesktopNavigation } from '@/components/layout/desktop-navigation';

/**
 * Sticky desktop header with constant height reservation (`min-h-[78px]`)
 * so compact scroll elevation never causes layout shifts.
 */
export function DesktopHeader() {
  const { locale } = useLanguage();
  const pathname = usePathname() ?? '/';
  const isHome = pathname === '/';
  const [isScrolled, setIsScrolled] = useState(false);
  const headerContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div
      ref={headerContainerRef}
      className={cn(
        'relative hidden border-b transition-colors duration-200 lg:block',
        isScrolled
          ? 'border-border-hairline bg-clinical-white/95 shadow-editorial backdrop-blur-md'
          : isHome
            ? 'border-clinical-white/10 bg-ivory-elevated/92 backdrop-blur-md'
            : 'border-border-hairline bg-ivory-elevated',
      )}
    >
      <Container className="flex h-[78px] items-center justify-between gap-3 px-4 xl:gap-5 xl:px-8">
        <div className="shrink-0">
          <HospitalBrand locale={locale} showTagline hideTaglineBelowXl />
        </div>

        <DesktopNavigation menuHostRef={headerContainerRef} />
      </Container>
    </div>
  );
}
