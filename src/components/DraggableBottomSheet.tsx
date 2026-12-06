import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
} from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppTheme } from '@/theme/ThemeContext';
import { EASE_OUT, MOTION_DURATION, project, rubberband } from '@/theme/motion';
import { RADIUS, SPACING } from '@/theme/tokens';

export interface DraggableBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  /** Accessibility label for tapping the backdrop */
  backdropAccessibilityLabel?: string;
  /** Optional cap on sheet height (e.g. Math.round(screenHeight * 0.84)) */
  maxHeight?: number;
  /** Optional extra styles for the inner sheet surface */
  sheetStyle?: StyleProp<ViewStyle>;
  /**
   * Optional non-scrolling header rendered below the drag handle.
   * When present, the drag gesture stays attached to the handle + header strip
   * so inner ScrollViews never fight vertical drag-to-dismiss.
   */
  header?: React.ReactNode;
  children: React.ReactNode;
}

const FALLBACK_SHEET_HEIGHT = 420;

export function DraggableBottomSheet({
  visible,
  onClose,
  backdropAccessibilityLabel = 'Close sheet',
  maxHeight,
  sheetStyle,
  header,
  children,
}: DraggableBottomSheetProps) {
  const { palette } = useAppTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();

  const [mounted, setMounted] = useState(visible);
  const measuredHeight = useSharedValue(FALLBACK_SHEET_HEIGHT);
  const translateY = useSharedValue(FALLBACK_SHEET_HEIGHT);
  const dragStartY = useSharedValue(0);
  const fadeProgress = useSharedValue(0);
  const closingRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const finishUnmountOnly = useCallback(() => {
    closingRef.current = false;
    setMounted(false);
  }, []);

  const finishClose = useCallback(() => {
    closingRef.current = false;
    setMounted(false);
    onCloseRef.current();
  }, []);

  const animateClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    cancelAnimation(translateY);
    cancelAnimation(fadeProgress);

    if (reducedMotion) {
      fadeProgress.set(
        withTiming(
          0,
          { duration: MOTION_DURATION.reducedFade, easing: EASE_OUT },
          (finished) => {
            if (finished) scheduleOnRN(finishClose);
          },
        ),
      );
      return;
    }

    const targetHeight = Math.max(measuredHeight.get(), 240);
    translateY.set(
      withSpring(
        targetHeight,
        {
          duration: 340,
          dampingRatio: 1,
          overshootClamping: true,
        },
        (finished) => {
          if (finished) scheduleOnRN(finishClose);
        },
      ),
    );
  }, [reducedMotion, translateY, fadeProgress, measuredHeight, finishClose]);

  useEffect(() => {
    if (visible) {
      closingRef.current = false;
      setMounted(true);
      cancelAnimation(translateY);
      cancelAnimation(fadeProgress);

      if (reducedMotion) {
        translateY.set(0);
        fadeProgress.set(0);
        fadeProgress.set(
          withTiming(1, {
            duration: MOTION_DURATION.reducedFade + 20,
            easing: EASE_OUT,
          }),
        );
      } else {
        fadeProgress.set(1);
        const startY = Math.max(measuredHeight.get(), 320);
        translateY.set(startY);
        translateY.set(
          withSpring(0, {
            duration: 380,
            dampingRatio: 0.92,
          }),
        );
      }
    } else if (mounted && !closingRef.current) {
      // Programmatic close (e.g., user tapped an option or Done)
      closingRef.current = true;
      cancelAnimation(translateY);
      cancelAnimation(fadeProgress);

      if (reducedMotion) {
        fadeProgress.set(
          withTiming(
            0,
            { duration: MOTION_DURATION.reducedFade, easing: EASE_OUT },
            (finished) => {
              if (finished) {
                scheduleOnRN(finishUnmountOnly);
              }
            },
          ),
        );
      } else {
        const targetHeight = Math.max(measuredHeight.get(), 240);
        translateY.set(
          withSpring(
            targetHeight,
            {
              duration: 340,
              dampingRatio: 1,
              overshootClamping: true,
            },
            (finished) => {
              if (finished) {
                scheduleOnRN(finishUnmountOnly);
              }
            },
          ),
        );
      }
    }
  }, [
    visible,
    mounted,
    reducedMotion,
    translateY,
    fadeProgress,
    measuredHeight,
    finishUnmountOnly,
  ]);

  const handleSheetLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const h = Math.ceil(event.nativeEvent.layout.height);
      if (h > 40) {
        measuredHeight.set(h);
      }
    },
    [measuredHeight],
  );

  const panGesture = usePanGesture({
    activeOffsetY: [-10, 10],
    failOffsetX: [-12, 12],
    onActivate: () => {
      'worklet';
      cancelAnimation(translateY);
      dragStartY.set(translateY.get());
    },
    onUpdate: (e) => {
      'worklet';
      const height = Math.max(measuredHeight.get(), 240);
      const next = dragStartY.get() + e.translationY;
      translateY.set(next >= 0 ? next : rubberband(next, height, 0.55));
    },
    onDeactivate: (e) => {
      'worklet';
      const height = Math.max(measuredHeight.get(), 240);
      const currentY = translateY.get();
      const projected = currentY + project(e.velocityY);
      const shouldDismiss =
        !e.canceled && (projected > height * 0.38 || e.velocityY > 1100);

      if (shouldDismiss) {
        translateY.set(
          withSpring(
            height,
            {
              duration: 340,
              dampingRatio: 1,
              velocity: e.velocityY,
              overshootClamping: true,
            },
            (finished) => {
              if (finished) {
                scheduleOnRN(finishClose);
              }
            },
          ),
        );
      } else {
        translateY.set(
          withSpring(0, {
            duration: 360,
            dampingRatio: 0.86,
            velocity: e.velocityY,
          }),
        );
      }
    },
  });

  const backdropAnimatedStyle = useAnimatedStyle(() => {
    if (reducedMotion) {
      return { opacity: fadeProgress.get() };
    }
    const height = Math.max(measuredHeight.get(), 240);
    return {
      opacity: interpolate(
        translateY.get(),
        [0, height],
        [1, 0],
        Extrapolation.CLAMP,
      ),
    };
  });

  const sheetAnimatedStyle = useAnimatedStyle(() => {
    if (reducedMotion) {
      return {
        opacity: fadeProgress.get(),
        transform: [{ translateY: 0 }],
      };
    }
    return {
      opacity: 1,
      transform: [{ translateY: translateY.get() }],
    };
  });

  if (!mounted) {
    return null;
  }

  const sheetPaddingBottom = Math.max(insets.bottom, SPACING.xl) + SPACING.xs;

  const sheetBody = (
    <Animated.View
      onLayout={handleSheetLayout}
      style={[
        styles.sheet,
        {
          backgroundColor: palette.surface,
          paddingBottom: sheetPaddingBottom,
          maxHeight,
        },
        sheetStyle,
        sheetAnimatedStyle,
      ]}
    >
      {header ? (
        <>
          <GestureDetector gesture={panGesture}>
            <View collapsable={false} style={styles.dragHeaderArea}>
              <View
                style={[
                  styles.sheetHandle,
                  { backgroundColor: palette.surfaceElevated },
                ]}
              />
              {header}
            </View>
          </GestureDetector>
          {children}
        </>
      ) : (
        <>
          <View
            style={[
              styles.sheetHandle,
              { backgroundColor: palette.surfaceElevated },
            ]}
          />
          {children}
        </>
      )}
    </Animated.View>
  );

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={animateClose}
    >
      <GestureHandlerRootView style={styles.modalRoot}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: palette.overlay },
            backdropAnimatedStyle,
          ]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={animateClose}
            accessibilityRole="button"
            accessibilityLabel={backdropAccessibilityLabel}
          />
        </Animated.View>

        {header ? (
          sheetBody
        ) : (
          <GestureDetector gesture={panGesture}>{sheetBody}</GestureDetector>
        )}
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: RADIUS.sheet,
    borderTopRightRadius: RADIUS.sheet,
    paddingTop: SPACING.md,
    paddingHorizontal: SPACING.lg,
  },
  dragHeaderArea: {
    paddingBottom: SPACING.xs,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: SPACING.md + 2,
  },
});

export default DraggableBottomSheet;
