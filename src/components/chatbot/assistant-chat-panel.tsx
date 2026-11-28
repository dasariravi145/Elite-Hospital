'use client';

import { useEffect, useId, useRef } from 'react';
import type {
  ChatCapabilityState,
  FeedbackRatingCategory,
  PublicChatConfigurationDTO,
} from '@/domain/assistant/types';
import type {
  AssistantRetryableError,
  AssistantUiMessage,
} from '@/hooks/use-assistant-conversation';
import { cn } from '@/lib/cn';
import type { Locale } from '@/types/i18n';
import { AssistantHeader } from './assistant-header';
import { AssistantMessageComposer } from './assistant-message-composer';
import { AssistantMessageList } from './assistant-message-list';
import { AssistantQuickActions } from './assistant-quick-actions';

export interface AssistantChatPanelProps {
  readonly panelId: string;
  readonly isOpen: boolean;
  readonly locale: Locale;
  readonly onChangeLocale: (next: Locale) => void;
  readonly configuration: PublicChatConfigurationDTO;
  readonly capabilityState: ChatCapabilityState;
  readonly messages: ReadonlyArray<AssistantUiMessage>;
  readonly isSending: boolean;
  readonly retryableError: AssistantRetryableError | null;
  readonly feedbackByResponseId: Readonly<Record<string, FeedbackRatingCategory>>;
  readonly onSendMessage: (text: string) => void;
  readonly onRetryError: () => void;
  readonly onCancelRequest: () => void;
  readonly onStartNewConversation: () => void;
  readonly onSubmitFeedback: (
    msg: AssistantUiMessage,
    category: FeedbackRatingCategory,
  ) => void;
  readonly onMinimize: () => void;
  readonly onClose: () => void;
}

/**
 * Responsive dialog surface for Elite Care Assistant:
 * - Desktop (`lg+`): elevated bottom-right 380–430px conversational drawer
 * - Mobile (`< lg`): near/full-screen inset container supporting virtual keyboard & safe areas.
 */
export function AssistantChatPanel({
  panelId,
  isOpen,
  locale,
  onChangeLocale,
  configuration,
  capabilityState,
  messages,
  isSending,
  retryableError,
  feedbackByResponseId,
  onSendMessage,
  onRetryError,
  onCancelRequest,
  onStartNewConversation,
  onSubmitFeedback,
  onMinimize,
  onClose,
}: AssistantChatPanelProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen && dialogRef.current) {
      const textarea = dialogRef.current.querySelector<HTMLTextAreaElement>(
        '#elite-care-composer',
      );
      if (textarea) {
        textarea.focus();
      } else {
        dialogRef.current.focus();
      }
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const isDisabledChat = capabilityState === 'CHAT_DISABLED';

  return (
    <div
      ref={dialogRef}
      id={panelId}
      role="dialog"
      aria-labelledby={titleId}
      tabIndex={-1}
      className={cn(
        'fixed inset-0 z-[var(--eh-z-mobile-drawer)] flex flex-col overflow-hidden bg-ivory-brand shadow-elevated lg:inset-auto lg:bottom-6 lg:right-6 lg:z-[var(--eh-z-chatbot-slot)] lg:h-[min(680px,calc(100dvh-4rem))] lg:w-[min(420px,calc(100vw-3rem))] lg:rounded-panel lg:border lg:border-border-hairline',
      )}
    >
      <AssistantHeader
        titleId={titleId}
        locale={locale}
        onChangeLocale={onChangeLocale}
        configuration={configuration}
        capabilityState={capabilityState}
        hasMessages={messages.length > 0}
        onStartNewConversation={onStartNewConversation}
        onMinimize={onMinimize}
        onClose={onClose}
      />

      <AssistantQuickActions locale={locale} onActionNavigate={onMinimize} />

      <AssistantMessageList
        locale={locale}
        messages={messages}
        isSending={isSending}
        retryableError={retryableError}
        feedbackByResponseId={feedbackByResponseId}
        onRetryError={onRetryError}
        onCancelRequest={onCancelRequest}
        onSubmitFeedback={onSubmitFeedback}
        onNavigate={onMinimize}
      />

      <AssistantMessageComposer
        locale={locale}
        maxMessageLength={configuration.maxMessageLength}
        isSending={isSending}
        disabled={isDisabledChat}
        onSubmitMessage={onSendMessage}
        onCancelRequest={onCancelRequest}
      />
    </div>
  );
}
