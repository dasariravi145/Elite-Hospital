'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { ADMIN_UI_COPY } from '@/features/admin/admin-localisation';
import { mapAdminApiError } from '@/features/admin/admin-error-mapper';
import { useLanguage } from '@/hooks/use-language';
import {
  acceptAdminStaffInvitation,
  activateAdminMfa,
  completeAdminPasswordReset,
  enrolAdminMfa,
  loginAdminStaff,
  requestAdminPasswordRecovery,
  verifyAdminMfaRecoveryCode,
  verifyAdminMfaTotp,
} from '@/lib/api/admin-client-contracts';
import { Button } from '@/components/ui/button';
import { FormField, Input } from '@/components/ui/input';

type PortalView =
  | 'login'
  | 'mfa_verify'
  | 'mfa_enrol'
  | 'recovery_codes_display'
  | 'password_recovery'
  | 'reset_password'
  | 'accept_invitation';

export interface StaffLoginPortalProps {
  readonly initialStep?: string;
  readonly initialMode?: string;
  readonly initialReason?: string;
  readonly databaseConfigured: boolean;
}

export function StaffLoginPortal({
  initialStep,
  initialMode,
  initialReason,
  databaseConfigured,
}: StaffLoginPortalProps) {
  const { locale, toggleLocale } = useLanguage();
  const isTe = locale === 'te';
  const router = useRouter();

  const resolveInitialView = (): PortalView => {
    if (initialStep === 'mfa') return 'mfa_verify';
    if (initialMode === 'accept-invitation') return 'accept_invitation';
    if (initialMode === 'reset-password') return 'reset_password';
    if (initialMode === 'recovery') return 'password_recovery';
    return 'login';
  };

  const [view, setView] = useState<PortalView>(resolveInitialView);
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // MFA states
  const [mfaCode, setMfaCode] = useState('');
  const [useRecoveryInput, setUseRecoveryInput] = useState(false);
  const [enrolmentData, setEnrolmentData] = useState<{
    readonly manualEntryKey: string;
    readonly otpauthUri: string;
  } | null>(null);
  const [oneTimeRecoveryCodes, setOneTimeRecoveryCodes] = useState<
    ReadonlyArray<string>
  >([]);
  const [copiedKey, setCopiedKey] = useState(false);

  // Invitation / reset token read strictly from URL fragment `#token=...` (never query strings)
  const [tokenInput, setTokenInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const [busy, setBusy] = useState(false);
  const [errorBanner, setErrorBanner] = useState<{
    readonly title: string;
    readonly message: string;
  } | null>(null);
  const [infoBanner, setInfoBanner] = useState<string | null>(() => {
    if (initialReason === 'expired') return ADMIN_UI_COPY.sessionExpired.message[locale];
    if (initialReason === 'signed_out') {
      return isTe
        ? 'మీ అడ్మిన్ సెషన్ సురక్షితంగా ముగించబడింది.'
        : 'You have securely signed out of the Elite Hospital administrative workspace.';
    }
    return null;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hash = window.location.hash;
    if (hash && hash.includes('token=')) {
      const params = new URLSearchParams(hash.slice(1));
      const extracted = params.get('token');
      if (extracted) {
        setTokenInput(extracted);
        // Immediately scrub sensitive token from browser history/URL bar
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}${window.location.search}`,
        );
      }
    }
  }, []);

  const loadEnrolmentDetails = async () => {
    setErrorBanner(null);
    setBusy(true);
    try {
      const enrol = await enrolAdminMfa();
      setEnrolmentData({
        manualEntryKey: enrol.manualEntryKey,
        otpauthUri: enrol.otpauthUri,
      });
    } catch (err) {
      const mapped = mapAdminApiError(err, locale, { isAuthEndpoint: true });
      setErrorBanner({ title: mapped.title, message: mapped.message });
    } finally {
      setBusy(false);
    }
  };

  const handleLoginSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorBanner(null);
    setInfoBanner(null);
    if (!loginIdentifier.trim() || !password) {
      setErrorBanner({
        title: isTe ? 'వివరాలు అవసరం' : 'Sign-In Details Required',
        message: isTe
          ? 'మీ పని ఇమెయిల్ మరియు పాస్‌వర్డ్ నమోదు చేయండి.'
          : 'Enter your approved staff work email and password.',
      });
      return;
    }

    setBusy(true);
    try {
      const res = await loginAdminStaff({
        loginIdentifier: loginIdentifier.trim(),
        password,
        locale,
      });
      setPassword('');

      if (res.status === 'authenticated') {
        router.replace('/admin');
        return;
      }
      if (res.status === 'mfa_verification_required') {
        setMfaCode('');
        setView('mfa_verify');
        return;
      }
      if (res.status === 'mfa_enrolment_required') {
        setMfaCode('');
        setView('mfa_enrol');
        await loadEnrolmentDetails();
      }
    } catch (err) {
      const mapped = mapAdminApiError(err, locale, { isAuthEndpoint: true });
      setErrorBanner({ title: mapped.title, message: mapped.message });
    } finally {
      setBusy(false);
    }
  };

  const handleMfaVerifySubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorBanner(null);
    setBusy(true);
    try {
      if (useRecoveryInput) {
        await verifyAdminMfaRecoveryCode(mfaCode);
      } else {
        await verifyAdminMfaTotp(mfaCode);
      }
      setMfaCode('');
      router.replace('/admin');
    } catch (err) {
      const mapped = mapAdminApiError(err, locale, { isAuthEndpoint: true });
      setErrorBanner({ title: mapped.title, message: mapped.message });
    } finally {
      setBusy(false);
    }
  };

  const handleActivateEnrolmentSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorBanner(null);
    setBusy(true);
    try {
      const res = await activateAdminMfa(mfaCode);
      setMfaCode('');
      setEnrolmentData(null);
      setOneTimeRecoveryCodes(res.recoveryCodes);
      setView('recovery_codes_display');
    } catch (err) {
      const mapped = mapAdminApiError(err, locale, { isAuthEndpoint: true });
      setErrorBanner({ title: mapped.title, message: mapped.message });
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordRecoverySubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorBanner(null);
    setBusy(true);
    try {
      const res = await requestAdminPasswordRecovery(loginIdentifier);
      setInfoBanner(res.message);
    } catch (err) {
      const mapped = mapAdminApiError(err, locale, { isAuthEndpoint: true });
      setErrorBanner({ title: mapped.title, message: mapped.message });
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptInviteOrReset = async (
    e: FormEvent<HTMLFormElement>,
    mode: 'accept_invitation' | 'reset_password',
  ) => {
    e.preventDefault();
    setErrorBanner(null);
    if (newPassword !== confirmNewPassword) {
      setErrorBanner({
        title: isTe ? 'పాస్‌వర్డ్ సరిపోలలేదు' : 'Passwords Do Not Match',
        message: isTe
          ? 'రెండు పాస్‌వర్డ్ బాక్సులలో ఒకే పాస్‌వర్డ్ నమోదు చేయండి.'
          : 'Confirm that both password fields match exactly.',
      });
      return;
    }

    setBusy(true);
    try {
      if (mode === 'accept_invitation') {
        const res = await acceptAdminStaffInvitation({
          token: tokenInput.trim(),
          password: newPassword,
        });
        setTokenInput('');
        setNewPassword('');
        setConfirmNewPassword('');

        if (res.outcome === 'mfa_enrolment_required') {
          setView('mfa_enrol');
          await loadEnrolmentDetails();
        } else {
          router.replace('/admin');
        }
      } else {
        await completeAdminPasswordReset({
          token: tokenInput.trim(),
          newPassword,
        });
        setTokenInput('');
        setNewPassword('');
        setConfirmNewPassword('');
        setInfoBanner(
          isTe
            ? 'మీ పాస్‌వర్డ్ సురక్షితంగా మార్చబడింది. ఇప్పుడు లాగిన్ అవ్వండి.'
            : 'Your staff password has been updated and prior sessions cleared. Sign in below.',
        );
        setView('login');
      }
    } catch (err) {
      const mapped = mapAdminApiError(err, locale, { isAuthEndpoint: true });
      setErrorBanner({ title: mapped.title, message: mapped.message });
    } finally {
      setBusy(false);
    }
  };

  const copySecretKey = async () => {
    if (!enrolmentData?.manualEntryKey || typeof navigator === 'undefined') return;
    try {
      await navigator.clipboard?.writeText(enrolmentData.manualEntryKey);
      setCopiedKey(true);
      window.setTimeout(() => setCopiedKey(false), 3000);
    } catch {
      // Ignore clipboard failures in restricted browser contexts
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-ivory-brand px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-editorial items-center justify-between">
        <Link
          href="/"
          className="inline-flex min-h-[40px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-3.5 py-1.5 text-caption font-semibold text-navy-brand hover:border-emerald-brand"
        >
          <ArrowLeft className="h-3.5 w-3.5 text-emerald-brand" aria-hidden="true" />
          <span>{ADMIN_UI_COPY.brand.returnPublicSite[locale]}</span>
        </Link>

        <button
          type="button"
          onClick={toggleLocale}
          className="min-h-[44px] rounded-editorial border border-border-hairline bg-clinical-white px-3.5 py-1.5 text-caption font-semibold text-navy-brand hover:border-emerald-brand"
        >
          {locale === 'en' ? 'తెలుగు' : 'English'}
        </button>
      </div>

      <main
        id="main-content"
        className="mx-auto my-8 grid w-full max-w-5xl grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center"
      >
        {/* Architectural Hospital Context Column (Strictly Non-PII, Zero Fictional Staff Photos) */}
        <section className="space-y-6 rounded-panel border border-border-hairline bg-navy-brand p-7 text-clinical-white shadow-elevated sm:p-10 lg:col-span-5">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-gold-brand/40 bg-emerald-brand/70 px-3.5 py-1 text-caption font-semibold text-gold-brand">
            <Shield className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Elite Operations Workspace</span>
          </div>

          <div className="space-y-3">
            <h1 className="font-heading text-title-lg font-semibold leading-tight text-clinical-white">
              {ADMIN_UI_COPY.login.title[locale]}
            </h1>
            <p className="text-body-sm text-ivory-brand/85">
              {ADMIN_UI_COPY.login.subtitle[locale]}
            </p>
          </div>

          <div className="space-y-3 border-t border-clinical-white/15 pt-5 text-caption text-ivory-brand/80">
            <p className="font-semibold text-gold-brand">
              {HOSPITAL_CONFIG.brandName} · Tirupati
            </p>
            <p>{HOSPITAL_CONFIG.address.formatted[locale]}</p>
            <p className="leading-relaxed">
              {ADMIN_UI_COPY.login.authorizedUseNotice[locale]}
            </p>
          </div>
        </section>

        {/* Authentication Interaction Card */}
        <section className="rounded-panel border border-border-hairline bg-clinical-white p-6 shadow-editorial sm:p-9 lg:col-span-7">
          {!databaseConfigured && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-editorial border border-gold-brand/45 bg-ivory-elevated p-4 text-body-sm text-navy-brand"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-gold-ink" aria-hidden="true" />
              <p>
                Staff directory storage is not provisioned in this environment. Administrative login remains disabled until database connectivity and migrations are configured.
              </p>
            </div>
          )}

          {infoBanner && (
            <div
              role="status"
              aria-live="polite"
              className="mb-5 flex items-start gap-2.5 rounded-editorial border border-emerald-brand/25 bg-sage-brand/45 p-4 text-body-sm text-navy-brand"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand" aria-hidden="true" />
              <p>{infoBanner}</p>
            </div>
          )}

          {errorBanner && (
            <div
              role="alert"
              aria-live="assertive"
              className="mb-5 flex items-start gap-2.5 rounded-editorial border border-emergency-red/35 bg-emergency-soft p-4 text-body-sm text-navy-brand"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-emergency-red" aria-hidden="true" />
              <div>
                <p className="font-semibold text-emergency-red">{errorBanner.title}</p>
                <p className="mt-0.5 text-ink-secondary">{errorBanner.message}</p>
              </div>
            </div>
          )}

          {/* VIEW 1: Primary Password Login */}
          {view === 'login' && (
            <form onSubmit={handleLoginSubmit} noValidate className="space-y-5">
              <div className="border-b border-border-hairline pb-4">
                <h2 className="font-heading text-title-md font-semibold text-navy-brand">
                  {isTe ? 'అధీకృత సిబ్బంది ప్రవేశం' : 'Sign In with Staff Credentials'}
                </h2>
                <p className="mt-1 text-caption text-ink-muted">
                  {isTe
                    ? 'కొత్త సిబ్బంది కోసం పబ్లిక్ రిజిస్ట్రేషన్ అందుబాటులో లేదు.'
                    : 'Public self-registration is disabled. New staff join by administrator invitation only.'}
                </p>
              </div>

              <FormField
                id="staff-login-identifier"
                label={ADMIN_UI_COPY.login.identifierLabel[locale]}
                required
              >
                {(props) => (
                  <Input
                    {...props}
                    type="email"
                    autoComplete="username"
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    disabled={!databaseConfigured || busy}
                    placeholder="name@elitehospital.example"
                  />
                )}
              </FormField>

              <FormField
                id="staff-login-password"
                label={ADMIN_UI_COPY.login.passwordLabel[locale]}
                required
              >
                {(props) => (
                  <div className="relative">
                    <Input
                      {...props}
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={!databaseConfigured || busy}
                      className="pr-24"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword
                          ? ADMIN_UI_COPY.login.hidePassword[locale]
                          : ADMIN_UI_COPY.login.showPassword[locale]
                      }
                      className="absolute right-2 top-1/2 inline-flex min-h-[40px] -translate-y-1/2 items-center gap-1 rounded-editorial px-3 py-1.5 text-caption font-semibold text-emerald-brand hover:bg-sage-brand/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
                    >
                      {showPassword ? (
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {showPassword
                          ? ADMIN_UI_COPY.login.hidePassword[locale]
                          : ADMIN_UI_COPY.login.showPassword[locale]}
                      </span>
                    </button>
                  </div>
                )}
              </FormField>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="w-full"
                isLoading={busy}
                disabled={!databaseConfigured || busy}
                leftIcon={<Lock className="h-4 w-4 text-gold-brand" />}
              >
                {ADMIN_UI_COPY.login.signInAction[locale]}
              </Button>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-hairline pt-4 text-caption">
                <button
                  type="button"
                  onClick={() => {
                    setErrorBanner(null);
                    setView('password_recovery');
                  }}
                  className="inline-flex min-h-[44px] items-center rounded-sm px-1 font-semibold text-emerald-brand hover:underline"
                >
                  {ADMIN_UI_COPY.login.recoveryLink[locale]}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setErrorBanner(null);
                    setView('accept_invitation');
                  }}
                  className="inline-flex min-h-[44px] items-center rounded-sm px-1 font-medium text-ink-secondary hover:text-emerald-brand hover:underline"
                >
                  {isTe ? 'ఆహ్వాన టోకెన్ ఉందా?' : 'Accept Staff Invitation'}
                </button>
              </div>
            </form>
          )}

          {/* VIEW 2: Step-Up MFA Verification (TOTP or Single-Use Recovery Code) */}
          {view === 'mfa_verify' && (
            <form onSubmit={handleMfaVerifySubmit} noValidate className="space-y-5">
              <div className="border-b border-border-hairline pb-4">
                <h2 className="font-heading text-title-md font-semibold text-navy-brand">
                  {ADMIN_UI_COPY.login.mfaHeading[locale]}
                </h2>
                <p className="mt-1 text-body-sm text-ink-secondary">
                  {ADMIN_UI_COPY.login.mfaPrompt[locale]}
                </p>
              </div>

              <FormField
                id="staff-mfa-code"
                label={
                  useRecoveryInput
                    ? isTe
                      ? 'సింగిల్-యూజ్ రికవరీ కోడ్'
                      : 'Single-Use Emergency Recovery Code'
                    : isTe
                      ? '6 అంకెల అథెంటికేటర్ కోడ్'
                      : '6-Digit Authenticator Verification Code'
                }
                required
              >
                {(props) => (
                  <Input
                    {...props}
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value)}
                    autoComplete="one-time-code"
                    inputMode={useRecoveryInput ? 'text' : 'numeric'}
                    maxLength={24}
                    placeholder={useRecoveryInput ? 'ABCDE-FGHJK' : '000000'}
                    className="font-mono text-title-sm tracking-widest"
                  />
                )}
              </FormField>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  isLoading={busy}
                  disabled={busy || mfaCode.trim().length < 6}
                  leftIcon={<ShieldCheck className="h-4 w-4 text-gold-brand" />}
                >
                  {isTe ? 'ధృవీకరించి కొనసాగండి' : 'Verify & Enter Workspace'}
                </Button>

                <button
                  type="button"
                  onClick={() => {
                    setUseRecoveryInput((v) => !v);
                    setMfaCode('');
                  }}
                  className="text-caption font-semibold text-emerald-brand hover:underline"
                >
                  {useRecoveryInput
                    ? isTe
                      ? 'అథెంటికేటర్ కోడ్ ఉపయోగించండి'
                      : 'Use 6-digit authenticator code instead'
                    : isTe
                      ? 'రికవరీ కోడ్ ఉపయోగించండి'
                      : 'Use a single-use recovery code'}
                </button>
              </div>
            </form>
          )}

          {/* VIEW 3: Mandatory First-Time MFA Enrolment */}
          {view === 'mfa_enrol' && (
            <form onSubmit={handleActivateEnrolmentSubmit} noValidate className="space-y-5">
              <div className="border-b border-border-hairline pb-4">
                <h2 className="font-heading text-title-md font-semibold text-navy-brand">
                  {ADMIN_UI_COPY.login.mfaEnrolHeading[locale]}
                </h2>
                <p className="mt-1 text-body-sm text-ink-secondary">
                  {ADMIN_UI_COPY.login.mfaEnrolPrompt[locale]}
                </p>
              </div>

              {enrolmentData ? (
                <div className="space-y-3 rounded-editorial border border-border-hairline bg-ivory-elevated p-4">
                  <p className="text-caption font-semibold uppercase tracking-wide text-gold-ink">
                    Manual Authenticator Key (TOTP SHA-1 · 30s)
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <code className="break-all rounded bg-clinical-white px-3 py-1.5 font-mono text-body-sm font-semibold text-navy-brand">
                      {enrolmentData.manualEntryKey}
                    </code>
                    <Button
                      type="button"
                      variant="outline"
                      size="md"
                      onClick={() => {
                        void copySecretKey();
                      }}
                      leftIcon={
                        copiedKey ? (
                          <Check className="h-4 w-4 text-emerald-brand" />
                        ) : (
                          <ClipboardCopy className="h-4 w-4 text-emerald-brand" />
                        )
                      }
                    >
                      {copiedKey ? 'Copied' : 'Copy Secret'}
                    </Button>
                  </div>
                  <p className="text-caption text-ink-muted">
                    Add this account manually inside your authenticator app. This setup key is shown once and will not be displayed again after activation.
                  </p>
                </div>
              ) : (
                <p className="text-body-sm text-ink-muted">
                  Preparing encrypted MFA enrolment…
                </p>
              )}

              <FormField
                id="mfa-activate-code"
                label={isTe ? 'నిర్ధారణ 6-అంకెల కోడ్' : 'Confirm 6-Digit Code from Authenticator'}
                required
              >
                {(props) => (
                  <Input
                    {...props}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={8}
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value)}
                    placeholder="000000"
                    className="font-mono text-title-sm tracking-widest"
                  />
                )}
              </FormField>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                isLoading={busy}
                disabled={busy || mfaCode.trim().length < 6}
              >
                {isTe ? 'MFA సక్రియం చేయండి' : 'Activate MFA & Generate Recovery Codes'}
              </Button>
            </form>
          )}

          {/* VIEW 4: One-Time Recovery Code Display */}
          {view === 'recovery_codes_display' && (
            <div className="space-y-5">
              <div className="border-b border-border-hairline pb-4">
                <h2 className="font-heading text-title-md font-semibold text-navy-brand">
                  Save Your Single-Use Recovery Codes
                </h2>
                <p className="mt-1 text-body-sm text-ink-secondary">
                  Store these codes in an authorised hospital password vault. Each code works once and cannot be retrieved again after you leave this screen.
                </p>
              </div>

              <ul className="grid grid-cols-2 gap-2.5 rounded-editorial border border-border-hairline bg-ivory-elevated p-4 font-mono text-body-sm font-semibold text-navy-brand sm:grid-cols-2">
                {oneTimeRecoveryCodes.map((code) => (
                  <li
                    key={code}
                    className="rounded border border-border-hairline bg-clinical-white px-3 py-2 text-center"
                  >
                    {code}
                  </li>
                ))}
              </ul>

              <Button
                variant="primary"
                size="lg"
                className="w-full"
                onClick={() => {
                  setOneTimeRecoveryCodes([]);
                  router.replace('/admin');
                }}
              >
                I Have Stored Recovery Codes Safely — Enter Workspace
              </Button>
            </div>
          )}

          {/* VIEW 5: Password Recovery Assistance */}
          {view === 'password_recovery' && (
            <form onSubmit={handlePasswordRecoverySubmit} noValidate className="space-y-5">
              <div className="border-b border-border-hairline pb-4">
                <h2 className="font-heading text-title-md font-semibold text-navy-brand">
                  Staff Account Recovery Assistance
                </h2>
                <p className="mt-1 text-body-sm text-ink-secondary">
                  Submit your staff work email identifier. When automated mail is inactive, contact an authorised Super Administrator directly for verified internal reset assistance.
                </p>
              </div>

              <FormField
                id="recovery-identifier"
                label={ADMIN_UI_COPY.login.identifierLabel[locale]}
                required
              >
                {(props) => (
                  <Input
                    {...props}
                    type="email"
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                  />
                )}
              </FormField>

              <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" variant="primary" size="md" isLoading={busy}>
                  Submit Recovery Request
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={() => setView('reset_password')}
                  leftIcon={<KeyRound className="h-4 w-4" />}
                >
                  Enter Internal Reset Token
                </Button>
                <button
                  type="button"
                  onClick={() => setView('login')}
                  className="text-caption font-semibold text-emerald-brand hover:underline"
                >
                  Back to Sign In
                </button>
              </div>
            </form>
          )}

          {/* VIEW 6 & 7: Invitation Acceptance or Token Password Reset */}
          {(view === 'accept_invitation' || view === 'reset_password') && (
            <form
              onSubmit={(e) =>
                handleAcceptInviteOrReset(
                  e,
                  view === 'accept_invitation' ? 'accept_invitation' : 'reset_password',
                )
              }
              noValidate
              className="space-y-5"
            >
              <div className="border-b border-border-hairline pb-4">
                <h2 className="font-heading text-title-md font-semibold text-navy-brand">
                  {view === 'accept_invitation'
                    ? 'Accept Authorised Staff Invitation'
                    : 'Complete Staff Password Reset'}
                </h2>
                <p className="mt-1 text-body-sm text-ink-secondary">
                  Establish a passphrase of at least 12 characters. Password managers are supported cleanly.
                </p>
              </div>

              <FormField
                id="onboarding-token"
                label={
                  view === 'accept_invitation'
                    ? 'Single-Use Invitation Token'
                    : 'Single-Use Recovery Token'
                }
                required
              >
                {(props) => (
                  <Input
                    {...props}
                    type="password"
                    autoComplete="off"
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                  />
                )}
              </FormField>

              <FormField
                id="onboarding-password"
                label="New Staff Passphrase (minimum 12 characters)"
                required
              >
                {(props) => (
                  <Input
                    {...props}
                    type="password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                )}
              </FormField>

              <FormField
                id="onboarding-password-confirm"
                label="Confirm New Passphrase"
                required
              >
                {(props) => (
                  <Input
                    {...props}
                    type="password"
                    autoComplete="new-password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                  />
                )}
              </FormField>

              <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" variant="primary" size="lg" isLoading={busy}>
                  {view === 'accept_invitation'
                    ? 'Activate Account & Continue'
                    : 'Reset Staff Password'}
                </Button>
                <button
                  type="button"
                  onClick={() => setView('login')}
                  className="inline-flex min-h-[44px] items-center rounded-sm px-1 text-caption font-semibold text-emerald-brand hover:underline"
                >
                  Back to Sign In
                </button>
              </div>
            </form>
          )}
        </section>
      </main>

      <footer className="mx-auto w-full max-w-editorial text-center text-caption text-ink-muted">
        {HOSPITAL_CONFIG.brandName}, Tirupati · Internal Operations Authentication Portal
      </footer>
    </div>
  );
}
