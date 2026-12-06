import { Easing, cubicBezier } from 'react-native-reanimated';

export { project, rubberband } from '@/utils/motionMath';

/** Smooth ease-out for UI entrances, exits, and state feedback. */
export const EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);

/** Silky ease-in-out for on-screen movement (e.g., gliding tab & segmented pills). */
export const EASE_IN_OUT = Easing.bezier(0.65, 0, 0.35, 1);

/** Tactile sheet / drawer easing curve. */
export const EASE_SHEET = Easing.bezier(0.32, 0.72, 0, 1);

/** Reanimated 4 native CSS transition timing curve & durations. */
export const PRESS_DURATION = 160 as const;
export const COLOR_TRANSITION_DURATION = 240 as const;
export const PRESS_TIMING_FUNCTION = cubicBezier(0.22, 1, 0.36, 1);

export const MOTION_DURATION = {
  press: 160,
  color: 240,
  toastEnter: 320,
  toastExit: 240,
  segmentSlide: 320,
  tabShift: 340,
  panelSwitch: 280,
  throwbackSwap: 300,
  shuffleSpin: 280,
  reducedFade: 220,
} as const;
