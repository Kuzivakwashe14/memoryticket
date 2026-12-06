import JSZip from 'jszip';

import {
  isPaperThemeId,
  isPhotoFrameId,
  isPhotoTintId,
  isTicketCategoryId,
  isTicketFontId,
  isTicketFooterStyleId,
  isTicketStyleId,
  normalizeRating,
} from '@/db/ticketQueries';
import type { BackupManifest, BackupRestoreSummary, Ticket } from '@/types/ticket';
import { parseExifDateToIso } from '@/utils/date';
import { sanitizeFilename } from '@/utils/filename';

export const BACKUP_APP_VERSION = '1.0.0';
export const MANIFEST_NAME = 'manifest.json';
export const PHOTOS_FOLDER = 'photos';

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function optionalString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function optionalCoordinate(value: unknown, limit: number): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || Math.abs(num) > limit) return null;
  return num;
}

function basename(value: string): string {
  return (value.split(/[\\/]/).pop() ?? '').trim();
}

function validateTicket(raw: unknown, index: number, fallbackTimestamp: string): Ticket {
  const where = `Ticket #${index + 1}`;
  if (!isObject(raw)) throw new Error(`${where} is not an object.`);

  const id = optionalString(raw.id);
  if (!id) throw new Error(`${where} is missing an id.`);

  if (typeof raw.title !== 'string') throw new Error(`${where} is missing a title.`);

  const memoryDate = parseExifDateToIso(raw.memoryDate);
  if (!memoryDate) throw new Error(`${where} has an invalid memory date.`);

  const photoFilename = typeof raw.photoFilename === 'string' ? basename(raw.photoFilename) : '';
  if (!photoFilename || /^\.+$/.test(photoFilename)) {
    throw new Error(`${where} is missing a photo filename.`);
  }

  let latitude = optionalCoordinate(raw.latitude, 90);
  let longitude = optionalCoordinate(raw.longitude, 180);
  if (latitude === null || longitude === null) {
    latitude = null;
    longitude = null;
  }

  const createdAt = optionalString(raw.createdAt) ?? fallbackTimestamp;
  const updatedAt = optionalString(raw.updatedAt) ?? createdAt;

  return {
    id,
    title: raw.title,
    locationName: optionalString(raw.locationName),
    latitude,
    longitude,
    memoryDate,
    quote: optionalString(raw.quote),
    photoFilename,
    paperTheme: isPaperThemeId(raw.paperTheme) ? raw.paperTheme : 'classic_white',
    category: isTicketCategoryId(raw.category) ? raw.category : 'everyday',
    ticketStyle: isTicketStyleId(raw.ticketStyle) ? raw.ticketStyle : 'scalloped',
    fontStyle: isTicketFontId(raw.fontStyle) ? raw.fontStyle : 'classic',
    photoFrame: isPhotoFrameId(raw.photoFrame) ? raw.photoFrame : 'sharp',
    photoTint: isPhotoTintId(raw.photoTint) ? raw.photoTint : 'original',
    footerStyle: isTicketFooterStyleId(raw.footerStyle) ? raw.footerStyle : 'stamp',
    rating: normalizeRating(raw.rating),
    subtitle: optionalString(raw.subtitle),
    createdAt,
    updatedAt,
  };
}

/**
 * Validates and normalises a parsed `manifest.json`. Throws a descriptive `Error` when the
 * structure is invalid. Optional ticket fields are normalised (unknown paper/category → defaults,
 * out-of-range coordinates → null, photo filenames reduced to bare basenames).
 */
export function validateBackupManifest(raw: unknown): BackupManifest {
  if (!isObject(raw)) throw new Error('Backup manifest is not a JSON object.');
  if (raw.version !== 1) {
    throw new Error(`Unsupported backup version: ${String(raw.version)}. Expected version 1.`);
  }
  if (!Array.isArray(raw.tickets)) throw new Error('Backup manifest has no tickets list.');

  const exportedAt = optionalString(raw.exportedAt) ?? new Date().toISOString();
  const appVersion = optionalString(raw.appVersion) ?? 'unknown';
  const tickets = raw.tickets.map((t, i) => validateTicket(t, i, exportedAt));

  return { version: 1, exportedAt, appVersion, tickets };
}

/** Finds manifest.json at the root, or inside a single top-level folder (re-zipped backups). */
export function locateManifest(zip: JSZip): { entry: JSZip.JSZipObject; prefix: string } | null {
  const root = zip.file(MANIFEST_NAME);
  if (root) return { entry: root, prefix: '' };
  const nested = zip
    .file(/(^|[\\/])manifest\.json$/)
    .filter((e) => !e.dir && !e.name.startsWith('__MACOSX/'))
    .sort((a, b) => a.name.length - b.name.length);
  if (nested.length === 0) return null;
  const entry = nested[0];
  return { entry, prefix: entry.name.slice(0, entry.name.length - MANIFEST_NAME.length) };
}

function findPhotoEntry(zip: JSZip, prefix: string, photoFilename: string): JSZip.JSZipObject | null {
  const forward = zip.file(`${prefix}${PHOTOS_FOLDER}/${photoFilename}`);
  if (forward) return forward;
  return zip.file(`${prefix}${PHOTOS_FOLDER}\\${photoFilename}`);
}

export interface BackupArchiveDeps {
  getExistingIds: () => Promise<Set<string>>;
  photoExists: (filename: string) => boolean;
  savePhotoFromBase64: (base64: string, filename: string) => Promise<string>;
  deletePhoto: (filename: string) => Promise<void>;
  insertTicket: (ticket: Ticket) => Promise<void>;
}

/**
 * Builds a JSZip archive in memory containing `manifest.json` and `photos/<filename>` entries.
 */
export async function buildBackupArchive(
  tickets: Ticket[],
  readPhotoBase64: (filename: string) => Promise<string | null>,
  exportedAt: Date = new Date(),
): Promise<Uint8Array> {
  const manifest: BackupManifest = {
    version: 1,
    exportedAt: exportedAt.toISOString(),
    appVersion: BACKUP_APP_VERSION,
    tickets,
  };

  const zip = new JSZip();
  zip.file(MANIFEST_NAME, JSON.stringify(manifest, null, 2), { compression: 'DEFLATE' });

  const added = new Set<string>();
  for (const ticket of tickets) {
    const safeName = sanitizeFilename(ticket.photoFilename);
    if (!safeName || added.has(safeName)) continue;
    const base64 = await readPhotoBase64(ticket.photoFilename);
    if (base64) {
      // JPEGs are already compressed – STORE keeps export fast on-device.
      zip.file(`${PHOTOS_FOLDER}/${ticket.photoFilename}`, base64, {
        base64: true,
        binary: true,
        compression: 'STORE',
      });
      added.add(safeName);
    }
  }

  return zip.generateAsync({ type: 'uint8array' });
}

function uniqueRestoredFilename(ticket: Ticket, exists: (filename: string) => boolean): string {
  const safeBase = sanitizeFilename(ticket.photoFilename);
  if (safeBase && !exists(safeBase)) return safeBase;
  const sourceName = safeBase || `${ticket.id}.jpg`;
  const dot = sourceName.lastIndexOf('.');
  const ext = dot > 0 ? sourceName.slice(dot) : '.jpg';
  const safeId = sanitizeFilename(ticket.id) || 'ticket';
  let stamp = Date.now();
  let candidate = `${safeId}_${stamp}_restored${ext}`;
  while (exists(candidate)) {
    stamp += 1;
    candidate = `${safeId}_${stamp}_restored${ext}`;
  }
  return candidate;
}

/**
 * Restores a validated backup ZIP instance using injected storage/DB operations.
 */
export async function restoreBackupFromZip(
  zip: JSZip,
  deps: BackupArchiveDeps,
): Promise<BackupRestoreSummary> {
  const located = locateManifest(zip);
  if (!located) throw new Error('This ZIP does not contain a Memory Ticket manifest.json.');

  let parsed: unknown;
  try {
    parsed = JSON.parse(await located.entry.async('string'));
  } catch {
    throw new Error('The backup manifest.json is corrupted (invalid JSON).');
  }
  const manifest = validateBackupManifest(parsed);

  const existingIds = await deps.getExistingIds();
  const summary: BackupRestoreSummary = { importedCount: 0, skippedDuplicates: 0, missingPhotos: 0 };

  for (const ticket of manifest.tickets) {
    if (existingIds.has(ticket.id)) {
      summary.skippedDuplicates += 1;
      continue;
    }

    let photoFilename = sanitizeFilename(ticket.photoFilename) || ticket.photoFilename;
    let restoredPhoto: string | null = null;
    const photoEntry = findPhotoEntry(zip, located.prefix, ticket.photoFilename);

    try {
      if (photoEntry) {
        const base64 = await photoEntry.async('base64');
        restoredPhoto = await deps.savePhotoFromBase64(
          base64,
          uniqueRestoredFilename(ticket, deps.photoExists),
        );
        photoFilename = restoredPhoto;
      }

      await deps.insertTicket({ ...ticket, photoFilename });
      existingIds.add(ticket.id);
      summary.importedCount += 1;
      if (!photoEntry) summary.missingPhotos += 1;
    } catch (error) {
      if (restoredPhoto) await deps.deletePhoto(restoredPhoto);
      console.warn(`[backup] Failed to restore ticket ${ticket.id}:`, error);
    }
  }

  return summary;
}
