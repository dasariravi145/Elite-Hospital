import { HOSPITAL_CONFIG } from '@/config/hospital';
import type { PatientAppointmentStatusDTO } from '@/lib/api/client-contracts';

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

function formatUtcStampIcs(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

/**
 * Formats an instant strictly in Asia/Kolkata local YYYYMMDDTHHMMSS without depending on OS TZ.
 */
export function formatIstLocalIcsDateTime(instant: Date): string {
  const shifted = new Date(instant.getTime() + IST_OFFSET_MS);
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${shifted.getUTCFullYear()}${pad(shifted.getUTCMonth() + 1)}${pad(shifted.getUTCDate())}` +
    `T${pad(shifted.getUTCHours())}${pad(shifted.getUTCMinutes())}${pad(shifted.getUTCSeconds())}`
  );
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

export type IcsExportResult =
  | {
      readonly ok: true;
      readonly filename: string;
      readonly icsContent: string;
    }
  | {
      readonly ok: false;
      readonly reason: string;
    };

/**
 * Builds an RFC 5545 privacy-minimized calendar event strictly ONLY when the hospital
 * has confirmed the appointment with explicit backend-supplied start/end timestamps.
 * Excludes patient names, clinical specialities, symptoms, and consultant diagnostics.
 */
export function buildConfirmedAppointmentIcs(
  appointment: Pick<
    PatientAppointmentStatusDTO,
    'referenceCode' | 'status' | 'confirmedStartAtIso' | 'confirmedEndAtIso'
  >,
  now: Date = new Date(),
): IcsExportResult {
  if (appointment.status !== 'CONFIRMED') {
    return {
      ok: false,
      reason: 'Calendar export is available only for confirmed appointments.',
    };
  }

  if (!appointment.confirmedStartAtIso || !appointment.confirmedEndAtIso) {
    return {
      ok: false,
      reason: 'Confirmed appointment timestamps are required for calendar export.',
    };
  }

  const start = new Date(appointment.confirmedStartAtIso);
  const end = new Date(appointment.confirmedEndAtIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    return {
      ok: false,
      reason: 'Confirmed appointment timestamps are invalid.',
    };
  }

  const dtStartIst = formatIstLocalIcsDateTime(start);
  const dtEndIst = formatIstLocalIcsDateTime(end);
  const dtStamp = formatUtcStampIcs(now);
  const safeUidRef = appointment.referenceCode.replace(/[^A-Z0-9-]/gi, '');
  const campusLocation = escapeIcsText(
    `${HOSPITAL_CONFIG.brandName}, ${HOSPITAL_CONFIG.address.formatted.en}`,
  );
  const neutralDescription = escapeIcsText(
    `Reference: ${appointment.referenceCode}. Reception phone: ${HOSPITAL_CONFIG.contact.primaryDisplay}. Note: Exported calendar entries do not update automatically if the hospital reschedules your visit.`,
  );

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Elite Hospital Tirupati//Patient Appointment Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VTIMEZONE',
    'TZID:Asia/Kolkata',
    'BEGIN:STANDARD',
    'TZOFFSETFROM:+0530',
    'TZOFFSETTO:+0530',
    'TZNAME:IST',
    'DTSTART:19700101T000000',
    'END:STANDARD',
    'END:VTIMEZONE',
    'BEGIN:VEVENT',
    `UID:${safeUidRef}@elite-hospital-tirupati.local`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART;TZID=Asia/Kolkata:${dtStartIst}`,
    `DTEND;TZID=Asia/Kolkata:${dtEndIst}`,
    'SUMMARY:Hospital Appointment',
    `LOCATION:${campusLocation}`,
    `DESCRIPTION:${neutralDescription}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return {
    ok: true,
    filename: `hospital-appointment-${safeUidRef.toLowerCase()}.ics`,
    icsContent: `${lines.join('\r\n')}\r\n`,
  };
}
