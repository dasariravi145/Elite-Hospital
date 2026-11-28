import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DesignSystemPreview } from '@/components/dev/design-system-preview';
import { isDesignPreviewEnabled } from '@/lib/dev-preview';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Private Design System Preview · Elite Hospital',
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function PrivateDesignSystemPreviewPage() {
  if (!isDesignPreviewEnabled()) {
    notFound();
  }

  return <DesignSystemPreview />;
}
