'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, CheckCircle2, Info, Loader2, Phone, RefreshCw } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import type { EnquiryCategoryCode } from '@/domain/appointments/types';
import { generateBookingIdempotencyKey } from '@/features/appointments/idempotency';
import { useLanguage } from '@/hooks/use-language';
import {
  ApiClientError,
  fetchBookingConfiguration,
  submitGeneralEnquiry,
  type PublicBookingConfigurationDTO,
} from '@/lib/api/client-contracts';
import { normalizeIndianPhone } from '@/lib/formatting';
import { createEnquiryApiBodySchema } from '@/validation/api-v1';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { FormField, Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';

export const ENQUIRY_CATEGORY_LABELS: Record<
  EnquiryCategoryCode,
  { readonly en: string; readonly te: string }
> = {
  general_hospital_information: {
    en: 'General hospital information',
    te: 'సాధారణ ఆసుపత్రి సమాచారం',
  },
  consultation_information: {
    en: 'Consultation information',
    te: 'వైద్య సంప్రదింపుల సమాచారం',
  },
  admission_information: {
    en: 'Admission information',
    te: 'అడ్మిషన్ సమాచారం',
  },
  insurance_and_billing: {
    en: 'Insurance and billing',
    te: 'ఆరోగ్య బీమా మరియు బిల్లింగ్',
  },
  health_checkup_information: {
    en: 'Health checkup information',
    te: 'ఆరోగ్య పరీక్షల సమాచారం',
  },
  online_consultation_information: {
    en: 'Online consultation information',
    te: 'ఆన్‌లైన్ సంప్రదింపుల సమాచారం',
  },
  recruitment_information: {
    en: 'Careers and recruitment information',
    te: 'ఉద్యోగ అవకాశాల సమాచారం',
  },
  other_non_medical: {
    en: 'Other non-medical enquiries',
    te: 'ఇతర వైద్యేతర విచారణలు',
  },
};

const clientEnquiryFormSchema = createEnquiryApiBodySchema
  .omit({
    privacyPolicyVersionTag: true,
    idempotencyKey: true,
    _hp: true,
    challengeToken: true,
    privacyAcknowledged: true,
    preferredLanguage: true,
  })
  .extend({
    preferredLanguage: z.enum(['en', 'te']),
    privacyAcknowledged: z.boolean().refine((val) => val === true, {
      message: 'Please acknowledge the Privacy Policy notice before submitting.',
    }),
  });

type ClientEnquiryFormValues = z.infer<typeof clientEnquiryFormSchema>;

export interface GeneralEnquiryFormProps {
  readonly defaultCategory?: EnquiryCategoryCode;
  readonly allowedCategories?: ReadonlyArray<EnquiryCategoryCode>;
  readonly initialMessageNote?: string;
}

/**
 * Shared production-wired non-medical enquiry form backed by `POST /api/v1/enquiries`
 * and `GET /api/v1/appointments/configuration`. Enforces fail-closed reception fallback
 * whenever digital enquiries or approved privacy policy versions are unavailable,
 * preserves idempotency keys across uncertain retries, and avoids false delivery claims.
 */
export function GeneralEnquiryForm({
  defaultCategory = 'general_hospital_information',
  allowedCategories,
  initialMessageNote = '',
}: GeneralEnquiryFormProps) {
  const { locale } = useLanguage();
  const isTe = locale === 'te';

  const categoryList: ReadonlyArray<EnquiryCategoryCode> = allowedCategories ?? [
    'general_hospital_information',
    'consultation_information',
    'admission_information',
    'insurance_and_billing',
    'health_checkup_information',
    'online_consultation_information',
    'other_non_medical',
  ];

  const [config, setConfig] = useState<PublicBookingConfigurationDTO | null>(null);
  const [configLoading, setConfigLoading] = useState(true);
  const [honeypot, setHoneypot] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    generateBookingIdempotencyKey(),
  );
  const [submitState, setSubmitState] = useState<
    'idle' | 'submitting' | 'succeeded' | 'uncertain' | 'error'
  >('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    readonly referenceCode: string;
    readonly category: EnquiryCategoryCode;
    readonly acknowledgement: string;
  } | null>(null);

  const inFlightRef = useRef(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ClientEnquiryFormValues>({
    resolver: zodResolver(clientEnquiryFormSchema),
    defaultValues: {
      contactName: '',
      telephone: '',
      email: '',
      category: defaultCategory,
      messageBody: initialMessageNote,
      preferredLanguage: locale,
      privacyAcknowledged: false,
    },
  });

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetchBookingConfiguration({ signal: controller.signal })
      .then((cfg) => {
        if (active) setConfig(cfg);
      })
      .catch(() => {
        if (active && !controller.signal.aborted) {
          setConfig(null);
        }
      })
      .finally(() => {
        if (active) setConfigLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const canSubmitOnline = Boolean(
    config?.generalEnquiriesEnabled && config.requiredPrivacyPolicyVersionTag,
  );

  const handleFormSubmit = async (data: ClientEnquiryFormValues) => {
    if (inFlightRef.current || !canSubmitOnline || !config?.requiredPrivacyPolicyVersionTag) {
      return;
    }

    inFlightRef.current = true;
    setSubmitState('submitting');
    setErrorMessage(null);

    try {
      const normalizedTel = normalizeIndianPhone(data.telephone) ?? data.telephone.trim();
      const trimmedEmail = data.email?.trim() ?? '';
      const trimmedMessage = data.messageBody?.trim() ?? '';

      const res = await submitGeneralEnquiry(
        {
          contactName: data.contactName.trim(),
          telephone: normalizedTel,
          ...(trimmedEmail ? { email: trimmedEmail } : {}),
          category: data.category,
          ...(trimmedMessage ? { messageBody: trimmedMessage } : {}),
          preferredLanguage: locale,
          privacyAcknowledged: true,
          privacyPolicyVersionTag: config.requiredPrivacyPolicyVersionTag,
          ...(honeypot ? { _hp: honeypot } : {}),
        },
        idempotencyKey,
        { timeoutMs: 12_000 },
      );

      setReceipt({
        referenceCode: res.enquiry.referenceCode,
        category: res.enquiry.category,
        acknowledgement: res.acknowledgement,
      });
      setSubmitState('succeeded');
      reset({
        contactName: '',
        telephone: '',
        email: '',
        category: defaultCategory,
        messageBody: '',
        preferredLanguage: locale,
        privacyAcknowledged: false,
      });
      setHoneypot('');
      setIdempotencyKey(generateBookingIdempotencyKey());
    } catch (err) {
      if (
        err instanceof ApiClientError &&
        (err.code === 'REQUEST_TIMEOUT' ||
          err.code === 'NETWORK_ERROR' ||
          err.httpStatus === 0 ||
          err.httpStatus === 502 ||
          err.httpStatus === 504)
      ) {
        setSubmitState('uncertain');
        setErrorMessage(
          isTe
            ? 'నెట్‌వర్క్ అంతరాయం కారణంగా విచారణ స్థితిని నిర్ధారించలేకపోయాము. మళ్లీ సురక్షితంగా పంపండి లేదా 077998 10077 కు కాల్ చేయండి.'
            : 'We could not confirm whether your enquiry reached reception. Please retry safely or call 077998 10077.',
        );
      } else {
        setSubmitState('error');
        setErrorMessage(
          err instanceof ApiClientError
            ? err.message
            : isTe
              ? 'విచారణ పంపడంలో సమస్య ఏర్పడింది. దయచేసి 077998 10077 కు కాల్ చేయండి.'
              : 'Unable to submit enquiry right now. Please try again or call 077998 10077.',
        );
      }
    } finally {
      inFlightRef.current = false;
    }
  };

  if (configLoading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex items-center gap-2.5 rounded-editorial border border-border-hairline bg-ivory-elevated p-5 text-body-sm text-ink-secondary"
      >
        <Loader2 className="h-4 w-4 animate-spin text-emerald-brand" aria-hidden="true" />
        <span>
          {isTe ? 'విచారణ సేవ అందుబాటు తనిఖీ అవుతోంది...' : 'Checking enquiry service status...'}
        </span>
      </div>
    );
  }

  if (submitState === 'succeeded' && receipt) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="space-y-4 rounded-panel border border-emerald-brand/30 bg-sage-brand/45 p-6 text-navy-brand"
      >
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-brand" aria-hidden="true" />
          <div className="space-y-1.5">
            <h3 className="font-heading text-body font-semibold">
              {isTe ? 'మీ సాధారణ విచారణ అందింది' : 'Your general enquiry has been received'}
            </h3>
            <p className="text-body-sm text-ink-secondary">{receipt.acknowledgement}</p>
            <p className="text-caption font-semibold text-navy-brand">
              {isTe ? 'విచారణ రిఫరెన్స్' : 'Enquiry Reference'}: {receipt.referenceCode}
            </p>
            <p className="text-caption text-ink-muted">
              {isTe
                ? 'ఆసుపత్రి సిబ్బంది సమీక్షించిన తర్వాత సంప్రదిస్తారు. అత్యవసర సహాయానికి 112 కు కాల్ చేయండి.'
                : 'Reception staff will review this non-medical enquiry in normal hospital working hours. No digital messages are claimed without provider confirmation.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            size="md"
            onClick={() => {
              setReceipt(null);
              setSubmitState('idle');
            }}
          >
            {isTe ? 'మరొక విచారణ పంపండి' : 'Submit Another Enquiry'}
          </Button>
          <a
            href={HOSPITAL_CONFIG.contact.telHref}
            className="inline-flex min-h-[40px] items-center gap-1.5 text-body-sm font-semibold text-emerald-brand hover:underline"
          >
            <Phone className="h-4 w-4" aria-hidden="true" />
            <span>{HOSPITAL_CONFIG.contact.primaryDisplay}</span>
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {!canSubmitOnline && (
        <div className="flex items-start gap-3 rounded-editorial border border-gold-brand/40 bg-gold-brand/10 p-4 text-body-sm text-navy-brand">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-gold-ink" aria-hidden="true" />
          <div className="space-y-2">
            <p className="font-semibold">
              {isTe
                ? 'ఆన్‌లైన్ విచారణ సమర్పణ ప్రస్తుతం అందుబాటులో లేదు'
                : 'Online enquiry submission unavailable — please call reception'}
            </p>
            <p className="text-caption text-ink-secondary">
              {isTe
                ? `ఆన్‌లైన్ విచారణ ఫారమ్ ఆమోదించబడిన గోప్యతా విధానం మరియు సిస్టమ్ క్రియాశీలత కోసం వేచి ఉంది. తక్షణ సహాయం కోసం ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`
                : `Digital enquiry submission requires active operational configuration and approved privacy notices. For prompt non-medical assistance, call ${HOSPITAL_CONFIG.contact.primaryDisplay}.`}
            </p>
            <a
              href={HOSPITAL_CONFIG.contact.telHref}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial bg-emerald-brand px-4 py-2 text-caption font-semibold text-clinical-white hover:bg-emerald-deep"
            >
              <Phone className="h-3.5 w-3.5 text-gold-brand" aria-hidden="true" />
              <span>
                {isTe ? 'రిసెప్షన్‌కు కాల్ చేయండి' : 'Call Reception'}:{' '}
                {HOSPITAL_CONFIG.contact.primaryDisplay}
              </span>
            </a>
          </div>
        </div>
      )}

      {submitState === 'uncertain' && errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-editorial border border-gold-brand/50 bg-gold-brand/10 p-4 text-body-sm text-navy-brand"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-gold-ink" aria-hidden="true" />
          <div className="space-y-2">
            <p>{errorMessage}</p>
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={handleSubmit(handleFormSubmit)}
              leftIcon={<RefreshCw className="h-4 w-4" />}
            >
              {isTe ? 'మళ్లీ సురక్షితంగా ప్రయత్నించండి' : 'Retry Enquiry Safely'}
            </Button>
          </div>
        </div>
      )}

      {submitState === 'error' && errorMessage && (
        <div
          role="alert"
          className="rounded-editorial border border-emergency-red/35 bg-emergency-soft p-4 text-body-sm font-medium text-emergency-red"
        >
          {errorMessage}
        </div>
      )}

      <form onSubmit={handleSubmit(handleFormSubmit)} noValidate className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            label={isTe ? 'పూర్తి పేరు' : 'Full Name'}
            required
            error={errors.contactName?.message}
          >
            {(fieldProps) => (
              <Input
                {...fieldProps}
                {...register('contactName')}
                hasError={Boolean(errors.contactName)}
                maxLength={120}
                autoComplete="name"
                disabled={!canSubmitOnline || submitState === 'submitting'}
              />
            )}
          </FormField>

          <FormField
            label={isTe ? 'ఫోన్ నంబర్' : 'Telephone Number'}
            required
            hint={isTe ? '10 అంకెల మొబైల్ నంబర్' : '10-digit Indian telephone number'}
            error={errors.telephone?.message}
          >
            {(fieldProps) => (
              <Input
                {...fieldProps}
                {...register('telephone')}
                type="tel"
                inputMode="tel"
                hasError={Boolean(errors.telephone)}
                autoComplete="tel"
                disabled={!canSubmitOnline || submitState === 'submitting'}
              />
            )}
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            label={isTe ? 'ఇమెయిల్ (ఐచ్ఛికం)' : 'Email Address (Optional)'}
            error={errors.email?.message}
          >
            {(fieldProps) => (
              <Input
                {...fieldProps}
                {...register('email')}
                type="email"
                inputMode="email"
                hasError={Boolean(errors.email)}
                autoComplete="email"
                disabled={!canSubmitOnline || submitState === 'submitting'}
              />
            )}
          </FormField>

          <FormField
            label={isTe ? 'విచారణ విభాగం' : 'Enquiry Category'}
            required
            error={errors.category?.message}
          >
            {(fieldProps) => (
              <Select
                {...fieldProps}
                {...register('category')}
                hasError={Boolean(errors.category)}
                disabled={!canSubmitOnline || submitState === 'submitting'}
                options={categoryList.map((cat) => ({
                  value: cat,
                  label: ENQUIRY_CATEGORY_LABELS[cat][locale],
                }))}
              />
            )}
          </FormField>
        </div>

        <FormField
          label={
            isTe
              ? 'చిన్న వైద్యేతర సందేశం (ఐచ్ఛికం)'
              : 'Short Non-Medical Message (Optional)'
          }
          hint={
            isTe
              ? 'వ్యాధి లక్షణాలు, మందులు, బీమా పాలసీ లేదా ఆధార్ సంఖ్యలు రాయవద్దు (గరిష్టంగా 400 అక్షరాలు).'
              : 'Do not enter symptoms, Aadhaar numbers, medical reports, or policy IDs (max 400 chars).'
          }
          error={errors.messageBody?.message}
        >
          {(fieldProps) => (
            <Textarea
              {...fieldProps}
              {...register('messageBody')}
              rows={3}
              maxLength={400}
              hasError={Boolean(errors.messageBody)}
              disabled={!canSubmitOnline || submitState === 'submitting'}
            />
          )}
        </FormField>

        <div className="space-y-1.5">
          <label className="flex min-h-[44px] cursor-pointer items-start gap-3 py-1 text-caption text-ink-secondary">
            <input
              type="checkbox"
              {...register('privacyAcknowledged')}
              disabled={!canSubmitOnline || submitState === 'submitting'}
              className="mt-0.5 h-5 w-5 shrink-0 rounded border-border-hairline text-emerald-brand focus:ring-emerald-brand"
            />
            <span>
              {isTe
                ? 'నేను ఆసుపత్రి గోప్యతా విధానాన్ని గమనించాను మరియు ఈ విచారణ వైద్య అత్యవసరం కోసం కాదని నిర్ధారిస్తున్నాను. '
                : 'I acknowledge the hospital Privacy Policy and confirm this non-medical enquiry contains no symptoms, emergency info, or Aadhaar details. '}
              <Link href="/privacy-policy" className="font-semibold text-emerald-brand underline">
                {isTe ? 'గోప్యతా విధానం' : 'Read Privacy Policy'}
              </Link>
            </span>
          </label>
          {errors.privacyAcknowledged && (
            <p role="alert" className="text-caption font-medium text-emergency-red">
              {errors.privacyAcknowledged.message}
            </p>
          )}
        </div>

        <div className="hidden" aria-hidden="true">
          <label htmlFor="enquiry-website-trap">Website</label>
          <input
            id="enquiry-website-trap"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button
            type="submit"
            variant="primary"
            isLoading={submitState === 'submitting'}
            disabled={!canSubmitOnline || submitState === 'submitting'}
          >
            {submitState === 'submitting'
              ? isTe
                ? 'విచారణ పంపబడుతోంది...'
                : 'Submitting Enquiry...'
              : isTe
                ? 'విచారణ పంపండి'
                : 'Submit Enquiry'}
          </Button>
        </div>
      </form>
    </div>
  );
}
