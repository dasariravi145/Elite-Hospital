'use client';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { LAYOUT_FEATURE_FLAGS } from '@/config/navigation';
import { isSensitiveAssistantHiddenRoute } from '@/lib/assistant/assistant-action-resolver';
import type { Locale } from '@/types/i18n';

const LazyEliteCareAssistant = dynamic(
  () =>
    import('@/components/chatbot/elite-care-assistant').then(
      (mod) => mod.EliteCareAssistant,
    ),
  { ssr: false },
);

export interface ChatbotIntegrationSlotProps {
  readonly enabled?: boolean;
  readonly locale?: Locale;
  readonly onActivate?: () => void;
}

/**
 * Lazy-loaded public boundary for Elite Care Assistant.
 * Excludes administrative, authentication, and patient verification routes,
 * and avoids loading assistant UI/hooks until client hydration on eligible pages.
 */
export function ChatbotIntegrationSlot({
  enabled = LAYOUT_FEATURE_FLAGS.enableChatbotLauncher,
}: ChatbotIntegrationSlotProps) {
  const pathname = usePathname();
  const isHiddenRoute = isSensitiveAssistantHiddenRoute(pathname);

  if (!enabled || isHiddenRoute) {
    return null;
  }

  return (
    <div data-slot="elite-care-assistant">
      <LazyEliteCareAssistant isSensitiveRoute={isHiddenRoute} />
    </div>
  );
}
