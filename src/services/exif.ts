/**
 * EXIF + location helpers.
 *
 * `parseExifMetadata` is pure (no I/O) and handles the EXIF shapes produced by
 * expo-image-picker on Android (flat `GPSLatitude` / `DateTimeOriginal` keys, numeric or string
 * values) as well as iOS-style nested dictionaries (`{GPS}`, `{Exif}`, `{TIFF}`).
 */
import * as Location from 'expo-location';

import {
  isValidCoordinatePair,
  parseExifMetadata,
  parseGpsCoordinate,
} from '@/services/exifParser';
import type { ExifExtractionResult } from '@/types/ticket';

export { isValidCoordinatePair, parseExifMetadata, parseGpsCoordinate };

const GEOCODE_TIMEOUT_MS = 8000;
const POSITION_TIMEOUT_MS = 15000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, ms);
    promise.then(
      (value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(null);
      },
    );
  });
}

function clean(value: string | null | undefined): string | null {
  const trimmed = (value ?? '').trim();
  return trimmed ? trimmed : null;
}

/**
 * Reverse geocodes coordinates into a concise place label ("District, City", "City", ...).
 * Returns `null` on failure (offline, no geocoder, permission missing, timeout).
 */
export async function reverseGeocodeCoords(
  latitude: number,
  longitude: number,
  options?: { requestPermission?: boolean },
): Promise<string | null> {
  if (!isValidCoordinatePair(latitude, longitude)) return null;
  try {
    // Android's Geocoder rejects with LocationUnauthorizedException if foreground location
    // permission has not been granted yet.
    const existingPerm = await Location.getForegroundPermissionsAsync().catch(() => null);
    if (existingPerm && existingPerm.status !== Location.PermissionStatus.GRANTED) {
      if (!options?.requestPermission) return null;
      const requested = await Location.requestForegroundPermissionsAsync().catch(() => null);
      if (!requested || requested.status !== Location.PermissionStatus.GRANTED) return null;
    }

    const results = await withTimeout(
      Location.reverseGeocodeAsync({ latitude, longitude }),
      GEOCODE_TIMEOUT_MS,
    );
    if (!results || results.length === 0) return null;
    const place = results[0];
    const city = clean(place.city);
    const district = clean(place.district);
    const subregion = clean(place.subregion);
    const name = clean(place.name);
    const region = clean(place.region);
    const country = clean(place.country);

    if (city && district && district.toLowerCase() !== city.toLowerCase()) return `${district}, ${city}`;
    if (city) return city;
    if (subregion) return subregion;
    if (name) return name;
    if (region) return region;
    return country;
  } catch {
    return null;
  }
}

/**
 * Parses EXIF and reverse geocodes the GPS position (if any) into a location name.
 */
export async function extractMetadataFromExif(
  exif: Record<string, unknown> | null | undefined,
): Promise<ExifExtractionResult> {
  const { memoryDate, latitude, longitude } = parseExifMetadata(exif);
  let locationName: string | null = null;
  if (latitude !== null && longitude !== null) {
    locationName = await reverseGeocodeCoords(latitude, longitude);
  }
  return { memoryDate, latitude, longitude, locationName };
}

/**
 * Requests foreground location permission and returns the current position + place name.
 * Returns `null` if permission is denied or no position could be determined.
 */
export async function getCurrentLocationMetadata(): Promise<{
  latitude: number;
  longitude: number;
  locationName: string | null;
} | null> {
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== Location.PermissionStatus.GRANTED) return null;

    let coords: { latitude: number; longitude: number } | null = null;

    const servicesEnabled = await Location.hasServicesEnabledAsync().catch(() => true);
    if (servicesEnabled) {
      const position = await withTimeout(
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        POSITION_TIMEOUT_MS,
      );
      if (position) coords = position.coords;
    }

    if (!coords) {
      const lastKnown = await Location.getLastKnownPositionAsync().catch(() => null);
      if (lastKnown) coords = lastKnown.coords;
    }

    if (!coords || !isValidCoordinatePair(coords.latitude, coords.longitude)) return null;

    const locationName = await reverseGeocodeCoords(coords.latitude, coords.longitude);
    return { latitude: coords.latitude, longitude: coords.longitude, locationName };
  } catch {
    return null;
  }
}
