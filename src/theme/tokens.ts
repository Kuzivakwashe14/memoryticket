import { getAccentConfig } from '@/constants/accents';
import type { AppAccentId } from '@/types/ticket';

export type ResolvedSurfaceMode = 'dark' | 'amoled' | 'light';

export interface AppPalette {
  mode: 'dark' | 'light';
  surfaceMode: ResolvedSurfaceMode;
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceSubtle: string;
  border: string;
  borderSubtle: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentPressed: string;
  accentSoft: string;
  accentOnColor: string;
  danger: string;
  dangerSoft: string;
  success: string;
  successSoft: string;
  warning: string;
  statTintA: string;
  statTintB: string;
  statTintC: string;
  tabBarBg: string;
  floatingBarBg: string;
  floatingBarBorder: string;
  overlay: string;
  canvasNotch: string;
}

const BASE_DARK = {
  mode: 'dark' as const,
  surfaceMode: 'dark' as const,
  background: '#0B0B0D',
  surface: '#151518',
  surfaceElevated: '#1F1F24',
  surfaceSubtle: '#1A1A1E',
  border: 'rgba(255, 255, 255, 0.08)',
  borderSubtle: 'rgba(255, 255, 255, 0.05)',
  text: '#F5F4F0',
  textSecondary: '#B4B3AE',
  textMuted: '#8E8D88',
  danger: '#E05A5A',
  dangerSoft: 'rgba(224, 90, 90, 0.14)',
  success: '#4FA87B',
  successSoft: 'rgba(79, 168, 123, 0.14)',
  warning: '#D8A24E',
  statTintA: '#17171D',
  statTintB: '#151B18',
  statTintC: '#1B1815',
  tabBarBg: '#121215',
  floatingBarBg: 'rgba(22, 22, 26, 0.94)',
  floatingBarBorder: 'rgba(255, 255, 255, 0.08)',
  overlay: 'rgba(0, 0, 0, 0.72)',
  canvasNotch: '#0B0B0D',
};

const BASE_AMOLED = {
  ...BASE_DARK,
  surfaceMode: 'amoled' as const,
  background: '#000000',
  surface: '#101012',
  surfaceElevated: '#1A1A1E',
  surfaceSubtle: '#141417',
  border: 'rgba(255, 255, 255, 0.10)',
  borderSubtle: 'rgba(255, 255, 255, 0.06)',
  statTintA: '#121218',
  statTintB: '#101613',
  statTintC: '#161310',
  tabBarBg: '#0A0A0C',
  floatingBarBg: 'rgba(16, 16, 19, 0.96)',
  floatingBarBorder: 'rgba(255, 255, 255, 0.10)',
  canvasNotch: '#000000',
};

const BASE_LIGHT = {
  mode: 'light' as const,
  surfaceMode: 'light' as const,
  background: '#F2F1EC',
  surface: '#FFFFFF',
  surfaceElevated: '#E8E6DF',
  surfaceSubtle: '#F7F6F2',
  border: 'rgba(18, 18, 20, 0.08)',
  borderSubtle: 'rgba(18, 18, 20, 0.05)',
  text: '#121214',
  textSecondary: '#4A4A4F',
  textMuted: '#666560',
  danger: '#B52D2D',
  dangerSoft: 'rgba(181, 45, 45, 0.09)',
  success: '#2B7A54',
  successSoft: 'rgba(43, 122, 84, 0.10)',
  warning: '#9E6B24',
  statTintA: '#EFEFF7',
  statTintB: '#EAF2EC',
  statTintC: '#F6EFE6',
  tabBarBg: '#FFFFFF',
  floatingBarBg: 'rgba(255, 255, 255, 0.96)',
  floatingBarBorder: 'rgba(18, 18, 20, 0.06)',
  overlay: 'rgba(12, 12, 14, 0.44)',
  canvasNotch: '#F2F1EC',
};

export function buildAppPalette(
  surfaceMode: ResolvedSurfaceMode,
  accentId: AppAccentId = 'mono',
): AppPalette {
  const accentConfig = getAccentConfig(accentId);
  const base =
    surfaceMode === 'light'
      ? BASE_LIGHT
      : surfaceMode === 'amoled'
        ? BASE_AMOLED
        : BASE_DARK;
  const accentTokens = surfaceMode === 'light' ? accentConfig.light : accentConfig.dark;

  return {
    ...base,
    ...accentTokens,
  };
}

export const DARK_PALETTE: AppPalette = buildAppPalette('dark', 'mono');
export const LIGHT_PALETTE: AppPalette = buildAppPalette('light', 'mono');

/**
 * Converts a 3- or 6-digit hex color to an `rgba(...)` string with clamped alpha [0, 1].
 */
export function hexWithAlpha(hex: string, alpha: number): string {
  const clampedAlpha = Math.max(0, Math.min(1, Number.isFinite(alpha) ? alpha : 1));
  const cleaned = hex.trim().replace(/^#/, '');
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : cleaned;
  if (!/^[0-9A-Fa-f]{6}$/.test(full)) {
    return hex;
  }
  const r = Number.parseInt(full.slice(0, 2), 16);
  const g = Number.parseInt(full.slice(2, 4), 16);
  const b = Number.parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${clampedAlpha})`;
}

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const RADIUS = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  sheet: 28,
  pill: 999,
} as const;

export const TYPOGRAPHY = {
  displayLead: {
    fontFamily: 'SpaceGrotesk_400Regular',
    fontSize: 28,
    lineHeight: 34,
    fontWeight: 'normal' as const,
    letterSpacing: -0.7,
  },
  displayStrong: {
    fontFamily: 'SpaceGrotesk_700Bold',
    fontSize: 28,
    lineHeight: 34,
    fontWeight: 'normal' as const,
    letterSpacing: -0.8,
  },
  headline: {
    fontFamily: 'SpaceGrotesk_700Bold',
    fontSize: 20,
    lineHeight: 26,
    fontWeight: 'normal' as const,
    letterSpacing: -0.4,
  },
  title: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700' as const,
    letterSpacing: -0.2,
  },
  sectionTitle: {
    fontFamily: 'SpaceGrotesk_700Bold',
    fontSize: 15.5,
    lineHeight: 21,
    fontWeight: 'normal' as const,
    letterSpacing: -0.2,
  },
  body: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '400' as const,
  },
  bodyStrong: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600' as const,
  },
  label: {
    fontSize: 13.5,
    lineHeight: 18,
    fontWeight: '600' as const,
    letterSpacing: -0.1,
  },
  caption: {
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: '500' as const,
  },
  stat: {
    fontFamily: 'SpaceGrotesk_700Bold',
    fontSize: 25,
    lineHeight: 30,
    fontWeight: 'normal' as const,
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'] as const,
  },
} as const;
