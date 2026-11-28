# Validation Requirements (Reserved for Prompts 26–30)

Per the Prompt 01 execution policy, no terminal commands, package installations, builds, tests, migrations, or runtime browser inspections have been run in this phase.

## Checks Scheduled for Prompts 26–30
1. Install dependencies cleanly (`npm install`) and verify exact lockfile compatibility across Next.js 15, React 19, Tailwind CSS, Drizzle ORM, Motion, and Vitest.
2. Run static quality gates:
   - `npm run typecheck` (`tsc --noEmit`)
   - `npm run lint` (`eslint .`)
   - `npm run format:check` (`prettier --check .`)
3. Run unit and safety test suites (`npm run test`):
   - `tests/unit/hospital-config.test.ts`
   - `tests/unit/appointment-validation.test.ts`
   - `tests/unit/chatbot-safety.test.ts`
4. Provision PostgreSQL with `pgvector`, generate and apply Drizzle migrations (`npm run db:generate`, `npm run db:migrate`), and verify the `appointments_active_slot_unique_idx` double-booking constraint.
5. Run production build (`npm run build`), accessibility audits (WCAG 2.2 AA contrast, keyboard navigation, Telugu rendering), and mobile low-bandwidth performance checks.
