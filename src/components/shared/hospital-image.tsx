import { MedicalImage, type MedicalImageProps } from '@/components/medical/medical-image';

export type HospitalImageProps = MedicalImageProps;

/**
 * Unified hospital image entrypoint delegating to `MedicalImage`.
 */
export function HospitalImage(props: HospitalImageProps) {
  return <MedicalImage {...props} />;
}
