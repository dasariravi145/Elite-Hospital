-- Elite Hospital, Tirupati — Staff Authentication, RBAC, Sessions, MFA,
-- Invitations, Password Recovery & One-Time Bootstrap Lock (0003)
-- Depends on: 0002_api_verification_sessions_and_change_requests.sql
-- Strictly excludes any default administrator accounts or hardcoded credentials.

CREATE TYPE "staff_account_status" AS ENUM ('INVITED', 'ACTIVE', 'SUSPENDED', 'DISABLED', 'ARCHIVED');
--> statement-breakpoint
CREATE TYPE "staff_assurance_level" AS ENUM ('AAL1', 'AAL2');
--> statement-breakpoint
CREATE TYPE "staff_mfa_method" AS ENUM ('totp');
--> statement-breakpoint
CREATE TYPE "staff_invitation_delivery_channel" AS ENUM ('manual_internal', 'email');
--> statement-breakpoint
CREATE TYPE "staff_token_delivery_state" AS ENUM ('PENDING_MANUAL_HANDOFF', 'DISPATCHED', 'FAILED', 'PROVIDER_UNAVAILABLE');
--> statement-breakpoint
CREATE TYPE "auth_attempt_type" AS ENUM ('password_login', 'totp_verify', 'recovery_code', 'invitation_accept', 'password_reset', 'bootstrap');
--> statement-breakpoint
CREATE TYPE "auth_attempt_outcome" AS ENUM ('success', 'failure', 'locked_out', 'mfa_pending');
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "staff_accounts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "full_name" varchar(120) NOT NULL,
  "normalized_login_identifier" varchar(160) NOT NULL UNIQUE,
  "work_email" varchar(160) NOT NULL UNIQUE,
  "work_phone_e164" varchar(20),
  "account_status" "staff_account_status" DEFAULT 'INVITED' NOT NULL,
  "mfa_required" boolean DEFAULT false NOT NULL,
  "mfa_enrolled" boolean DEFAULT false NOT NULL,
  "linked_consultant_id" uuid REFERENCES "consultants"("id") ON DELETE SET NULL,
  "preferred_locale" "locale" DEFAULT 'en' NOT NULL,
  "last_login_at" timestamp with time zone,
  "password_changed_at" timestamp with time zone,
  "invited_at" timestamp with time zone,
  "activated_at" timestamp with time zone,
  "suspended_at" timestamp with time zone,
  "disabled_at" timestamp with time zone,
  "archived_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "staff_accounts_version_chk" CHECK ("version" >= 1)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "staff_accounts_status_created_idx"
  ON "staff_accounts" ("account_status", "created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "staff_accounts_consultant_idx"
  ON "staff_accounts" ("linked_consultant_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "staff_credentials" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "staff_id" uuid NOT NULL UNIQUE REFERENCES "staff_accounts"("id") ON DELETE CASCADE,
  "password_hash" text NOT NULL,
  "hash_algorithm" varchar(40) NOT NULL,
  "hash_params" jsonb NOT NULL,
  "password_changed_at" timestamp with time zone DEFAULT now() NOT NULL,
  "must_change_on_next_login" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "staff_credentials_version_chk" CHECK ("version" >= 1)
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "roles" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "code" varchar(64) NOT NULL UNIQUE,
  "name_en" varchar(120) NOT NULL,
  "name_te" varchar(160) NOT NULL,
  "description_en" text NOT NULL,
  "description_te" text NOT NULL,
  "is_system_role" boolean DEFAULT true NOT NULL,
  "is_approved_for_use" boolean DEFAULT true NOT NULL,
  "mfa_required" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "roles_version_chk" CHECK ("version" >= 1)
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "permissions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "code" varchar(80) NOT NULL UNIQUE,
  "module_group" varchar(64) NOT NULL,
  "description_en" text NOT NULL,
  "description_te" text NOT NULL,
  "requires_clinical_authority" boolean DEFAULT false NOT NULL,
  "requires_legal_authority" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "role_permissions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "role_id" uuid NOT NULL REFERENCES "roles"("id") ON DELETE CASCADE,
  "permission_id" uuid NOT NULL REFERENCES "permissions"("id") ON DELETE CASCADE,
  "granted_at" timestamp with time zone DEFAULT now() NOT NULL,
  "granted_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "role_permissions_role_perm_unique_idx"
  ON "role_permissions" ("role_id", "permission_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "staff_roles" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "staff_id" uuid NOT NULL REFERENCES "staff_accounts"("id") ON DELETE CASCADE,
  "role_id" uuid NOT NULL REFERENCES "roles"("id") ON DELETE RESTRICT,
  "assigned_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "assigned_at" timestamp with time zone DEFAULT now() NOT NULL,
  "revoked_at" timestamp with time zone
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "staff_roles_active_unique_idx"
  ON "staff_roles" ("staff_id", "role_id")
  WHERE "revoked_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "staff_roles_staff_idx"
  ON "staff_roles" ("staff_id", "revoked_at");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "staff_sessions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "staff_id" uuid NOT NULL REFERENCES "staff_accounts"("id") ON DELETE CASCADE,
  "token_hash" varchar(128) NOT NULL UNIQUE,
  "assurance_level" "staff_assurance_level" DEFAULT 'AAL1' NOT NULL,
  "mfa_verified" boolean DEFAULT false NOT NULL,
  "mfa_verified_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "last_activity_at" timestamp with time zone DEFAULT now() NOT NULL,
  "last_authenticated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "idle_expires_at" timestamp with time zone NOT NULL,
  "absolute_expires_at" timestamp with time zone NOT NULL,
  "revoked_at" timestamp with time zone,
  "revoked_reason" varchar(80),
  "created_by_ip_hash" varchar(128),
  CONSTRAINT "staff_sessions_expiry_chk" CHECK ("absolute_expires_at" > "created_at")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "staff_sessions_staff_active_idx"
  ON "staff_sessions" ("staff_id", "revoked_at", "absolute_expires_at");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "staff_invitations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "staff_id" uuid NOT NULL REFERENCES "staff_accounts"("id") ON DELETE CASCADE,
  "token_hash" varchar(128) NOT NULL UNIQUE,
  "invited_email" varchar(160) NOT NULL,
  "intended_role_code" varchar(64) NOT NULL,
  "invited_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "delivery_channel" "staff_invitation_delivery_channel" DEFAULT 'manual_internal' NOT NULL,
  "delivery_state" "staff_token_delivery_state" DEFAULT 'PENDING_MANUAL_HANDOFF' NOT NULL,
  "expires_at" timestamp with time zone NOT NULL,
  "accepted_at" timestamp with time zone,
  "revoked_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "staff_invitations_expiry_chk" CHECK ("expires_at" > "created_at"),
  CONSTRAINT "staff_invitations_version_chk" CHECK ("version" >= 1)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "staff_invitations_staff_idx"
  ON "staff_invitations" ("staff_id", "accepted_at", "revoked_at");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "password_reset_tokens" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "staff_id" uuid NOT NULL REFERENCES "staff_accounts"("id") ON DELETE CASCADE,
  "token_hash" varchar(128) NOT NULL UNIQUE,
  "delivery_channel" "staff_invitation_delivery_channel" DEFAULT 'manual_internal' NOT NULL,
  "requested_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "expires_at" timestamp with time zone NOT NULL,
  "consumed_at" timestamp with time zone,
  "revoked_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "password_reset_tokens_expiry_chk" CHECK ("expires_at" > "created_at")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "password_reset_tokens_staff_idx"
  ON "password_reset_tokens" ("staff_id", "expires_at");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "staff_mfa_credentials" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "staff_id" uuid NOT NULL UNIQUE REFERENCES "staff_accounts"("id") ON DELETE CASCADE,
  "method" "staff_mfa_method" DEFAULT 'totp' NOT NULL,
  "encrypted_secret_envelope" text NOT NULL,
  "key_version" varchar(40) NOT NULL,
  "is_verified_and_active" boolean DEFAULT false NOT NULL,
  "last_verified_counter" bigint,
  "enrolled_at" timestamp with time zone DEFAULT now() NOT NULL,
  "verified_at" timestamp with time zone,
  "revoked_at" timestamp with time zone,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "staff_mfa_credentials_version_chk" CHECK ("version" >= 1)
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "staff_mfa_recovery_codes" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "staff_id" uuid NOT NULL REFERENCES "staff_accounts"("id") ON DELETE CASCADE,
  "code_hash" varchar(128) NOT NULL,
  "generation_batch_id" uuid NOT NULL,
  "consumed_at" timestamp with time zone,
  "revoked_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "staff_mfa_recovery_codes_hash_unique_idx"
  ON "staff_mfa_recovery_codes" ("staff_id", "code_hash");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "staff_mfa_recovery_codes_active_idx"
  ON "staff_mfa_recovery_codes" ("staff_id", "consumed_at", "revoked_at");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "authentication_attempts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "normalized_identifier_hash" varchar(128) NOT NULL,
  "staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "attempt_type" "auth_attempt_type" NOT NULL,
  "outcome" "auth_attempt_outcome" NOT NULL,
  "failure_reason_code" varchar(64),
  "ip_hash" varchar(128),
  "correlation_id" varchar(80) NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "auth_attempts_identifier_created_idx"
  ON "authentication_attempts" ("normalized_identifier_hash", "created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "auth_attempts_staff_created_idx"
  ON "authentication_attempts" ("staff_id", "created_at");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "system_bootstrap_locks" (
  "bootstrap_key" varchar(64) PRIMARY KEY NOT NULL,
  "completed_by_staff_id" uuid NOT NULL REFERENCES "staff_accounts"("id") ON DELETE RESTRICT,
  "correlation_id" varchar(80) NOT NULL,
  "completed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint

-- Seed proposed system role definitions and granular permission catalog cleanly (zero default staff accounts)
INSERT INTO "roles" ("code", "name_en", "name_te", "description_en", "description_te", "is_system_role", "is_approved_for_use", "mfa_required")
VALUES
  ('SUPER_ADMIN', 'Super Administrator', 'సూపర్ అడ్మినిస్ట్రేటర్', 'Staff access, role assignment, security configuration, audit oversight, and emergency recovery.', 'సిబ్బంది యాక్సెస్, పాత్రల నిర్వహణ, భద్రతా సెట్టింగ్‌లు మరియు ఆడిట్ పర్యవేక్షణ.', true, true, true),
  ('HOSPITAL_ADMIN', 'Hospital Administrator', 'ఆసుపత్రి నిర్వాహకుడు', 'Hospital operational oversight across appointments, consultants, schedules, enquiries, and approved content publication.', 'అపాయింట్మెంట్ పర్యవేక్షణ, వైద్యుల జాబితా, వేళలు, విచారణలు మరియు కంటెంట్ ప్రచురణ.', true, true, true),
  ('RECEPTIONIST', 'Reception Desk Coordinator', 'రిసెప్షన్ కోఆర్డినేటర్', 'Handles daily OPD appointment requests, confirmations, rescheduling, arrivals, and patient enquiries.', 'రోజువారీ ఓపీడీ అపాయింట్మెంట్లు, నిర్ధారణలు మరియు రోగుల విచారణల నిర్వహణ.', true, true, false),
  ('CONSULTANT', 'Medical Consultant', 'వైద్య నిపుణులు', 'Accesses assigned appointments and own approved OPD schedule. Clinical editorial review requires explicit qualification sign-off.', 'కేటాయించబడిన అపాయింట్మెంట్లు మరియు స్వంత ఓపీడీ సమయాలను మాత్రమే చూడగలరు.', true, true, false),
  ('CONTENT_MANAGER', 'Website Content Coordinator', 'వెబ్‌సైట్ కంటెంట్ సమన్వయకర్త', 'Prepares speciality text, health library drafts, FAQs, and media metadata for formal approval.', 'వైద్య విభాగాల వివరాలు, ఆరోగ్య వ్యాసాలు మరియు ఎఫ్ఏక్యూ ముసాయిదాల తయారీ.', true, true, false),
  ('AUDITOR', 'Security & Compliance Auditor', 'భద్రతా మరియు ఆడిట్ అధికారి', 'Read-only access to redacted operational audit logs, security events, role matrix, and reports.', 'ఆడిట్ లాగ్‌లు, భద్రతా కార్యకలాపాలు మరియు నివేదికలను మాత్రమే చూడగలరు.', true, true, true)
ON CONFLICT ("code") DO NOTHING;
--> statement-breakpoint

INSERT INTO "permissions" ("code", "module_group", "description_en", "description_te", "requires_clinical_authority", "requires_legal_authority")
VALUES
  ('staff.read', 'staff_management', 'View approved staff directory entries, account states, and role assignments.', 'ఆమోదించబడిన సిబ్బంది జాబితా చూడండి.', false, false),
  ('staff.invite', 'staff_management', 'Create time-limited invitation tokens for approved hospital staff accounts.', 'సిబ్బంది ఆహ్వానాలు సృష్టించండి.', false, false),
  ('staff.update', 'staff_management', 'Update approved work contact details and linked consultant identifiers on staff records.', 'సిబ్బంది వివరాలను నవీకరించండి.', false, false),
  ('staff.suspend', 'staff_management', 'Suspend, disable, or archive non-final staff accounts and revoke active sessions.', 'సిబ్బంది ఖాతాను నిలిపివేయండి.', false, false),
  ('staff.reactivate', 'staff_management', 'Reactivate a suspended staff account once authorised by management.', 'నిలిపివేసిన ఖాతాను సక్రియం చేయండి.', false, false),
  ('staff.sessions.revoke', 'staff_management', 'Revoke active staff authentication sessions across the administration workspace.', 'సిబ్బంది సెషన్లను రద్దు చేయండి.', false, false),
  ('roles.read', 'role_management', 'Inspect proposed operational roles and granular module permission mappings.', 'పాత్రలు మరియు అనుమతులను చూడండి.', false, false),
  ('roles.assign', 'role_management', 'Assign approved operational roles to staff accounts without exceeding caller authority.', 'సిబ్బందికి పాత్రలను కేటాయించండి.', false, false),
  ('roles.manage', 'role_management', 'Approve custom role configurations once hospital governance policy enables them.', 'పాత్రల నిబంధనలను నిర్వహించండి.', false, false),
  ('appointments.read', 'appointments', 'Read appointment request queues and confirmed OPD appointment summaries.', 'అపాయింట్మెంట్ వివరాలను చూడండి.', false, false),
  ('appointments.read_assigned', 'appointments', 'Read only appointments assigned to the signed-in verified consultant account.', 'కేటాయించిన అపాయింట్మెంట్లను చూడండి.', false, false),
  ('appointments.create', 'appointments', 'Record walk-in or telephone consultation requests at reception desk.', 'రిసెప్షన్ అపాయింట్మెంట్ నమోదు చేయండి.', false, false),
  ('appointments.review', 'appointments', 'Move new appointment requests into reception review.', 'అభ్యర్థనలను సమీక్షించండి.', false, false),
  ('appointments.confirm', 'appointments', 'Confirm consultant schedules and allocate OPD slots transactionally.', 'అపాయింట్మెంట్ నిర్ధారించండి.', false, false),
  ('appointments.reschedule', 'appointments', 'Propose or process hospital reschedule changes with patient confirmation.', 'సమయ మార్పులను నిర్వహించండి.', false, false),
  ('appointments.cancel', 'appointments', 'Approve cancellation requests and release allocated schedule capacity.', 'రద్దు అభ్యర్థనలను ఆమోదించండి.', false, false),
  ('appointments.check_in', 'appointments', 'Record patient arrival at the hospital reception counter.', 'రోగి చెక్-ఇన్ నమోదు చేయండి.', false, false),
  ('appointments.complete', 'appointments', 'Mark completed OPD consultations or record no-show outcomes.', 'సంప్రదింపు స్థితిని ముగించండి.', false, false),
  ('consultants.read', 'consultants_and_schedules', 'Inspect internal consultant records, verification state, and publication readiness.', 'వైద్యుల సమాచారాన్ని చూడండి.', false, false),
  ('consultants.manage', 'consultants_and_schedules', 'Prepare updates to consultant qualifications, consultation types, and fee drafts.', 'వైద్యుల వివరాలను సవరించండి.', false, false),
  ('consultants.publish', 'consultants_and_schedules', 'Approve verified consultant records for public website visibility.', 'వైద్యుల ప్రొఫైల్ ప్రచురించండి.', false, false),
  ('schedules.read', 'consultants_and_schedules', 'Inspect OPD consultation schedules, capacities, and approved exceptions.', 'ఓపీడీ వేళలను చూడండి.', false, false),
  ('schedules.manage', 'consultants_and_schedules', 'Manage approved consultant timetable templates and leave/closure exceptions.', 'ఓపీడీ వేళలను నిర్వహించండి.', false, false),
  ('enquiries.read', 'enquiries', 'View general patient enquiries submitted via contact, admission, or insurance pages.', 'రోగుల విచారణలను చూడండి.', false, false),
  ('enquiries.assign', 'enquiries', 'Assign general enquiries to authorised reception or administrative coordinators.', 'విచారణలను కేటాయించండి.', false, false),
  ('enquiries.respond', 'enquiries', 'Record response status transitions on non-medical hospital enquiries.', 'విచారణలకు స్పందించండి.', false, false),
  ('enquiries.close', 'enquiries', 'Close resolved or spam enquiries with audited status transitions.', 'విచారణలను మూసివేయండి.', false, false),
  ('content.read', 'website_content', 'Inspect draft and approved public website copy, specialities, FAQs, and media entries.', 'వెబ్‌సైట్ కంటెంట్ చూడండి.', false, false),
  ('content.create', 'website_content', 'Create new draft health articles, FAQs, or career announcements.', 'కంటెంట్ ముసాయిదాలు సృష్టించండి.', false, false),
  ('content.update', 'website_content', 'Edit unapproved content drafts and bilingual copy metadata.', 'కంటెంట్ ముసాయిదాలను సవరించండి.', false, false),
  ('content.review', 'website_content', 'Submit drafted educational or informational content for editorial review.', 'కంటెంట్ సమీక్షకు పంపండి.', false, false),
  ('content.publish', 'website_content', 'Publish non-clinical approved website updates after governance checks pass.', 'ఆమోదించిన కంటెంట్ ప్రచురించండి.', false, false),
  ('content.archive', 'website_content', 'Archive outdated notices or inactive public content items safely.', 'పాత కంటెంట్ ఆర్కైవ్ చేయండి.', false, false),
  ('medical_content.review', 'clinical_and_legal_governance', 'Qualified clinical sign-off on patient health library and clinical treatment copy.', 'వైద్య సమాచారానికి అర్హత సమీక్ష.', true, false),
  ('legal_content.review', 'clinical_and_legal_governance', 'Qualified legal counsel review of draft Privacy Policy, Terms, and accessibility notices.', 'న్యాయపరమైన పత్రాల సమీక్ష.', false, true),
  ('legal_content.publish', 'clinical_and_legal_governance', 'Publish formally approved legal policy versions required for patient consent workflows.', 'ఆమోదించిన న్యాయ పత్రాల ప్రచురణ.', false, true),
  ('reports.read', 'operations_and_security', 'View aggregated, de-identified operational volume and appointment status summaries.', 'కార్యాచరణ నివేదికలను చూడండి.', false, false),
  ('audit.read', 'operations_and_security', 'Inspect sanitised security, authentication, and mutation audit trails.', 'ఆడిట్ లాగ్‌లను చూడండి.', false, false),
  ('settings.read', 'operations_and_security', 'Inspect non-secret hospital configuration, OPD timings, and feature availability state.', 'ఆసుపత్రి సెట్టింగ్‌లను చూడండి.', false, false),
  ('settings.manage', 'operations_and_security', 'Update permitted non-secret hospital operational configuration flags and OPD bounds.', 'ఆసుపత్రి సెట్టింగ్‌లను నవీకరించండి.', false, false),
  ('notifications.read', 'operations_and_security', 'Inspect sanitised notification outbox delivery states without raw patient payloads.', 'నోటిఫికేషన్ స్థితిని చూడండి.', false, false),
  ('notifications.manage', 'operations_and_security', 'Configure approved non-secret notification channel preferences and retry governance.', 'నోటిఫికేషన్ ఛానల్స్ నిర్వహించండి.', false, false),
  ('automation.read', 'operations_and_security', 'Inspect n8n automation workflow integration health and webhook status.', 'ఆటోమేషన్ స్థితిని చూడండి.', false, false),
  ('automation.manage', 'operations_and_security', 'Pause or resume permitted automation webhook workflows.', 'ఆటోమేషన్ వర్క్‌ఫ్లోలను నియంత్రించండి.', false, false),
  ('ai_assistant.read', 'operations_and_security', 'Inspect approved assistant knowledge status and anonymised usage metrics.', 'అసిస్టెంట్ స్థితిని చూడండి.', false, false),
  ('ai_assistant.manage', 'operations_and_security', 'Manage approved assistant operational boundaries without accessing patient chats with PII.', 'అసిస్టెంట్ సరిహద్దులను నిర్వహించండి.', false, false)
ON CONFLICT ("code") DO NOTHING;
--> statement-breakpoint

-- Populate proposed default role_permissions mapping cleanly via relational subquery (never includes clinical/legal sign-off by default)
INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT r."id", p."id"
FROM "roles" r
JOIN "permissions" p ON (
  (r."code" = 'SUPER_ADMIN' AND p."code" IN (
    'staff.read','staff.invite','staff.update','staff.suspend','staff.reactivate','staff.sessions.revoke',
    'roles.read','roles.assign','roles.manage',
    'appointments.read','consultants.read','schedules.read','enquiries.read','content.read',
    'reports.read','audit.read','settings.read','settings.manage',
    'notifications.read','notifications.manage','automation.read','automation.manage',
    'ai_assistant.read','ai_assistant.manage'
  ))
  OR (r."code" = 'HOSPITAL_ADMIN' AND p."code" IN (
    'staff.read','roles.read',
    'appointments.read','appointments.review','appointments.confirm','appointments.reschedule','appointments.cancel','appointments.check_in','appointments.complete',
    'consultants.read','consultants.manage','consultants.publish','schedules.read','schedules.manage',
    'enquiries.read','enquiries.assign','enquiries.respond','enquiries.close',
    'content.read','content.create','content.update','content.review','content.publish','content.archive',
    'reports.read','audit.read','settings.read','notifications.read','automation.read','ai_assistant.read'
  ))
  OR (r."code" = 'RECEPTIONIST' AND p."code" IN (
    'appointments.read','appointments.create','appointments.review','appointments.confirm','appointments.reschedule','appointments.cancel','appointments.check_in','appointments.complete',
    'consultants.read','schedules.read','enquiries.read','enquiries.respond','enquiries.close'
  ))
  OR (r."code" = 'CONSULTANT' AND p."code" IN (
    'appointments.read_assigned','consultants.read','schedules.read','schedules.manage'
  ))
  OR (r."code" = 'CONTENT_MANAGER' AND p."code" IN (
    'consultants.read','content.read','content.create','content.update','content.review','ai_assistant.read'
  ))
  OR (r."code" = 'AUDITOR' AND p."code" IN (
    'audit.read','reports.read','roles.read','staff.read','settings.read'
  ))
)
ON CONFLICT ("role_id", "permission_id") DO NOTHING;
