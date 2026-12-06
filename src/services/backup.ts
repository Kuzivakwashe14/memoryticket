/**
 * Full ZIP backup / restore.
 *
 * Archive layout:
 *   manifest.json            – BackupManifest (version 1)
 *   photos/<photoFilename>   – raw photo bytes for each ticket
 */
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import JSZip from 'jszip';

import { getAllTickets, insertTicketRecord } from '@/db/database';
import {
  BACKUP_APP_VERSION,
  buildBackupArchive,
  restoreBackupFromZip,
  validateBackupManifest,
} from '@/services/backupArchive';
import { deletePhoto, photoExists, readPhotoAsBase64, savePhotoFromBase64 } from '@/services/photoStorage';
import type { BackupRestoreSummary, Ticket } from '@/types/ticket';

export { BACKUP_APP_VERSION, validateBackupManifest };

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

function backupFilenameFor(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `memory-ticket-backup-${y}${m}${d}.zip`;
}

/**
 * Builds a ZIP containing the manifest + every ticket photo, writes it to the cache directory
 * and opens the share sheet so the user can save it (Drive, Files, email, ...).
 */
export async function exportFullBackupZip(tickets: Ticket[]): Promise<{ filename: string; ticketCount: number }> {
  const now = new Date();
  const bytes = await buildBackupArchive(tickets, readPhotoAsBase64, now);

  const filename = backupFilenameFor(now);
  const file = new File(Paths.cache, filename);
  if (file.exists) file.delete();
  file.create({ intermediates: true, overwrite: true });
  await file.write(bytes);

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('Sharing is not available on this device, so the backup cannot be saved.');
  }
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/zip',
    UTI: 'public.zip-archive',
    dialogTitle: 'Save Memory Ticket backup',
  });

  return { filename, ticketCount: tickets.length };
}

// ---------------------------------------------------------------------------
// Restore
// ---------------------------------------------------------------------------

async function loadZip(zipUri: string): Promise<JSZip> {
  const file = new File(zipUri);
  let zip: JSZip;
  try {
    let data: Uint8Array | string;
    let isBase64 = false;
    try {
      data = await file.bytes();
    } catch {
      data = await file.base64();
      isBase64 = true;
    }
    zip = await JSZip.loadAsync(data, { base64: isBase64 });
  } catch (error) {
    const detail = error instanceof Error ? ` (${error.message})` : '';
    throw new Error(`The selected file is not a readable ZIP backup${detail}.`);
  }
  return zip;
}

/**
 * Restores tickets from a ZIP backup at `zipUri` (local file URI).
 * - Tickets whose id already exists are skipped (`skippedDuplicates`).
 * - Photos are restored from `photos/<photoFilename>`; missing photos are counted (`missingPhotos`)
 *   but the ticket record is still imported.
 */
export async function restoreBackupFromZipUri(zipUri: string): Promise<BackupRestoreSummary> {
  const zip = await loadZip(zipUri);
  return restoreBackupFromZip(zip, {
    getExistingIds: async () => new Set((await getAllTickets()).map((t) => t.id)),
    photoExists,
    savePhotoFromBase64,
    deletePhoto,
    insertTicket: insertTicketRecord,
  });
}

/**
 * Lets the user pick a backup ZIP and restores it. Returns `null` if the picker was cancelled.
 */
export async function pickAndRestoreBackupZip(): Promise<BackupRestoreSummary | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/zip', 'application/x-zip-compressed', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || !result.assets || result.assets.length === 0) return null;

  const asset = result.assets[0];
  try {
    return await restoreBackupFromZipUri(asset.uri);
  } finally {
    // Clean up the cached copy made by the picker.
    try {
      const cached = new File(asset.uri);
      if (asset.uri.startsWith('file:') && cached.exists) cached.delete();
    } catch {
      // ignore
    }
  }
}
