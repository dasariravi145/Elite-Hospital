import type { ReactNode } from 'react';
import { ChatbotIntegrationSlot } from '@/components/chatbot/chatbot-integration-slot';
import { MobileQuickActions } from '@/components/layout/mobile-quick-actions';
import { PublicFooter } from '@/components/layout/public-footer';
import { PublicHeader } from '@/components/layout/public-header';
import { GlobalOverlayProvider } from '@/components/shared/global-overlay-provider';
import {
  buildHospitalStructuredData,
  buildWebSiteStructuredData,
  serializeStructuredDataJsonLd,
} from '@/lib/seo/structured-data';

export default function PublicLayout({ children }: { children: ReactNode }) {
  const hospitalStructuredData = buildHospitalStructuredData();
  const websiteStructuredData = buildWebSiteStructuredData();

  return (
    <GlobalOverlayProvider>
      <div className="flex min-h-screen flex-col">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeStructuredDataJsonLd(hospitalStructuredData),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeStructuredDataJsonLd(websiteStructuredData),
          }}
        />
        <PublicHeader />
        <main id="main-content" className="flex-1 pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0">
          {children}
        </main>
        <PublicFooter />
        <ChatbotIntegrationSlot />
        <MobileQuickActions />
      </div>
    </GlobalOverlayProvider>
  );
}
