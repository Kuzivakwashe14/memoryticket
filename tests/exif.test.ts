import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  isValidCoordinatePair,
  parseExifMetadata,
  parseGpsCoordinate,
} from '@/services/exifParser';

function assertAlmostEqual(actual: number | null, expected: number, eps = 1e-6) {
  assert.notEqual(actual, null, `Expected ~${expected}, got null`);
  assert.ok(
    Math.abs((actual as number) - expected) < eps,
    `Expected ${actual} to be within ${eps} of ${expected}`,
  );
}

describe('EXIF parser', () => {
  it('parses decimal numbers and strings', () => {
    assertAlmostEqual(parseGpsCoordinate(35.1709), 35.1709);
    assertAlmostEqual(parseGpsCoordinate(-122.4194), -122.4194);
    assertAlmostEqual(parseGpsCoordinate('35.1709'), 35.1709);
    assertAlmostEqual(parseGpsCoordinate(' -73.9857 '), -73.9857);
  });

  it('parses numeric and rational DMS arrays', () => {
    assertAlmostEqual(parseGpsCoordinate([37, 46, 29.94]), 37.7749833);
    assertAlmostEqual(parseGpsCoordinate(['37/1', '46/1', '2994/100']), 37.7749833);
    assertAlmostEqual(
      parseGpsCoordinate([
        { numerator: 35, denominator: 1 },
        { numerator: 10, denominator: 1 },
        { numerator: 1524, denominator: 100 },
      ]),
      35.1709,
    );
  });

  it('parses Android comma-separated rationals and free-form DMS strings', () => {
    assertAlmostEqual(parseGpsCoordinate('37/1,46/1,2994/100'), 37.7749833);
    assertAlmostEqual(parseGpsCoordinate('37/1, 46/1, 2994/100,'), 37.7749833);
    assertAlmostEqual(parseGpsCoordinate('37 deg 46\' 29.94"'), 37.7749833);
    assertAlmostEqual(parseGpsCoordinate('37°46\'29.94"S'), -37.7749833);
    assertAlmostEqual(parseGpsCoordinate('122°25\'9.84"W'), -122.4194);
  });

  it('rejects malformed coordinates and division by zero', () => {
    assert.equal(parseGpsCoordinate(null), null);
    assert.equal(parseGpsCoordinate(undefined), null);
    assert.equal(parseGpsCoordinate(''), null);
    assert.equal(parseGpsCoordinate([]), null);
    assert.equal(parseGpsCoordinate('10/0'), null);
    assert.equal(parseGpsCoordinate({ numerator: 10, denominator: 0 }), null);
    assert.equal(parseGpsCoordinate({ numerator: null, denominator: 1 }), null);
    assert.equal(parseGpsCoordinate('not a coordinate'), null);
  });

  it('extracts Android flat EXIF and applies S/W refs without double-negation', () => {
    const parsed = parseExifMetadata({
      DateTimeOriginal: '2025:05:08 15:20:00',
      GPSLatitude: -33.8688,
      GPSLatitudeRef: 'S',
      GPSLongitude: 151.2093,
      GPSLongitudeRef: 'E',
    });

    assert.equal(parsed.memoryDate, '2025-05-08');
    assertAlmostEqual(parsed.latitude, -33.8688);
    assertAlmostEqual(parsed.longitude, 151.2093);

    const positiveWithSouthWest = parseExifMetadata({
      DateTimeOriginal: '2024:11:02 09:00:00',
      GPSLatitude: '33/1,52/1,768/100',
      GPSLatitudeRef: 'S',
      GPSLongitude: '70/1,40/1,60/10',
      GPSLongitudeRef: 'W',
    });
    assertAlmostEqual(positiveWithSouthWest.latitude, -33.8688);
    assertAlmostEqual(positiveWithSouthWest.longitude, -70.6683333);
  });

  it('extracts iOS nested {Exif}/{TIFF}/{GPS} dictionaries with date priority', () => {
    const parsed = parseExifMetadata({
      '{TIFF}': { DateTime: '2024:01:01 00:00:00' },
      '{Exif}': {
        DateTimeDigitized: '2024:02:02 00:00:00',
        DateTimeOriginal: '2024:03:03 12:00:00',
      },
      '{GPS}': {
        Latitude: 35.6762,
        LatitudeRef: 'N',
        Longitude: 139.6503,
        LongitudeRef: 'E',
      },
    });

    assert.equal(parsed.memoryDate, '2024-03-03');
    assertAlmostEqual(parsed.latitude, 35.6762);
    assertAlmostEqual(parsed.longitude, 139.6503);
  });

  it('rejects Null Island (0, 0) and out-of-range coordinates while preserving date', () => {
    const nullIsland = parseExifMetadata({
      DateTimeOriginal: '2025:01:15 10:00:00',
      GPSLatitude: 0,
      GPSLongitude: 0,
    });
    assert.deepEqual(nullIsland, {
      memoryDate: '2025-01-15',
      latitude: null,
      longitude: null,
    });

    const outOfRange = parseExifMetadata({
      DateTimeOriginal: '2025:01:15 10:00:00',
      GPSLatitude: 91.5,
      GPSLongitude: 10,
    });
    assert.deepEqual(outOfRange, {
      memoryDate: '2025-01-15',
      latitude: null,
      longitude: null,
    });

    // Real coordinates on the equator (Quito) should remain valid
    assert.equal(isValidCoordinatePair(0, -78.4678), true);
    assert.equal(isValidCoordinatePair(0, 0), false);
    assert.equal(isValidCoordinatePair(0, 181), false);
  });
});
