import 'server-only';
import type { AuditLogEntry } from '@/types/auth';

const SENSITIVE_KEY_PATTERN =
  /(phone|mobile|email|token|secret|password|hash|aadhaar|pan|cookie|authorization|patientname)/i;

/**
 * Redacts personal identifiers and secrets before writing to audit logs or telemetry.
 */
export function redactAuditMetadata(
  input: Record<string, unknown>,
): Record<string, string | number | boolean | null> {
  const sanitized: Record<string, string | number | boolean | null> = {};

  for (const [key, value] of Object.entries(input)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      sanitized[key] = '[REDACTED]';
      continue;
    }

    if (
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean' ||
      value === null
    ) {
      sanitized[key] = value;
    } else {
      sanitized[key] = '[COMPLEX_VALUE_OMITTED]';
    }
  }

  return sanitized;
}

/**
 * Produces a non-reversible SHA-256 hex digest for IP addresses or session identifiers.
 */
export async function hashIdentifier(rawValue: string): Promise<string> {
  const data = new TextEncoder().encode(rawValue);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export interface AuditLogger {
  record(entry: Omit<AuditLogEntry, 'id' | 'createdAt'>): Promise<void>;
}
