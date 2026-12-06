import { APP_ACCENTS } from '@/constants/accents';
import { TICKET_CATEGORIES, getCategoryConfig } from '@/constants/categories';
import { PAPER_THEMES } from '@/constants/papers';
import {
  FOOTER_STYLE_LIST,
  PHOTO_FRAME_LIST,
  PHOTO_TINTS,
  TICKET_FONTS,
  TICKET_STYLE_LIST,
} from '@/constants/ticketCustomization';
import type {
  AppAccentId,
  AppSettings,
  AppThemePreference,
  PaperThemeId,
  PhotoFrameId,
  PhotoTintId,
  Ticket,
  TicketCategoryId,
  TicketFilter,
  TicketFontId,
  TicketFooterStyleId,
  TicketStyleId,
} from '@/types/ticket';
import { extractMonthDay, extractYear, formatTicketDate, toIsoDateString } from '@/utils/date';

const TICKET_STYLE_IDS = new Set<string>(TICKET_STYLE_LIST.map((item) => item.id));
const PHOTO_FRAME_IDS = new Set<string>(PHOTO_FRAME_LIST.map((item) => item.id));
const FOOTER_STYLE_IDS = new Set<string>(FOOTER_STYLE_LIST.map((item) => item.id));

export const DEFAULT_SETTINGS: AppSettings = {
  themePreference: 'dark',
  accentColor: 'mono',
  defaultPaperTheme: 'classic_white',
  defaultCategory: 'everyday',
  defaultTicketStyle: 'scalloped',
  defaultFontStyle: 'classic',
  hasSeenIntro: false,
};

export function isPaperThemeId(value: unknown): value is PaperThemeId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(PAPER_THEMES, value);
}

export function isTicketCategoryId(value: unknown): value is TicketCategoryId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(TICKET_CATEGORIES, value);
}

export function isTicketStyleId(value: unknown): value is TicketStyleId {
  return typeof value === 'string' && TICKET_STYLE_IDS.has(value);
}

export function isTicketFontId(value: unknown): value is TicketFontId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(TICKET_FONTS, value);
}

export function isPhotoFrameId(value: unknown): value is PhotoFrameId {
  return typeof value === 'string' && PHOTO_FRAME_IDS.has(value);
}

export function isPhotoTintId(value: unknown): value is PhotoTintId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(PHOTO_TINTS, value);
}

export function isTicketFooterStyleId(value: unknown): value is TicketFooterStyleId {
  return typeof value === 'string' && FOOTER_STYLE_IDS.has(value);
}

export function isAppAccentId(value: unknown): value is AppAccentId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(APP_ACCENTS, value);
}

export function isThemePreference(value: unknown): value is AppThemePreference {
  return value === 'dark' || value === 'amoled' || value === 'light' || value === 'system';
}

export function normalizeRating(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value)) return null;
  return value >= 1 && value <= 5 ? value : null;
}

/**
 * Generates a reasonably unique, URL/filename-safe ticket id.
 */
export function generateTicketId(): string {
  const cryptoObj = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    try {
      return cryptoObj.randomUUID();
    } catch {
      // fall through
    }
  }
  const time = Date.now().toString(36);
  const rand = Array.from({ length: 3 }, () =>
    Math.floor(Math.random() * 0x100000000)
      .toString(36)
      .padStart(7, '0'),
  ).join('');
  return `t${time}${rand}`;
}

function compareNewest(a: Ticket, b: Ticket): number {
  if (a.memoryDate !== b.memoryDate) return a.memoryDate < b.memoryDate ? 1 : -1;
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? 1 : -1;
  return 0;
}

/**
 * Counts distinct non-empty location names (trimmed, case-insensitive).
 */
export function countUniquePlaces(tickets: Ticket[]): number {
  const places = new Set<string>();
  for (const ticket of tickets) {
    const normalized = (ticket.locationName ?? '').trim().toLowerCase();
    if (normalized) {
      places.add(normalized);
    }
  }
  return places.size;
}

/**
 * Filters + sorts tickets in memory.
 * - `query`: case-insensitive match on title, location, quote, subtitle, category label, or date (YYYY-MM-DD / YYYY.MM.DD)
 * - `year`: 'YYYY' of memoryDate
 * - `category`: exact category id
 * - `withQuoteOnly`: keeps tickets with a non-empty trimmed quote
 * - `ratedOnly`: keeps tickets with rating >= 1
 * - `sort`: 'newest' (default) or 'oldest'
 */
export function filterTicketsInMemory(tickets: Ticket[], filter: TicketFilter): Ticket[] {
  const query = (filter.query ?? '').trim().toLowerCase();
  const year = filter.year ? String(filter.year) : null;
  const category = filter.category ?? null;

  const result = tickets.filter((ticket) => {
    if (year && extractYear(ticket.memoryDate) !== year) return false;
    if (category && ticket.category !== category) return false;
    if (filter.withQuoteOnly && !(ticket.quote ?? '').trim()) return false;
    if (filter.ratedOnly && normalizeRating(ticket.rating) === null) return false;
    if (query) {
      const haystack = [
        ticket.title,
        ticket.locationName ?? '',
        ticket.quote ?? '',
        ticket.subtitle ?? '',
        getCategoryConfig(ticket.category).label,
        ticket.memoryDate,
        formatTicketDate(ticket.memoryDate),
      ]
        .join('\n')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  result.sort(compareNewest);
  if (filter.sort === 'oldest') result.reverse();
  return result;
}

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

/**
 * Picks a memory to resurface.
 * 1. "On This Day": tickets whose month-day equals today's and whose year is earlier than today's.
 * 2. Otherwise a random ticket different from `excludeId` (falls back to the excluded ticket only
 *    when it is the sole ticket).
 * Returns `null` when there are no tickets.
 */
export function pickThrowbackTicket(
  tickets: Ticket[],
  todayIso: string = toIsoDateString(new Date()),
  excludeId?: string,
): { ticket: Ticket; reason: 'on_this_day' | 'throwback' } | null {
  if (tickets.length === 0) return null;

  const todayMonthDay = extractMonthDay(todayIso);
  const todayYear = extractYear(todayIso);

  if (todayMonthDay && todayYear) {
    const onThisDay = tickets.filter((t) => {
      const year = extractYear(t.memoryDate);
      return extractMonthDay(t.memoryDate) === todayMonthDay && year !== null && year < todayYear;
    });
    const candidates = onThisDay.filter((t) => t.id !== excludeId);
    if (candidates.length > 0) {
      return { ticket: pickRandom(candidates), reason: 'on_this_day' };
    }
  }

  const pool = tickets.filter((t) => t.id !== excludeId);
  const source = pool.length > 0 ? pool : tickets;
  return { ticket: pickRandom(source), reason: 'throwback' };
}
