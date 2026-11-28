'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Locale } from '@/types/i18n';

const WELCOME_SESSION_FLAG = 'eh_assistant_welcome_dismissed_v1';

export interface UseAssistantPreferencesOptions {
  readonly siteLocale: Locale;
  readonly isSensitiveRoute: boolean;
  readonly isPanelOpen: boolean;
  readonly welcomeDelayMs?: number;
}

export interface AssistantPreferencesState {
  readonly assistantLocale: Locale;
  readonly setAssistantLocale: (next: Locale) => void;
  readonly showWelcomePrompt: boolean;
  readonly dismissWelcomePrompt: () => void;
}

function readWelcomeDismissedFlag(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.sessionStorage.getItem(WELCOME_SESSION_FLAG) === '1';
  } catch {
    return false;
  }
}

function writeWelcomeDismissedFlag(): void {
  if (typeof window === 'undefined') return;
  try {
    // Strictly stores a single non-sensitive boolean dismissal flag ('1') per session.
    window.sessionStorage.setItem(WELCOME_SESSION_FLAG, '1');
  } catch {
    // Ignore restricted browser storage environments
  }
}

/**
 * Manages non-sensitive assistant UI preferences (bilingual language toggle synced
 * initially with the site language and once-per-session welcome introduction visibility).
 * Never stores conversation text, patient identifiers, or session tokens in storage.
 */
export function useAssistantPreferences({
  siteLocale,
  isSensitiveRoute,
  isPanelOpen,
  welcomeDelayMs = 2600,
}: UseAssistantPreferencesOptions): AssistantPreferencesState {
  const [assistantLocale, setAssistantLocaleState] = useState<Locale>(siteLocale);
  const [hasCustomLocale, setHasCustomLocale] = useState(false);
  const [showWelcomePrompt, setShowWelcomePrompt] = useState(false);

  useEffect(() => {
    if (!hasCustomLocale) {
      setAssistantLocaleState(siteLocale);
    }
  }, [siteLocale, hasCustomLocale]);

  const setAssistantLocale = useCallback((next: Locale) => {
    setHasCustomLocale(true);
    setAssistantLocaleState(next);
  }, []);

  const dismissWelcomePrompt = useCallback(() => {
    setShowWelcomePrompt(false);
    writeWelcomeDismissedFlag();
  }, []);

  useEffect(() => {
    if (isSensitiveRoute || isPanelOpen) {
      setShowWelcomePrompt(false);
      return;
    }
    if (readWelcomeDismissedFlag()) {
      return;
    }

    const timer = window.setTimeout(() => {
      if (!readWelcomeDismissedFlag()) {
        setShowWelcomePrompt(true);
        writeWelcomeDismissedFlag();
      }
    }, Math.max(0, welcomeDelayMs));

    return () => window.clearTimeout(timer);
  }, [isSensitiveRoute, isPanelOpen, welcomeDelayMs]);

  return {
    assistantLocale,
    setAssistantLocale,
    showWelcomePrompt,
    dismissWelcomePrompt,
  };
}
