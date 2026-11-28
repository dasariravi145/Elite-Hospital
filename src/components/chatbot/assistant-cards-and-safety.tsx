'use client';

import Image from 'next/image';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Building2,
  Navigation,
  Phone,
  ShieldAlert,
  ThumbsDown,
  ThumbsUp,
  UserRound,
} from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { getImageAssetById, isImageAssetRenderable } from '@/content/images';
import type {
  AssistantConsultantCardDTO,
  AssistantSpecialityCardDTO,
  ConversationCitationDTO,
  ConversationSuggestedActionDTO,
  FeedbackRatingCategory,
} from '@/domain/assistant/types';
import {
  resolveSuggestedActionHref,
  sanitizeAssistantClientHref,
  sanitizeAssistantRenderText,
} from '@/lib/assistant/assistant-action-resolver';
import { ASSISTANT_UI_COPY } from '@/lib/assistant/assistant-copy';
import { cn } from '@/lib/cn';
import type { Locale } from '@/types/i18n';

export function AssistantConsultantCard({
  card,
  locale,
  onNavigate,
}: {
  readonly card: AssistantConsultantCardDTO;
  readonly locale: Locale;
  readonly onNavigate?: () => void;
}) {
  const copy = ASSISTANT_UI_COPY[locale];
  const portraitAsset = card.portraitAssetKey
    ? getImageAssetById(card.portraitAssetKey)
    : undefined;
  const hasPortrait = Boolean(portraitAsset && isImageAssetRenderable(portraitAsset));
  const safeProfileHref = sanitizeAssistantClientHref(card.profileHref) ?? '/doctors';
  const safeBookHref =
    sanitizeAssistantClientHref(card.bookAppointmentHref) ?? '/appointments';
  const displayName = card.approvedTitle
    ? `${card.approvedTitle} ${card.fullName}`
    : card.fullName;

  return (
    <div className="rounded-panel border border-border-hairline bg-ivory-elevated p-3.5 text-navy-brand">
      <div className="flex items-start gap-3">
        <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-editorial border border-border-hairline bg-sage-brand/60 text-emerald-brand">
          {hasPortrait && portraitAsset?.src ? (
            <Image
              src={portraitAsset.src}
              alt={portraitAsset.alt[locale]}
              width={48}
              height={48}
              className="h-full w-full object-cover object-top"
            />
          ) : (
            <UserRound className="h-5 w-5" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-heading text-body-sm font-semibold text-navy-brand">
            {sanitizeAssistantRenderText(displayName)}
          </p>
          {card.designation && (
            <p className={cn('text-caption text-ink-secondary', locale === 'te' && 'font-telugu')}>
              {sanitizeAssistantRenderText(card.designation[locale])}
            </p>
          )}
          {card.primarySpecialityName && (
            <p className={cn('mt-0.5 text-[0.75rem] font-medium text-emerald-brand', locale === 'te' && 'font-telugu')}>
              {sanitizeAssistantRenderText(card.primarySpecialityName[locale])}
            </p>
          )}
          <p className="mt-1 text-[0.75rem] text-ink-muted">
            {sanitizeAssistantRenderText(card.qualifications)}
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <Link
          href={safeProfileHref}
          onClick={onNavigate}
          className="inline-flex min-h-[36px] items-center gap-1 rounded-editorial border border-border-hairline bg-clinical-white px-2.5 py-1 text-caption font-semibold text-navy-brand transition-colors hover:border-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
        >
          <span>{copy.viewProfileLabel}</span>
          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
        </Link>
        {card.appointmentRequestEligible && (
          <Link
            href={safeBookHref}
            onClick={onNavigate}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-editorial bg-emerald-brand px-2.5 py-1 text-caption font-semibold text-clinical-white transition-colors hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
          >
            <span>{copy.requestAppointmentLabel}</span>
          </Link>
        )}
      </div>
    </div>
  );
}

export function AssistantSpecialityCard({
  card,
  locale,
  onNavigate,
}: {
  readonly card: AssistantSpecialityCardDTO;
  readonly locale: Locale;
  readonly onNavigate?: () => void;
}) {
  const copy = ASSISTANT_UI_COPY[locale];
  const safeDetailHref = sanitizeAssistantClientHref(card.detailHref) ?? '/specialities';
  const safeBookHref =
    sanitizeAssistantClientHref(card.bookAppointmentHref) ?? '/appointments';

  return (
    <div className="rounded-panel border border-border-hairline bg-ivory-elevated p-3.5 text-navy-brand">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-editorial bg-sage-brand text-emerald-brand">
          <Building2 className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className={cn('font-heading text-body-sm font-semibold text-navy-brand', locale === 'te' && 'font-telugu')}>
            {sanitizeAssistantRenderText(card.name[locale])}
          </p>
          <p className={cn('mt-0.5 text-caption text-ink-secondary', locale === 'te' && 'font-telugu')}>
            {sanitizeAssistantRenderText(card.summary[locale])}
          </p>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap gap-2">
        <Link
          href={safeDetailHref}
          onClick={onNavigate}
          className="inline-flex min-h-[36px] items-center gap-1 rounded-editorial border border-border-hairline bg-clinical-white px-2.5 py-1 text-caption font-semibold text-navy-brand hover:border-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
        >
          <span>{copy.viewProfileLabel}</span>
          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
        </Link>
        {card.appointmentRequestEligible && (
          <Link
            href={safeBookHref}
            onClick={onNavigate}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-editorial bg-emerald-brand px-2.5 py-1 text-caption font-semibold text-clinical-white hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
          >
            <span>{copy.requestAppointmentLabel}</span>
          </Link>
        )}
      </div>
    </div>
  );
}

export function AssistantSuggestedActions({
  actions,
  locale,
  onNavigate,
}: {
  readonly actions: ReadonlyArray<ConversationSuggestedActionDTO>;
  readonly locale: Locale;
  readonly onNavigate?: () => void;
}) {
  if (actions.length === 0) return null;

  return (
    <div className="mt-2.5 flex flex-wrap gap-1.5">
      {actions.map((action) => {
        const resolved = resolveSuggestedActionHref(action);
        if (resolved.isTel) {
          return (
            <a
              key={action.code}
              href={resolved.href}
              className={cn(
                'inline-flex min-h-[36px] items-center gap-1.5 rounded-editorial px-3 py-1.5 text-caption font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand',
                action.code === 'EMERGENCY_ASSISTANCE'
                  ? 'bg-emergency-red text-clinical-white hover:bg-emergency-red/90'
                  : 'border border-emerald-brand/25 bg-sage-brand text-emerald-brand hover:bg-emerald-brand hover:text-clinical-white',
                locale === 'te' && 'font-telugu',
              )}
            >
              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{action.label[locale]}</span>
            </a>
          );
        }

        if (resolved.isExternal) {
          return (
            <a
              key={action.code}
              href={resolved.href}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                'inline-flex min-h-[36px] items-center gap-1.5 rounded-editorial border border-border-hairline bg-ivory-elevated px-3 py-1.5 text-caption font-semibold text-navy-brand hover:border-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand',
                locale === 'te' && 'font-telugu',
              )}
            >
              <span>{action.label[locale]}</span>
              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            </a>
          );
        }

        return (
          <Link
            key={action.code}
            href={resolved.href}
            onClick={onNavigate}
            className={cn(
              'inline-flex min-h-[36px] items-center gap-1.5 rounded-editorial border border-emerald-brand/25 bg-sage-brand/70 px-3 py-1.5 text-caption font-semibold text-emerald-brand transition-colors hover:bg-emerald-brand hover:text-clinical-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand',
              locale === 'te' && 'font-telugu',
            )}
          >
            <span>{action.label[locale]}</span>
            <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        );
      })}
    </div>
  );
}

export function AssistantSourceReferences({
  citations,
  locale,
  onNavigate,
}: {
  readonly citations: ReadonlyArray<ConversationCitationDTO>;
  readonly locale: Locale;
  readonly onNavigate?: () => void;
}) {
  if (citations.length === 0) return null;
  const copy = ASSISTANT_UI_COPY[locale];

  return (
    <details className="mt-2.5 rounded-editorial border border-border-hairline bg-ivory-brand/80 px-3 py-2 text-caption text-ink-secondary">
      <summary className="flex cursor-pointer items-center gap-1.5 font-semibold text-navy-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand">
        <BookOpen className="h-3.5 w-3.5 text-emerald-brand" aria-hidden="true" />
        <span className={cn(locale === 'te' && 'font-telugu')}>
          {copy.sourcesHeading} ({citations.length})
        </span>
      </summary>
      <ul className="mt-2 space-y-1.5 border-t border-border-hairline pt-2">
        {citations.map((cit) => {
          const safeHref = sanitizeAssistantClientHref(cit.publicUrl) ?? '/';
          return (
            <li key={`${cit.citationId}-${safeHref}`} className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <Link
                  href={safeHref}
                  onClick={onNavigate}
                  className="font-medium text-emerald-brand underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
                >
                  {sanitizeAssistantRenderText(cit.sourceTitle)}
                </Link>
                {cit.sectionTitle && (
                  <span className="block text-[0.72rem] text-ink-muted">
                    {sanitizeAssistantRenderText(cit.sectionTitle)}
                    {cit.verifiedAtIso ? ` · ${cit.verifiedAtIso}` : ''}
                  </span>
                )}
              </div>
              <ArrowUpRight className="mt-0.5 h-3 w-3 shrink-0 text-ink-muted" aria-hidden="true" />
            </li>
          );
        })}
      </ul>
      <p className={cn('mt-2 text-[0.7rem] text-ink-muted', locale === 'te' && 'font-telugu')}>
        {copy.sourcesCaveat}
      </p>
    </details>
  );
}

export function AssistantEmergencyMessage({ locale }: { readonly locale: Locale }) {
  const copy = ASSISTANT_UI_COPY[locale];

  return (
    <div
      role="alert"
      className="mt-2.5 rounded-editorial border border-emergency-red/35 bg-emergency-soft p-3 text-navy-brand"
    >
      <div className="flex items-start gap-2">
        <AlertTriangle
          className="mt-0.5 h-4 w-4 shrink-0 text-emergency-red"
          aria-hidden="true"
        />
        <div className="min-w-0">
          <p className={cn('text-caption font-bold text-emergency-red', locale === 'te' && 'font-telugu')}>
            {copy.emergencyHeading}
          </p>
          <p className={cn('mt-0.5 text-[0.75rem] text-ink-secondary', locale === 'te' && 'font-telugu')}>
            {copy.emergencySubnote}
          </p>
          <div className="mt-2">
            <a
              href="tel:112"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-editorial bg-emergency-red px-3.5 py-1.5 text-caption font-semibold text-clinical-white hover:bg-emergency-red/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emergency-red focus-visible:ring-offset-1"
            >
              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
              <span>112</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AssistantHumanAssistance({
  locale,
  onNavigate,
}: {
  readonly locale: Locale;
  readonly onNavigate?: () => void;
}) {
  const copy = ASSISTANT_UI_COPY[locale];

  return (
    <div className="mt-2.5 rounded-editorial border border-border-hairline bg-ivory-elevated p-3 text-navy-brand">
      <div className="flex items-start gap-2">
        <ShieldAlert
          className="mt-0.5 h-4 w-4 shrink-0 text-gold-ink"
          aria-hidden="true"
        />
        <div className="min-w-0">
          <p className={cn('text-caption font-semibold text-navy-brand', locale === 'te' && 'font-telugu')}>
            {copy.humanAssistanceHeading}
          </p>
          <p className={cn('mt-0.5 text-[0.75rem] text-ink-secondary', locale === 'te' && 'font-telugu')}>
            {copy.humanAssistanceNote}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <a
              href={HOSPITAL_CONFIG.contact.telHref}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-editorial bg-emerald-brand px-3 py-1.5 text-caption font-semibold text-clinical-white hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
            >
              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {copy.callReceptionLabel}: {HOSPITAL_CONFIG.contact.primaryDisplay}
              </span>
            </a>
            <Link
              href="/contact"
              onClick={onNavigate}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-editorial border border-border-hairline bg-clinical-white px-2.5 py-1.5 text-caption font-semibold text-navy-brand hover:border-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
            >
              <span>{copy.contactPageLabel}</span>
            </Link>
            <a
              href={HOSPITAL_CONFIG.address.directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[38px] items-center gap-1 rounded-editorial border border-border-hairline bg-clinical-white px-2.5 py-1.5 text-caption font-semibold text-navy-brand hover:border-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
            >
              <Navigation className="h-3 w-3 text-emerald-brand" aria-hidden="true" />
              <span>{copy.directionsLabel}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AssistantResponseFeedback({
  locale,
  submittedCategory,
  onSelectFeedback,
}: {
  readonly locale: Locale;
  readonly submittedCategory?: FeedbackRatingCategory;
  readonly onSelectFeedback: (category: FeedbackRatingCategory) => void;
}) {
  const copy = ASSISTANT_UI_COPY[locale];

  if (submittedCategory) {
    return (
      <p className={cn('mt-2 text-[0.72rem] font-medium text-emerald-brand', locale === 'te' && 'font-telugu')}>
        {copy.feedbackSubmitted}
      </p>
    );
  }

  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-border-hairline/70 pt-2">
      <span className={cn('mr-1 text-[0.72rem] text-ink-muted', locale === 'te' && 'font-telugu')}>
        {copy.feedbackPrompt}
      </span>
      {copy.feedbackOptions.map((opt) => (
        <button
          key={opt.category}
          type="button"
          onClick={() => onSelectFeedback(opt.category)}
          className={cn(
            'inline-flex min-h-[30px] items-center gap-1 rounded-pill border border-border-hairline bg-ivory-brand px-2.5 py-0.5 text-[0.72rem] font-medium text-ink-secondary transition-colors hover:border-emerald-brand hover:text-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand',
            locale === 'te' && 'font-telugu',
          )}
        >
          {opt.category === 'HELPFUL' && <ThumbsUp className="h-3 w-3" aria-hidden="true" />}
          {opt.category === 'NOT_HELPFUL' && <ThumbsDown className="h-3 w-3" aria-hidden="true" />}
          <span>{opt.label}</span>
        </button>
      ))}
    </div>
  );
}
