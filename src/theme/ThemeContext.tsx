import React, { createContext, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import type { AppAccentId, AppThemePreference } from '@/types/ticket';
import {
  AppPalette,
  DARK_PALETTE,
  ResolvedSurfaceMode,
  buildAppPalette,
} from '@/theme/tokens';

export interface ThemeContextValue {
  palette: AppPalette;
  isDark: boolean;
  preference: AppThemePreference;
  accentColor: AppAccentId;
  setPreference: (pref: AppThemePreference) => Promise<void> | void;
  setAccentColor: (accent: AppAccentId) => Promise<void> | void;
}

const ThemeContext = createContext<ThemeContextValue>({
  palette: DARK_PALETTE,
  isDark: true,
  preference: 'dark',
  accentColor: 'mono',
  setPreference: () => {},
  setAccentColor: () => {},
});

interface AppThemeProviderProps {
  preference: AppThemePreference;
  accentColor: AppAccentId;
  onChangePreference: (pref: AppThemePreference) => Promise<void> | void;
  onChangeAccentColor: (accent: AppAccentId) => Promise<void> | void;
  children: React.ReactNode;
}

export function AppThemeProvider({
  preference,
  accentColor,
  onChangePreference,
  onChangeAccentColor,
  children,
}: AppThemeProviderProps) {
  const systemScheme = useColorScheme();

  const value = useMemo<ThemeContextValue>(() => {
    let surfaceMode: ResolvedSurfaceMode;
    if (preference === 'amoled') {
      surfaceMode = 'amoled';
    } else if (preference === 'light') {
      surfaceMode = 'light';
    } else if (preference === 'system') {
      surfaceMode = systemScheme === 'light' ? 'light' : 'dark';
    } else {
      surfaceMode = 'dark';
    }

    const palette = buildAppPalette(surfaceMode, accentColor);
    return {
      palette,
      isDark: palette.mode === 'dark',
      preference,
      accentColor,
      setPreference: onChangePreference,
      setAccentColor: onChangeAccentColor,
    };
  }, [preference, accentColor, systemScheme, onChangePreference, onChangeAccentColor]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
