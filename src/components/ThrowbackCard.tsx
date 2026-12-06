import React, { useEffect, useRef } from 'react';
import {
  Image,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { PressableScale } from '@/components/PressableScale';
import { Ticket } from '@/types/ticket';
import { getPaperTheme } from '@/constants/papers';
import { useAppTheme } from '@/theme/ThemeContext';
import { EASE_OUT, MOTION_DURATION } from '@/theme/motion';
import { RADIUS, SPACING, TYPOGRAPHY } from '@/theme/tokens';
import { formatTicketDate } from '@/utils/date';

export interface ThrowbackCardProps {
  ticket: Ticket;
  photoUri: string;
  reason: 'on_this_day' | 'throwback';
  onPress: () => void;
  onShuffle?: () => void;
}

export function ThrowbackCard({
  ticket,
  photoUri,
  reason,
  onPress,
  onShuffle,
}: ThrowbackCardProps) {
  const { palette } = useAppTheme();
  const reducedMotion = useReducedMotion();
  const paper = getPaperTheme(ticket.paperTheme);

  const prevTicketIdRef = useRef(ticket.id);
  const swapOpacity = useSharedValue(1);
  const swapTranslateY = useSharedValue(0);
  const shuffleRotation = useSharedValue(0);

  useEffect(() => {
    if (prevTicketIdRef.current === ticket.id) return;
    prevTicketIdRef.current = ticket.id;

    swapOpacity.set(0);
    swapOpacity.set(
      withTiming(1, {
        duration: reducedMotion
          ? MOTION_DURATION.reducedFade
          : MOTION_DURATION.throwbackSwap,
        easing: EASE_OUT,
      }),
    );

    if (!reducedMotion) {
      swapTranslateY.set(6);
      swapTranslateY.set(
        withTiming(0, {
          duration: MOTION_DURATION.throwbackSwap,
          easing: EASE_OUT,
        }),
      );
    } else {
      swapTranslateY.set(0);
    }
  }, [ticket.id, reducedMotion, swapOpacity, swapTranslateY]);

  const swapAnimatedStyle = useAnimatedStyle(() => ({
    opacity: swapOpacity.get(),
    transform: [{ translateY: swapTranslateY.get() }],
  }));

  const shuffleIconStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${shuffleRotation.get()}deg` }],
  }));

  const handleShufflePress = (event: GestureResponderEvent) => {
    event.stopPropagation();
    if (!reducedMotion) {
      shuffleRotation.set(
        withTiming(shuffleRotation.get() + 180, {
          duration: MOTION_DURATION.shuffleSpin,
          easing: EASE_OUT,
        }),
      );
    }
    onShuffle?.();
  };

  const reasonLabel = reason === 'on_this_day' ? 'On This Day' : 'Throwback';
  const formattedDate = formatTicketDate(ticket.memoryDate);
  const locationText = ticket.locationName?.trim() ?? '';
  const quoteText = ticket.quote?.trim() ?? '';

  const metaSummary = locationText
    ? `${reasonLabel} · ${formattedDate} · ${locationText}`
    : `${reasonLabel} · ${formattedDate}`;

  return (
    <PressableScale
      scaleTo={0.98}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${reasonLabel}: ${ticket.title}, ${formattedDate}`}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: pressed ? palette.surfaceElevated : palette.surface,
        },
      ]}
    >
      <Animated.View style={[styles.bodyRow, swapAnimatedStyle]}>
        {/* Left 4:5 mini thumbnail framed in the ticket's own paper stock */}
        <View
          style={[
            styles.thumbOuter,
            {
              backgroundColor: paper.background,
            },
          ]}
        >
          <View
            style={[styles.thumbInner, { backgroundColor: paper.surfaceTint }]}
          >
            {photoUri ? (
              <Image
                source={{ uri: photoUri }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
              />
            ) : (
              <Ionicons
                name="image-outline"
                size={18}
                color={paper.quoteIcon}
              />
            )}
          </View>
        </View>

        {/* Center Content — title leads cleanly, metadata & quote follow beneath */}
        <View style={styles.content}>
          <Text
            style={[styles.title, { color: palette.text }]}
            numberOfLines={1}
          >
            {ticket.title}
          </Text>

          <Text
            style={[styles.meta, { color: palette.textMuted }]}
            numberOfLines={1}
          >
            {metaSummary}
          </Text>

          {quoteText ? (
            <Text
              style={[styles.quote, { color: palette.textSecondary }]}
              numberOfLines={1}
            >
              “{quoteText}”
            </Text>
          ) : null}
        </View>
      </Animated.View>

      {/* Circular Tactile Shuffle Action (48dp effective hit target) */}
      {onShuffle ? (
        <PressableScale
          scaleTo={0.92}
          containerStyle={styles.shufflePressable}
          onPress={handleShufflePress}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel="Shuffle throwback memory"
          style={[
            styles.shuffleBtn,
            { backgroundColor: palette.surfaceElevated },
          ]}
        >
          <Animated.View style={shuffleIconStyle}>
            <Ionicons name="shuffle" size={18} color={palette.text} />
          </Animated.View>
        </PressableScale>
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md + 2,
    borderRadius: RADIUS.xl,
    gap: SPACING.md,
  },
  bodyRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minWidth: 0,
  },
  thumbOuter: {
    width: 58,
    padding: 4,
    borderRadius: RADIUS.sm,
    flexShrink: 0,
  },
  thumbInner: {
    width: '100%',
    aspectRatio: 4 / 5,
    borderRadius: 6,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    gap: 3,
  },
  title: {
    ...TYPOGRAPHY.title,
  },
  meta: {
    ...TYPOGRAPHY.caption,
    fontVariant: ['tabular-nums'],
  },
  quote: {
    fontSize: 12.5,
    lineHeight: 17,
    fontStyle: 'italic',
    marginTop: 1,
  },
  shufflePressable: {
    flexShrink: 0,
  },
  shuffleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default ThrowbackCard;
