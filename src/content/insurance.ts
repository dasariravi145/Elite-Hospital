import { HOSPITAL_CONFIG } from '@/config/hospital';
import type { InsuranceProviderRecord } from '@/types/public-pages';
import type { LocalizedText } from '@/types/i18n';

/**
 * Approved insurer and TPA records remain empty until hospital management
 * formally confirms active partnerships, cashless agreements, and public display permissions.
 * Never populate with unverified private insurers, TPAs, or government health schemes.
 */
export const INSURANCE_PROVIDERS_REPOSITORY: ReadonlyArray<InsuranceProviderRecord> = [];

export const INSURANCE_ENQUIRY_TOPICS: ReadonlyArray<{
  id: string;
  title: LocalizedText;
  description: LocalizedText;
}> = [
  {
    id: 'ins-cashless',
    title: {
      en: 'Cashless treatment enquiries',
      te: 'క్యాష్‌లెస్ చికిత్స విచారణలు',
    },
    description: {
      en: `Cashless insurance participation is not published online and must be confirmed in advance. Call ${HOSPITAL_CONFIG.contact.primaryDisplay} to enquire whether your policy network applies prior to planned admission.`,
      te: `క్యాష్‌లెస్ బీమా సౌకర్యం ఆన్‌లైన్‌లో ధృవీకరించబడలేదు. ప్రణాళికాబద్ధమైన అడ్మిషన్‌కు ముందే ${HOSPITAL_CONFIG.contact.primaryDisplay} వద్ద రిసెప్షన్‌ను సంప్రదించి తెలుసుకోండి.`,
    },
  },
  {
    id: 'ins-reimbursement',
    title: {
      en: 'Reimbursement documentation enquiries',
      te: 'రీయింబర్స్‌మెంట్ పత్రాల విచారణ',
    },
    description: {
      en: 'Where a patient submits claims directly for reimbursement after discharge, confirm hospital bills, summary formats, and documentation timelines with the billing desk.',
      te: 'డిశ్చార్జ్ తర్వాత బీమా క్లెయిమ్ చేసుకునేందుకు అవసరమైన బిల్లులు మరియు డిశ్చార్జ్ పత్రాల గురించి బిల్లింగ్ డెస్క్‌ను అడగండి.',
    },
  },
  {
    id: 'ins-admission-billing',
    title: {
      en: 'Admission-related billing & treatment cost enquiries',
      te: 'అడ్మిషన్ మరియు చికిత్స బిల్లింగ్ వివరాలు',
    },
    description: {
      en: 'Treatment and hospital admission estimates depend on clinical evaluation and consultant advice. Speak with hospital reception before travel rather than relying on assumptions.',
      te: 'చికిత్స మరియు అడ్మిషన్ అంచనా ఖర్చులు వైద్యుల పరీక్ష మరియు ఆసుపత్రి నిర్ధారణపై ఆధారపడి ఉంటాయి.',
    },
  },
  {
    id: 'ins-discharge',
    title: {
      en: 'Discharge-related documentation',
      te: 'డిశ్చార్జ్ సంబంధిత పత్రాలు',
    },
    description: {
      en: `Before leaving the hospital following inpatient care, clarify discharge summary, prescription, and final bill steps with reception on ${HOSPITAL_CONFIG.contact.primaryDisplay}.`,
      te: 'డిశ్చార్జ్ సమయంలో అవసరమైన బిల్లులు, డిశ్చార్జ్ సారాంశం మరియు ఫాలో-అప్ సూచనల కోసం రిసెప్షన్ సహాయం తీసుకోండి.',
    },
  },
];
