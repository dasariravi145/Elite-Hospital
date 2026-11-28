import type { JobVacancyRecord } from '@/types/public-pages';

/**
 * Approved open job vacancies remain strictly empty until Elite Hospital HR/management
 * supplies verified vacancy descriptions, qualifications, and application channels.
 */
export const JOB_VACANCIES_REPOSITORY: ReadonlyArray<JobVacancyRecord> = [];

export const CAREERS_EMPTY_MESSAGE = {
  en: 'Current vacancy information is not available on this website. Please contact the hospital for recruitment-related enquiries.',
  te: 'ప్రస్తుత ఉద్యోగ ఖాళీల వివరాలు ఈ వెబ్‌సైట్‌లో అందుబాటులో లేవు. ఉద్యోగ అవకాశాల విచారణ కోసం దయచేసి ఆసుపత్రిని సంప్రదించండి.',
} as const;
