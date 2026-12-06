import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import {
  PlayfairDisplay_400Regular_Italic,
  PlayfairDisplay_700Bold,
} from '@expo-google-fonts/playfair-display';
import {
  SpaceMono_400Regular,
  SpaceMono_700Bold,
} from '@expo-google-fonts/space-mono';
import { Caveat_500Medium, Caveat_700Bold } from '@expo-google-fonts/caveat';
import {
  SpaceGrotesk_400Regular,
  SpaceGrotesk_500Medium,
  SpaceGrotesk_700Bold,
} from '@expo-google-fonts/space-grotesk';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SplashOverlay } from '@/components/SplashOverlay';
import { TicketsProvider, useTickets } from '@/store/TicketsContext';
import { AppThemeProvider, useAppTheme } from '@/theme/ThemeContext';
import type { AppAccentId, AppThemePreference } from '@/types/ticket';

SplashScreen.preventAutoHideAsync().catch(() => {});

interface RootStackNavigatorProps {
  showSplash: boolean;
  introIsFirstOpen: boolean;
  onSplashFinish: () => void;
}

function RootStackNavigator({
  showSplash,
  introIsFirstOpen,
  onSplashFinish,
}: RootStackNavigatorProps) {
  const { palette, isDark } = useAppTheme();
  const reducedMotion = useReducedMotion();

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: palette.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ animation: 'none' }} />
        <Stack.Screen
          name="ticket/[id]"
          options={{
            animation: reducedMotion ? 'fade' : 'ios_from_right',
            animationDuration: reducedMotion ? 240 : 380,
          }}
        />
        <Stack.Screen
          name="create"
          options={{
            presentation: 'modal',
            animation: reducedMotion ? 'fade' : 'slide_from_bottom',
            animationDuration: reducedMotion ? 240 : 400,
          }}
        />
      </Stack>

      <SplashOverlay
        visible={showSplash}
        isFirstOpen={introIsFirstOpen}
        onFinish={onSplashFinish}
      />
    </View>
  );
}

function ThemedAppShell() {
  const { settings, isLoading, updateSettings } = useTickets();

  const [fontsLoaded, fontError] = useFonts({
    PlayfairDisplay_700Bold,
    PlayfairDisplay_400Regular_Italic,
    SpaceMono_400Regular,
    SpaceMono_700Bold,
    Caveat_500Medium,
    Caveat_700Bold,
    SpaceGrotesk_400Regular,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_700Bold,
  });

  const introTriggeredRef = useRef(false);
  const nativeHiddenRef = useRef(false);
  const introIsFirstOpenRef = useRef(false);
  const [showSplash, setShowSplash] = useState(false);
  const [introIsFirstOpen, setIntroIsFirstOpen] = useState(false);

  const hideNativeSplashOnce = useCallback(() => {
    if (nativeHiddenRef.current) return;
    nativeHiddenRef.current = true;
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  useEffect(() => {
    if (introTriggeredRef.current) return;
    if (isLoading || (!fontsLoaded && !fontError)) return;

    introTriggeredRef.current = true;
    const firstOpen = !settings.hasSeenIntro;
    introIsFirstOpenRef.current = firstOpen;
    setIntroIsFirstOpen(firstOpen);
    setShowSplash(true);
  }, [isLoading, fontsLoaded, fontError, settings.hasSeenIntro]);

  // Hide the native splash only after SplashOverlay has rendered at opacity 1 to prevent a 1-frame flash.
  useEffect(() => {
    if (!showSplash || nativeHiddenRef.current) return;
    const frame = requestAnimationFrame(() => {
      hideNativeSplashOnce();
    });
    return () => cancelAnimationFrame(frame);
  }, [showSplash, hideNativeSplashOnce]);

  // Safety guarantee: ensure native splash always hides even if startup initialization stalls.
  useEffect(() => {
    const safetyTimer = setTimeout(() => {
      hideNativeSplashOnce();
    }, 4000);
    return () => clearTimeout(safetyTimer);
  }, [hideNativeSplashOnce]);

  const handleSplashFinish = useCallback(() => {
    setShowSplash(false);
    if (introIsFirstOpenRef.current) {
      updateSettings({ hasSeenIntro: true }).catch(() => {});
    }
  }, [updateSettings]);

  const handleChangePreference = useCallback(
    (themePreference: AppThemePreference) => updateSettings({ themePreference }),
    [updateSettings],
  );

  const handleChangeAccentColor = useCallback(
    (accentColor: AppAccentId) => updateSettings({ accentColor }),
    [updateSettings],
  );

  return (
    <AppThemeProvider
      preference={settings.themePreference}
      accentColor={settings.accentColor}
      onChangePreference={handleChangePreference}
      onChangeAccentColor={handleChangeAccentColor}
    >
      <RootStackNavigator
        showSplash={showSplash}
        introIsFirstOpen={introIsFirstOpen}
        onSplashFinish={handleSplashFinish}
      />
    </AppThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <TicketsProvider>
          <ThemedAppShell />
        </TicketsProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
