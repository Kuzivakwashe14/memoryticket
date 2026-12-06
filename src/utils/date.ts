/**
 * Formats an ISO date string ('YYYY-MM-DD') into the ticket stub display format ('YYYY.MM.DD'),
 * matching the reference stub aesthetic (e.g., "2025.05.08").
 */
export function formatTicketDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!match) return isoDate;
  return `${match[1]}.${match[2]}.${match[3]}`;
}

/**
 * Formats a JS Date object into local calendar 'YYYY-MM-DD'.
 */
export function toIsoDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parses an ISO calendar date ('YYYY-MM-DD') safely in local time (avoiding UTC midnight shifts).
 */
export function parseIsoDateLocal(isoDate: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!match) return new Date();
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  return new Date(year, month, day, 12, 0, 0);
}

/**
 * Extracts 'YYYY' year string from an ISO date.
 */
export function extractYear(isoDate: string): string | null {
  const match = /^(\d{4})-/.exec(isoDate.trim());
  return match ? match[1] : null;
}

/**
 * Returns month-day 'MM-DD' for "On This Day" matching.
 */
export function extractMonthDay(isoDate: string): string | null {
  const match = /^\d{4}-(\d{2}-\d{2})/.exec(isoDate.trim());
  return match ? match[1] : null;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

/**
 * Parses EXIF date strings like "2025:05:08 14:32:10" or ISO timestamps into 'YYYY-MM-DD'.
 */
export function parseExifDateToIso(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Standard EXIF format: "YYYY:MM:DD HH:MM:SS" or "YYYY:MM:DD"
  const exifMatch = /^(\d{4})[:\-/](\d{2})[:\-/](\d{2})/.exec(trimmed);
  if (exifMatch) {
    const year = Number(exifMatch[1]);
    const month = Number(exifMatch[2]);
    const day = Number(exifMatch[3]);
    if (isValidCalendarDate(year, month, day)) {
      return `${exifMatch[1]}-${exifMatch[2]}-${exifMatch[3]}`;
    }
    return null;
  }

  // Reject bare numeric strings (e.g. "1" or "123") that V8's Date parser turns into 2001-01-01.
  if (/^\d+$/.test(trimmed)) return null;

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    const year = parsed.getFullYear();
    if (year >= 1900 && year <= 2100) {
      return toIsoDateString(parsed);
    }
  }
  return null;
}

/**
 * Formats byte count into a clean human-readable string (e.g., "14.2 MB").
 */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value < 10 && unitIndex > 0 ? value.toFixed(1) : Math.round(value)} ${units[unitIndex]}`;
}
