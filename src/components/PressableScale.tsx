import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useReducedMotion,
  type AnimatedStyle,
} from 'react-native-reanimated';

import {
  COLOR_TRANSITION_DURATION,
  PRESS_DURATION,
  PRESS_TIMING_FUNCTION,
} from '@/theme/motion';

export interface PressableScaleProps
  extends Omit<PressableProps, 'style' | 'children'> {
  /** Scale target while pressed (default 0.97 for cards/pills, 0.94 for circular FABs) */
  scaleTo?: number;
  /** Also smoothly transition backgroundColor & borderColor on state changes (UI thread) */
  animateColor?: boolean;
  /** Optional style for the outer Pressable wrapper (flex, width, positioning) */
  containerStyle?: StyleProp<ViewStyle>;
  /** Visual surface style applied to the animated inner view */
  style?:
    | StyleProp<ViewStyle>
    | ((state: { pressed: boolean }) => StyleProp<ViewStyle>);
  children:
    | React.ReactNode
    | ((state: { pressed: boolean }) => React.ReactNode);
}

const DEFAULT_RETENTION = { top: 16, right: 16, bottom: 16, left: 16 };

// Plain style objects (outside StyleSheet.create) so Reanimated 4 receives the CubicBezierEasing instance intact.
const PRESS_TRANSITION_STYLE: AnimatedStyle<ViewStyle> = {
  transitionProperty: 'transform',
  transitionDuration: PRESS_DURATION,
  transitionTimingFunction: PRESS_TIMING_FUNCTION,
};

const PRESS_AND_COLOR_TRANSITION_STYLE: AnimatedStyle<ViewStyle> = {
  transitionProperty: ['transform', 'backgroundColor', 'borderColor'],
  transitionDuration: [
    PRESS_DURATION,
    COLOR_TRANSITION_DURATION,
    COLOR_TRANSITION_DURATION,
  ],
  transitionTimingFunction: PRESS_TIMING_FUNCTION,
};

const COLOR_ONLY_TRANSITION_STYLE: AnimatedStyle<ViewStyle> = {
  transitionProperty: ['backgroundColor', 'borderColor'],
  transitionDuration: COLOR_TRANSITION_DURATION,
  transitionTimingFunction: PRESS_TIMING_FUNCTION,
};

/**
 * Tactile pressable powered by Reanimated 4 CSS transitions (120ms press scale + optional 170ms color transition).
 * Zero worklets, zero per-frame JS; degrades cleanly to color/opacity detent under Reduced Motion.
 */
export function PressableScale({
  scaleTo = 0.97,
  animateColor = false,
  containerStyle,
  style,
  children,
  disabled,
  pressRetentionOffset = DEFAULT_RETENTION,
  onPressIn,
  onPressOut,
  ...rest
}: PressableScaleProps) {
  const reducedMotion = useReducedMotion();
  const [isPressed, setIsPressed] = useState(false);

  const handlePressIn = (event: GestureResponderEvent) => {
    setIsPressed(true);
    onPressIn?.(event);
  };

  const handlePressOut = (event: GestureResponderEvent) => {
    setIsPressed(false);
    onPressOut?.(event);
  };

  const resolvedStyle =
    typeof style === 'function' ? style({ pressed: isPressed }) : style;
  const resolvedChildren =
    typeof children === 'function'
      ? children({ pressed: isPressed })
      : children;

  const transitionStyle = reducedMotion
    ? animateColor
      ? COLOR_ONLY_TRANSITION_STYLE
      : undefined
    : animateColor
      ? PRESS_AND_COLOR_TRANSITION_STYLE
      : PRESS_TRANSITION_STYLE;

  return (
    <Pressable
      {...rest}
      disabled={disabled}
      pressRetentionOffset={pressRetentionOffset}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={containerStyle}
    >
      <Animated.View
        style={[
          resolvedStyle,
          transitionStyle,
          !reducedMotion &&
            !disabled && {
              transform: [{ scale: isPressed ? scaleTo : 1 }],
            },
          reducedMotion && isPressed && !disabled && styles.reducedPressed,
        ]}
      >
        {resolvedChildren}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  reducedPressed: {
    opacity: 0.78,
  },
});

export default PressableScale;
