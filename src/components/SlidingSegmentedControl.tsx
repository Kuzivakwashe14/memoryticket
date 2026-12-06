import React, { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useAppTheme } from '@/theme/ThemeContext';
import { EASE_IN_OUT, MOTION_DURATION } from '@/theme/motion';
import { RADIUS } from '@/theme/tokens';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  accessibilityLabel?: string;
}

export interface SlidingSegmentedControlProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** 'pill' for single-line text segments; 'stacked' for icon-over-label tiles */
  variant?: 'pill' | 'stacked';
  trackColor: string;
}

interface SegmentMetrics {
  x: number;
  width: number;
  height: number;
}

const TRACK_PADDING = 4;

export function SlidingSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  variant = 'pill',
  trackColor,
}: SlidingSegmentedControlProps<T>) {
  const { palette } = useAppTheme();
  const reducedMotion = useReducedMotion();

  const [layouts, setLayouts] = useState<Partial<Record<T, SegmentMetrics>>>({});
  const indicatorX = useSharedValue(0);
  const indicatorW = useSharedValue(0);
  const indicatorH = useSharedValue(0);
  const hasInitialized = useSharedValue(false);

  const handleSegmentLayout = useCallback(
    (optionValue: T) => (event: LayoutChangeEvent) => {
      const { x, width, height } = event.nativeEvent.layout;
      setLayouts((prev) => {
        const existing = prev[optionValue];
        if (
          existing &&
          Math.abs(existing.x - x) < 0.5 &&
          Math.abs(existing.width - width) < 0.5 &&
          Math.abs(existing.height - height) < 0.5
        ) {
          return prev;
        }
        return { ...prev, [optionValue]: { x, width, height } };
      });
    },
    [],
  );

  useEffect(() => {
    const activeLayout = layouts[value];
    if (!activeLayout) return;

    if (!hasInitialized.get() || reducedMotion) {
      indicatorX.set(activeLayout.x);
      indicatorW.set(activeLayout.width);
      indicatorH.set(activeLayout.height);
      hasInitialized.set(true);
      return;
    }

    indicatorX.set(
      withTiming(activeLayout.x, {
        duration: MOTION_DURATION.segmentSlide,
        easing: EASE_IN_OUT,
      }),
    );
    indicatorW.set(
      withTiming(activeLayout.width, {
        duration: MOTION_DURATION.segmentSlide,
        easing: EASE_IN_OUT,
      }),
    );
    indicatorH.set(activeLayout.height);
  }, [value, layouts, reducedMotion, indicatorX, indicatorW, indicatorH, hasInitialized]);

  const indicatorStyle = useAnimatedStyle(() => ({
    opacity: indicatorW.get() > 0 ? 1 : 0,
    width: indicatorW.get(),
    height: indicatorH.get(),
    transform: [{ translateX: indicatorX.get() }],
  }));

  const isStacked = variant === 'stacked';
  const trackRadius = isStacked ? RADIUS.lg : RADIUS.pill;
  const itemRadius = isStacked ? RADIUS.md : RADIUS.pill;

  return (
    <View
      style={[
        styles.track,
        {
          backgroundColor: trackColor,
          borderRadius: trackRadius,
        },
      ]}
    >
      {/* Absolutely positioned childless sliding Ink pill — sanctioned width animation */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.slidingPill,
          {
            backgroundColor: palette.accent,
            borderRadius: itemRadius,
          },
          indicatorStyle,
        ]}
      />

      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            onLayout={handleSegmentLayout(option.value)}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            accessibilityLabel={option.accessibilityLabel ?? option.label}
            style={({ pressed }) => [
              isStacked ? styles.stackedItem : styles.pillItem,
              { borderRadius: itemRadius },
              pressed && !active && { opacity: 0.72 },
            ]}
          >
            {option.icon ? (
              <Ionicons
                name={option.icon}
                size={16}
                color={active ? palette.accentOnColor : palette.textSecondary}
              />
            ) : null}
            <Text
              style={[
                isStacked ? styles.stackedLabel : styles.pillLabel,
                {
                  color: active ? palette.accentOnColor : palette.textSecondary,
                },
              ]}
              numberOfLines={1}
              maxFontSizeMultiplier={isStacked ? 1.15 : 1.2}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: TRACK_PADDING,
    gap: 4,
    position: 'relative',
  },
  slidingPill: {
    position: 'absolute',
    top: TRACK_PADDING,
    left: 0,
  },
  pillItem: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  stackedItem: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 54,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  stackedLabel: {
    fontSize: 11.5,
    fontWeight: '700',
  },
});

export default SlidingSegmentedControl;
