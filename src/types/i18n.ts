export type Locale = 'en' | 'te';

export interface LocalizedText {
  en: string;
  te: string;
}

export function pickLocalizedText(text: LocalizedText, locale: Locale): string {
  return text[locale];
}
