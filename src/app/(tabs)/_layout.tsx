import React, { useCallback, useMemo, useState } from 'react';
import { Easing } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';

import { AddMemorySheet } from '@/components/AddMemorySheet';
import { FloatingTabBar } from '@/components/FloatingTabBar';
import { useAppTheme } from '@/theme/ThemeContext';
import { MOTION_DURATION } from '@/theme/motion';

const TAB_EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);

export default function TabsLayout() {
  const { palette } = useAppTheme();
  const reducedMotion = useReducedMotion();
  const router = useRouter();
  const [createSheetVisible, setCreateSheetVisible] = useState(false);

  const handleStartCreate = useCallback(
    (source: 'camera' | 'gallery') => {
      setCreateSheetVisible(false);
      router.push({ pathname: '/create', params: { source } });
    },
    [router],
  );

  const transitionSpec = useMemo(
    () => ({
      animation: 'timing' as const,
      config: {
        duration: reducedMotion
          ? MOTION_DURATION.reducedFade
          : MOTION_DURATION.tabShift,
        easing: TAB_EASE_OUT,
      },
    }),
    [reducedMotion],
  );

  return (
    <>
      <Tabs
        screenOptions={{
          headerShown: false,
          lazy: false,
          animation: reducedMotion ? 'fade' : 'shift',
          transitionSpec,
          sceneStyle: {
            backgroundColor: palette.background,
          },
        }}
        tabBar={(props) => (
          <FloatingTabBar
            {...props}
            onPressCreate={() => setCreateSheetVisible(true)}
          />
        )}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Tickets',
          }}
        />
        <Tabs.Screen
          name="settings"
          options={{
            title: 'Settings',
          }}
        />
      </Tabs>

      <AddMemorySheet
        visible={createSheetVisible}
        onClose={() => setCreateSheetVisible(false)}
        onSelectSource={handleStartCreate}
      />
    </>
  );
}
