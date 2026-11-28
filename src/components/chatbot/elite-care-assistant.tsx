'use client';

import { useCallback, useId, useRef, useState } from 'react';
import { useLanguage } from '@/hooks/use-language';
import {
  useAssistantConversation,
  type AssistantApiAdapter,
} from '@/hooks/use-assistant-conversation';
import { useAssistantPreferences } from '@/hooks/use-assistant-preferences';
import type { PublicChatConfigurationDTO } from '@/domain/assistant/types';
import { AssistantChatPanel } from './assistant-chat-panel';
import { AssistantLauncher } from './assistant-launcher';
import { AssistantWelcomePrompt } from './assistant-welcome-prompt';

export interface EliteCareAssistantProps {
  readonly isSensitiveRoute?: boolean;
  readonly apiAdapter?: AssistantApiAdapter;
  readonly initialConfiguration?: PublicChatConfigurationDTO;
  readonly welcomeDelayMs?: number;
}

/**
 * Interactive client container for Elite Care Assistant.
 * Coordinates focus restoration back to the launcher, deferred config initialization,
 * transient in-memory conversation state, and non-intrusive once-per-session greeting.
 */
export function EliteCareAssistant({
  isSensitiveRoute = false,
  apiAdapter,
  initialConfiguration,
  welcomeDelayMs = 2600,
}: EliteCareAssistantProps) {
  const panelId = useId();
  const launcherRef = useRef<HTMLButtonElement>(null);
  const { locale: siteLocale } = useLanguage();

  const [isOpen, setIsOpen] = useState(false);
  const [isMinimised, setIsMinimised] = useState(false);

  const preferences = useAssistantPreferences({
    siteLocale,
    isSensitiveRoute,
    isPanelOpen: isOpen,
    welcomeDelayMs,
  });

  const conversation = useAssistantConversation({
    locale: preferences.assistantLocale,
    isPanelOpen: isOpen,
    apiAdapter,
    initialConfiguration,
  });

  const handleOpenPanel = useCallback(() => {
    preferences.dismissWelcomePrompt();
    setIsOpen(true);
    setIsMinimised(false);
  }, [preferences]);

  const handleClosePanel = useCallback(() => {
    setIsOpen(false);
    setIsMinimised(false);
    window.setTimeout(() => {
      launcherRef.current?.focus();
    }, 0);
  }, []);

  const handleMinimizePanel = useCallback(() => {
    setIsOpen(false);
    setIsMinimised(true);
    window.setTimeout(() => {
      launcherRef.current?.focus();
    }, 0);
  }, []);

  if (isSensitiveRoute) {
    return null;
  }

  return (
    <>
      {!isOpen && (
        <div
          data-chatbot-floating="true"
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] z-[var(--eh-z-chatbot-slot)] flex max-w-[calc(100vw-2rem)] flex-col items-end lg:bottom-6 lg:right-6"
        >
          <div className="hidden lg:block">
            <AssistantWelcomePrompt
              locale={preferences.assistantLocale}
              visible={preferences.showWelcomePrompt}
              onOpenAssistant={handleOpenPanel}
              onDismiss={preferences.dismissWelcomePrompt}
            />
          </div>
          <AssistantLauncher
            ref={launcherRef}
            locale={preferences.assistantLocale}
            isOpen={isOpen}
            isMinimised={isMinimised}
            panelId={panelId}
            onToggle={handleOpenPanel}
          />
        </div>
      )}

      <AssistantChatPanel
        panelId={panelId}
        isOpen={isOpen}
        locale={preferences.assistantLocale}
        onChangeLocale={preferences.setAssistantLocale}
        configuration={conversation.configuration}
        capabilityState={conversation.capabilityState}
        messages={conversation.messages}
        isSending={conversation.isSending}
        retryableError={conversation.retryableError}
        feedbackByResponseId={conversation.feedbackByResponseId}
        onSendMessage={conversation.sendMessage}
        onRetryError={conversation.retryLastFailedMessage}
        onCancelRequest={conversation.cancelActiveRequest}
        onStartNewConversation={conversation.startNewConversation}
        onSubmitFeedback={conversation.submitFeedback}
        onMinimize={handleMinimizePanel}
        onClose={handleClosePanel}
      />
    </>
  );
}
