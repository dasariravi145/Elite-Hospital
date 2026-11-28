# Elite Hospital Tirupati — Complete Website Image Inventory, Enhancement & Verification Manifest

**Scope:** Repository-wide public page audit, illustrative clinical image generation, static WebP optimisation, bilingual integration across Specialities, Treatments, Homepage, About, Checkups, Patient Guide, Admission, Appointments & Insurance, and honest authentic campus photography register for **Elite Hospital, Tirupati, Andhra Pradesh, India**.

---

## 1. Executive Summary & Resource Inventory

| Metric | Result | Notes |
| :--- | :---: | :--- |
| **Audited Registry Placements (`HOSPITAL_IMAGE_REGISTRY`)** | **37** | Plus `2` vector brand assets (`public/brand/elite-hospital-mark.svg`, `src/app/icon.svg`) |
| **Existing Vector Brand Assets Reused** | **2** | `public/brand/elite-hospital-mark.svg` (540 B), `src/app/icon.svg` (499 B) |
| **Unique Illustrative WebPs Committed (`public/images/`)** | **22** | `10` (`960x640`) + `12` (`1200x800`) locally optimised static `.webp` files |
| **Total Optimised Image Storage (`public/images/*.webp`)** | **1,350,516 B (~1.29 MB)** | Zero external image CDN, zero R2 runtime dependency, zero paid image service |
| **Illustrative Registry Entries Active in UI** | **23** | Reused seamlessly across English (`/` routes) and Telugu (`?lang=te`) |
| **Missing Authentic Hospital / Doctor Placements** | **14** | `13` `AUTHENTIC_HOSPITAL_PHOTO_REQUIRED` + `1` `VERIFIED_DOCTOR_PHOTO_REQUIRED` kept `src: null` (`missing_asset`) |
| **Quota-Blocked Custom Illustrative Requests** | **3** | Stopped cleanly on `HTTP 429 RESOURCE_EXHAUSTED` with zero credit purchases; prepared prompts below |
| **Deployment Update Status** | **Not deployed** | Pre-deployment release gates in Prompt 28/29 remain blocked (no live Cloudflare Worker deployed yet) |
| **Additional Monetary Expenditure** | **INR 0** | Built & served statically through local `.webp` assets compatible with `wrangler.jsonc` / OpenNext |

> **Zero-Fabrication Guardrails Enforced:** Zero fake Elite Hospital exteriors, signage, interiors, wards, 10-bed ICU rooms, pharmacy counters, X-ray suites, ambulance scenes, consultant portraits, health articles, or insurer logos were generated or published.

---

## 2. Optimised Static Image Inventory (`22` WebP Files — `1,350,516 B`)

### 2A. Existing Brand Assets (`2`)
- `/brand/elite-hospital-mark.svg` — `540 B` (Header, footer, and `ImageFallback` architectural cards)
- `src/app/icon.svg` — `499 B` (App metadata favicon/icon)

### 2B. Committed Illustrative Medical Consultation WebPs (`22` Unique Files)

| File Path (`/images/...`) | Dimensions | Exact Size | Primary Registry ID(s) | Pages & Sections Integrated |
| :--- | :---: | :---: | :--- | :--- |
| `/images/specialities/orthopaedics-consultation.webp` | `960x640` | `50,226 B` | `img-spec-orthopaedics` | `/` care index tab, `/specialities` featured card, `/specialities/orthopaedics` hero, `/treatments/hip-replacement` & `/treatments/knee-replacement` & `/treatments/joint-replacement` supporting section |
| `/images/specialities/gynaecology-consultation.webp` | `960x640` | `44,738 B` | `img-spec-gynaecology` | `/` tab, `/specialities/gynaecology-and-obstetrics` hero, `/treatments/caesarean-delivery` supporting section |
| `/images/specialities/general-medicine-consultation.webp` | `960x640` | `57,522 B` | `img-spec-general-medicine` | `/specialities` directory hero, `/` tab, `/specialities/general-medicine` hero |
| `/images/specialities/dermatology-consultation.webp` | `960x640` | `44,122 B` | `img-spec-dermatology` | `/` tab, `/specialities/dermatology` hero |
| `/images/specialities/endocrinology-consultation.webp` | `960x640` | `63,876 B` | `img-spec-endocrinology` | `/` tab, `/specialities/endocrinology` hero, `/treatments/bariatric-surgery` supporting section |
| `/images/specialities/physiotherapy-rehabilitation.webp` | `960x640` | `44,182 B` | `img-spec-physiotherapy`, `img-treatment-rehabilitation` | `/` tab, `/specialities/physiotherapy` hero, `/treatments/physical-therapy` hero, `/treatments/hip-replacement` supporting |
| `/images/specialities/psychiatry-consultation.webp` | `960x640` | `42,910 B` | `img-spec-psychiatry` | `/` tab, `/specialities/psychiatry` hero |
| `/images/specialities/rheumatology-consultation.webp` | `960x640` | `52,214 B` | `img-spec-rheumatology` | `/` tab, `/specialities/rheumatology` hero |
| `/images/specialities/maternal-antenatal-care.webp` | `1200x800` | `78,604 B` | `img-treatment-maternity` | `/treatments/caesarean-delivery` hero, `/specialities/gynaecology-and-obstetrics` supporting preparation section |
| `/images/specialities/physician-stethoscope-care.webp` | `1200x800` | `77,946 B` | `img-spec-general-medicine-support` | `/about` compassionate care principles section, `/specialities/general-medicine` supporting section |
| `/images/specialities/dermatology-skin-check.webp` | `1200x800` | `68,110 B` | `img-spec-dermatology-support` | `/specialities/dermatology` supporting section, `/treatments/skin-grafting` supporting section |
| `/images/specialities/shoulder-mobility-rehab.webp` | `1200x800` | `57,824 B` | `img-spec-physiotherapy-support` | `/specialities/physiotherapy`, `/treatments/knee-replacement` & `/treatments/physical-therapy` supporting section |
| `/images/treatments/joint-care-consultation.webp` | `960x640` | `63,784 B` | `img-treatment-joint-care` | `/` Treatments preview (`#treatments-directory`), `/treatments` hero, `/treatments/joint-replacement` hero, `/specialities/orthopaedics` & `/specialities/rheumatology` supporting |
| `/images/treatments/surgical-consultation.webp` | `960x640` | `51,708 B` | `img-treatment-metabolic-surgical` | `/treatments/plastic-surgery` hero |
| `/images/treatments/hip-replacement-consultation.webp` | `1200x800` | `89,064 B` | `img-treat-hip-replacement` | `/treatments` featured card, `/treatments/hip-replacement` hero |
| `/images/treatments/knee-replacement-consultation.webp` | `1200x800` | `61,008 B` | `img-treat-knee-replacement` | `/treatments/knee-replacement` hero |
| `/images/treatments/bariatric-consultation.webp` | `1200x800` | `58,904 B` | `img-treat-bariatric-surgery` | `/treatments/bariatric-surgery` hero |
| `/images/treatments/skin-grafting-consultation.webp` | `1200x800` | `74,090 B` | `img-treat-skin-grafting` | `/treatments/skin-grafting` hero |
| `/images/health-checkups/preventive-health-screening.webp` | `1200x800` | `70,106 B` | `img-health-checkup-screening` | `/health-checkups` hero |
| `/images/health-checkups/blood-glucose-monitoring.webp` | `1200x800` | `57,118 B` | `img-health-checkup-glucose` | `/health-checkups` preventive guidance section, `/specialities/endocrinology` supporting section |
| `/images/patient-care/patient-guide-assistance.webp` | `1200x800` | `80,294 B` | `img-patient-guide-assistance` | `/` Patient Support (`#patient-support`), `/patient-guide` hero, `/admission` admission guidance section, `/specialities/psychiatry` & `/treatments/plastic-surgery` supporting |
| `/images/appointments/patient-welcome-consultation.webp` | `1200x800` | `62,166 B` | `img-appointments-welcome` | `/appointments` compact intro panel, `/insurance` hero (generic administrative welcome, zero insurer branding) |

---

## 3. Quota-Blocked Illustrative Requests (HTTP 429 Blocker & Prepared Prompts)

During final batch generation, the free image generation tier returned `HTTP 429 RESOURCE_EXHAUSTED` (quota reset ~5 hours) for 3 optional page-specific visuals. Per zero-budget and no-retry policy, credits were **not** purchased, and individual prompts are saved cleanly below if hospital leadership wishes to generate them after quota reset:

1. **Insurance & Billing Generic Desk (`public/images/patient-care/billing-documentation-help.webp`)** — *Currently `/insurance` reuses `/images/appointments/patient-welcome-consultation.webp`.*
   - **Prompt:** `Generate ONE photorealistic 3:2 landscape editorial photo of an Indian hospital administrative representative in neat formal attire calmly reviewing unlabelled healthcare paperwork across a clean timber desk with an adult Indian couple in a sunlit consultation booth. Soft daylight, balanced warm ivory and subtle sage tones, realistic hands and faces, zero insurance company logos, zero readable PII or numbers, no watermarks.`
2. **Online Consultation Workstation (`public/images/patient-care/remote-consultation-enquiry.webp`)** — *`/online-consultation` remains text-first with honest scope notice (`Live video consultations ... not hosted`).*
   - **Prompt:** `Generate ONE photorealistic 3:2 landscape editorial photo of an Indian female doctor in a white lab coat seated calmly at a clean clinic desk beside a slightly angled unbranded laptop, taking notes thoughtfully in warm daylight. Ivory walls with soft sage accents, crisp natural anatomy and hands, zero legible screen text or app UI, no hospital logos or watermarks.`
3. **Careers Healthcare Team Collaboration (`public/images/careers/healthcare-team-collaboration.webp`)** — *`/careers` remains text-first with honest empty/confirmed vacancy listing rules.*
   - **Prompt:** `Generate ONE photorealistic 3:2 landscape editorial photo of three Indian healthcare professionals — two doctors in white coats and a nurse in plain teal-emerald uniform — collaborating respectfully over neutral unlabelled binders beside a bright clinic window with warm ivory walls. Candid supportive expressions, accurate hands, zero hospital logos, zero readable ID badge text, no watermarks.`

---

## 4. Missing Authentic Campus & Verified Doctor Photography (`14` Slots — `src: null`)

These slots in `src/content/images.ts` remain `sourceKind: 'pending'`, `verificationStatus: 'missing_asset'`, `publicationApproved: false`, rendering calm `ImageFallback` frames without broken images:

- `img-hospital-exterior` (`16:10`), `img-hospital-signage` (`3:2`), `img-hospital-entrance` (`3:2`), `img-reception-waiting` (`3:2`), `img-waiting-lounge` (`3:2`), `img-patient-rooms` (`3:2`), `img-icu-facilities` (`3:2`), `img-medical-equipment` (`3:2`), `img-medical-consultations` (`3:2`), `img-hospital-team` (`3:2`), `img-pharmacy` (`3:2`), `img-radiology-xray` (`3:2`), `img-hospital-gallery-slot` (`4:3`) -> `AUTHENTIC_HOSPITAL_PHOTO_REQUIRED`
- `img-consultant-portrait-template` (`4:5`) -> `VERIFIED_DOCTOR_PHOTO_REQUIRED`

**Excluded / Text-First Routes (No Fabricated Imagery Added):**
- `/appointments/status` (OTP/tracking security boundary kept uncluttered), `/emergency` (no fake ambulance/ED claims), `/health-library` (0 verified articles published; no dummy blog thumbnails created), `/gallery` & `/facilities` & `/doctors` (strict authentic/verified-only gating).

---

## 5. Verification Record (Post-Final Code Edit)

- **TypeScript & Lint:** `npx tsc --noEmit` (`0` errors) and `npm run lint` (`0` errors, `4` pre-existing test `<img>` mock warnings).
- **Vitest Unit Tests:** `57` of `57` non-integration test suites pass (`56` passed during full parallel `npm test` run where `tests/unit/chat-evaluation-suite.test.ts` timed out at `5000ms` under CPU contention and subsequently passed standalone in `1820ms`; `1` PostgreSQL integration test file remains skipped when local DB integration test is inactive).
- **Production Build:** `npm run build` exited `0` (`44/44` static pages built, shared JS `103 kB`).
- **Live Headless Chrome Multi-Viewport Audit (`npx next start -p 3099 -H 127.0.0.1`, port verified closed afterwards):**
  - Inspected `19` route/viewport checks (`/`, `/about`, `/specialities`, `/specialities/general-medicine`, `/specialities/physiotherapy`, `/treatments`, `/treatments/hip-replacement`, `/treatments/knee-replacement`, `/treatments/bariatric-surgery`, `/treatments/skin-grafting`, `/health-checkups`, `/patient-guide`, `/insurance`, `/admission`, `/appointments`, `/gallery` at `1440x900` desktop; `/health-checkups?lang=te` bilingual Telugu; `/patient-guide` at `768x1024` tablet; `/health-checkups` at `390x844` mobile).
  - Observed `brokenCount: 0` (every rendered image loaded with `complete: true` and `naturalWidth > 0`), `failedRequests: []`, `consoleErrors: []`, and `overflow: false` on every desktop (`1440x900`) and mobile (`390x844`) check (`768px` tablet check on `/patient-guide` showed `overflow: true` from existing layout chrome while its `687x457` image frame loaded without clipping).

---

## 6. Inspection & Classification of Supplied 33-Image Package (`Elite_Hospital_33_Images.zip`)

All `33` PNG files extracted from `C:\Users\ADMIN\Downloads\Elite_Hospital_33_Images.zip` (`2,834,676 B`) were decoded for exact pixel dimensions via `sharp` and visually inspected via rendered contact sheets:

| Range / Files | Dimensions (`W×H`) | Visual & Provenance Findings | Mandatory Classification | Website Decision |
| :--- | :---: | :--- | :--- | :--- |
| `01-hospital-exterior.png`, `02-reception.png`, `03-waiting-area.png`, `04-patient-ward.png`, `05-icu.png`, `06-operation-theatre.png`, `08-x-ray-radiology.png`, `09-pharmacy.png` (`8` files) | `288–406 × 210–239` | Synthetic/AI-generated hospital scenes with unverified cross logo / `"Caring Hands... Curing Hearts"` tagline and baked-in dark teal English pill badges (`Hospital Exterior`, `Reception`, `Waiting Area`, `Patient Ward`, `ICU`, `Operation Theatre`, `X-Ray / Radiology`, `Pharmacy`) | `AI_GENERATED_HOSPITAL_CONCEPT` | **Held pending authentic photography.** Never stretched into heroes or presented as authentic Elite Hospital infrastructure; facility/campus slots stay `src: null` (`missing_asset`). |
| `07-laboratory.png` (`316×210`), `10-patient-transport.png` (`330×210`), `28-online-consultation.png` (`229×165`) (`3` files) | `229–330 × 165–210` | Unverified services (`Laboratory`, `"AMBULANCE"` decal + fake logo, `Online Consultation` laptop video call) with baked-in teal English labels | `NOT_APPROVED_FOR_PUBLICATION` | **Rejected / excluded.** Laboratory, ambulance transport, and live video teleconsultations are unverified services at Elite Hospital. |
| `11-dermatology.png` .. `26-arthritis-care.png`, `27-health-checkups.png`, `29-patient-guide.png`, `30-insurance-support.png`, `31-health-library.png`, `32-patient-care.png` (`21` files) | `192–251 × 135–165` | Low-resolution `192–251px` stock/AI thumbnails (`46–85 KB` PNGs); all `21` carry baked English pill overlays, `19/20/24/26` show glowing synthetic bone/brain overlays, and `29/30/31` embed English document/spine text | `ILLUSTRATIVE_MEDICAL_IMAGE` | **Retained superior `960x640` / `1200x800` static `.webp` photography.** Existing `22` WebPs in `public/images/` already provide 4.5×–6× higher resolution without baked English labels breaking `/te` / `?lang=te` bilingual UI. |
| `33-elite-hospital-logo.png` (`212×165`, `43,130 B`) | `212×165` | Low-res opaque cream raster PNG with tilted green cross and serif `"Elite Hospital / Caring Hands... Curing Hearts"` mark | `BRAND_ASSET_PENDING_APPROVAL` | **Held pending management sign-off.** Existing clean vector mark `public/brand/elite-hospital-mark.svg` and clean typography remain active. |

**Key Totals (`33` Supplied Assets):**
- `VERIFIED_AUTHENTIC_PHOTOGRAPH`: `0`
- `ILLUSTRATIVE_MEDICAL_IMAGE` (sub-hero low-res thumbnails `192–251px`, superseded by `22` existing high-res `.webp` files): `21`
- `AI_GENERATED_HOSPITAL_CONCEPT` (low-res `288–406px` synthetic facility/campus scenes, kept out of `public/`): `8`
- `BRAND_ASSET_PENDING_APPROVAL` (`33-elite-hospital-logo.png`): `1`
- `NOT_APPROVED_FOR_PUBLICATION` (`07`, `10`, `28` unverified service depictions): `3`

**Homepage & About Hero Preservation Check:**
- `/` Homepage Signature Hero displays `img-home-hero-consultation` (`/images/specialities/physician-stethoscope-care.webp`, `1200x800` in `16:10` container) with hospital address caption and consultation CTAs — never stretched low-res PNGs or empty campus boxes.
- `/about` Hero displays `img-about-hero-assistance` (`/images/patient-care/patient-guide-assistance.webp`, `1200x800` in `16:10` container) with illustrative caption disclosure.

---

## 7. Self-Hosted Local Typography Fix (`next/font/local`)

- **Root Cause Eliminated:** Replaced external `next/font/google` imports in `src/lib/fonts.ts` (which triggered `Module not found: Can't resolve '@vercel/turbopack-next/internal/font/google/font'` in `next dev --turbopack` on Next `15.5.29` and external `fonts.googleapis.com` build fetches).
- **Bundled Variable WOFF2 Fonts (`src/assets/fonts/`):** `manrope-latin-wght-normal.woff2` (`24,836 B`), `dm-sans-latin-wght-normal.woff2` (`36,932 B`), `dm-sans-latin-wght-italic.woff2` (`39,712 B`), `playfair-display-latin-wght-normal.woff2` (`38,404 B`), `playfair-display-latin-wght-italic.woff2` (`38,804 B`), and `noto-sans-telugu-telugu-wght-normal.woff2` (`123,972 B`) — licensed under SIL OFL-1.1 (`src/assets/fonts/LICENSES.md`), zero extra npm dependencies, zero external network font calls.
