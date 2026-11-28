import { z } from 'zod';
import {
  containsAadhaarNumber,
  indianPhoneSchema,
  localeSchema,
  sanitizedTextSchema,
} from '@/validation/common';

export const CONTACT_ENQUIRY_CATEGORIES = [
  'general_hospital_information',
  'consultation_information',
  'admission_information',
  'insurance_and_billing',
  'health_checkup_information',
  'other_non_medical',
] as const;

export const contactEnquiryCategorySchema = z.enum(CONTACT_ENQUIRY_CATEGORIES);

const CLINICAL_CONTENT_WARNING_PATTERN =
  /\b(chest pain|difficulty breathing|prescription|symptom|diagnosis|medical report|dosage|x-ray report)\b/i;

const POLICY_ID_WARNING_PATTERN = /\b(policy number|uhid|insurance id)\b/i;

export const contactEnquirySchema = z.object({
  fullName: sanitizedTextSchema(100),
  telephone: indianPhoneSchema,
  email: z.string().trim().email('Enter a valid email address.').max(140).optional().or(z.literal('')),
  category: contactEnquiryCategorySchema,
  message: z
    .string()
    .trim()
    .max(400, 'Please keep your non-medical enquiry under 400 characters.')
    .refine((val) => !containsAadhaarNumber(val), {
      message: 'Please do not include Aadhaar or government ID numbers.',
    })
    .refine((val) => !CLINICAL_CONTENT_WARNING_PATTERN.test(val), {
      message: 'Please do not include medical symptoms or prescriptions in general enquiry messages.',
    })
    .refine((val) => !POLICY_ID_WARNING_PATTERN.test(val), {
      message: 'Please do not include insurance policy or patient ID numbers here.',
    })
    .optional()
    .or(z.literal('')),
  privacyAcknowledged: z.literal(true, {
    errorMap: () => ({
      message: 'Please acknowledge the draft privacy notice before reviewing your enquiry.',
    }),
  }),
  locale: localeSchema.default('en'),
  idempotencyKey: z.string().uuid().optional(),
});

export type ContactEnquiryCategory = z.infer<typeof contactEnquiryCategorySchema>;
export type ContactEnquiryPayload = z.infer<typeof contactEnquirySchema>;

export interface ContactEnquiryServiceStatus {
  backendAvailable: false;
  rateLimitConfigured: true;
  idempotencySupported: true;
  messageEn: string;
  messageTe: string;
}

export const CONTACT_ENQUIRY_RUNTIME_STATUS: ContactEnquiryServiceStatus = {
  backendAvailable: false,
  rateLimitConfigured: true,
  idempotencySupported: true,
  messageEn:
    'Online enquiry submission is not yet active. Please call Elite Hospital reception at 077998 10077 directly so our front desk can assist you.',
  messageTe:
    'ఆన్‌లైన్ విచారణ ఫారమ్ డెలివరీ ఇంకా ప్రారంభించబడలేదు. తక్షణ సహాయం కోసం దయచేసి 077998 10077 లో రిసెప్షన్‌కు కాల్ చేయండి.',
};

export const ALL_ENQUIRY_CATEGORIES = [
  'general_hospital_information',
  'consultation_information',
  'admission_information',
  'insurance_and_billing',
  'health_checkup_information',
  'online_consultation_information',
  'recruitment_information',
  'other_non_medical',
] as const;

export const enquiryPersistenceInputSchema = z.object({
  contactName: sanitizedTextSchema(120),
  telephone: indianPhoneSchema,
  email: z.string().trim().email().max(160).optional().or(z.literal('')),
  category: z.enum(ALL_ENQUIRY_CATEGORIES),
  messageBody: z
    .string()
    .trim()
    .max(400)
    .refine((val) => !containsAadhaarNumber(val), {
      message: 'Please do not include Aadhaar numbers or ID document digits.',
    })
    .optional()
    .or(z.literal('')),
  preferredLanguage: localeSchema.default('en'),
  privacyAcknowledged: z.literal(true, {
    errorMap: () => ({
      message: 'Privacy policy acknowledgement is required.',
    }),
  }),
  privacyPolicyVersionTag: z.string().trim().min(1).max(40),
});

export type EnquiryPersistenceInput = z.infer<typeof enquiryPersistenceInputSchema>;
