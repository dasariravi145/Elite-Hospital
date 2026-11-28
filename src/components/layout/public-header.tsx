import { HospitalUtilityBar } from '@/components/layout/hospital-utility-bar';
import { DesktopHeader } from '@/components/layout/desktop-header';
import { MobileHeader } from '@/components/layout/mobile-header';

/**
 * Unified public header shell:
 * - Non-sticky utility bar above primary navigation (scrolls away gracefully)
 * - Sticky desktop header and responsive mobile header with zero layout shift
 */
export function PublicHeader() {
  return (
    <>
      <HospitalUtilityBar />
      <header className="sticky top-0 z-[var(--eh-z-sticky-header)]">
        <DesktopHeader />
        <MobileHeader />
      </header>
    </>
  );
}
