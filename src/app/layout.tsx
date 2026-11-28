import '@/styles/tokens.css';
import '@/styles/globals.css';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { fontVariableClasses } from '@/lib/fonts';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { LanguageProvider } from '@/hooks/use-language';
import { SkipToContent } from '@/components/layout/skip-to-content';
import { MotionProvider } from '@/components/shared/motion-primitives';
import { ToastProvider } from '@/components/ui/toast';

export const metadata: Metadata = buildRouteMetadata({ routeKey: 'home' });

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#103D39',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={fontVariableClasses} suppressHydrationWarning>
      <body className="min-h-screen bg-ivory-brand font-sans text-ink-primary antialiased">
        <LanguageProvider>
          <SkipToContent />
          <MotionProvider>
            <ToastProvider>{children}</ToastProvider>
          </MotionProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
