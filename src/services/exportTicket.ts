/**
 * Ticket PNG export: save to gallery + system share sheet.
 *
 * SDK 58 nuance: the root `expo-media-library` export is the new object API (`Asset`, `Album`).
 * The legacy functions (`createAssetAsync`, `saveToLibraryAsync`, `createAlbumAsync`, ...) are still
 * typed on the root module but are deprecated and THROW at runtime, so we use `Asset.create()` /
 * `Album.get()` / `Album.create()` instead.
 */
import { Album, Asset, requestPermissionsAsync } from 'expo-media-library';
import * as Sharing from 'expo-sharing';

export const TICKET_ALBUM_NAME = 'Memory Tickets';

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Saves a rendered ticket PNG (local `file://` URI, e.g. from react-native-view-shot) to the
 * device gallery, inside the "Memory Tickets" album when possible.
 */
export async function saveTicketImageToGallery(
  pngUri: string,
): Promise<{ saved: boolean; albumName: string; message?: string }> {
  const albumName = TICKET_ALBUM_NAME;
  if (!pngUri) {
    return { saved: false, albumName, message: 'Nothing to save yet.' };
  }

  // Write-only access is enough to add images to MediaStore. Omitting granular read permissions
  // avoids triggering Expo Go's Android photo-read exception while skipping read prompts on Android 13+.
  let granted = false;
  try {
    const permission = await requestPermissionsAsync(true);
    granted = permission.granted || permission.status === 'granted';
  } catch (error) {
    return { saved: false, albumName, message: `Could not request gallery permission: ${errorMessage(error)}` };
  }
  if (!granted) {
    return {
      saved: false,
      albumName,
      message: 'Gallery permission was denied. Enable photo access in system settings to save tickets.',
    };
  }

  // 1) Preferred: put the image straight into the "Memory Tickets" album.
  //    On Android an album is a MediaStore bucket/folder; looking it up may fail with write-only
  //    access (scoped storage), in which case we create it, which reuses the same folder.
  try {
    let album: Album | null = null;
    try {
      album = await Album.get(albumName);
    } catch {
      album = null;
    }

    if (album) {
      await Asset.create(pngUri, album);
    } else {
      await Album.create(albumName, [pngUri], false);
    }
    return { saved: true, albumName };
  } catch {
    // fall through to plain save
  }

  // 2) Fallback: save to the default gallery location without an album.
  try {
    await Asset.create(pngUri);
    return {
      saved: true,
      albumName,
      message: `Saved to your gallery (could not add it to the "${albumName}" album).`,
    };
  } catch (error) {
    return { saved: false, albumName, message: `Could not save the ticket: ${errorMessage(error)}` };
  }
}

/**
 * Opens the system share sheet for a rendered ticket PNG.
 */
export async function shareTicketImage(pngUri: string, title?: string): Promise<void> {
  if (!pngUri) throw new Error('Nothing to share yet.');
  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new Error('Sharing is not available on this device.');
  }
  await Sharing.shareAsync(pngUri, {
    mimeType: 'image/png',
    UTI: 'public.png',
    dialogTitle: title ? `Share "${title}"` : 'Share memory ticket',
  });
}
