import type { Locale, LocalizedText } from '@/types/i18n';

export const SUPPORTED_LOCALES = ['en', 'te'] as const;
export const DEFAULT_LOCALE: Locale = 'en';

export const LOCALE_STORAGE_KEY = 'elite_hospital_locale';
export const LOCALE_COOKIE_NAME = 'elite_hospital_locale';

export interface LocaleDescriptor {
  readonly code: Locale;
  readonly bcp47: 'en-IN' | 'te-IN';
  readonly ogLocale: 'en_IN' | 'te_IN';
  readonly htmlLang: 'en-IN' | 'te-IN';
  readonly nativeLabel: 'English' | 'తెలుగు';
  readonly direction: 'ltr';
}

export const LOCALE_METADATA: Readonly<Record<Locale, LocaleDescriptor>> = {
  en: {
    code: 'en',
    bcp47: 'en-IN',
    ogLocale: 'en_IN',
    htmlLang: 'en-IN',
    nativeLabel: 'English',
    direction: 'ltr',
  },
  te: {
    code: 'te',
    bcp47: 'te-IN',
    ogLocale: 'te_IN',
    htmlLang: 'te-IN',
    nativeLabel: 'తెలుగు',
    direction: 'ltr',
  },
} as const;

export function isSupportedLocale(value: unknown): value is Locale {
  return value === 'en' || value === 'te';
}

/**
 * Normalizes locale variants such as `en-IN`, `en_IN`, `te-IN`, or `te` into `Locale`.
 * Returns `null` when invalid so callers can distinguish explicit invalid values.
 */
export function normalizeLocaleCode(value: string | null | undefined): Locale | null {
  if (!value) {
    return null;
  }
  const normalized = value.trim().toLowerCase().replace('_', '-');
  if (normalized === 'en' || normalized === 'en-in') {
    return 'en';
  }
  if (normalized === 'te' || normalized === 'te-in') {
    return 'te';
  }
  return null;
}

/**
 * Parses an HTTP `Accept-Language` header safely without trusting location headers alone.
 */
export function parseAcceptLanguageHeader(
  header: string | null | undefined,
): Locale | null {
  if (!header) {
    return null;
  }

  const parts = header
    .split(',')
    .map((entry) => {
      const [langPart, ...params] = entry.trim().split(';');
      const qParam = params.find((p) => p.trim().startsWith('q='));
      const qVal = qParam ? Number(qParam.trim().slice(2)) : 1;
      return {
        tag: (langPart ?? '').trim().toLowerCase(),
        q: Number.isFinite(qVal) ? qVal : 0,
      };
    })
    .filter((item) => item.tag.length > 0 && item.q > 0)
    .sort((a, b) => b.q - a.q);

  for (const part of parts) {
    if (part.tag === 'te' || part.tag.startsWith('te-')) {
      return 'te';
    }
    if (part.tag === 'en' || part.tag.startsWith('en-')) {
      return 'en';
    }
  }

  return null;
}

export interface ResolveLocaleInput {
  readonly queryLocale?: string | null;
  readonly cookieLocale?: string | null;
  readonly acceptLanguageHeader?: string | null;
  readonly defaultLocale?: Locale;
}

/**
 * Server- and client-compatible locale resolution precedence:
 * 1. Explicit URL/query override (`?lang=te` / `?locale=te-IN`)
 * 2. Saved non-sensitive user language cookie preference
 * 3. Browser `Accept-Language` header (if supported)
 * 4. Default English (`en-IN`)
 *
 * Never overrides user preference from IP geolocation headers.
 */
export function resolveRequestLocale(input: ResolveLocaleInput = {}): Locale {
  const fromQuery = normalizeLocaleCode(input.queryLocale);
  if (fromQuery) {
    return fromQuery;
  }

  const fromCookie = normalizeLocaleCode(input.cookieLocale);
  if (fromCookie) {
    return fromCookie;
  }

  const fromHeader = parseAcceptLanguageHeader(input.acceptLanguageHeader);
  if (fromHeader) {
    return fromHeader;
  }

  return input.defaultLocale ?? DEFAULT_LOCALE;
}

const PLACEHOLDER_RE = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;

export function extractTemplatePlaceholders(text: string): ReadonlyArray<string> {
  const found = new Set<string>();
  let match: RegExpExecArray | null = null;
  const re = new RegExp(PLACEHOLDER_RE.source, 'g');
  while ((match = re.exec(text)) !== null) {
    if (match[1]) {
      found.add(match[1]);
    }
  }
  return Array.from(found).sort();
}

export interface ResolvedLocalizedString {
  readonly text: string;
  readonly usedFallback: boolean;
  readonly resolvedLocale: Locale;
}

/**
 * Resolves a localized string safely: falls back to English for missing ordinary
 * interface text without ever returning raw translation key identifiers.
 */
export function resolveLocalizedString(
  pair: Partial<LocalizedText> | null | undefined,
  locale: Locale,
  safeNeutralFallback = '',
): ResolvedLocalizedString {
  const requestedText = pair?.[locale]?.trim() ?? '';
  if (requestedText.length > 0) {
    return {
      text: requestedText,
      usedFallback: false,
      resolvedLocale: locale,
    };
  }

  const englishFallback = pair?.en?.trim() ?? '';
  if (englishFallback.length > 0) {
    return {
      text: englishFallback,
      usedFallback: locale !== 'en',
      resolvedLocale: 'en',
    };
  }

  const teluguFallback = pair?.te?.trim() ?? '';
  if (teluguFallback.length > 0) {
    return {
      text: teluguFallback,
      usedFallback: locale !== 'te',
      resolvedLocale: 'te',
    };
  }

  return {
    text: safeNeutralFallback,
    usedFallback: true,
    resolvedLocale: DEFAULT_LOCALE,
  };
}

/**
 * Produces an explicit non-fabricated notice when clinically or legally reviewed
 * Telugu content is not yet published, preserving access to approved English text.
 */
export function formatMissingMedicalOrLegalTranslationNotice(
  availableLocale: Locale,
  requestedLocale: Locale,
): string {
  if (availableLocale === requestedLocale) {
    return '';
  }

  if (requestedLocale === 'te') {
    return 'ఈ వైద్య లేదా చట్టపరమైన సమాచారం యొక్క తెలుగు అనువాదం ఇంకా అధికారిక సమీక్ష దశలో ఉంది. క్రింద ఆమోదించబడిన ఆంగ్ల సమాచారం అందుబాటులో ఉంది.';
  }

  return 'An approved English translation for this document is pending editorial review. Verified Telugu content is shown below.';
}

export interface TranslationCompletenessReport {
  readonly valid: boolean;
  readonly missingTeKeys: ReadonlyArray<string>;
  readonly extraTeKeys: ReadonlyArray<string>;
  readonly emptyValues: ReadonlyArray<string>;
  readonly placeholderMismatches: ReadonlyArray<string>;
  readonly totalCheckedKeys: number;
}

function flattenDictionaryLeaves(
  obj: unknown,
  prefix = '',
  out: Record<string, string> = {},
): Record<string, string> {
  if (typeof obj === 'string') {
    out[prefix] = obj;
    return out;
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return out;
  }
  for (const [key, val] of Object.entries(obj as Record<string, unknown>)) {
    const path = prefix ? `${prefix}.${key}` : key;
    flattenDictionaryLeaves(val, path, out);
  }
  return out;
}

/**
 * Audits two dictionary trees for key parity, empty translations, and
 * `{{placeholder}}` integrity across English and Telugu.
 */
export function validateTranslationDictionaryCompleteness(
  enDict: unknown,
  teDict: unknown,
): TranslationCompletenessReport {
  const enLeaves = flattenDictionaryLeaves(enDict);
  const teLeaves = flattenDictionaryLeaves(teDict);

  const missingTeKeys: string[] = [];
  const extraTeKeys: string[] = [];
  const emptyValues: string[] = [];
  const placeholderMismatches: string[] = [];

  for (const [key, enVal] of Object.entries(enLeaves)) {
    if (!(key in teLeaves)) {
      missingTeKeys.push(key);
      continue;
    }

    const teVal = teLeaves[key] ?? '';
    if (!enVal.trim()) {
      emptyValues.push(`en:${key}`);
    }
    if (!teVal.trim()) {
      emptyValues.push(`te:${key}`);
    }

    const enVars = extractTemplatePlaceholders(enVal).join(',');
    const teVars = extractTemplatePlaceholders(teVal).join(',');
    if (enVars !== teVars) {
      placeholderMismatches.push(`${key} (en=[${enVars}] vs te=[${teVars}])`);
    }
  }

  for (const key of Object.keys(teLeaves)) {
    if (!(key in enLeaves)) {
      extraTeKeys.push(key);
    }
  }

  return {
    valid:
      missingTeKeys.length === 0 &&
      extraTeKeys.length === 0 &&
      emptyValues.length === 0 &&
      placeholderMismatches.length === 0,
    missingTeKeys,
    extraTeKeys,
    emptyValues,
    placeholderMismatches,
    totalCheckedKeys: Object.keys(enLeaves).length,
  };
}
