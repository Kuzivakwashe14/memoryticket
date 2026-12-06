import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PressableScale } from '@/components/PressableScale';
import { useAppTheme } from '@/theme/ThemeContext';
import { EASE_IN_OUT, MOTION_DURATION } from '@/theme/motion';
import { RADIUS } from '@/theme/tokens';

/** Recommended bottom scroll inset so content clears the floating navigation dock */
export const FLOATING_TAB_BAR_CLEARANCE = 104;

export interface FloatingTabBarProps extends BottomTabBarProps {
  onPressCreate: () => void;
}

interface TabMetrics {
  x: number;
  width: number;
}

function getRouteIcon(
  routeName: string,
  focused: boolean,
): keyof typeof Ionicons.glyphMap {
  if (routeName === 'index') {
    return focused ? 'ticket' : 'ticket-outline';
  }
  if (routeName === 'settings') {
    return focused ? 'settings' : 'settings-outline';
  }
  if (routeName === 'map') {
    return focused ? 'map' : 'map-outline';
  }
  return focused ? 'ellipse' : 'ellipse-outline';
}

function getRouteLabel(routeName: string, title?: string): string {
  if (title && title.trim().length > 0) {
    return title;
  }
  if (routeName === 'index') {
    return 'Tickets';
  }
  if (routeName === 'settings') {
    return 'Settings';
  }
  return routeName.charAt(0).toUpperCase() + routeName.slice(1);
}

export function FloatingTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
  onPressCreate,
}: FloatingTabBarProps) {
  const { palette, isDark } = useAppTheme();
  const reducedMotion = useReducedMotion();
  const safeInsets = useSafeAreaInsets();
  const bottomInset = insets?.bottom ?? safeInsets.bottom;

  const visibleRoutes = state.routes.filter((route) => {
    const options = descriptors[route.key]?.options;
    return !options?.hidden;
  });

  const activeRouteKey = state.routes[state.index]?.key;
  const [tabLayouts, setTabLayouts] = useState<Record<string, TabMetrics>>({});
  const indicatorX = useSharedValue(0);
  const indicatorW = useSharedValue(0);
  const hasInitialized = useSharedValue(false);

  const handleTabLayout = useCallback(
    (routeKey: string) => (event: LayoutChangeEvent) => {
      const { x, width } = event.nativeEvent.layout;
      setTabLayouts((prev) => {
        const existing = prev[routeKey];
        if (
          existing &&
          Math.abs(existing.x - x) < 0.5 &&
          Math.abs(existing.width - width) < 0.5
        ) {
          return prev;
        }
        return { ...prev, [routeKey]: { x, width } };
      });
    },
    [],
  );

  useEffect(() => {
    if (!activeRouteKey) return;
    const layout = tabLayouts[activeRouteKey];
    if (!layout) return;

    if (!hasInitialized.get() || reducedMotion) {
      indicatorX.set(layout.x);
      indicatorW.set(layout.width);
      hasInitialized.set(true);
      return;
    }

    indicatorX.set(
      withTiming(layout.x, {
        duration: MOTION_DURATION.segmentSlide,
        easing: EASE_IN_OUT,
      }),
    );
    indicatorW.set(
      withTiming(layout.width, {
        duration: MOTION_DURATION.segmentSlide,
        easing: EASE_IN_OUT,
      }),
    );
  }, [
    activeRouteKey,
    tabLayouts,
    reducedMotion,
    indicatorX,
    indicatorW,
    hasInitialized,
  ]);

  const activePillStyle = useAnimatedStyle(() => ({
    opacity: indicatorW.get() > 0 ? 1 : 0,
    width: indicatorW.get(),
    transform: [{ translateX: indicatorX.get() }],
  }));

  const handlePressCreate = () => {
    onPressCreate();
  };

  const renderTabItem = (route: (typeof visibleRoutes)[number]) => {
    const routeIndex = state.routes.findIndex((r) => r.key === route.key);
    const isFocused = routeIndex === state.index;
    const descriptor = descriptors[route.key];
    const options = descriptor?.options;

    const label = getRouteLabel(route.name, options?.title);
    const iconName = getRouteIcon(route.name, isFocused);

    const handlePress = () => {
      const event = emitter.emit({
        type: 'tabPress',
        target: route.key,
        canPreventDefault: true,
      });

      if (!isFocused && !event.defaultPrevented) {
        navigateToTab(route.key);
      }
    };

    const handleLongPress = () => {
      emitter.emit({
        type: 'tabLongPress',
        target: route.key,
      });
    };

    return (
      <View
        key={route.key}
        onLayout={handleTabLayout(route.key)}
        style={styles.tabPressable}
      >
        <PressableScale
          scaleTo={0.97}
          onPress={handlePress}
          onLongPress={handleLongPress}
          hitSlop={{ top: 4, bottom: 4, left: 2, right: 2 }}
          accessibilityRole="tab"
          accessibilityState={{ selected: isFocused }}
          accessibilityLabel={options?.tabBarAccessibilityLabel ?? label}
          testID={options?.tabBarButtonTestID}
          style={styles.tabPill}
        >
          <Ionicons
            name={iconName}
            size={19}
            color={isFocused ? palette.text : palette.textMuted}
          />
          <Text
            style={[
              styles.tabLabel,
              {
                color: isFocused ? palette.text : palette.textMuted,
                fontWeight: isFocused ? '700' : '500',
              },
            ]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
          >
            {label}
          </Text>
        </PressableScale>
      </View>
    );
  };

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.outerWrapper,
        { bottom: Math.max(bottomInset, 12) + 8 },
      ]}
    >
      <View style={styles.dockRow}>
        {/* Separated Circular Primary Create (+) Action */}
        <PressableScale
          scaleTo={0.94}
          animateColor
          containerStyle={styles.createPressable}
          onPress={handlePressCreate}
          accessibilityRole="button"
          accessibilityLabel="Create memory ticket"
          style={({ pressed }) => [
            styles.createButton,
            !isDark && styles.lightShadow,
            {
              backgroundColor: pressed ? palette.accentPressed : palette.accent,
            },
          ]}
        >
          <Ionicons name="add" size={27} color={palette.accentOnColor} />
        </PressableScale>

        {/* Sculpted Floating Navigation Pill with Gliding Active Highlight */}
        <View
          style={[
            styles.floatingPill,
            {
              backgroundColor: palette.floatingBarBg,
              borderWidth: 1,
              borderColor: isDark ? palette.floatingBarBorder : 'transparent',
            },
            !isDark && styles.lightShadow,
          ]}
        >
          <Animated.View
            pointerEvents="none"
            style={[
              styles.activeIndicator,
              { backgroundColor: palette.surfaceElevated },
              activePillStyle,
            ]}
          />
          {visibleRoutes.map(renderTabItem)}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  dockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    maxWidth: '100%',
  },
  createPressable: {
    flexShrink: 0,
  },
  createButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingPill: {
    height: 58,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    flexShrink: 1,
    position: 'relative',
  },
  activeIndicator: {
    position: 'absolute',
    top: 4,
    left: -1,
    height: 48,
    borderRadius: RADIUS.pill,
  },
  lightShadow: {
    shadowColor: '#121214',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.11,
    shadowRadius: 20,
    elevation: 10,
  },
  tabPressable: {
    flexShrink: 1,
  },
  tabPill: {
    height: 48,
    minWidth: 92,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  tabLabel: {
    fontSize: 13.5,
    letterSpacing: -0.1,
  },
});

export default FloatingTabBar;
