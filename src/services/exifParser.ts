import { parseExifDateToIso } from '@/utils/date';

type ExifRecord = Record<string, unknown>;

function asRecord(value: unknown): ExifRecord | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as ExifRecord)
    : null;
}

/** Returns the first non-empty value found for any of `keys` across the given dictionaries. */
function pick(sources: (ExifRecord | null)[], keys: string[]): unknown {
  for (const source of sources) {
    if (!source) continue;
    for (const key of keys) {
      const value = source[key];
      if (value !== undefined && value !== null && value !== '') return value;
    }
  }
  return undefined;
}

function toFiniteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? num : null;
}

/** Parses a single rational/number component: 12, "12", "1234/100", {numerator, denominator}. */
function parseRational(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const fraction = /^(-?\d+(?:\.\d+)?)\s*\/\s*(-?\d+(?:\.\d+)?)$/.exec(trimmed);
    if (fraction) {
      const den = Number(fraction[2]);
      if (den === 0) return null;
      return Number(fraction[1]) / den;
    }
    const num = Number(trimmed);
    return Number.isFinite(num) ? num : null;
  }
  const record = asRecord(value);
  if (record && 'numerator' in record && 'denominator' in record) {
    const num = toFiniteNumber(record.numerator);
    const den = toFiniteNumber(record.denominator);
    if (num === null || den === null || den === 0) return null;
    return num / den;
  }
  return null;
}

function dmsToDecimal(parts: (number | null)[]): number | null {
  if (parts.length === 0) return null;
  const [deg, min = 0, sec = 0] = parts;
  if (deg === null || deg === undefined || min === null || sec === null) return null;
  const sign = deg < 0 ? -1 : 1;
  return sign * (Math.abs(deg) + Math.abs(min) / 60 + Math.abs(sec) / 3600);
}

/**
 * Parses a GPS coordinate value into decimal degrees. Supports:
 * - numbers (decimal degrees, possibly already signed)
 * - decimal strings ("37.7749", "-122.41")
 * - DMS arrays ([37, 46, 29.94] or ["37/1", "46/1", "2994/100"])
 * - DMS strings ("37/1,46/1,2994/100", "37 deg 46' 29.94\"", "37°46'29.94\"N")
 */
export function parseGpsCoordinate(value: unknown): number | null {
  if (value === null || value === undefined) return null;

  if (Array.isArray(value)) {
    if (value.length === 0) return null;
    return dmsToDecimal(value.slice(0, 3).map(parseRational));
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const direct = parseRational(trimmed);
    if (direct !== null) return direct;

    // Comma separated rationals (Android ExifInterface raw format)
    if (trimmed.includes(',')) {
      const segments = trimmed
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 3);
      if (segments.length === 0) return null;
      return dmsToDecimal(segments.map(parseRational));
    }

    // Free-form DMS: pull out the numbers in order.
    const numbers = trimmed.match(/-?\d+(?:\.\d+)?(?:\s*\/\s*\d+(?:\.\d+)?)?/g);
    if (numbers && numbers.length > 0) {
      const decimal = dmsToDecimal(numbers.slice(0, 3).map(parseRational));
      if (decimal === null) return null;
      // Embedded hemisphere letter, e.g. "37°46'29.94\"S"
      if (/[SW]\s*$/i.test(trimmed)) return -Math.abs(decimal);
      return decimal;
    }
    return null;
  }

  return parseRational(value);
}

/** Applies hemisphere ref without double-negating already-negative values. */
function applyRef(value: number, ref: unknown, negativeRef: 'S' | 'W'): number {
  if (typeof ref === 'string' && ref.trim().toUpperCase().startsWith(negativeRef)) {
    return -Math.abs(value);
  }
  return value;
}

export function isValidCoordinatePair(lat: number | null, lng: number | null): lat is number {
  if (lat === null || lng === null) return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return false;
  if (Math.abs(lat) < 1e-7 && Math.abs(lng) < 1e-7) return false; // "Null Island" = missing GPS
  return true;
}

/**
 * Pure EXIF parser: extracts the memory date (YYYY-MM-DD) and signed decimal GPS coordinates.
 */
export function parseExifMetadata(exif: Record<string, unknown> | null | undefined): {
  memoryDate: string | null;
  latitude: number | null;
  longitude: number | null;
} {
  const root = asRecord(exif);
  if (!root) return { memoryDate: null, latitude: null, longitude: null };

  const exifDict = asRecord(root['{Exif}']);
  const tiffDict = asRecord(root['{TIFF}']);
  const gpsDict = asRecord(root['{GPS}']);

  // --- Date ---
  let memoryDate: string | null = null;
  const dateCandidates: [ExifRecord | null, string][] = [
    [root, 'DateTimeOriginal'],
    [exifDict, 'DateTimeOriginal'],
    [root, 'DateTimeDigitized'],
    [exifDict, 'DateTimeDigitized'],
    [root, 'DateTime'],
    [tiffDict, 'DateTime'],
  ];
  for (const [source, key] of dateCandidates) {
    if (!source) continue;
    const parsed = parseExifDateToIso(source[key]);
    if (parsed) {
      memoryDate = parsed;
      break;
    }
  }

  // --- GPS ---
  const rawLat = pick([root, gpsDict], ['GPSLatitude', 'Latitude']);
  const rawLng = pick([root, gpsDict], ['GPSLongitude', 'Longitude']);
  const latRef = pick([root, gpsDict], ['GPSLatitudeRef', 'LatitudeRef']);
  const lngRef = pick([root, gpsDict], ['GPSLongitudeRef', 'LongitudeRef']);

  let latitude = parseGpsCoordinate(rawLat);
  let longitude = parseGpsCoordinate(rawLng);
  if (latitude !== null) latitude = applyRef(latitude, latRef, 'S');
  if (longitude !== null) longitude = applyRef(longitude, lngRef, 'W');

  if (!isValidCoordinatePair(latitude, longitude)) {
    return { memoryDate, latitude: null, longitude: null };
  }
  return { memoryDate, latitude, longitude };
}
