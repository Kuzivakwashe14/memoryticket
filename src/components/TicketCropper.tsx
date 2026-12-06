import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '@/theme/ThemeContext';
import { RADIUS, SPACING, TYPOGRAPHY, buildAppPalette } from '@/theme/tokens';
import { computeCoverBaseSize, computeCropRect } from '@/utils/cropMath';

export interface TicketCropperProps {
  sourceUri: string;
  imageWidth: number;
  imageHeight: number;
  onCancel: () => void;
  onConfirm: (croppedUri: string) => void;
}

const CROP_ASPECT = 4 / 5;
const MIN_SCALE = 1;
const MAX_SCALE = 4;
const EXPORT_WIDTH = 1080;

function clampWorklet(value: number, min: number, max: number): number {
  'worklet';
  return Math.min(Math.max(value, min), max);
}

export function TicketCropper({
  sourceUri,
  imageWidth,
  imageHeight,
  onCancel,
  onConfirm,
}: TicketCropperProps) {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { palette, accentColor } = useAppTheme();
  const cropperPalette = useMemo(
    () =>
      buildAppPalette(
        palette.surfaceMode === 'amoled' ? 'amoled' : 'dark',
        accentColor,
      ),
    [palette.surfaceMode, accentColor],
  );

  const [resolvedSize, setResolvedSize] = useState<{ width: number; height: number }>({
    width: imageWidth > 0 ? imageWidth : 1080,
    height: imageHeight > 0 ? imageHeight : 1350,
  });
  const [isSizeReady, setIsSizeReady] = useState<boolean>(imageWidth > 0 && imageHeight > 0);
  const [isCropping, setIsCropping] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Sync resolved natural dimensions from props, falling back to Image.getSize if missing
  useEffect(() => {
    if (imageWidth > 0 && imageHeight > 0) {
      setResolvedSize({ width: imageWidth, height: imageHeight });
      setIsSizeReady(true);
      return;
    }

    setIsSizeReady(false);
    let active = true;
    Image.getSize(
      sourceUri,
      (w, h) => {
        if (active && w > 0 && h > 0) {
          setResolvedSize({ width: w, height: h });
        }
        if (active) {
          setIsSizeReady(true);
        }
      },
      () => {
        if (active) {
          setIsSizeReady(true);
        }
      },
    );
    return () => {
      active = false;
    };
  }, [sourceUri, imageWidth, imageHeight]);

  // Compute responsive 4:5 crop viewport inside safe area bounds
  const { frameWidth, frameHeight } = useMemo(() => {
    const horizontalMargin = 48;
    const chromeHeight = insets.top + insets.bottom + 216;
    const maxW = Math.max(200, windowWidth - horizontalMargin);
    const maxH = Math.max(250, windowHeight - chromeHeight);
    const fittedW = Math.floor(Math.min(maxW, maxH * CROP_ASPECT));
    const fittedH = Math.round(fittedW / CROP_ASPECT);
    return { frameWidth: fittedW, frameHeight: fittedH };
  }, [windowWidth, windowHeight, insets.top, insets.bottom]);

  // Compute base "cover" dimensions so image fills the rounded crop frame completely at scale = 1
  const { baseWidth, baseHeight } = useMemo(
    () => computeCoverBaseSize(resolvedSize.width, resolvedSize.height, frameWidth, frameHeight),
    [resolvedSize.width, resolvedSize.height, frameWidth, frameHeight],
  );

  const scale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);

  // Reset crop transform whenever source photo changes
  useEffect(() => {
    scale.value = 1;
    translateX.value = 0;
    translateY.value = 0;
    setErrorMessage(null);
  }, [sourceUri, scale, translateX, translateY]);

  const handleReset = useCallback(() => {
    setErrorMessage(null);
    scale.value = withSpring(1, { damping: 20, stiffness: 220 });
    translateX.value = withSpring(0, { damping: 20, stiffness: 220 });
    translateY.value = withSpring(0, { damping: 20, stiffness: 220 });
  }, [scale, translateX, translateY]);

  const composedGesture = useMemo(() => {
    const pan = Gesture.Pan()
      .maxPointers(2)
      .averageTouches(true)
      .onChange((event) => {
        'worklet';
        const currentScale = scale.value;
        const maxTx = Math.max(0, (baseWidth * currentScale - frameWidth) / 2);
        const maxTy = Math.max(0, (baseHeight * currentScale - frameHeight) / 2);
        translateX.value = clampWorklet(translateX.value + event.changeX, -maxTx, maxTx);
        translateY.value = clampWorklet(translateY.value + event.changeY, -maxTy, maxTy);
      });

    const pinch = Gesture.Pinch().onChange((event) => {
      'worklet';
      if (!Number.isFinite(event.scaleChange) || event.scaleChange <= 0) {
        return;
      }
      const prevScale = scale.value;
      const nextScale = clampWorklet(prevScale * event.scaleChange, MIN_SCALE, MAX_SCALE);
      const ratio = nextScale / prevScale;

      const fx = event.focalX - frameWidth / 2;
      const fy = event.focalY - frameHeight / 2;
      const rawTx = fx - (fx - translateX.value) * ratio;
      const rawTy = fy - (fy - translateY.value) * ratio;

      const maxTx = Math.max(0, (baseWidth * nextScale - frameWidth) / 2);
      const maxTy = Math.max(0, (baseHeight * nextScale - frameHeight) / 2);

      scale.value = nextScale;
      translateX.value = clampWorklet(rawTx, -maxTx, maxTx);
      translateY.value = clampWorklet(rawTy, -maxTy, maxTy);
    });

    return Gesture.Simultaneous(pan, pinch);
  }, [baseWidth, baseHeight, frameWidth, frameHeight, scale, translateX, translateY]);

  const animatedImageStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  const handleConfirm = useCallback(async () => {
    if (isCropping || !isSizeReady) return;
    setIsCropping(true);
    setErrorMessage(null);

    try {
      const crop = computeCropRect({
        imageWidth: resolvedSize.width,
        imageHeight: resolvedSize.height,
        frameWidth,
        frameHeight,
        scale: scale.value,
        translateX: translateX.value,
        translateY: translateY.value,
        minScale: MIN_SCALE,
        maxScale: MAX_SCALE,
      });

      const actions: Array<
        { crop: { originX: number; originY: number; width: number; height: number } } |
        { resize: { width: number } }
      > = [{ crop }];
      if (crop.width > EXPORT_WIDTH) {
        actions.push({ resize: { width: EXPORT_WIDTH } });
      }

      const result = await manipulateAsync(sourceUri, actions, {
        compress: 0.86,
        format: SaveFormat.JPEG,
      });

      onConfirm(result.uri);
    } catch {
      setErrorMessage('Could not crop photo. Please try again.');
    } finally {
      setIsCropping(false);
    }
  }, [
    isCropping,
    isSizeReady,
    resolvedSize.width,
    resolvedSize.height,
    scale,
    translateX,
    translateY,
    frameWidth,
    frameHeight,
    sourceUri,
    onConfirm,
  ]);

  return (
    <GestureHandlerRootView
      style={[
        styles.container,
        {
          backgroundColor: cropperPalette.background,
          paddingTop: insets.top + SPACING.sm,
          paddingBottom: Math.max(insets.bottom, SPACING.lg),
        },
      ]}
    >
      <StatusBar style="light" />
      {/* Top Header */}
      <View style={styles.header}>
        <View style={styles.headerTitleGroup}>
          <Text style={[styles.headerTitle, { color: cropperPalette.text }]}>
            Frame Photo
          </Text>
          <View
            style={[
              styles.aspectPill,
              { backgroundColor: cropperPalette.surfaceElevated },
            ]}
          >
            <Text style={[styles.aspectPillText, { color: cropperPalette.textSecondary }]}>
              4:5
            </Text>
          </View>
        </View>

        <Pressable
          onPress={handleReset}
          hitSlop={6}
          disabled={isCropping}
          accessibilityRole="button"
          accessibilityLabel="Reset photo framing"
          style={({ pressed }) => [
            styles.resetBtn,
            {
              backgroundColor: pressed
                ? cropperPalette.surfaceElevated
                : cropperPalette.surface,
            },
            isCropping && { opacity: 0.45 },
          ]}
        >
          <Ionicons name="refresh-outline" size={16} color={cropperPalette.text} />
          <Text style={[styles.resetBtnText, { color: cropperPalette.text }]}>
            Reset
          </Text>
        </Pressable>
      </View>

      {/* Center Interactive 4:5 Crop Viewport */}
      <View style={styles.stage}>
        <GestureDetector gesture={composedGesture}>
          <View
            style={[
              styles.cropFrame,
              {
                width: frameWidth,
                height: frameHeight,
                backgroundColor: cropperPalette.surface,
              },
            ]}
          >
            <Animated.Image
              source={{ uri: sourceUri }}
              style={[
                { width: baseWidth, height: baseHeight },
                animatedImageStyle,
              ]}
              resizeMode="cover"
            />

            {/* Rule-of-thirds hairline grid overlay */}
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
              <View style={[styles.gridLineV, { left: '33.333%' }]} />
              <View style={[styles.gridLineV, { left: '66.666%' }]} />
              <View style={[styles.gridLineH, { top: '33.333%' }]} />
              <View style={[styles.gridLineH, { top: '66.666%' }]} />

              {/* Crisp corner L-brackets */}
              <View style={[styles.corner, styles.cornerTL]} />
              <View style={[styles.corner, styles.cornerTR]} />
              <View style={[styles.corner, styles.cornerBL]} />
              <View style={[styles.corner, styles.cornerBR]} />
            </View>
          </View>
        </GestureDetector>

        <Text style={[styles.hintText, { color: cropperPalette.textMuted }]}>
          Pinch to zoom · Drag to position
        </Text>

        {errorMessage ? (
          <Text style={[styles.errorText, { color: cropperPalette.danger }]}>
            {errorMessage}
          </Text>
        ) : null}
      </View>

      {/* Bottom Action Bar */}
      <View style={styles.footer}>
        <Pressable
          onPress={onCancel}
          disabled={isCropping}
          accessibilityRole="button"
          accessibilityLabel="Cancel cropping"
          style={({ pressed }) => [
            styles.cancelBtn,
            {
              backgroundColor: pressed
                ? cropperPalette.surfaceElevated
                : cropperPalette.surface,
            },
            isCropping && { opacity: 0.5 },
          ]}
        >
          <Text style={[styles.cancelBtnText, { color: cropperPalette.text }]}>
            Cancel
          </Text>
        </Pressable>

        <Pressable
          onPress={handleConfirm}
          disabled={isCropping || !isSizeReady}
          accessibilityRole="button"
          accessibilityLabel="Use cropped photo"
          style={({ pressed }) => [
            styles.confirmBtn,
            {
              backgroundColor: pressed
                ? cropperPalette.accentPressed
                : cropperPalette.accent,
            },
            (isCropping || !isSizeReady) && { opacity: 0.85 },
          ]}
        >
          {isCropping ? (
            <ActivityIndicator size="small" color={cropperPalette.accentOnColor} />
          ) : (
            <>
              <Ionicons name="checkmark" size={18} color={cropperPalette.accentOnColor} />
              <Text style={[styles.confirmBtnText, { color: cropperPalette.accentOnColor }]}>
                Use Photo
              </Text>
            </>
          )}
        </Pressable>
      </View>
    </GestureHandlerRootView>
  );
}

const CORNER_SIZE = 18;
const CORNER_THICKNESS = 2.5;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: SPACING.lg,
    justifyContent: 'space-between',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SPACING.sm,
  },
  headerTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  headerTitle: {
    ...TYPOGRAPHY.headline,
    fontSize: 19,
  },
  aspectPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  aspectPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.3,
    fontVariant: ['tabular-nums'],
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
  },
  resetBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.md,
  },
  cropFrame: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.45)',
  },
  gridLineV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
  },
  gridLineH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
  },
  corner: {
    position: 'absolute',
    width: CORNER_SIZE,
    height: CORNER_SIZE,
    borderColor: '#FFFFFF',
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: CORNER_THICKNESS,
    borderLeftWidth: CORNER_THICKNESS,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: CORNER_THICKNESS,
    borderRightWidth: CORNER_THICKNESS,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: CORNER_THICKNESS,
    borderLeftWidth: CORNER_THICKNESS,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: CORNER_THICKNESS,
    borderRightWidth: CORNER_THICKNESS,
  },
  hintText: {
    fontSize: 12.5,
    fontWeight: '500',
    letterSpacing: 0.1,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingTop: SPACING.sm,
  },
  cancelBtn: {
    flex: 1,
    height: 52,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
  confirmBtn: {
    flex: 1.4,
    height: 52,
    borderRadius: RADIUS.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  confirmBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
});

export default TicketCropper;
