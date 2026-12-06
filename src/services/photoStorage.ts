/**
 * Persistent photo storage for Memory Ticket.
 *
 * Photos live in `<Paths.document>/tickets/` and are referenced from SQLite by their
 * *relative* filename only (never by absolute URI) so the app sandbox path can change
 * between installs / restores without breaking references.
 *
 * Uses the modern Expo SDK 58 `expo-file-system` object API (`File`, `Directory`, `Paths`).
 * The legacy top-level functions (`documentDirectory`, `copyAsync`, ...) throw at runtime in SDK 58.
 */
import { Directory, File, Paths } from 'expo-file-system';

import { sanitizeFilename } from '@/utils/filename';

const PHOTOS_DIR_NAME = 'tickets';

/**
 * Returns the persistent photos directory, creating it if needed.
 */
export function ensurePhotosDir(): Directory {
  const dir = new Directory(Paths.document, PHOTOS_DIR_NAME);
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

function isAbsoluteUri(value: string): boolean {
  return /^(file|content|ph|assets-library|https?|data):/i.test(value);
}

function photoFile(filename: string): File {
  return new File(ensurePhotosDir(), sanitizeFilename(filename));
}

/**
 * Resolves a stored relative filename into a displayable `file://` URI.
 * Absolute URIs are returned unchanged (defensive: legacy/in-flight values).
 */
export function getPhotoUri(filename: string): string {
  if (!filename) return '';
  if (isAbsoluteUri(filename)) return filename;
  return photoFile(filename).uri;
}

/**
 * Builds a unique `<ticketId>_<timestamp>.jpg` filename that does not collide with existing files.
 */
function buildUniquePhotoFilename(ticketId: string): string {
  const safeId = sanitizeFilename(ticketId) || 'ticket';
  const dir = ensurePhotosDir();
  let stamp = Date.now();
  let name = `${safeId}_${stamp}.jpg`;
  while (new File(dir, name).exists) {
    stamp += 1;
    name = `${safeId}_${stamp}.jpg`;
  }
  return name;
}

/**
 * Copies a photo (e.g. image-picker cache URI, or an existing persisted photo) into persistent
 * storage as `<ticketId>_<timestamp>.jpg`. Returns the relative filename to store in SQLite.
 */
export async function savePhotoFromUri(sourceUri: string, ticketId: string): Promise<string> {
  if (!sourceUri) {
    throw new Error('No photo was provided.');
  }
  const filename = buildUniquePhotoFilename(ticketId);
  const destination = new File(ensurePhotosDir(), filename);
  const source = new File(sourceUri);

  try {
    await source.copy(destination);
  } catch (copyError) {
    // Fallback for URIs where native copy is not supported (e.g. some content:// providers):
    // read the bytes and write them out ourselves.
    try {
      const bytes = await source.bytes();
      if (!destination.exists) destination.create({ intermediates: true, overwrite: true });
      await destination.write(bytes);
    } catch {
      safeDelete(destination);
      const message = copyError instanceof Error ? copyError.message : String(copyError);
      throw new Error(`Could not save the photo: ${message}`);
    }
  }

  if (!destination.exists) {
    throw new Error('Could not save the photo: destination file missing after copy.');
  }
  return filename;
}

/**
 * Writes a base64-encoded photo into persistent storage (used by ZIP restore).
 * The filename is sanitised to a bare basename. Returns the stored relative filename.
 */
export async function savePhotoFromBase64(base64: string, filename: string): Promise<string> {
  const safeName = sanitizeFilename(filename);
  if (!safeName) {
    throw new Error('Invalid photo filename.');
  }
  const file = new File(ensurePhotosDir(), safeName);
  if (!file.exists) {
    file.create({ intermediates: true, overwrite: true });
  }
  await file.write(base64, { encoding: 'base64' });
  return safeName;
}

/**
 * Reads a persisted photo as base64 (used by ZIP export). Returns `null` if the file is missing.
 */
export async function readPhotoAsBase64(filename: string): Promise<string | null> {
  if (!filename) return null;
  try {
    const file = photoFile(filename);
    if (!file.exists) return null;
    return await file.base64();
  } catch {
    return null;
  }
}

function safeDelete(file: File): void {
  try {
    if (file.exists) file.delete();
  } catch {
    // ignore – best effort cleanup
  }
}

/**
 * Deletes a persisted photo. Safe no-op if the file does not exist.
 */
export async function deletePhoto(filename: string): Promise<void> {
  if (!filename || isAbsoluteUri(filename)) return;
  safeDelete(photoFile(filename));
}

/**
 * Whether a persisted photo exists for the given relative filename.
 */
export function photoExists(filename: string): boolean {
  if (!filename) return false;
  try {
    if (isAbsoluteUri(filename)) return new File(filename).exists;
    return photoFile(filename).exists;
  } catch {
    return false;
  }
}

/**
 * Sums the size (bytes) of every file in the photos directory.
 */
export function calculatePhotosTotalBytes(): number {
  try {
    const dir = ensurePhotosDir();
    let total = 0;
    for (const entry of dir.list()) {
      if (entry instanceof File) {
        const size = entry.size;
        if (typeof size === 'number' && Number.isFinite(size)) total += size;
      }
    }
    return total;
  } catch {
    return 0;
  }
}
