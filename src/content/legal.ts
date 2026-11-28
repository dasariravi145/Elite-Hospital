import { HOSPITAL_CONFIG } from '@/config/hospital';
import type { LegalDocumentRecord } from '@/types/public-pages';

export const PRIVACY_POLICY_DOCUMENT: LegalDocumentRecord = {
  id: 'legal-privacy-policy-v1',
  documentType: 'privacy-policy',
  version: 'draft-1.0',
  title: {
    en: 'Privacy Policy (Draft Pending Review)',
    te: 'గోప్యతా విధానం (సమీక్షలో ఉన్న ముసాయిదా)',
  },
  subtitle: {
    en: 'Draft hospital website privacy notice aligned for review under the Digital Personal Data Protection Act, 2023 (India). Formal management and legal review is required before launch.',
    te: 'డిజిటల్ వ్యక్తిగత డేటా రక్షణ చట్టం, 2023 (భారతదేశం) ప్రకారం సమీక్ష కోసం సిద్ధం చేయబడిన ముసాయిదా గోప్యతా విధానం.',
  },
  draftStatus: 'draft',
  legalReviewStatus: 'pending_review',
  hospitalApprovalStatus: 'pending_review',
  effectiveDate: null,
  publishedAt: null,
  updatedAt: '2026-11-25',
  reviewerReference: null,
  sections: [
    {
      id: 'pp-operator',
      heading: { en: '1. Website Operator & Scope', te: '1. వెబ్‌సైట్ నిర్వాహకులు మరియు పరిధి' },
      paragraphs: [
        {
          en: `This draft Privacy Policy applies to public informational webpages operated for ${HOSPITAL_CONFIG.brandName}, ${HOSPITAL_CONFIG.address.formatted.en} It covers browsing behaviour on public information pages and future digital consultation enquiry workflows.`,
          te: `ఈ ముసాయిదా గోప్యతా విధానం ${HOSPITAL_CONFIG.address.formatted.te} వద్ద ఉన్న ఎలైట్ హాస్పిటల్ వెబ్‌సైట్‌కు వర్తిస్తుంది.`,
        },
      ],
    },
    {
      id: 'pp-collection',
      heading: {
        en: '2. Personal Information Minimisation & Current Collection',
        te: '2. వ్యక్తిగత సమాచారం మరియు డేటా తగ్గింపు',
      },
      paragraphs: [
        {
          en: 'In the current public information release, browsing public pages does not require user accounts or submit personal forms. Future appointment or enquiry forms validate minimum contact data (name, Indian telephone number, optional email, preferred consultation department, and session) while intentionally excluding Aadhaar numbers, diagnostic reports, or detailed clinical records.',
          te: 'ప్రస్తుత దశలో వెబ్‌సైట్ సమాచారాన్ని చూడటానికి లాగిన్ లేదా వ్యక్తిగత వివరాలు అవసరం లేదు. భవిష్యత్తులో ఆధార్ సంఖ్యలు లేదా వైద్య నివేదికలు సేకరించబడవు.',
        },
      ],
    },
    {
      id: 'pp-purpose-dpdp',
      heading: {
        en: '3. Lawful Purpose, Consent & Indian Regulatory Context',
        te: '3. డేటా వినియోగ ఉద్దేశ్యం మరియు సమ్మతి',
      },
      paragraphs: [
        {
          en: 'Personal details submitted in future enabled workflows will be processed strictly for stated hospital reception coordination based on explicit prior consent under applicable Indian data protection law, including the Digital Personal Data Protection Act, 2023 (DPDP Act) and applicable rules in force at launch. Formal legal verification is required prior to activating production form storage.',
          te: 'డిజిటల్ వ్యక్తిగత డేటా రక్షణ చట్టం, 2023 ప్రకారం స్పష్టమైన సమ్మతితో మాత్రమే భవిష్యత్ సంప్రదింపు సమాచారం ఉపయోగించబడుతుంది.',
        },
      ],
    },
    {
      id: 'pp-sharing-security',
      heading: {
        en: '4. Authorised Processors, Cookies & Security Safeguards',
        te: '4. సమాచార భద్రత, కుకీలు మరియు సేవా సంస్థలు',
      },
      paragraphs: [
        {
          en: 'Where future enabled appointment or messaging features operate, limited contact information may be routed through authorised cloud infrastructure and approved hospital notification services. No optional analytics or advertising cookies are enabled on public pages in the current release. While reasonable technical safeguards (HTTPS, input validation, audit redaction) are engineered into the platform, no digital system can guarantee absolute security.',
          te: 'ప్రస్తుత వెర్షన్‌లో ఐచ్ఛిక అనలిటిక్స్ లేదా ప్రకటనల కుకీలు అమలులో లేవు. భద్రతా చర్యలు ఉన్నప్పటికీ ఏ డిజిటల్ వ్యవస్థ కూడా సంపూర్ణ భద్రతకు హామీ ఇవ్వలేదు.',
        },
      ],
    },
    {
      id: 'pp-rights-contact',
      heading: {
        en: '5. Data Principal Rights, Children & Contact',
        te: '5. వినియోగదారుల హక్కులు మరియు సంప్రదింపు వివరాలు',
      },
      paragraphs: [
        {
          en: `Under applicable Indian data protection rules, individuals retain rights regarding access, correction, erasure, consent withdrawal, and grievance redressal. Public forms are not intended for autonomous use by children without parent or guardian involvement. For enquiries prior to formal legal publication, call ${HOSPITAL_CONFIG.contact.primaryDisplay}. Formal grievance contact channels remain to be designated by hospital management.`,
          te: `సందేహాలు లేదా సమ్మతి ఉపసంహరణ విచారణల కోసం ${HOSPITAL_CONFIG.contact.primaryDisplay} ద్వారా ఆసుపత్రిని సంప్రదించవచ్చు. అధికారిక గ్రీవెన్స్ అధికారి వివరాలు ఆసుపత్రి యాజమాన్యం ద్వారా త్వరలో ప్రకటించబడతాయి.`,
        },
      ],
    },
  ],
};

export const TERMS_CONDITIONS_DOCUMENT: LegalDocumentRecord = {
  id: 'legal-terms-v1',
  documentType: 'terms-and-conditions',
  version: 'draft-1.0',
  title: {
    en: 'Terms and Conditions (Draft Pending Review)',
    te: 'వినియోగ నిబంధనలు మరియు షరతులు (సమీక్షలో ఉన్న ముసాయిదా)',
  },
  subtitle: {
    en: 'Draft terms of website use requiring hospital management and legal review before production adoption.',
    te: 'ఆసుపత్రి యాజమాన్యం మరియు న్యాయ సమీక్షకు లోబడి ఉన్న ముసాయిదా వెబ్‌సైట్ నిబంధనలు.',
  },
  draftStatus: 'draft',
  legalReviewStatus: 'pending_review',
  hospitalApprovalStatus: 'pending_review',
  effectiveDate: null,
  publishedAt: null,
  updatedAt: '2026-11-25',
  reviewerReference: null,
  sections: [
    {
      id: 'tc-medical-disclaimer',
      heading: {
        en: '1. Informational Purpose & Medical Disclaimer',
        te: '1. సాధారణ సమాచారం మరియు వైద్య గమనిక',
      },
      paragraphs: [
        {
          en: 'All content across the Elite Hospital website—including speciality, procedure, and preventive health descriptions—is provided strictly for general information. It does not establish a doctor-patient relationship, diagnose conditions, or substitute for an in-person evaluation by a qualified doctor.',
          te: 'ఈ వెబ్‌సైట్‌లోని అన్ని వివరాలు సాధారణ అవగాహన కోసం మాత్రమే. ఇవి వైద్యుల ప్రత్యక్ష పరీక్షకు ప్రత్యామ్నాయం కాదు.',
        },
      ],
    },
    {
      id: 'tc-emergency',
      heading: {
        en: '2. Emergency Notice & Information Accuracy Limits',
        te: '2. అత్యవసర గమనిక మరియు సమాచార పరిమితులు',
      },
      paragraphs: [
        {
          en: `Do not rely on website forms for urgent medical emergencies. Call India’s national emergency number 112 immediately in critical emergencies. Hospital bed capacity figures and provisional service listings are subject to change and live verification with reception at ${HOSPITAL_CONFIG.contact.primaryDisplay}.`,
          te: `అత్యవసర పరిస్థితుల్లో వెబ్‌సైట్ ఫారమ్‌లపై ఆధారపడకండి; వెంటనే 112 కు కాల్ చేయండి. ఆసుపత్రి వివరాలను ${HOSPITAL_CONFIG.contact.primaryDisplay} లో నిర్ధారించుకోండి.`,
        },
      ],
    },
    {
      id: 'tc-consultations',
      heading: {
        en: '3. Consultation Enquiries, Acceptable Use & Legal Approval',
        te: '3. సంప్రదింపు షరతులు మరియు వర్తించే చట్టం',
      },
      paragraphs: [
        {
          en: 'Submitting consultation date preferences online does not reserve a confirmed hospital slot or surgical schedule until verified by Elite Hospital reception. Statutory patient rights under applicable laws of India cannot be waived. Users must not misuse automated tools, submit unlawful data, or scrape website content. Applicable governing jurisdiction remains Tirupati, Andhra Pradesh, India, subject to final legal review.',
          te: 'ఆన్‌లైన్‌లో ప్రాధాన్యతను ఎంచుకోవడం ద్వారా అపాయింట్‌మెంట్ నిర్ధారణ కాదు. భారత చట్టాల క్రింద రోగుల చట్టబద్ధమైన హక్కులు ఎల్లప్పుడూ రక్షించబడతాయి.',
        },
      ],
    },
  ],
};

export const ACCESSIBILITY_DOCUMENT: LegalDocumentRecord = {
  id: 'legal-accessibility-v1',
  documentType: 'accessibility',
  version: 'draft-1.0',
  title: {
    en: 'Making hospital information easier to access.',
    te: 'ఆసుపత్రి సమాచారాన్ని అందరికీ సులభంగా అందుబాటులో ఉంచడం.',
  },
  subtitle: {
    en: 'Design approach and reception support commitments aligned toward the WCAG 2.2 AA accessibility target.',
    te: 'WCAG 2.2 AA లక్ష్యానికి అనుగుణంగా రూపొందించబడిన వెబ్‌సైట్ యాక్సెసిబిలిటీ సమాచారం.',
  },
  draftStatus: 'draft',
  legalReviewStatus: 'pending_review',
  hospitalApprovalStatus: 'pending_review',
  effectiveDate: null,
  publishedAt: null,
  updatedAt: '2026-11-25',
  reviewerReference: null,
  sections: [
    {
      id: 'acc-digital-target',
      heading: {
        en: '1. Digital Accessibility Design Objectives (WCAG 2.2 AA Target)',
        te: '1. డిజిటల్ యాక్సెసిబిలిటీ లక్ష్యాలు',
      },
      paragraphs: [
        {
          en: 'This platform is engineered with WCAG 2.2 Level AA as its design target for keyboard navigation, logical heading hierarchy, visible focus rings, minimum touch-target sizing, readable contrast, bilingual English and Telugu labels (using Noto Sans Telugu), and reduced-motion preferences. Formal compliance cannot be claimed until post-build automated and manual assistive-technology testing is completed.',
          te: 'కీబోర్డ్ నావిగేషన్, స్పష్టమైన తెలుగు/ఇంగ్లీష్ ఫాంట్, తగిన రంగుల కాంట్రాస్ట్ మరియు రిడ్యూస్డ్-మోషన్ మద్దతుతో ఈ వెబ్‌సైట్ రూపొందించబడింది.',
        },
      ],
    },
    {
      id: 'acc-physical-enquiries',
      heading: {
        en: '2. Campus Access Support & Feedback',
        te: '2. ఆసుపత్రి ప్రాంగణ సహాయం మరియు సూచనలు',
      },
      paragraphs: [
        {
          en: `For enquiries regarding physical access assistance, mobility support on campus, or alternative appointment assistance, please call Elite Hospital reception directly at ${HOSPITAL_CONFIG.contact.primaryDisplay} prior to arrival so our team can clarify current campus arrangements.`,
          te: `ఆసుపత్రి ప్రాంగణంలో కదలికల సహాయం లేదా ఇతర అవసరాల కోసం ప్రయాణానికి ముందే ${HOSPITAL_CONFIG.contact.primaryDisplay} లో రిసెప్షన్‌ను సంప్రదించండి.`,
        },
      ],
    },
  ],
};
