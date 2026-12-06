import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

import { useAppTheme } from '@/theme/ThemeContext';
import { EASE_OUT } from '@/theme/motion';
import { SPACING, TYPOGRAPHY } from '@/theme/tokens';

export interface SplashOverlayProps {
  visible: boolean;
  isFirstOpen: boolean;
  onFinish: () => void;
}

// Proportions and geometry derived directly from assets/icon.png (458×656, -5° tilt)
const EMBLEM_W = 124;
const EMBLEM_H = 177;
const EMBLEM_NOTCH_Y = 128.5;
const REST_ROTATION_DEG = -5;
const START_ROTATION_DEG = -7.5;
const PERF_DOT_INDICES = [0, 1, 2, 3, 4, 5, 6, 7, 8];

// Scalloped Memory Ticket silhouette in a 230×328 coordinate space (exact match to assets/icon.png)
const ICON_TICKET_PATH =
  'M 8 0 ' +
  'L 27.5 0 A 9.5 9.5 0 0 0 46.5 0 ' +
  'L 66.5 0 A 9.5 9.5 0 0 0 85.5 0 ' +
  'L 105.5 0 A 9.5 9.5 0 0 0 124.5 0 ' +
  'L 144.5 0 A 9.5 9.5 0 0 0 163.5 0 ' +
  'L 183.5 0 A 9.5 9.5 0 0 0 202.5 0 ' +
  'L 222 0 A 8 8 0 0 1 230 8 ' +
  'L 230 221 A 17 17 0 0 0 230 255 ' +
  'L 230 320 A 8 8 0 0 1 222 328 ' +
  'L 202.5 328 A 9.5 9.5 0 0 0 183.5 328 ' +
  'L 163.5 328 A 9.5 9.5 0 0 0 144.5 328 ' +
  'L 124.5 328 A 9.5 9.5 0 0 0 105.5 328 ' +
  'L 85.5 328 A 9.5 9.5 0 0 0 66.5 328 ' +
  'L 46.5 328 A 9.5 9.5 0 0 0 27.5 328 ' +
  'L 8 328 A 8 8 0 0 1 0 320 ' +
  'L 0 255 A 17 17 0 0 0 0 221 ' +
  'L 0 8 A 8 8 0 0 1 8 0 Z';

function AnimatedPerfDash({
  index,
  color,
  visible,
  reducedMotion,
}: {
  index: number;
  color: string;
  visible: boolean;
  reducedMotion: boolean;
}) {
  const dashOpacity = useSharedValue(reducedMotion ? 0.72 : 0.42);

  useEffect(() => {
    if (!visible) return;
    if (reducedMotion) {
      dashOpacity.set(0.72);
      return;
    }
    dashOpacity.set(0.42);
    dashOpacity.set(
      withDelay(
        160 + index * 48,
        withRepeat(
          withSequence(
            withTiming(0.95, { duration: 260, easing: Easing.out(Easing.quad) }),
            withTiming(0.44, { duration: 360, easing: Easing.inOut(Easing.quad) }),
          ),
          -1,
          false,
        ),
      ),
    );
    return () => {
      cancelAnimation(dashOpacity);
    };
  }, [visible, index, reducedMotion, dashOpacity]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: dashOpacity.get(),
  }));

  return (
    <Animated.View
      style={[
        styles.perfDash,
        { backgroundColor: color },
        animStyle,
      ]}
    />
  );
}

export function SplashOverlay({
  visible,
  isFirstOpen,
  onFinish,
}: SplashOverlayProps) {
  const { palette, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();

  const overlayOpacity = useSharedValue(1);
  const emblemScale = useSharedValue(1);
  const emblemTranslateY = useSharedValue(0);
  const emblemRotate = useSharedValue(REST_ROTATION_DEG);
  const emblemOpacity = useSharedValue(0);
  const copyTranslateY = useSharedValue(0);
  const copyOpacity = useSharedValue(0);

  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const finishedRef = useRef(false);
  const exitingRef = useRef(false);
  const [isExiting, setIsExiting] = useState(false);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = useCallback(() => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (fadeTimerRef.current) {
      clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
  }, []);

  const finishOnce = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    clearTimers();
    onFinishRef.current();
  }, [clearTimers]);

  const startFadeOut = useCallback(
    (durationMs: number) => {
      if (exitingRef.current || finishedRef.current) return;
      exitingRef.current = true;
      setIsExiting(true);
      clearTimers();

      const resolvedDuration = reducedMotion ? 200 : durationMs;
      overlayOpacity.set(
        withTiming(0, {
          duration: resolvedDuration,
          easing: EASE_OUT,
        }),
      );
      if (!reducedMotion) {
        emblemScale.set(
          withTiming(1.03, {
            duration: resolvedDuration,
            easing: EASE_OUT,
          }),
        );
      }

      fadeTimerRef.current = setTimeout(() => {
        finishOnce();
      }, resolvedDuration + 16);
    },
    [clearTimers, overlayOpacity, emblemScale, finishOnce, reducedMotion],
  );

  useEffect(() => {
    if (!visible) {
      clearTimers();
      return;
    }

    finishedRef.current = false;
    exitingRef.current = false;
    setIsExiting(false);

    overlayOpacity.set(1);

    if (reducedMotion) {
      emblemScale.set(1);
      emblemTranslateY.set(0);
      emblemRotate.set(REST_ROTATION_DEG);
      copyTranslateY.set(0);
      emblemOpacity.set(0);
      copyOpacity.set(0);

      emblemOpacity.set(withTiming(1, { duration: 220, easing: EASE_OUT }));
      copyOpacity.set(withTiming(1, { duration: 220, easing: EASE_OUT }));
    } else {
      emblemScale.set(0.94);
      emblemTranslateY.set(14);
      emblemRotate.set(START_ROTATION_DEG);
      emblemOpacity.set(0);
      copyTranslateY.set(10);
      copyOpacity.set(0);

      emblemOpacity.set(withTiming(1, { duration: 260, easing: EASE_OUT }));
      emblemScale.set(withSpring(1, { duration: 380, dampingRatio: 0.86 }));
      emblemTranslateY.set(withSpring(0, { duration: 380, dampingRatio: 0.88 }));
      emblemRotate.set(
        withSpring(REST_ROTATION_DEG, { duration: 420, dampingRatio: 0.86 }),
      );

      copyOpacity.set(
        withDelay(95, withTiming(1, { duration: 280, easing: EASE_OUT })),
      );
      copyTranslateY.set(
        withDelay(95, withSpring(0, { duration: 340, dampingRatio: 0.9 })),
      );
    }

    const revealMs = reducedMotion
      ? isFirstOpen
        ? 1000
        : 550
      : isFirstOpen
        ? 1350
        : 680;
    const fadeMs = isFirstOpen ? 280 : 240;
    holdTimerRef.current = setTimeout(() => {
      startFadeOut(fadeMs);
    }, revealMs);

    return () => {
      clearTimers();
      cancelAnimation(overlayOpacity);
      cancelAnimation(emblemScale);
      cancelAnimation(emblemTranslateY);
      cancelAnimation(emblemRotate);
      cancelAnimation(emblemOpacity);
      cancelAnimation(copyTranslateY);
      cancelAnimation(copyOpacity);
    };
  }, [
    visible,
    isFirstOpen,
    reducedMotion,
    clearTimers,
    startFadeOut,
    overlayOpacity,
    emblemScale,
    emblemTranslateY,
    emblemRotate,
    emblemOpacity,
    copyTranslateY,
    copyOpacity,
  ]);

  const rootAnimStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.get(),
  }));

  const emblemAnimStyle = useAnimatedStyle(() => ({
    opacity: emblemOpacity.get(),
    transform: [
      { translateY: emblemTranslateY.get() },
      { rotate: `${emblemRotate.get()}deg` },
      { scale: emblemScale.get() },
    ],
  }));

  const shadowAnimStyle = useAnimatedStyle(() => ({
    opacity: emblemOpacity.get(),
    transform: [{ scaleX: emblemScale.get() }],
  }));

  const copyAnimStyle = useAnimatedStyle(() => ({
    opacity: copyOpacity.get(),
    transform: [{ translateY: copyTranslateY.get() }],
  }));

  if (!visible) {
    return null;
  }

  const showNocturnalVignette = palette.surfaceMode === 'dark';
  const paperTop = isDark ? '#FCFBF7' : '#FFFFFF';
  const paperBottom = isDark ? '#F2EFE8' : '#F6F4ED';
  const perfColor = '#B8B4AC';
  const taglineColor = isDark ? palette.textSecondary : palette.textMuted;

  return (
    <Animated.View
      pointerEvents={isExiting ? 'none' : 'auto'}
      style={[
        styles.overlay,
        { backgroundColor: palette.background },
        rootAnimStyle,
      ]}
    >
      {/* Subtle nocturnal vignette echoing icon.png on standard dark mode (AMOLED stays pure black) */}
      {showNocturnalVignette ? (
        <Svg
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
          width="100%"
          height="100%"
          viewBox="0 0 100 100"
          preserveAspectRatio="xMidYMid slice"
        >
          <Defs>
            <RadialGradient id="splashVignette" cx="50%" cy="44%" r="54%">
              <Stop offset="0%" stopColor="#24193B" stopOpacity="0.62" />
              <Stop offset="55%" stopColor="#161124" stopOpacity="0.28" />
              <Stop offset="100%" stopColor="#0B0B0D" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100" height="100" fill="url(#splashVignette)" />
        </Svg>
      ) : null}

      <Pressable
        style={[
          styles.touchArea,
          {
            paddingTop: insets.top + SPACING.xl,
            paddingBottom: insets.bottom + SPACING.xl,
          },
        ]}
        onPress={() => startFadeOut(180)}
        accessibilityRole="button"
        accessibilityLabel="Skip intro"
      >
        <View style={styles.centerContent}>
          <View style={styles.emblemStage}>
            {/* Soft neutral horizontal ground shadow (Android-safe, zero rectangular box or colored glow) */}
            <Animated.View
              pointerEvents="none"
              style={[styles.groundShadow, shadowAnimStyle]}
            >
              <Svg width={EMBLEM_W + 44} height={30} viewBox="0 0 168 30">
                <Defs>
                  <RadialGradient id="ticketGroundShadow" cx="50%" cy="50%" r="50%">
                    <Stop
                      offset="0%"
                      stopColor="#000000"
                      stopOpacity={isDark ? '0.46' : '0.16'}
                    />
                    <Stop
                      offset="58%"
                      stopColor="#000000"
                      stopOpacity={isDark ? '0.18' : '0.06'}
                    />
                    <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
                  </RadialGradient>
                </Defs>
                <Rect x="0" y="0" width="168" height="30" fill="url(#ticketGroundShadow)" />
              </Svg>
            </Animated.View>

            <Animated.View
              style={[
                styles.emblemCard,
                isDark ? styles.emblemShadowDark : styles.emblemShadowLight,
                emblemAnimStyle,
              ]}
            >
              <Svg
                width={EMBLEM_W}
                height={EMBLEM_H}
                viewBox="0 0 230 328"
              >
              <Defs>
                <LinearGradient id="splashPaperGrad" x1="0%" y1="0%" x2="8%" y2="100%">
                  <Stop offset="0%" stopColor={paperTop} />
                  <Stop offset="100%" stopColor={paperBottom} />
                </LinearGradient>

                <LinearGradient id="splashSkyGrad" x1="0%" y1="0%" x2="85%" y2="100%">
                  <Stop offset="0%" stopColor="#1E1644" />
                  <Stop offset="52%" stopColor="#3E247E" />
                  <Stop offset="100%" stopColor="#6035A0" />
                </LinearGradient>

                <RadialGradient id="splashMoonHalo" cx="50%" cy="50%" r="50%">
                  <Stop offset="0%" stopColor="#B084EB" stopOpacity="0.72" />
                  <Stop offset="45%" stopColor="#7A4CA1" stopOpacity="0.34" />
                  <Stop offset="100%" stopColor="#4A2785" stopOpacity="0" />
                </RadialGradient>

                <ClipPath id="splashPhotoClip">
                  <Rect x="24" y="31" width="182" height="154" rx="10" />
                </ClipPath>
              </Defs>

              {/* Scalloped archival ticket body */}
              <Path d={ICON_TICKET_PATH} fill="url(#splashPaperGrad)" />

              {/* Nocturnal mountainscape & full moon inside photo aperture */}
              <Rect
                x="24"
                y="31"
                width="182"
                height="154"
                rx="10"
                fill="url(#splashSkyGrad)"
              />
              <Circle
                cx="155"
                cy="74"
                r="66"
                fill="url(#splashMoonHalo)"
                clipPath="url(#splashPhotoClip)"
              />
              <Circle
                cx="155"
                cy="74"
                r="24"
                fill="#FCF4E0"
                clipPath="url(#splashPhotoClip)"
              />
              <Path
                d="M 24 148 L 88 106 L 146 130 L 206 146 L 206 185 L 24 185 Z"
                fill="#221B3A"
                clipPath="url(#splashPhotoClip)"
              />
              <Path
                d="M 24 162 L 86 156 L 154 118 L 206 140 L 206 185 L 24 185 Z"
                fill="#12101C"
                clipPath="url(#splashPhotoClip)"
              />

              {/* Title, subtitle & signature violet accent tag */}
              <Rect x="24" y="199" width="116" height="9" rx="4.5" fill="#2B2B32" />
              <Rect x="24" y="214" width="74" height="6.5" rx="3.25" fill="#93919B" />
              <Rect x="166" y="207" width="40" height="10" rx="3.5" fill="#8A50ED" />

              {/* Stub footer metadata bars */}
              <Rect x="24" y="268" width="124" height="6.5" rx="3.25" fill="#8E8C95" />
              <Rect x="24" y="281" width="76" height="6.5" rx="3.25" fill="#B0AEB6" />
            </Svg>

              {/* Animated tear-line perforation dashes aligned between side notches */}
              <View
                pointerEvents="none"
                style={[
                  styles.perfRowOverlay,
                  { top: EMBLEM_NOTCH_Y - 1.75 },
                ]}
              >
                {PERF_DOT_INDICES.map((dotIdx) => (
                  <AnimatedPerfDash
                    key={`splash-dash-${dotIdx}`}
                    index={dotIdx}
                    color={perfColor}
                    visible={visible}
                    reducedMotion={Boolean(reducedMotion)}
                  />
                ))}
              </View>
            </Animated.View>
          </View>

          <Animated.View style={[styles.copyBlock, copyAnimStyle]}>
            <Text style={[styles.wordmark, { color: palette.text }]}>
              <Text style={[styles.wordmarkLead, { color: palette.textMuted }]}>
                Memory{' '}
              </Text>
              Ticket
            </Text>
            <Text style={[styles.tagline, { color: taglineColor }]}>
              Keep the moments that stay
            </Text>
          </Animated.View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 100,
    elevation: 100,
  },
  touchArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
  },
  centerContent: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xxl,
  },
  emblemStage: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  groundShadow: {
    position: 'absolute',
    bottom: -18,
  },
  emblemCard: {
    width: EMBLEM_W,
    height: EMBLEM_H,
    position: 'relative',
  },
  emblemShadowDark: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.42,
    shadowRadius: 22,
  },
  emblemShadowLight: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
  },
  perfRowOverlay: {
    position: 'absolute',
    left: 15,
    right: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  perfDash: {
    width: 4.5,
    height: 3.5,
    borderRadius: 1,
  },
  copyBlock: {
    alignItems: 'center',
    gap: 6,
  },
  wordmark: {
    ...TYPOGRAPHY.displayStrong,
    fontSize: 28,
  },
  wordmarkLead: {
    fontFamily: 'SpaceGrotesk_400Regular',
    fontWeight: 'normal',
  },
  tagline: {
    ...TYPOGRAPHY.caption,
    fontSize: 13.5,
  },
});

export default SplashOverlay;
