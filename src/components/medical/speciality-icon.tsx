import {
  Accessibility,
  Activity,
  Bone,
  Brain,
  HeartPulse,
  ShieldPlus,
  Sparkles,
  Stethoscope,
  type LucideIcon,
} from 'lucide-react';
import type { SpecialitySlug } from '@/types/hospital';

const SPECIALITY_ICON_MAP: Record<SpecialitySlug, LucideIcon> = {
  orthopaedics: Bone,
  'gynaecology-and-obstetrics': HeartPulse,
  'general-medicine': Stethoscope,
  dermatology: Sparkles,
  endocrinology: Activity,
  physiotherapy: Accessibility,
  psychiatry: Brain,
  rheumatology: ShieldPlus,
};

export interface SpecialityIconProps {
  slug: SpecialitySlug;
  className?: string;
}

export function SpecialityIcon({ slug, className = 'h-4 w-4' }: SpecialityIconProps) {
  const Icon = SPECIALITY_ICON_MAP[slug];
  return <Icon className={className} aria-hidden="true" />;
}
