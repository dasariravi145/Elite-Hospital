'use client';

import { useLanguage } from '@/hooks/use-language';

export function SkipToContent() {
  const { dict } = useLanguage();

  return (
    <a href="#main-content" className="skip-link">
      {dict.common.skipToContent}
    </a>
  );
}
