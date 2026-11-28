import 'server-only';
import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { getServerEnv } from '@/config/env';
import { OTP_SECURITY_POLICY, getSecurityHeaders } from '@/config/security';
import { hashOpaqueToken } from '@/domain/appointments/security';
import type {
  PatientAccessOperation,
  PatientAccessSessionEntity,
} from '@/domain/appointments/types';
import {
  DomainError,
  type DomainErrorCode,
  getPatientErrorMessage,
  isDomainError,
} from '@/domain/errors';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import {
  defaultTelemetryRecorder,
  emitApiTelemetry,
  type TelemetrySink,
} from '@/server/logging/structured-logger';
import { verifySameOriginRequest } from '@/server/security/csrf';
import {
  buildRateLimitBucketKey,
  evaluateCompoundRateLimits,
  extractTrustedClientIp,
} from '@/server/security/distributed-rate-limit';
import type { RateLimiter } from '@/server/security/rate-limit';
import { hashIdentifier } from '@/server/security/audit-log';
import type { Locale } from '@/types/i18n';

export const PATIENT_SESSION_COOKIE_NAME = 'eh_patient_session';

export interface PaginationMetadata {
  readonly limit: number;
  readonly offset: number;
  readonly count: number;
}

export interface ApiSuccessResponse<T> {
  readonly success: true;
  readonly data: T;
  readonly correlationId: string;
  readonly pagination?: PaginationMetadata;
}

export interface ApiFieldError {
  readonly field: string;
  readonly message: string;
}

export interface ApiErrorResponse {
  readonly success: false;
  readonly error: {
    readonly code: DomainErrorCode;
    readonly message: string;
    readonly translationKey: string;
    readonly fieldErrors?: ReadonlyArray<ApiFieldError>;
  };
  readonly correlationId: string;
}

export function applyStandardApiHeaders(
  headers: Headers,
  options: {
    readonly correlationId: string;
    readonly cacheControl?: string;
    readonly retryAfterSeconds?: number;
  },
): void {
  for (const entry of getSecurityHeaders()) {
    headers.set(entry.key, entry.value);
  }
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set(
    'Cache-Control',
    options.cacheControl ?? 'no-store, private, max-age=0',
  );
  headers.set('X-Correlation-Id', options.correlationId);
  if (typeof options.retryAfterSeconds === 'number') {
    headers.set('Retry-After', String(Math.max(1, options.retryAfterSeconds)));
  }
}

export function createSuccessResponse<T>(
  data: T,
  options: {
    readonly correlationId: string;
    readonly status?: number;
    readonly pagination?: PaginationMetadata;
    readonly cacheControl?: string;
  },
): NextResponse<ApiSuccessResponse<T>> {
  const response = NextResponse.json<ApiSuccessResponse<T>>(
    {
      success: true,
      data,
      correlationId: options.correlationId,
      ...(options.pagination ? { pagination: options.pagination } : {}),
    },
    { status: options.status ?? 200 },
  );

  applyStandardApiHeaders(response.headers, {
    correlationId: options.correlationId,
    cacheControl: options.cacheControl,
  });

  return response;
}

export function createErrorResponse(
  error: unknown,
  options: {
    readonly correlationId: string;
    readonly locale?: Locale;
    readonly rateLimitResetEpochMs?: number;
  },
): NextResponse<ApiErrorResponse> {
  const locale = options.locale ?? 'en';

  if (error instanceof ZodError) {
    const fieldErrors: ApiFieldError[] = error.issues.slice(0, 12).map((issue) => ({
      field: issue.path.join('.') || 'request',
      message: issue.message,
    }));

    const response = NextResponse.json<ApiErrorResponse>(
      {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: getPatientErrorMessage('VALIDATION_ERROR', locale),
          translationKey: 'errors.validationError',
          fieldErrors,
        },
        correlationId: options.correlationId,
      },
      { status: 400 },
    );
    applyStandardApiHeaders(response.headers, {
      correlationId: options.correlationId,
    });
    return response;
  }

  if (isDomainError(error)) {
    const publicError = error.toPublicErrorPayload(locale);
    const retryAfter =
      error.code === 'RATE_LIMIT_EXCEEDED' && options.rateLimitResetEpochMs
        ? Math.ceil(Math.max(1000, options.rateLimitResetEpochMs - Date.now()) / 1000)
        : undefined;

    const response = NextResponse.json<ApiErrorResponse>(
      {
        success: false,
        error: publicError,
        correlationId: options.correlationId,
      },
      { status: error.httpStatus },
    );
    applyStandardApiHeaders(response.headers, {
      correlationId: options.correlationId,
      retryAfterSeconds: retryAfter,
    });
    return response;
  }

  const response = NextResponse.json<ApiErrorResponse>(
    {
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: getPatientErrorMessage('INTERNAL_ERROR', locale),
        translationKey: 'errors.internalError',
      },
      correlationId: options.correlationId,
    },
    { status: 500 },
  );
  applyStandardApiHeaders(response.headers, {
    correlationId: options.correlationId,
  });
  return response;
}

export function extractCorrelationId(request: Request): string {
  const headerVal = request.headers.get('x-correlation-id')?.trim();
  if (headerVal && /^[A-Za-z0-9_-]{8,64}$/.test(headerVal)) {
    return headerVal;
  }
  return crypto.randomUUID();
}

export function assertSameOriginForBrowserMutation(
  request: Request,
  correlationId: string,
  requireOriginHeader: boolean,
): void {
  const origin = request.headers.get('origin');
  if (!origin && !requireOriginHeader) {
    return;
  }
  if (!verifySameOriginRequest(request)) {
    throw new DomainError({
      code: 'ACCESS_DENIED',
      correlationId,
      internalMessage: 'Cross-origin request rejected by API origin policy.',
    });
  }
}

export async function readBoundedJsonBody<T = Record<string, unknown>>(
  request: Request,
  options: {
    readonly correlationId: string;
    readonly maxBytes?: number;
  },
): Promise<T> {
  const maxBytes = options.maxBytes ?? OTP_SECURITY_POLICY.maxApiMutationBodyBytes;
  const contentType = request.headers.get('content-type')?.toLowerCase() ?? '';
  if (!contentType.includes('application/json')) {
    throw new DomainError({
      code: 'UNSUPPORTED_MEDIA_TYPE',
      correlationId: options.correlationId,
      internalMessage: `Unsupported Content-Type header: ${contentType || 'missing'}`,
    });
  }

  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (!Number.isNaN(declaredLength) && declaredLength > maxBytes) {
      throw new DomainError({
        code: 'PAYLOAD_TOO_LARGE',
        correlationId: options.correlationId,
        internalMessage: `Content-Length ${declaredLength} exceeds cap ${maxBytes}.`,
      });
    }
  }

  const rawText = await request.text();
  const actualByteLength = new TextEncoder().encode(rawText).byteLength;
  if (actualByteLength > maxBytes) {
    throw new DomainError({
      code: 'PAYLOAD_TOO_LARGE',
      correlationId: options.correlationId,
      internalMessage: `Request payload (${actualByteLength} bytes) exceeds cap ${maxBytes}.`,
    });
  }

  if (!rawText.trim()) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: options.correlationId,
      internalMessage: 'Empty JSON body submitted.',
    });
  }

  try {
    return JSON.parse(rawText) as T;
  } catch {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: options.correlationId,
      internalMessage: 'Malformed JSON syntax in request body.',
    });
  }
}

export function extractCookieValue(
  request: Request,
  cookieName: string,
): string | null {
  const cookieHeader = request.headers.get('cookie');
  if (!cookieHeader) {
    return null;
  }

  for (const part of cookieHeader.split(';')) {
    const [rawKey, ...rest] = part.trim().split('=');
    if (rawKey === cookieName && rest.length > 0) {
      return decodeURIComponent(rest.join('='));
    }
  }
  return null;
}

export function buildPatientSessionSetCookieHeader(
  rawSessionToken: string,
  ttlSeconds: number,
  isProduction: boolean,
): string {
  const parts = [
    `${PATIENT_SESSION_COOKIE_NAME}=${encodeURIComponent(rawSessionToken)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/api/v1/appointments',
    `Max-Age=${ttlSeconds}`,
  ];
  if (isProduction) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function buildClearPatientSessionCookieHeader(
  isProduction: boolean,
): string {
  const parts = [
    `${PATIENT_SESSION_COOKIE_NAME}=`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/api/v1/appointments',
    'Max-Age=0',
  ];
  if (isProduction) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export async function requireScopedPatientSession(params: {
  readonly request: Request;
  readonly uow: UnitOfWorkManager;
  readonly targetAppointmentId: string;
  readonly requiredOperation: PatientAccessOperation;
  readonly correlationId: string;
  readonly now?: Date;
}): Promise<PatientAccessSessionEntity> {
  const rawToken = extractCookieValue(params.request, PATIENT_SESSION_COOKIE_NAME);
  if (!rawToken || rawToken.length < 24) {
    throw new DomainError({
      code: 'VERIFICATION_REQUIRED',
      correlationId: params.correlationId,
      internalMessage: 'Missing patient verification session cookie.',
    });
  }

  const tokenHash = await hashOpaqueToken(rawToken);
  const repos = params.uow.getReadRepositories();
  const now = params.now ?? new Date();
  const session = await repos.patientAccessSessions.findValidByTokenHash(
    tokenHash,
    now,
  );

  if (!session) {
    throw new DomainError({
      code: 'VERIFICATION_REQUIRED',
      correlationId: params.correlationId,
      internalMessage: 'Patient access session missing, expired, or revoked.',
    });
  }

  if (session.appointmentId !== params.targetAppointmentId) {
    throw new DomainError({
      code: 'ACCESS_DENIED',
      correlationId: params.correlationId,
      internalMessage: 'Scoped session is not authorised for the requested appointment.',
    });
  }

  if (!session.permittedOperations.includes(params.requiredOperation)) {
    throw new DomainError({
      code: 'ACCESS_DENIED',
      correlationId: params.correlationId,
      internalMessage: `Session lacks required operation scope "${params.requiredOperation}".`,
    });
  }

  await repos.patientAccessSessions.touchLastAccessed(session.id, now);
  return session;
}

export async function enforceEndpointRateLimit(params: {
  readonly request: Request;
  readonly limiter: RateLimiter;
  readonly scope: string;
  readonly policy: { readonly windowSeconds: number; readonly maxRequests: number };
  readonly correlationId: string;
  readonly extraSubjectKey?: string;
}): Promise<void> {
  const env = getServerEnv();
  const clientIp = extractTrustedClientIp(
    params.request.headers,
    env.TRUSTED_PROXY_PLATFORM,
  );

  const descriptors: Array<{
    readonly bucketKey: string;
    readonly limit: number;
    readonly windowSeconds: number;
  }> = [];

  if (clientIp) {
    descriptors.push({
      bucketKey: await buildRateLimitBucketKey({
        scope: `${params.scope}:ip`,
        rawIdentifier: clientIp,
      }),
      limit: params.policy.maxRequests,
      windowSeconds: params.policy.windowSeconds,
    });
  }

  if (params.extraSubjectKey) {
    descriptors.push({
      bucketKey: await buildRateLimitBucketKey({
        scope: `${params.scope}:subject`,
        rawIdentifier: params.extraSubjectKey,
      }),
      limit: params.policy.maxRequests,
      windowSeconds: params.policy.windowSeconds,
    });
  }

  if (descriptors.length === 0) {
    descriptors.push({
      bucketKey: await buildRateLimitBucketKey({
        scope: `${params.scope}:anon`,
        rawIdentifier: 'unverified-client',
      }),
      limit: params.policy.maxRequests * 4,
      windowSeconds: params.policy.windowSeconds,
    });
  }

  const decision = await evaluateCompoundRateLimits(params.limiter, descriptors);
  if (!decision.allowed) {
    throw new DomainError({
      code: 'RATE_LIMIT_EXCEEDED',
      correlationId: params.correlationId,
      internalMessage: `Rate limit exceeded on scope ${params.scope}.`,
    });
  }
}

export async function resolveHashedClientIp(request: Request): Promise<string | null> {
  const env = getServerEnv();
  const clientIp = extractTrustedClientIp(
    request.headers,
    env.TRUSTED_PROXY_PLATFORM,
  );
  return clientIp ? hashIdentifier(clientIp) : null;
}

export async function executeApiHandler<T>(
  request: Request,
  options: {
    readonly routeId: string;
    readonly operationName: string;
    readonly locale?: Locale;
    readonly telemetry?: TelemetrySink;
  },
  handler: (context: { readonly correlationId: string }) => Promise<NextResponse<T>>,
): Promise<NextResponse<T> | NextResponse<ApiErrorResponse>> {
  const correlationId = extractCorrelationId(request);
  const start = Date.now();
  const telemetry = options.telemetry ?? defaultTelemetryRecorder;

  try {
    const response = await handler({ correlationId });
    emitApiTelemetry(telemetry, {
      correlationId,
      operationName: options.operationName,
      routeId: options.routeId,
      httpStatus: response.status,
      durationMs: Date.now() - start,
      outcome: 'success',
    });
    return response;
  } catch (error) {
    const errResponse = createErrorResponse(error, {
      correlationId,
      locale: options.locale,
    });
    const code = isDomainError(error)
      ? error.code
      : error instanceof ZodError
        ? 'VALIDATION_ERROR'
        : 'INTERNAL_ERROR';

    if (code === 'RATE_LIMIT_EXCEEDED') {
      telemetry.incrementMetric('rateLimitedRequests');
    } else if (code === 'DATABASE_UNAVAILABLE') {
      telemetry.incrementMetric('databaseErrors');
    }

    emitApiTelemetry(telemetry, {
      correlationId,
      operationName: options.operationName,
      routeId: options.routeId,
      httpStatus: errResponse.status,
      durationMs: Date.now() - start,
      errorCode: code,
      outcome:
        errResponse.status === 429
          ? 'rate_limited'
          : errResponse.status === 401 || errResponse.status === 403
            ? 'denied'
            : errResponse.status >= 500
              ? 'server_error'
              : 'client_error',
    });

    return errResponse;
  }
}
