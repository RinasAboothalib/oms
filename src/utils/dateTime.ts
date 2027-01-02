/**
 * Date, time, and working-hours helpers pinned to Sri Lanka Standard Time (Asia/Colombo, UTC+05:30).
 */
export const SRI_LANKA_TIMEZONE = 'Asia/Colombo';
export const SRI_LANKA_TZ_LABEL = 'Asia/Colombo (UTC+05:30)';

export function getSriLankaToday(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: SRI_LANKA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date()); // YYYY-MM-DD
}

export function getSriLankaNowTime(): string {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: SRI_LANKA_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return formatter.format(new Date()); // HH:mm
}

export function formatSriLankaDateTime(dateInput?: string | Date | null): string {
  if (!dateInput) return '—';
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return String(dateInput);
  return new Intl.DateTimeFormat('en-LK', {
    timeZone: SRI_LANKA_TIMEZONE,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

/**
 * Computes net working hours from HH:mm check-in and check-out strings.
 * Handles missing check-out cleanly (returns 0 with incomplete flag).
 * Deducts a 1-hour lunch break for shifts exceeding 5.5 gross hours.
 */
export function calculateShiftHours(
  checkIn: string,
  checkOut: string,
  standardDailyHours = 8
): { workingHours: number; overtimeHours: number; missingCheckOut: boolean; invalidRange: boolean } {
  const inVal = (checkIn || '').trim();
  const outVal = (checkOut || '').trim();

  const inMatch = /^(\d{2}):(\d{2})$/.exec(inVal);
  if (!inMatch) {
    return { workingHours: 0, overtimeHours: 0, missingCheckOut: false, invalidRange: false };
  }

  const outMatch = /^(\d{2}):(\d{2})$/.exec(outVal);
  if (!outMatch) {
    return { workingHours: 0, overtimeHours: 0, missingCheckOut: true, invalidRange: false };
  }

  const inMinutes = Number(inMatch[1]) * 60 + Number(inMatch[2]);
  const outMinutes = Number(outMatch[1]) * 60 + Number(outMatch[2]);
  if (outMinutes <= inMinutes) {
    return { workingHours: 0, overtimeHours: 0, missingCheckOut: false, invalidRange: true };
  }

  const rawHours = (outMinutes - inMinutes) / 60;
  const netHours = rawHours > 5.5 ? rawHours - 1 : rawHours;
  const workingHours = Number(Math.max(0, netHours).toFixed(2));
  const overtimeHours =
    workingHours > standardDailyHours
      ? Number((workingHours - standardDailyHours).toFixed(2))
      : 0;

  return { workingHours, overtimeHours, missingCheckOut: false, invalidRange: false };
}

/**
 * Returns true if check-in time exceeds start time + grace minutes.
 */
export function isLateArrival(
  checkIn: string,
  standardStartTime = '09:00',
  graceMinutes = 15
): boolean {
  const inMatch = /^(\d{2}):(\d{2})$/.exec((checkIn || '').trim());
  const startMatch = /^(\d{2}):(\d{2})$/.exec((standardStartTime || '09:00').trim());
  if (!inMatch || !startMatch) return false;
  const inMin = Number(inMatch[1]) * 60 + Number(inMatch[2]);
  const cutoffMin = Number(startMatch[1]) * 60 + Number(startMatch[2]) + graceMinutes;
  return inMin > cutoffMin;
}

export function daysBetweenInclusive(startDate: string, endDate: string): number {
  const start = new Date(`${startDate}T00:00:00Z`).getTime();
  const end = new Date(`${endDate}T00:00:00Z`).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 0;
  return Math.round((end - start) / (1000 * 60 * 60 * 24)) + 1;
}

export function dateRangesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string
): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

export function getMonthPrefix(dateStr: string): string {
  return dateStr.slice(0, 7); // YYYY-MM
}

export function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'OM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
