import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';

import {
  BACKUP_APP_VERSION,
  MANIFEST_NAME,
  PHOTOS_FOLDER,
  buildBackupArchive,
  locateManifest,
  restoreBackupFromZip,
  validateBackupManifest,
} from '@/services/backupArchive';
import { sanitizeFilename } from '@/utils/filename';
import type { Ticket } from '@/types/ticket';

describe('backup validation, sanitization & JSZip round-trip', () => {
  it('sanitizes traversal paths and dot-only filenames', () => {
    assert.equal(sanitizeFilename('../../../etc/passwd'), 'passwd');
    assert.equal(sanitizeFilename('..\\..\\secret.jpg'), 'secret.jpg');
    assert.equal(sanitizeFilename('my photo (1).jpg'), 'my_photo__1_.jpg');
    assert.equal(sanitizeFilename('.'), '');
    assert.equal(sanitizeFilename('..'), '');
    assert.equal(sanitizeFilename('...'), '');
    assert.equal(sanitizeFilename('....'), '');
    assert.equal(sanitizeFilename('folder/'), '');
  });

  it('validates and normalizes both v1 legacy and v1.1 customized manifests', () => {
    const manifest = validateBackupManifest({
      version: 1,
      exportedAt: '2026-01-01T00:00:00.000Z',
      appVersion: '1.0.0',
      tickets: [
        // v1 legacy shape (no v1.1 fields) + invalid coordinate/theme fallbacks
        {
          id: 't-1',
          title: 'Sunset Pier',
          locationName: '  Santa Monica  ',
          latitude: 120, // out of range -> both lat/lng null
          longitude: -118.49,
          memoryDate: '2025:05:08 18:30:00',
          quote: '   ',
          photoFilename: '../../photos/sunset.jpg',
          paperTheme: 'nonexistent_paper',
          category: 'nonexistent_category',
        },
        // v1.1 shape with invalid customization values falling back cleanly
        {
          id: 't-2',
          title: 'Tokyo Tower',
          latitude: 35.6586,
          longitude: 139.7454,
          memoryDate: '2024-10-12',
          photoFilename: 'tokyo.jpg',
          paperTheme: 'midnight',
          category: 'travel',
          ticketStyle: 'unknown_style',
          fontStyle: 'unknown_font',
          photoFrame: 'unknown_frame',
          photoTint: 'unknown_tint',
          footerStyle: 'unknown_footer',
          rating: 7,
          subtitle: '   ',
        },
        // v1.1 shape with valid customization fields
        {
          id: 't-3',
          title: 'Late Screening',
          locationName: 'Cinema Paradiso',
          latitude: null,
          longitude: null,
          memoryDate: '2025-11-22',
          quote: 'midnight 35mm print',
          photoFilename: 'screening.jpg',
          paperTheme: 'ink_navy',
          category: 'film',
          ticketStyle: 'cinema',
          fontStyle: 'editorial',
          photoFrame: 'film',
          photoTint: 'warm_film',
          footerStyle: 'barcode',
          rating: 5,
          subtitle: '  ADMIT ONE  ',
        },
      ],
    });

    assert.equal(manifest.version, 1);
    assert.equal(manifest.tickets.length, 3);

    const [t1, t2, t3] = manifest.tickets;
    assert.equal(t1.locationName, 'Santa Monica');
    assert.equal(t1.latitude, null);
    assert.equal(t1.longitude, null);
    assert.equal(t1.memoryDate, '2025-05-08');
    assert.equal(t1.quote, null);
    assert.equal(t1.photoFilename, 'sunset.jpg');
    assert.equal(t1.paperTheme, 'classic_white');
    assert.equal(t1.category, 'everyday');
    assert.equal(t1.ticketStyle, 'scalloped');
    assert.equal(t1.fontStyle, 'classic');
    assert.equal(t1.photoFrame, 'sharp');
    assert.equal(t1.photoTint, 'original');
    assert.equal(t1.footerStyle, 'stamp');
    assert.equal(t1.rating, null);
    assert.equal(t1.subtitle, null);

    assert.equal(t2.latitude, 35.6586);
    assert.equal(t2.longitude, 139.7454);
    assert.equal(t2.paperTheme, 'midnight');
    assert.equal(t2.category, 'travel');
    assert.equal(t2.ticketStyle, 'scalloped');
    assert.equal(t2.fontStyle, 'classic');
    assert.equal(t2.photoFrame, 'sharp');
    assert.equal(t2.photoTint, 'original');
    assert.equal(t2.footerStyle, 'stamp');
    assert.equal(t2.rating, null);
    assert.equal(t2.subtitle, null);

    assert.equal(t3.paperTheme, 'ink_navy');
    assert.equal(t3.category, 'film');
    assert.equal(t3.ticketStyle, 'cinema');
    assert.equal(t3.fontStyle, 'editorial');
    assert.equal(t3.photoFrame, 'film');
    assert.equal(t3.photoTint, 'warm_film');
    assert.equal(t3.footerStyle, 'barcode');
    assert.equal(t3.rating, 5);
    assert.equal(t3.subtitle, 'ADMIT ONE');
  });

  it('rejects malformed backup manifests', () => {
    assert.throws(() => validateBackupManifest(null), /not a JSON object/);
    assert.throws(() => validateBackupManifest({ version: 2, tickets: [] }), /Unsupported backup version/);
    assert.throws(() => validateBackupManifest({ version: 1, tickets: 'nope' }), /no tickets list/);
    assert.throws(
      () => validateBackupManifest({ version: 1, tickets: [{ title: 'No ID', memoryDate: '2025-01-01', photoFilename: 'a.jpg' }] }),
      /missing an id/,
    );
    assert.throws(
      () => validateBackupManifest({ version: 1, tickets: [{ id: '1', memoryDate: '2025-01-01', photoFilename: 'a.jpg' }] }),
      /missing a title/,
    );
    assert.throws(
      () => validateBackupManifest({ version: 1, tickets: [{ id: '1', title: 'Bad date', memoryDate: '2025-02-30', photoFilename: 'a.jpg' }] }),
      /invalid memory date/,
    );
    assert.throws(
      () => validateBackupManifest({ version: 1, tickets: [{ id: '1', title: 'Traversal', memoryDate: '2025-01-01', photoFilename: '...' }] }),
      /missing a photo filename/,
    );
  });

  it('performs real v1.1 JSZip write + read round-trip preserving all customization fields', async () => {
    const tickets: Ticket[] = [
      {
        id: 'dup-1',
        title: 'Already Exists',
        locationName: 'Kyoto',
        latitude: 35.0116,
        longitude: 135.7681,
        memoryDate: '2024-04-01',
        quote: 'cherry blossoms',
        photoFilename: 'dup_1.jpg',
        paperTheme: 'warm_cream',
        category: 'travel',
        ticketStyle: 'scalloped',
        fontStyle: 'classic',
        photoFrame: 'sharp',
        photoTint: 'original',
        footerStyle: 'stamp',
        rating: 4,
        subtitle: null,
        createdAt: '2024-04-01T10:00:00.000Z',
        updatedAt: '2024-04-01T10:00:00.000Z',
      },
      {
        id: 'new-1',
        title: 'Fresh Memory',
        locationName: 'Seoul',
        latitude: 37.5665,
        longitude: 126.978,
        memoryDate: '2025-09-10',
        quote: 'midnight street food',
        photoFilename: 'shared_name.jpg',
        paperTheme: 'soft_sage',
        category: 'food',
        ticketStyle: 'postage',
        fontStyle: 'handwritten',
        photoFrame: 'mat',
        photoTint: 'golden_hour',
        footerStyle: 'barcode',
        rating: 5,
        subtitle: 'NIGHT MARKET',
        createdAt: '2025-09-10T12:00:00.000Z',
        updatedAt: '2025-09-10T12:00:00.000Z',
      },
      {
        id: 'new-2',
        title: 'Missing Photo Ticket',
        locationName: null,
        latitude: null,
        longitude: null,
        memoryDate: '2025-10-01',
        quote: 'text only fallback',
        photoFilename: 'missing.jpg',
        paperTheme: 'classic_white',
        category: 'everyday',
        ticketStyle: 'boarding',
        fontStyle: 'modern',
        photoFrame: 'rounded',
        photoTint: 'cool_fade',
        footerStyle: 'minimal',
        rating: 3,
        subtitle: 'SEAT 12A',
        createdAt: '2025-10-01T08:00:00.000Z',
        updatedAt: '2025-10-01T08:00:00.000Z',
      },
    ];

    const fakePhotoBytes = Buffer.from('fake-jpeg-binary-payload').toString('base64');
    const sourcePhotos = new Map<string, string>([
      ['dup_1.jpg', fakePhotoBytes],
      ['shared_name.jpg', fakePhotoBytes],
    ]);

    const archiveBytes = await buildBackupArchive(
      tickets,
      async (name) => sourcePhotos.get(name) ?? null,
      new Date('2026-06-01T00:00:00.000Z'),
    );

    const loadedZip = await JSZip.loadAsync(archiveBytes);
    const located = locateManifest(loadedZip);
    assert.ok(located);
    const parsedManifest = JSON.parse(await located.entry.async('string'));
    assert.equal(parsedManifest.appVersion, BACKUP_APP_VERSION);
    assert.ok(loadedZip.file(`${PHOTOS_FOLDER}/shared_name.jpg`));

    // Restore into simulated target DB/disk where 'dup-1' and filename 'shared_name.jpg' already exist
    const existingIds = new Set(['dup-1']);
    const savedPhotos = new Map<string, string>([['shared_name.jpg', 'existing-bytes']]);
    const inserted: Ticket[] = [];

    const summary = await restoreBackupFromZip(loadedZip, {
      getExistingIds: async () => new Set(existingIds),
      photoExists: (name) => savedPhotos.has(name),
      savePhotoFromBase64: async (b64, name) => {
        savedPhotos.set(name, b64);
        return name;
      },
      deletePhoto: async (name) => {
        savedPhotos.delete(name);
      },
      insertTicket: async (ticket) => {
        inserted.push(ticket);
      },
    });

    assert.deepEqual(summary, {
      importedCount: 2,
      skippedDuplicates: 1,
      missingPhotos: 1,
    });
    assert.equal(inserted.length, 2);

    assert.equal(inserted[0].id, 'new-1');
    assert.notEqual(inserted[0].photoFilename, 'shared_name.jpg');
    assert.match(inserted[0].photoFilename, /^new-1_\d+_restored\.jpg$/);
    assert.equal(savedPhotos.get(inserted[0].photoFilename), fakePhotoBytes);
    assert.equal(inserted[0].ticketStyle, 'postage');
    assert.equal(inserted[0].fontStyle, 'handwritten');
    assert.equal(inserted[0].photoFrame, 'mat');
    assert.equal(inserted[0].photoTint, 'golden_hour');
    assert.equal(inserted[0].footerStyle, 'barcode');
    assert.equal(inserted[0].rating, 5);
    assert.equal(inserted[0].subtitle, 'NIGHT MARKET');

    assert.equal(inserted[1].id, 'new-2');
    assert.equal(inserted[1].ticketStyle, 'boarding');
    assert.equal(inserted[1].fontStyle, 'modern');
    assert.equal(inserted[1].photoFrame, 'rounded');
    assert.equal(inserted[1].photoTint, 'cool_fade');
    assert.equal(inserted[1].footerStyle, 'minimal');
    assert.equal(inserted[1].rating, 3);
    assert.equal(inserted[1].subtitle, 'SEAT 12A');
  });

  it('restores v1 legacy ZIP backups (defaulting the 7 new fields) even inside a nested folder while ignoring __MACOSX', async () => {
    const zip = new JSZip();
    zip.file('__MACOSX/manifest.json', 'junk');
    zip.file(
      `my-backup/${MANIFEST_NAME}`,
      JSON.stringify({
        version: 1,
        exportedAt: '2026-01-01T00:00:00.000Z',
        appVersion: '1.0.0',
        tickets: [
          {
            id: 'nested-v1',
            title: 'Legacy V1 Stub',
            locationName: 'Paris',
            latitude: 48.8566,
            longitude: 2.3522,
            memoryDate: '2024-06-15',
            quote: 'river walk',
            photoFilename: 'nested.jpg',
            paperTheme: 'warm_cream',
            category: 'travel',
            createdAt: '2024-06-15T12:00:00.000Z',
            updatedAt: '2024-06-15T12:00:00.000Z',
          },
        ],
      }),
    );
    zip.file(`my-backup/${PHOTOS_FOLDER}/nested.jpg`, Buffer.from('abc').toString('base64'), {
      base64: true,
    });

    const bytes = await zip.generateAsync({ type: 'uint8array' });
    const reloaded = await JSZip.loadAsync(bytes);
    const saved = new Map<string, string>();
    const inserted: Ticket[] = [];

    const summary = await restoreBackupFromZip(reloaded, {
      getExistingIds: async () => new Set(),
      photoExists: (n) => saved.has(n),
      savePhotoFromBase64: async (b64, n) => {
        saved.set(n, b64);
        return n;
      },
      deletePhoto: async (n) => {
        saved.delete(n);
      },
      insertTicket: async (t) => {
        inserted.push(t);
      },
    });

    assert.deepEqual(summary, { importedCount: 1, skippedDuplicates: 0, missingPhotos: 0 });
    assert.equal(inserted.length, 1);
    assert.equal(inserted[0].photoFilename, 'nested.jpg');
    assert.equal(inserted[0].paperTheme, 'warm_cream');
    assert.equal(inserted[0].category, 'travel');
    assert.equal(inserted[0].ticketStyle, 'scalloped');
    assert.equal(inserted[0].fontStyle, 'classic');
    assert.equal(inserted[0].photoFrame, 'sharp');
    assert.equal(inserted[0].photoTint, 'original');
    assert.equal(inserted[0].footerStyle, 'stamp');
    assert.equal(inserted[0].rating, null);
    assert.equal(inserted[0].subtitle, null);
  });
});
