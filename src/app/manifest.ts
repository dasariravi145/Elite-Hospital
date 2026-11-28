import type { MetadataRoute } from 'next';
import { HOSPITAL_CONFIG } from '@/config/hospital';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${HOSPITAL_CONFIG.brandName}, Tirupati`,
    short_name: HOSPITAL_CONFIG.brandName,
    description: HOSPITAL_CONFIG.tagline.en,
    start_url: '/',
    display: 'standalone',
    background_color: '#F7F5EF',
    theme_color: '#103D39',
    lang: 'en-IN',
    icons: HOSPITAL_CONFIG.brandAsset.logoSrc
      ? [
          {
            src: HOSPITAL_CONFIG.brandAsset.logoSrc,
            sizes: 'any',
          },
        ]
      : [],
  };
}
