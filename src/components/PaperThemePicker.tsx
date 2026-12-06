import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated from 'react-native-reanimated';

import { PressableScale } from '@/components/PressableScale';
import { PaperThemeId, TicketCategoryId } from '@/types/ticket';
import { PAPER_THEME_LIST } from '@/constants/papers';
import { TICKET_CATEGORY_LIST } from '@/constants/categories';
import { useAppTheme } from '@/theme/ThemeContext';
import {
  COLOR_TRANSITION_DURATION,
  PRESS_TIMING_FUNCTION,
} from '@/theme/motion';
import { RADIUS, SPACING } from '@/theme/tokens';

const RING_TRANSITION = {
  transitionProperty: 'borderColor' as const,
  transitionDuration: COLOR_TRANSITION_DURATION,
  transitionTimingFunction: PRESS_TIMING_FUNCTION,
};

export interface PaperThemePickerProps {
  value: PaperThemeId;
  onChange: (theme: PaperThemeId) => void;
}

export interface CategoryPickerProps {
  value: TicketCategoryId;
  onChange: (category: TicketCategoryId) => void;
}

const CHIP_HIT_SLOP = { top: 5, bottom: 5, left: 2, right: 2 };

export function PaperThemePicker({ value, onChange }: PaperThemePickerProps) {
  const { palette } = useAppTheme();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.paperRow}
    >
      {PAPER_THEME_LIST.map((theme) => {
        const selected = theme.id === value;
        return (
          <PressableScale
            key={theme.id}
            scaleTo={0.93}
            onPress={() => onChange(theme.id)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={`${theme.label} paper`}
            style={styles.swatchItem}
          >
            <Animated.View
              style={[
                styles.swatchRing,
                RING_TRANSITION,
                {
                  borderColor: selected ? palette.accent : 'transparent',
                },
              ]}
            >
              <View
                style={[
                  styles.swatchCircle,
                  {
                    backgroundColor: theme.background,
                    borderColor: theme.photoFrameBorder,
                  },
                ]}
              >
                {selected ? (
                  <Ionicons name="checkmark" size={16} color={theme.ink} />
                ) : null}
              </View>
            </Animated.View>
            <Text
              style={[
                styles.swatchLabel,
                {
                  color: selected ? palette.text : palette.textMuted,
                  fontWeight: selected ? '700' : '500',
                },
              ]}
            >
              {theme.label}
            </Text>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

export function CategoryPicker({ value, onChange }: CategoryPickerProps) {
  const { palette } = useAppTheme();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.categoryRow}
    >
      {TICKET_CATEGORY_LIST.map((cat) => {
        const selected = cat.id === value;
        return (
          <PressableScale
            key={cat.id}
            scaleTo={0.96}
            animateColor
            onPress={() => onChange(cat.id)}
            hitSlop={CHIP_HIT_SLOP}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={`${cat.label} category`}
            style={[
              styles.categoryPill,
              {
                backgroundColor: selected
                  ? palette.accent
                  : palette.surfaceElevated,
              },
            ]}
          >
            <Ionicons
              name={cat.icon}
              size={14}
              color={selected ? palette.accentOnColor : palette.textSecondary}
            />
            <Text
              style={[
                styles.categoryLabel,
                {
                  color: selected
                    ? palette.accentOnColor
                    : palette.textSecondary,
                },
              ]}
            >
              {cat.label}
            </Text>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  paperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: 2,
  },
  swatchItem: {
    alignItems: 'center',
    gap: 6,
    minWidth: 60,
  },
  swatchRing: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchCircle: {
    width: '100%',
    height: '100%',
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchLabel: {
    fontSize: 12,
    textAlign: 'center',
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingVertical: 2,
  },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
  },
  categoryLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
});

export default PaperThemePicker;
