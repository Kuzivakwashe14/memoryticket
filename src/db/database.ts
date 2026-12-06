/**
 * SQLite persistence layer for Memory Ticket (expo-sqlite SDK 58 async API).
 *
 * The database connection is opened once and cached as a singleton promise. All row <-> model
 * mapping lives here so the rest of the app only deals with the `Ticket` / `AppSettings` types.
 */
import { openDatabaseAsync, type SQLiteBindValue, type SQLiteDatabase } from 'expo-sqlite';

import {
  DEFAULT_SETTINGS,
  countUniquePlaces,
  filterTicketsInMemory,
  generateTicketId,
  isAppAccentId,
  isPaperThemeId,
  isPhotoFrameId,
  isPhotoTintId,
  isThemePreference,
  isTicketCategoryId,
  isTicketFontId,
  isTicketFooterStyleId,
  isTicketStyleId,
  normalizeRating,
  pickThrowbackTicket,
} from '@/db/ticketQueries';
import type { AppSettings, Ticket } from '@/types/ticket';

export {
  DEFAULT_SETTINGS,
  countUniquePlaces,
  filterTicketsInMemory,
  generateTicketId,
  isAppAccentId,
  isPaperThemeId,
  isPhotoFrameId,
  isPhotoTintId,
  isThemePreference,
  isTicketCategoryId,
  isTicketFontId,
  isTicketFooterStyleId,
  isTicketStyleId,
  normalizeRating,
  pickThrowbackTicket,
};

const DATABASE_NAME = 'memory_ticket.db';

// ---------------------------------------------------------------------------
// Connection + schema
// ---------------------------------------------------------------------------

let dbPromise: Promise<SQLiteDatabase> | null = null;

const ADDITIVE_TICKET_COLUMNS: readonly [string, string][] = [
  ['ticket_style', "TEXT NOT NULL DEFAULT 'scalloped'"],
  ['font_style', "TEXT NOT NULL DEFAULT 'classic'"],
  ['photo_frame', "TEXT NOT NULL DEFAULT 'sharp'"],
  ['photo_tint', "TEXT NOT NULL DEFAULT 'original'"],
  ['footer_style', "TEXT NOT NULL DEFAULT 'stamp'"],
  ['rating', 'INTEGER DEFAULT NULL'],
  ['subtitle', 'TEXT DEFAULT NULL'],
];

async function openAndMigrate(): Promise<SQLiteDatabase> {
  const db = await openDatabaseAsync(DATABASE_NAME);
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS tickets (
      id TEXT PRIMARY KEY NOT NULL,
      title TEXT NOT NULL,
      location_name TEXT,
      latitude REAL,
      longitude REAL,
      memory_date TEXT NOT NULL,
      quote TEXT,
      photo_filename TEXT NOT NULL,
      paper_theme TEXT NOT NULL DEFAULT 'classic_white',
      category TEXT NOT NULL DEFAULT 'everyday',
      ticket_style TEXT NOT NULL DEFAULT 'scalloped',
      font_style TEXT NOT NULL DEFAULT 'classic',
      photo_frame TEXT NOT NULL DEFAULT 'sharp',
      photo_tint TEXT NOT NULL DEFAULT 'original',
      footer_style TEXT NOT NULL DEFAULT 'stamp',
      rating INTEGER DEFAULT NULL,
      subtitle TEXT DEFAULT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_tickets_memory_date ON tickets (memory_date DESC);
    CREATE INDEX IF NOT EXISTS idx_tickets_category ON tickets (category);
    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );
  `);

  const tableInfo = await db.getAllAsync<{ name: string }>('PRAGMA table_info(tickets)');
  const existingColumns = new Set(tableInfo.map((column) => column.name));
  for (const [columnName, columnDef] of ADDITIVE_TICKET_COLUMNS) {
    if (!existingColumns.has(columnName)) {
      await db.execAsync(`ALTER TABLE tickets ADD COLUMN ${columnName} ${columnDef};`);
    }
  }

  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await db.runAsync('INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)', key, String(value));
  }

  // One-time migration: switch legacy default 'violet' installs to the new monochrome Ink ('mono') accent.
  const migratedRow = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM app_settings WHERE key = 'accent_v2_migrated'",
  );
  if (!migratedRow) {
    await db.runAsync(
      "UPDATE app_settings SET value = 'mono' WHERE key = 'accentColor' AND value = 'violet'",
    );
    await db.runAsync(
      "INSERT OR REPLACE INTO app_settings (key, value) VALUES ('accent_v2_migrated', '1')",
    );
  }

  return db;
}

/**
 * Opens (once) and migrates the database. Safe to call repeatedly; returns the cached connection.
 * If initialisation fails, the cache is cleared so a later call can retry.
 */
export function initDatabase(): Promise<SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = openAndMigrate().catch((error: unknown) => {
      dbPromise = null;
      throw error;
    });
  }
  return dbPromise;
}

// ---------------------------------------------------------------------------
// Row mapping
// ---------------------------------------------------------------------------

interface TicketRow {
  id: string;
  title: string;
  location_name: string | null;
  latitude: number | null;
  longitude: number | null;
  memory_date: string;
  quote: string | null;
  photo_filename: string;
  paper_theme: string;
  category: string;
  ticket_style: string | null;
  font_style: string | null;
  photo_frame: string | null;
  photo_tint: string | null;
  footer_style: string | null;
  rating: number | null;
  subtitle: string | null;
  created_at: string;
  updated_at: string;
}

function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? num : null;
}

function rowToTicket(row: TicketRow): Ticket {
  return {
    id: row.id,
    title: row.title,
    locationName: row.location_name ?? null,
    latitude: toNullableNumber(row.latitude),
    longitude: toNullableNumber(row.longitude),
    memoryDate: row.memory_date,
    quote: row.quote ?? null,
    photoFilename: row.photo_filename,
    paperTheme: isPaperThemeId(row.paper_theme) ? row.paper_theme : 'classic_white',
    category: isTicketCategoryId(row.category) ? row.category : 'everyday',
    ticketStyle: isTicketStyleId(row.ticket_style) ? row.ticket_style : 'scalloped',
    fontStyle: isTicketFontId(row.font_style) ? row.font_style : 'classic',
    photoFrame: isPhotoFrameId(row.photo_frame) ? row.photo_frame : 'sharp',
    photoTint: isPhotoTintId(row.photo_tint) ? row.photo_tint : 'original',
    footerStyle: isTicketFooterStyleId(row.footer_style) ? row.footer_style : 'stamp',
    rating: normalizeRating(toNullableNumber(row.rating)),
    subtitle: row.subtitle ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function ticketToParams(ticket: Ticket): SQLiteBindValue[] {
  return [
    ticket.id,
    ticket.title,
    ticket.locationName ?? null,
    toNullableNumber(ticket.latitude),
    toNullableNumber(ticket.longitude),
    ticket.memoryDate,
    ticket.quote ?? null,
    ticket.photoFilename,
    ticket.paperTheme,
    ticket.category,
    ticket.ticketStyle,
    ticket.fontStyle,
    ticket.photoFrame,
    ticket.photoTint,
    ticket.footerStyle,
    normalizeRating(ticket.rating),
    ticket.subtitle ?? null,
    ticket.createdAt,
    ticket.updatedAt,
  ];
}

// ---------------------------------------------------------------------------
// Ticket CRUD
// ---------------------------------------------------------------------------

export async function getAllTickets(): Promise<Ticket[]> {
  const db = await initDatabase();
  const rows = await db.getAllAsync<TicketRow>(
    'SELECT * FROM tickets ORDER BY memory_date DESC, created_at DESC',
  );
  return rows.map(rowToTicket);
}

export async function getTicketById(id: string): Promise<Ticket | null> {
  const db = await initDatabase();
  const row = await db.getFirstAsync<TicketRow>('SELECT * FROM tickets WHERE id = ?', id);
  return row ? rowToTicket(row) : null;
}

export async function insertTicketRecord(ticket: Ticket): Promise<void> {
  const db = await initDatabase();
  await db.runAsync(
    `INSERT INTO tickets (
      id, title, location_name, latitude, longitude, memory_date, quote,
      photo_filename, paper_theme, category,
      ticket_style, font_style, photo_frame, photo_tint, footer_style,
      rating, subtitle, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ticketToParams(ticket),
  );
}

/**
 * Applies a partial update. Keys explicitly set to `undefined` are ignored; `null` clears
 * nullable fields. `updatedAt` defaults to now. Returns the updated ticket, or `null` if not found.
 */
export async function updateTicketRecord(
  id: string,
  patch: Partial<Omit<Ticket, 'id' | 'createdAt'>>,
): Promise<Ticket | null> {
  const existing = await getTicketById(id);
  if (!existing) return null;

  const definedPatch = Object.fromEntries(
    Object.entries(patch).filter(([, value]) => value !== undefined),
  ) as Partial<Omit<Ticket, 'id' | 'createdAt'>>;

  const merged: Ticket = {
    ...existing,
    ...definedPatch,
    id: existing.id,
    createdAt: existing.createdAt,
    rating: normalizeRating(definedPatch.rating !== undefined ? definedPatch.rating : existing.rating),
    updatedAt: definedPatch.updatedAt ?? new Date().toISOString(),
  };

  const db = await initDatabase();
  await db.runAsync(
    `UPDATE tickets SET
      title = ?, location_name = ?, latitude = ?, longitude = ?, memory_date = ?, quote = ?,
      photo_filename = ?, paper_theme = ?, category = ?,
      ticket_style = ?, font_style = ?, photo_frame = ?, photo_tint = ?, footer_style = ?,
      rating = ?, subtitle = ?, updated_at = ?
    WHERE id = ?`,
    merged.title,
    merged.locationName ?? null,
    toNullableNumber(merged.latitude),
    toNullableNumber(merged.longitude),
    merged.memoryDate,
    merged.quote ?? null,
    merged.photoFilename,
    merged.paperTheme,
    merged.category,
    merged.ticketStyle,
    merged.fontStyle,
    merged.photoFrame,
    merged.photoTint,
    merged.footerStyle,
    merged.rating,
    merged.subtitle ?? null,
    merged.updatedAt,
    id,
  );
  return merged;
}

export async function deleteTicketRecord(id: string): Promise<void> {
  const db = await initDatabase();
  await db.runAsync('DELETE FROM tickets WHERE id = ?', id);
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export async function loadSettings(): Promise<AppSettings> {
  const db = await initDatabase();
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM app_settings');
  const map = new Map(rows.map((r) => [r.key, r.value]));

  const themePreference = map.get('themePreference');
  const accentColor = map.get('accentColor');
  const defaultPaperTheme = map.get('defaultPaperTheme');
  const defaultCategory = map.get('defaultCategory');
  const defaultTicketStyle = map.get('defaultTicketStyle');
  const defaultFontStyle = map.get('defaultFontStyle');
  const hasSeenIntro = map.get('hasSeenIntro');

  return {
    themePreference: isThemePreference(themePreference) ? themePreference : DEFAULT_SETTINGS.themePreference,
    accentColor: isAppAccentId(accentColor) ? accentColor : DEFAULT_SETTINGS.accentColor,
    defaultPaperTheme: isPaperThemeId(defaultPaperTheme) ? defaultPaperTheme : DEFAULT_SETTINGS.defaultPaperTheme,
    defaultCategory: isTicketCategoryId(defaultCategory) ? defaultCategory : DEFAULT_SETTINGS.defaultCategory,
    defaultTicketStyle: isTicketStyleId(defaultTicketStyle)
      ? defaultTicketStyle
      : DEFAULT_SETTINGS.defaultTicketStyle,
    defaultFontStyle: isTicketFontId(defaultFontStyle) ? defaultFontStyle : DEFAULT_SETTINGS.defaultFontStyle,
    hasSeenIntro:
      hasSeenIntro === 'true' ? true : hasSeenIntro === 'false' ? false : DEFAULT_SETTINGS.hasSeenIntro,
  };
}

/**
 * Persists valid keys from `partial` (invalid values are ignored) and returns the full settings.
 */
export async function saveSettings(partial: Partial<AppSettings>): Promise<AppSettings> {
  const db = await initDatabase();
  const entries: [keyof AppSettings, string][] = [];
  if (isThemePreference(partial.themePreference)) entries.push(['themePreference', partial.themePreference]);
  if (isAppAccentId(partial.accentColor)) entries.push(['accentColor', partial.accentColor]);
  if (isPaperThemeId(partial.defaultPaperTheme)) entries.push(['defaultPaperTheme', partial.defaultPaperTheme]);
  if (isTicketCategoryId(partial.defaultCategory)) entries.push(['defaultCategory', partial.defaultCategory]);
  if (isTicketStyleId(partial.defaultTicketStyle)) entries.push(['defaultTicketStyle', partial.defaultTicketStyle]);
  if (isTicketFontId(partial.defaultFontStyle)) entries.push(['defaultFontStyle', partial.defaultFontStyle]);
  if (typeof partial.hasSeenIntro === 'boolean') {
    entries.push(['hasSeenIntro', partial.hasSeenIntro ? 'true' : 'false']);
  }

  if (entries.length > 0) {
    await db.withTransactionAsync(async () => {
      for (const [key, value] of entries) {
        await db.runAsync(
          'INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
          key,
          value,
        );
      }
    });
  }
  return loadSettings();
}
