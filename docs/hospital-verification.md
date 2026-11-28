# Hospital Information Verification Registry

All facts supplied during initial project onboarding are stored in `src/config/hospital.ts`, `src/content/specialities.ts`, and `src/content/treatments.ts` with explicit `verificationStatus: 'provisional'`, `sourceReference`, and `lastVerifiedAt: null`.

## Supplied Provisional Details Requiring Management Sign-Off
| Field | Supplied Value | Current Status |
| :--- | :--- | :--- |
| Hospital Name & Telugu Name | Elite Hospital / ఎలైట్ హాస్పిటల్ | Provisional |
| Address & Plus Code | Plot No. 10-14-576/6, Reddy and Reddy's Colony, Tirupati, AP – 517501 (`JCPC+HM`) | Provisional |
| Primary Phone | `077998 10077` (`+91 7799810077`) | Provisional |
| Emergency Availability | Listed as 24 hours | Provisional |
| Bed Capacity | 100 hospital beds, 10 ICU beds | Provisional |
| OPD Hours | Monday–Saturday: `9:30 AM – 1:30 PM` & `4:00 PM – 7:30 PM` (`Asia/Kolkata`) | Provisional |
| Specialities (8) | Orthopaedics, Gynaecology & Obstetrics, General Medicine, Dermatology, Endocrinology, Physiotherapy, Psychiatry, Rheumatology | Provisional |
| Procedures (8) & Services (2) | Bariatric Surgery, Caesarean Delivery, Hip/Joint/Knee Replacement, Physical Therapy, Plastic Surgery, Skin Grafting; Pharmacy, X-ray | Provisional |
| Google Listing Figures | 4.7/5 rating, 599 reviews (excluded from JSON-LD until verified) | Provisional |

## Prohibited Unverified Claims
Do not publish consultant names, medical qualifications, registration numbers, consultation fees in INR, insurance panels, awards, or clinical outcome percentages until formally verified and entered through the management verification workflow.
