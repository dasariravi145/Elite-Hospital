import { EmergencyContact } from '@/components/shared/emergency-contact';
import type { Locale } from '@/types/i18n';

export interface EmergencyBannerProps {
  locale?: Locale;
  className?: string;
}

export function EmergencyBanner({ locale = 'en', className }: EmergencyBannerProps) {
  return <EmergencyContact locale={locale} className={className} />;
}
