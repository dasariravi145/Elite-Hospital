# Brand Design System — Elite Signature Care

## Brand Colour Tokens (`src/styles/tokens.css`)
| Token | Hex | Purpose |
| :--- | :--- | :--- |
| Signature Emerald | `#103D39` | Primary brand actions, active language pill, key clinical anchors |
| Deep Medical Navy | `#102A32` | Primary headings, body text, editorial footer surface |
| Warm Ivory | `#F7F5EF` | Primary page canvas offering calm, glare-free readability |
| Champagne Gold | `#C49A62` | Restrained rules and decorative highlights (never used as small text on light surfaces) |
| Accessible Bronze Ink | `#7A5928` | High-contrast eyebrow labels on light surfaces (`>= 4.5:1`) |
| Soft Sage | `#E3EFE9` | Gentle tinted panels, clinical icon containers, verified status pills |
| Clinical White | `#FFFFFF` | Elevated editorial surfaces and form controls |
| Emergency Red | `#B42318` | Reserved strictly for 24-hour emergency actions and critical error states |

## Typography (`src/lib/fonts.ts`)
- **Primary Headings**: `Manrope` (`--font-manrope`)
- **Body & UI Controls**: `DM Sans` (`--font-dm-sans`), base `17px` (`1.0625rem`) for elderly readability
- **Editorial Statements**: `Playfair Display` (`--font-playfair`), used sparingly
- **Telugu Script**: `Noto Sans Telugu` (`--font-telugu`) with `1.75` line-height

## Accessibility & Motion Principles
- Minimum interactive target size of `44px × 44px` (`52px` height for large primary actions).
- Visible `:focus-visible` ring across keyboard focus states.
- Motion animations wrap `MotionConfig reducedMotion="user"` and obey `@media (prefers-reduced-motion: reduce)`.
