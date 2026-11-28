# Internal Image Asset Launch Checklist

This internal checklist tracks real photographs and licensed clinical assets required before full launch of **Elite Hospital, Tirupati**. Internal asset statuses must never appear in public patient-facing UI.

## 1. Authentic Elite Hospital Photography (Must Be Genuine Campus Photos)
| Asset ID | Category | Consent Required | Intended Location | Status |
| :--- | :--- | :--- | :--- | :--- |
| `img-hospital-exterior` | Exterior Facade | No | Home hero, About, Contact | Pending |
| `img-hospital-signage` | Campus Signage | No | Contact, About | Pending |
| `img-hospital-entrance` | Main Entrance & Access | No | Emergency, Patient Guide | Pending |
| `img-reception-waiting` | OPD Reception Desk | Staff consent if visible | About, Appointments | Pending |
| `img-waiting-lounge` | Waiting Lounge | No (unoccupied) | Patient Guide, Facilities | Pending |
| `img-patient-rooms` | Inpatient Rooms | No (unoccupied) | Facilities, Patient Guide | Pending |
| `img-icu-facilities` | 10-Bed ICU | Clinical clearance | Facilities, Emergency | Pending |
| `img-medical-equipment` | Clinical Equipment | No | Facilities, Gallery | Pending |
| `img-medical-consultations` | Consultation Suite | Clinician/model consent | Home, Appointments | Pending |
| `img-hospital-team` | Nursing & Care Team | Signed staff consent | About, Home | Pending |
| `img-pharmacy` | On-Campus Pharmacy | No | Facilities, Treatments | Pending |
| `img-radiology-xray` | Diagnostic X-ray | No | Facilities, Orthopaedics | Pending |
| `img-consultant-portrait-template` | Consultant Portraits | Signed doctor consent | Doctors directory | Pending |
| `img-hospital-gallery-slot` | Campus Gallery | Context-dependent | Gallery page | Pending |

## 2. Department, Treatment & Patient Assistance Visuals (Integrated Illustrative WebP Assets)
- `22` unique static `.webp` files (`1,350,516 B` / `~1.29 MB` total) integrated across `23` illustrative registry entries (`37` total audited entries in `HOSPITAL_IMAGE_REGISTRY`, shared identically across English and Telugu locales with explicit illustrative disclosure captions).
- Covers all `8` medical specialities (hero + tailored supporting consultation/rehabilitation visuals), all `8` approved treatment pages, Preventive Health Checkups, Patient Guide, Admission guidance, Homepage treatments/support previews, Appointments intro, and Insurance/Billing guidance.
- Three remaining generic illustrative requests (`billing-documentation-help`, `remote-consultation-enquiry`, `healthcare-team-collaboration`) hit free-tier quota (`HTTP 429 RESOURCE_EXHAUSTED`) and are documented with prepared single-image prompts and `INR 0` spend in [docs/image-manifest.md](./image-manifest.md).

## 3. Pre-Publication Sign-Off Rules
- Never publish photos of another hospital as Elite Hospital.
- Never publish identifiable doctors, staff, or patients without `consentStatus: 'signed_consent'`.
- Convert verified authentic originals to WebP/AVIF variants (`src`, `variants`, `verificationStatus: 'verified'`, `publicationApproved: true`, `lastReviewDate`) before removing any editorial placeholder.
