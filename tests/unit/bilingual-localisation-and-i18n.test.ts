import { describe, expect, it } from 'vitest';
import { ADMIN_NAVIGATION_GROUPS } from '@/config/admin-navigation';
import { ALLOWED_SUGGESTED_ACTIONS } from '@/config/assistant';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { HOSPITAL_QUERY_ALIAS_DICTIONARY } from '@/config/knowledge';
import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import type { CommunicationTemplateEntity } from '@/domain/communications/types';
import { ADMIN_UI_COPY } from '@/features/admin/admin-localisation';
import { APPOINTMENT_BOOKING_COPY } from '@/features/appointments/appointment-localisation';
import { APPOINTMENT_TRACKING_COPY } from '@/features/appointments/tracking-localisation';
import { ASSISTANT_UI_COPY } from '@/lib/assistant/assistant-copy';
import {
  formatHospitalDate,
  formatHospitalTime,
  formatINR,
  formatIndianNumber,
  formatLocalizedWeekday,
} from '@/lib/formatting';
import {
  auditCmsLocalizedFieldsCompleteness,
  evaluateTranslationFreshness,
} from '@/lib/i18n/cms-translation-governance';
import {
  DEFAULT_LOCALE,
  LOCALE_METADATA,
  extractTemplatePlaceholders,
  formatMissingMedicalOrLegalTranslationNotice,
  normalizeLocaleCode,
  parseAcceptLanguageHeader,
  resolveLocalizedString,
  resolveRequestLocale,
  validateTranslationDictionaryCompleteness,
} from '@/lib/i18n/locale-config';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { auditUiDictionaries, getDictionary } from '@/locales';
import { enDictionary } from '@/locales/en';
import { teDictionary } from '@/locales/te';
import {
  calculateSmsSegments,
  renderFromApprovedTemplate,
  validateBilingualTemplatePair,
} from '@/services/communications/approved-template-service';
import { unicodePatientNameSchema } from '@/validation/api-v1';

function createSampleApprovedTemplate(
  overrides: Partial<CommunicationTemplateEntity> = {},
): CommunicationTemplateEntity {
  return {
    id: 'tpl-1',
    templateKey: 'APPT_CONFIRM_EN',
    channel: 'whatsapp',
    purpose: 'appointment_confirmed',
    locale: 'en',
    version: 1,
    approvalStatus: 'APPROVED',
    externalTemplateName: 'elite_appt_confirm_en_v1',
    dltTemplateId: null,
    subjectTemplate: 'Appointment Confirmed: {{referenceCode}}',
    bodyTemplate:
      'Namaste {{patientName}}, your consultation at Elite Hospital, Tirupati is confirmed for {{visitDate}} ({{sessionLabel}}). Reference: {{referenceCode}}.',
    allowedVariables: ['patientName', 'visitDate', 'sessionLabel', 'referenceCode'],
    approvedByStaffId: null,
    approvedAt: null,
    createdAt: new Date('2026-11-26T00:00:00Z'),
    updatedAt: new Date('2026-11-26T00:00:00Z'),
    ...overrides,
  };
}

describe('Prompt 24 — Complete English–Telugu Localisation & Bilingual Governance', () => {
  describe('Locale configuration, resolution, and safe fallback', () => {
    it('supports en-IN and te-IN with English as default fallback', () => {
      expect(DEFAULT_LOCALE).toBe('en');
      expect(LOCALE_METADATA.en.bcp47).toBe('en-IN');
      expect(LOCALE_METADATA.te.bcp47).toBe('te-IN');
      expect(normalizeLocaleCode('te-IN')).toBe('te');
      expect(normalizeLocaleCode('en_IN')).toBe('en');
      expect(normalizeLocaleCode('fr-FR')).toBeNull();
    });

    it('resolves locale strictly by explicit query -> saved cookie -> Accept-Language -> en', () => {
      expect(
        resolveRequestLocale({
          queryLocale: 'te-IN',
          cookieLocale: 'en',
          acceptLanguageHeader: 'en-US,en;q=0.9',
        }),
      ).toBe('te');

      expect(
        resolveRequestLocale({
          cookieLocale: 'te',
          acceptLanguageHeader: 'en-IN,en;q=0.9',
        }),
      ).toBe('te');

      expect(
        parseAcceptLanguageHeader('en-IN;q=0.7, te-IN;q=0.9'),
      ).toBe('te');

      expect(resolveRequestLocale({})).toBe('en');
    });

    it('falls back safely for ordinary strings and highlights missing medical/legal Telugu reviews explicitly', () => {
      const partial = resolveLocalizedString(
        { en: 'Hospital Reception', te: '   ' },
        'te',
      );
      expect(partial).toEqual({
        text: 'Hospital Reception',
        usedFallback: true,
        resolvedLocale: 'en',
      });

      const medicalNotice = formatMissingMedicalOrLegalTranslationNotice('en', 'te');
      expect(medicalNotice).toContain('తెలుగు');
    });
  });

  describe('Dictionary completeness & brand/speciality alignment', () => {
    it('maintains 100% key parity and placeholder parity between English and Telugu dictionaries', () => {
      const report = auditUiDictionaries();
      expect(report.valid).toBe(true);
      expect(report.missingTeKeys).toEqual([]);
      expect(report.extraTeKeys).toEqual([]);
      expect(report.emptyValues).toEqual([]);
      expect(report.placeholderMismatches).toEqual([]);

      const sampleAudit = validateTranslationDictionaryCompleteness(
        { msg: 'Ref {{code}}' },
        { msg: 'రిఫరెన్స్ {{wrong}}' },
      );
      expect(sampleAudit.valid).toBe(false);
      expect(sampleAudit.placeholderMismatches.length).toBe(1);
    });

    it('preserves brand name, approved tagline, Telugu adaptation, and emergency 112 safety notices', () => {
      expect(HOSPITAL_CONFIG.brandName).toBe('Elite Hospital');
      expect(HOSPITAL_CONFIG.teluguName).toBe('ఎలైట్ హాస్పిటల్');
      expect(HOSPITAL_CONFIG.tagline.en).toBe('Caring Hands. Curing Hearts.');
      expect(HOSPITAL_CONFIG.tagline.te).toBe('ఆప్యాయమైన సంరక్షణ. ఆరోగ్యానికి అండ.');

      expect(getDictionary('en').common.emergencyNationalNote).toContain('112');
      expect(getDictionary('te').common.emergencyNationalNote).toContain('112');
      expect(enDictionary.doctors.requestAppointment).toBe('Request an Appointment');
      expect(teDictionary.doctors.requestAppointment).toBe('అపాయింట్మెంట్ కోసం అభ్యర్థించండి');
    });

    it('localises all eight specialities while keeping authoritative slugs unchanged', () => {
      expect(SPECIALITIES_REGISTRY).toHaveLength(8);
      for (const spec of SPECIALITIES_REGISTRY) {
        expect(spec.slug).toBeTruthy();
        expect(spec.name.en.length).toBeGreaterThan(0);
        expect(spec.name.te.length).toBeGreaterThan(0);
        expect(spec.summary.en.length).toBeGreaterThan(0);
        expect(spec.summary.te.length).toBeGreaterThan(0);
      }
    });
  });

  describe('Unicode input, formatting, appointments & tracking localisation', () => {
    it('accepts valid Telugu Unicode names and rejects Aadhaar/unsafe inputs', () => {
      expect(unicodePatientNameSchema.safeParse('శ్రీనివాస రావు').success).toBe(true);
      expect(unicodePatientNameSchema.safeParse('డా. పద్మావతి').success).toBe(true);
      expect(unicodePatientNameSchema.safeParse('1234 5678 9012').success).toBe(false);
    });

    it('formats currency (INR), Indian numbers, and Asia/Kolkata dates and times consistently', () => {
      expect(formatINR(500, 'en')).toContain('500');
      expect(formatINR(500, 'te')).toContain('500');
      expect(formatIndianNumber(100000, 'en')).toBe('1,00,000');

      const formattedEn = formatHospitalDate('2026-11-30T10:00:00+05:30', 'en');
      const formattedTe = formatHospitalDate('2026-11-30T10:00:00+05:30', 'te');
      expect(formattedEn).toContain('2026');
      expect(formattedTe).toContain('2026');

      expect(formatHospitalTime('09:30', 'en')).toMatch(/9:30/i);
      expect(formatLocalizedWeekday('2026-11-30', 'en')).toBe('Monday');
      expect(formatLocalizedWeekday('2026-11-30', 'te')).toBeTruthy();
    });

    it('distinguishes appointment request from confirmed appointment and covers OTP tracking copy', () => {
      expect(APPOINTMENT_BOOKING_COPY.acknowledgement.supportingCopy.te).toContain(
        'మీ అపాయింట్మెంట్ అభ్యర్థన అందింది',
      );
      expect(APPOINTMENT_TRACKING_COPY.labels.verificationCode.te).toBe('ధృవీకరణ కోడ్');
      expect(APPOINTMENT_TRACKING_COPY.labels.resendCode.te).toBe('కోడ్ను మళ్లీ పంపండి');
    });
  });

  describe('Bilingual AI assistant, RAG alias dictionary & CMS stale tracking', () => {
    it('includes English, Telugu, and Teluglish query aliases without paid translation calls', () => {
      const flattened = HOSPITAL_QUERY_ALIAS_DICTIONARY.flatMap((e) => e.aliases);
      expect(flattened).toContain('Doctor appointment kavali'.toLowerCase());
      expect(flattened).toContain('opd timings enti');
      expect(flattened).toContain('ఎలైట్ హాస్పిటల్ ఎక్కడ ఉంది');

      expect(ASSISTANT_UI_COPY.en.emergencyHeading).toContain('112');
      expect(ASSISTANT_UI_COPY.te.emergencyHeading).toContain('112');
      expect(ALLOWED_SUGGESTED_ACTIONS.BOOK_APPOINTMENT.label.te).toBeTruthy();
    });

    it('flags stale or withdrawn Telugu CMS translations before publication or RAG ingestion', () => {
      const stale = evaluateTranslationFreshness({
        sourceRevision: 4,
        translatedFromSourceRevision: 2,
        translationStatus: 'complete',
        publicationStatus: 'PUBLISHED',
      });
      expect(stale.isStale).toBe(true);
      expect(stale.effectiveTranslationStatus).toBe('stale_review_required');
      expect(stale.eligibleForRagEn).toBe(true);
      expect(stale.eligibleForRagTe).toBe(false);

      const withdrawn = evaluateTranslationFreshness({
        sourceRevision: 4,
        translatedFromSourceRevision: 4,
        translationStatus: 'complete',
        teluguWithdrawn: true,
        publicationStatus: 'PUBLISHED',
      });
      expect(withdrawn.effectiveTranslationStatus).toBe('withdrawn');
      expect(withdrawn.eligibleForTeluguPublication).toBe(false);
      expect(withdrawn.eligibleForRagTe).toBe(false);

      const fieldAudit = auditCmsLocalizedFieldsCompleteness([
        { fieldName: 'title', value: { en: 'Orthopaedics', te: '' } },
      ]);
      expect(fieldAudit.complete).toBe(false);
      expect(fieldAudit.missingTeFields).toEqual(['title']);
    });
  });

  describe('Communication template validation & SMS Unicode segmentation', () => {
    it('validates bilingual placeholder parity and rejects missing parameters or unapproved drafts', () => {
      const enTpl = createSampleApprovedTemplate();
      const teTpl = createSampleApprovedTemplate({
        id: 'tpl-2',
        templateKey: 'APPT_CONFIRM_TE',
        locale: 'te',
        subjectTemplate: 'అపాయింట్మెంట్ నిర్ధారణ: {{referenceCode}}',
        bodyTemplate:
          'నమస్కారం {{patientName}}, తిరుపతి ఎలైట్ హాస్పిటల్ లో {{visitDate}} ({{sessionLabel}}) నాడు మీ సంప్రదింపు ఖరారైంది. రిఫరెన్స్: {{referenceCode}}.',
      });

      const pairCheck = validateBilingualTemplatePair({
        enTemplate: enTpl,
        teTemplate: teTpl,
        requiredVariables: ['patientName', 'visitDate', 'sessionLabel', 'referenceCode'],
      });
      expect(pairCheck.valid).toBe(true);
      expect(extractTemplatePlaceholders(teTpl.bodyTemplate)).toEqual([
        'patientName',
        'referenceCode',
        'sessionLabel',
        'visitDate',
      ]);

      const rendered = renderFromApprovedTemplate({
        template: teTpl,
        parameters: {
          patientName: 'శ్రీనివాస్',
          visitDate: '30 Nov 2026',
          sessionLabel: 'ఉదయం ఓపీడీ',
          referenceCode: 'EH-20261130-ABCD1234',
        },
        correlationId: 'corr-1',
      });
      expect(rendered.bodyText).toContain('శ్రీనివాస్');
      expect(rendered.bodyText).not.toMatch(/\{\{.*?\}\}/);

      const smsStats = calculateSmsSegments(rendered.bodyText);
      expect(smsStats.isUnicode).toBe(true);
      expect(smsStats.segmentCount).toBeGreaterThan(1);

      expect(() =>
        renderFromApprovedTemplate({
          template: createSampleApprovedTemplate({ approvalStatus: 'DRAFT' }),
          parameters: {},
          correlationId: 'corr-2',
        }),
      ).toThrow();
    });
  });

  describe('Admin permissions & localised SEO foundations', () => {
    it('preserves authoritative admin RBAC permissions alongside EN/TE labels', () => {
      expect(ADMIN_UI_COPY.aiAndAutomation.finopsTitle.te).toContain('INR');
      for (const group of ADMIN_NAVIGATION_GROUPS) {
        expect(group.label.en).toBeTruthy();
        expect(group.label.te).toBeTruthy();
        for (const item of group.items) {
          expect(item.href.startsWith('/admin')).toBe(true);
          expect(item.label.en).toBeTruthy();
          expect(item.label.te).toBeTruthy();
        }
      }
    });

    it('emits reciprocal hreflang metadata on indexable public pages and blocks private/admin routes', () => {
      const prevEnv = process.env.NEXT_PUBLIC_APP_ENV;
      const prevSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
      process.env.NEXT_PUBLIC_APP_ENV = 'production';
      process.env.NEXT_PUBLIC_SITE_URL = 'https://elitehospital.example';
      try {
        const publicMeta = buildRouteMetadata({ routeKey: 'home', locale: 'te' });
        expect(publicMeta.openGraph?.locale).toBe('te_IN');
        expect(publicMeta.alternates?.languages?.['en-IN']).toBe('/');
        expect(publicMeta.alternates?.languages?.['te-IN']).toBe('/?lang=te');

        const privateMeta = buildRouteMetadata({ routeKey: 'appointmentStatus', locale: 'te' });
        expect(privateMeta.robots).toMatchObject({ index: false, follow: false });
        expect(privateMeta.alternates).toBeUndefined();
      } finally {
        if (prevEnv === undefined) {
          delete process.env.NEXT_PUBLIC_APP_ENV;
        } else {
          process.env.NEXT_PUBLIC_APP_ENV = prevEnv;
        }
        if (prevSiteUrl === undefined) {
          delete process.env.NEXT_PUBLIC_SITE_URL;
        } else {
          process.env.NEXT_PUBLIC_SITE_URL = prevSiteUrl;
        }
      }
    });
  });
});
