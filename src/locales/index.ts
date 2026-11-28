import { enDictionary } from '@/locales/en';
import { teDictionary } from '@/locales/te';
import {
  resolveLocalizedString,
  validateTranslationDictionaryCompleteness,
} from '@/lib/i18n/locale-config';
import type { Locale } from '@/types/i18n';

/**
 * Recursively maps literal leaf strings to plain `string` so both English
 * and Telugu dictionaries share a single compatible TypeScript interface.
 */
type DeepString<T> = {
  [K in keyof T]: T[K] extends string ? string : DeepString<T[K]>;
};

export type AppDictionary = DeepString<typeof enDictionary>;

export function getDictionary(locale: Locale): AppDictionary {
  return locale === 'te' ? teDictionary : enDictionary;
}

export function auditUiDictionaries() {
  return validateTranslationDictionaryCompleteness(enDictionary, teDictionary);
}

export { resolveLocalizedString };
