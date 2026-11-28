import type {
  HealthArticlePublicDTO,
  HealthArticleRecord,
  HealthArticleTopicCategory,
} from '@/types/public-pages';
import type { LocalizedText } from '@/types/i18n';

/**
 * Approved published health library articles remain empty until formal editorial
 * authorship and qualified clinician review records exist.
 * Draft topics listed below are governance/planning entries and are NOT published articles.
 */
export const HEALTH_ARTICLES_REPOSITORY: ReadonlyArray<HealthArticleRecord> = [];

export const HEALTH_ARTICLE_CATEGORIES: ReadonlyArray<{
  slug: HealthArticleTopicCategory;
  label: LocalizedText;
}> = [
  {
    slug: 'first-visit-preparation',
    label: { en: 'First Visit Preparation', te: 'మొదటి సందర్శన సన్నద్ధత' },
  },
  {
    slug: 'bone-and-joint-care',
    label: { en: 'Bone & Joint Care', te: 'ఎముకలు & కీళ్ల సంరక్షణ' },
  },
  {
    slug: 'womens-health',
    label: { en: "Women's Health", te: 'మహిళా ఆరోగ్యం' },
  },
  {
    slug: 'general-health',
    label: { en: 'General Health', te: 'సాధారణ ఆరోగ్యం' },
  },
  {
    slug: 'rehabilitation',
    label: { en: 'Rehabilitation & Movement', te: 'పునరుద్ధరణ & ఫిజియోథెరపీ' },
  },
  {
    slug: 'hospital-processes',
    label: { en: 'Hospital Processes', te: 'ఆసుపత్రి విధానాలు' },
  },
];

/** Internal editorial topic backlog — NOT published public articles. */
export const DRAFT_HEALTH_LIBRARY_TOPICS: ReadonlyArray<{
  slug: string;
  title: LocalizedText;
  topicCategory: HealthArticleTopicCategory;
  status: 'draft_editorial_topic';
}> = [
  {
    slug: 'preparing-first-orthopaedic-consultation',
    title: {
      en: 'Preparing for your first orthopaedic consultation',
      te: 'మీ మొదటి ఆర్థోపెడిక్ సంప్రదింపుకు ఎలా సిద్ధమవ్వాలి',
    },
    topicCategory: 'bone-and-joint-care',
    status: 'draft_editorial_topic',
  },
  {
    slug: 'questions-before-specialist-appointment',
    title: {
      en: 'Questions to ask before a specialist appointment',
      te: 'వైద్య నిపుణుల సంప్రదింపుకు ముందు అడగవలసిన ప్రశ్నలు',
    },
    topicCategory: 'first-visit-preparation',
    status: 'draft_editorial_topic',
  },
  {
    slug: 'understanding-general-health-consultations',
    title: {
      en: 'Understanding general health consultations',
      te: 'సాధారణ ఆరోగ్య సంప్రదింపులను అర్థం చేసుకోవడం',
    },
    topicCategory: 'general-health',
    status: 'draft_editorial_topic',
  },
  {
    slug: 'preparing-physiotherapy-consultation',
    title: {
      en: 'Preparing for a physiotherapy consultation',
      te: 'ఫిజియోథెరపీ సంప్రదింపుకు సన్నద్ధత',
    },
    topicCategory: 'rehabilitation',
    status: 'draft_editorial_topic',
  },
  {
    slug: 'what-to-carry-hospital-visit',
    title: {
      en: 'What to carry when visiting the hospital',
      te: 'ఆసుపత్రికి వచ్చేటప్పుడు ఏమి తీసుకురావాలి',
    },
    topicCategory: 'first-visit-preparation',
    status: 'draft_editorial_topic',
  },
  {
    slug: 'understanding-hospital-admission-enquiries',
    title: {
      en: 'Understanding hospital admission enquiries',
      te: 'ఆసుపత్రి అడ్మిషన్ విచారణల గురించి అవగాహన',
    },
    topicCategory: 'hospital-processes',
    status: 'draft_editorial_topic',
  },
  {
    slug: 'discussing-health-checkup-needs-doctor',
    title: {
      en: 'Discussing health checkup needs with a doctor',
      te: 'వైద్యునితో ఆరోగ్య పరీక్షల అవసరాలను చర్చించడం',
    },
    topicCategory: 'general-health',
    status: 'draft_editorial_topic',
  },
  {
    slug: 'understanding-consultation-treatment-info',
    title: {
      en: 'Understanding consultation and treatment information',
      te: 'వైద్య సంప్రదింపు మరియు చికిత్స సమాచారం',
    },
    topicCategory: 'hospital-processes',
    status: 'draft_editorial_topic',
  },
];

export function normalizeHealthLibraryQuery(rawQuery: string): string {
  return rawQuery.replace(/[<>]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function searchApprovedHealthArticles(
  articles: ReadonlyArray<HealthArticlePublicDTO>,
  query: string,
  category: HealthArticleTopicCategory | 'all' = 'all',
): ReadonlyArray<HealthArticlePublicDTO> {
  const normalized = normalizeHealthLibraryQuery(query);
  return articles.filter((article) => {
    if (category !== 'all' && article.topicCategory !== category) {
      return false;
    }
    if (!normalized) {
      return true;
    }
    return [
      article.title.en,
      article.title.te,
      article.shortDescription.en,
      article.shortDescription.te,
    ].some((text) => text.toLowerCase().includes(normalized));
  });
}
