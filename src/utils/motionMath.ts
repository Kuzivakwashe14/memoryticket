/**
 * Pure gesture physics helpers shared by UI-thread worklets and unit tests.
 */

/**
 * Projects where a flick would come to rest under exponential deceleration.
 * `velocity` is in points/second; `decelerationRate` defaults to 0.998 (normal iOS/mobile scroll).
 */
export function project(velocity: number, decelerationRate = 0.998): number {
  'worklet';
  if (!Number.isFinite(velocity) || !Number.isFinite(decelerationRate)) {
    return 0;
  }
  const clampedRate = Math.min(0.9999, Math.max(0.01, decelerationRate));
  return ((velocity / 1000) * clampedRate) / (1 - clampedRate);
}

/**
 * Progressive resistance past a hard boundary instead of a dead stop.
 * Preserves sign of `overshoot` while asymptotically approaching `dimension`.
 */
export function rubberband(
  overshoot: number,
  dimension: number,
  constant = 0.55,
): number {
  'worklet';
  if (
    !Number.isFinite(overshoot) ||
    !Number.isFinite(dimension) ||
    dimension <= 0 ||
    overshoot === 0
  ) {
    return 0;
  }
  const c = Math.max(0.01, constant);
  return (overshoot * dimension * c) / (dimension + c * Math.abs(overshoot));
}
