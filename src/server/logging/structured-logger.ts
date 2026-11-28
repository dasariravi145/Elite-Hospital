import 'server-only';
import type { DomainErrorCode } from '@/domain/errors';

export type LogLevel = 'info' | 'warn' | 'error';

export interface StructuredApiLogEvent {
  readonly timestamp: string;
  readonly level: LogLevel;
  readonly correlationId: string;
  readonly operationName: string;
  readonly routeId: string;
  readonly httpStatus: number;
  readonly outcome: 'success' | 'client_error' | 'rate_limited' | 'denied' | 'server_error';
  readonly durationMs: number;
  readonly errorCode?: DomainErrorCode;
  readonly isRetry?: boolean;
}

export interface ApiMetricCounters {
  appointmentRequestsSucceeded: number;
  appointmentRequestsFailed: number;
  duplicateRequestsPrevented: number;
  rateLimitedRequests: number;
  verificationRequests: number;
  verificationFailures: number;
  databaseErrors: number;
  enquiriesSucceeded: number;
  enquiriesFailed: number;
}

export type MetricEventName = keyof ApiMetricCounters;

export interface TelemetrySink {
  writeLog(entry: StructuredApiLogEvent): void;
  incrementMetric(name: MetricEventName): void;
}

class InProcessTelemetryRecorder implements TelemetrySink {
  private readonly counters: ApiMetricCounters = {
    appointmentRequestsSucceeded: 0,
    appointmentRequestsFailed: 0,
    duplicateRequestsPrevented: 0,
    rateLimitedRequests: 0,
    verificationRequests: 0,
    verificationFailures: 0,
    databaseErrors: 0,
    enquiriesSucceeded: 0,
    enquiriesFailed: 0,
  };

  writeLog(entry: StructuredApiLogEvent): void {
    // Emit strictly scrubbed metadata over warn/error channels (never raw phone, OTP, name, or body).
    if (entry.level === 'error') {
      console.error(JSON.stringify(entry));
    } else if (entry.level === 'warn') {
      console.warn(JSON.stringify(entry));
    }
  }

  incrementMetric(name: MetricEventName): void {
    this.counters[name] += 1;
  }

  getSnapshot(): Readonly<ApiMetricCounters> {
    return { ...this.counters };
  }
}

export const defaultTelemetryRecorder = new InProcessTelemetryRecorder();

export function emitApiTelemetry(
  sink: TelemetrySink,
  params: {
    readonly correlationId: string;
    readonly operationName: string;
    readonly routeId: string;
    readonly httpStatus: number;
    readonly durationMs: number;
    readonly outcome: StructuredApiLogEvent['outcome'];
    readonly errorCode?: DomainErrorCode;
    readonly isRetry?: boolean;
  },
): void {
  const level: LogLevel =
    params.outcome === 'server_error'
      ? 'error'
      : params.outcome === 'success'
        ? 'info'
        : 'warn';

  sink.writeLog({
    timestamp: new Date().toISOString(),
    level,
    correlationId: params.correlationId,
    operationName: params.operationName,
    routeId: params.routeId,
    httpStatus: params.httpStatus,
    outcome: params.outcome,
    durationMs: Math.max(0, Math.round(params.durationMs)),
    ...(params.errorCode ? { errorCode: params.errorCode } : {}),
    ...(params.isRetry !== undefined ? { isRetry: params.isRetry } : {}),
  });
}
