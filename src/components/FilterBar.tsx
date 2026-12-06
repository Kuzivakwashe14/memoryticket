import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { PressableScale } from '@/components/PressableScale';
import type { TicketCategoryId, TicketFilter } from '@/types/ticket';
import { TICKET_CATEGORY_LIST } from '@/constants/categories';
import { useAppTheme } from '@/theme/ThemeContext';
import {
  COLOR_TRANSITION_DURATION,
  EASE_OUT,
  PRESS_TIMING_FUNCTION,
} from '@/theme/motion';
import { RADIUS, SPACING } from '@/theme/tokens';

const SEARCH_BORDER_TRANSITION = {
  transitionProperty: 'borderColor' as const,
  transitionDuration: COLOR_TRANSITION_DURATION,
  transitionTimingFunction: PRESS_TIMING_FUNCTION,
};

export interface FilterBarProps {
  filter: TicketFilter;
  availableYears: string[];
  onChange: (next: TicketFilter) => void;
}

const CHIP_HIT_SLOP = { top: 5, bottom: 5, left: 2, right: 2 };

export function FilterBar({
  filter,
  availableYears,
  onChange,
}: FilterBarProps) {
  const { palette } = useAppTheme();
  const reducedMotion = useReducedMotion();
  const [searchFocused, setSearchFocused] = useState(false);

  const query = filter.query ?? '';
  const sort = filter.sort ?? 'newest';
  const sortRotation = useSharedValue(sort === 'newest' ? 0 : 180);

  useEffect(() => {
    const target = sort === 'newest' ? 0 : 180;
    if (reducedMotion) {
      sortRotation.set(target);
      return;
    }
    sortRotation.set(withTiming(target, { duration: 280, easing: EASE_OUT }));
  }, [sort, reducedMotion, sortRotation]);

  const sortIconStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${sortRotation.get()}deg` }],
  }));
  const isAllActive =
    !filter.year &&
    !filter.category &&
    !filter.withQuoteOnly &&
    !filter.ratedOnly;

  const handleQueryChange = (text: string) => {
    onChange({ ...filter, query: text });
  };

  const handleClearQuery = () => {
    onChange({ ...filter, query: '' });
  };

  const handleToggleSort = () => {
    onChange({
      ...filter,
      sort: sort === 'newest' ? 'oldest' : 'newest',
    });
  };

  const handleSelectAll = () => {
    onChange({
      ...filter,
      year: null,
      category: null,
      withQuoteOnly: false,
      ratedOnly: false,
    });
  };

  const handleToggleYear = (year: string) => {
    onChange({
      ...filter,
      year: filter.year === year ? null : year,
    });
  };

  const handleToggleCategory = (category: TicketCategoryId) => {
    onChange({
      ...filter,
      category: filter.category === category ? null : category,
    });
  };

  const handleToggleWithQuote = () => {
    onChange({
      ...filter,
      withQuoteOnly: !filter.withQuoteOnly,
    });
  };

  const handleToggleRated = () => {
    onChange({
      ...filter,
      ratedOnly: !filter.ratedOnly,
    });
  };

  return (
    <View style={styles.container}>
      {/* Pill Search Input + Circular 48dp Sort Control */}
      <View style={styles.searchRow}>
        <Animated.View
          style={[
            styles.searchBox,
            SEARCH_BORDER_TRANSITION,
            {
              backgroundColor: palette.surface,
              borderColor: searchFocused ? palette.accent : 'transparent',
            },
          ]}
        >
          <Ionicons
            name="search-outline"
            size={18}
            color={searchFocused ? palette.text : palette.textMuted}
          />
          <TextInput
            value={query}
            onChangeText={handleQueryChange}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            placeholder="Search memories, places, quotes..."
            placeholderTextColor={palette.textMuted}
            selectionColor={palette.accent}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            style={[styles.searchInput, { color: palette.text }]}
          />
          {query.length > 0 ? (
            <Pressable
              onPress={handleClearQuery}
              hitSlop={15}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <Ionicons
                name="close-circle"
                size={18}
                color={palette.textMuted}
              />
            </Pressable>
          ) : null}
        </Animated.View>

        <PressableScale
          scaleTo={0.94}
          animateColor
          onPress={handleToggleSort}
          accessibilityRole="button"
          accessibilityLabel={`Sort order: ${sort === 'newest' ? 'Newest first' : 'Oldest first'}`}
          style={({ pressed }) => [
            styles.sortBtn,
            {
              backgroundColor: pressed
                ? palette.surfaceElevated
                : palette.surface,
            },
          ]}
        >
          <Animated.View style={sortIconStyle}>
            <Ionicons name="arrow-down" size={17} color={palette.text} />
          </Animated.View>
        </PressableScale>
      </View>

      {/* Borderless Tonal Filter Chips with Solid Ink Active State */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsContent}
      >
        <PressableScale
          scaleTo={0.96}
          animateColor
          onPress={handleSelectAll}
          hitSlop={CHIP_HIT_SLOP}
          accessibilityRole="button"
          accessibilityState={{ selected: isAllActive }}
          style={[
            styles.chip,
            {
              backgroundColor: isAllActive ? palette.accent : palette.surface,
            },
          ]}
        >
          <Text
            style={[
              styles.chipText,
              {
                color: isAllActive
                  ? palette.accentOnColor
                  : palette.textSecondary,
              },
            ]}
          >
            All
          </Text>
        </PressableScale>

        {availableYears.map((year) => {
          const active = filter.year === year;
          return (
            <PressableScale
              key={`year-${year}`}
              scaleTo={0.96}
              animateColor
              onPress={() => handleToggleYear(year)}
              hitSlop={CHIP_HIT_SLOP}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? palette.accent : palette.surface,
                },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  styles.tabularNums,
                  {
                    color: active
                      ? palette.accentOnColor
                      : palette.textSecondary,
                  },
                ]}
              >
                {year}
              </Text>
            </PressableScale>
          );
        })}

        <PressableScale
          scaleTo={0.96}
          animateColor
          onPress={handleToggleWithQuote}
          hitSlop={CHIP_HIT_SLOP}
          accessibilityRole="button"
          accessibilityState={{ selected: Boolean(filter.withQuoteOnly) }}
          style={[
            styles.chip,
            {
              backgroundColor: filter.withQuoteOnly
                ? palette.accent
                : palette.surface,
            },
          ]}
        >
          <Ionicons
            name="chatbox-ellipses-outline"
            size={14}
            color={
              filter.withQuoteOnly
                ? palette.accentOnColor
                : palette.textMuted
            }
          />
          <Text
            style={[
              styles.chipText,
              {
                color: filter.withQuoteOnly
                  ? palette.accentOnColor
                  : palette.textSecondary,
              },
            ]}
          >
            With Quote
          </Text>
        </PressableScale>

        <PressableScale
          scaleTo={0.96}
          animateColor
          onPress={handleToggleRated}
          hitSlop={CHIP_HIT_SLOP}
          accessibilityRole="button"
          accessibilityState={{ selected: Boolean(filter.ratedOnly) }}
          style={[
            styles.chip,
            {
              backgroundColor: filter.ratedOnly
                ? palette.accent
                : palette.surface,
            },
          ]}
        >
          <Ionicons
            name={filter.ratedOnly ? 'star' : 'star-outline'}
            size={14}
            color={
              filter.ratedOnly
                ? palette.accentOnColor
                : palette.textMuted
            }
          />
          <Text
            style={[
              styles.chipText,
              {
                color: filter.ratedOnly
                  ? palette.accentOnColor
                  : palette.textSecondary,
              },
            ]}
          >
            Rated
          </Text>
        </PressableScale>

        {TICKET_CATEGORY_LIST.map((cat) => {
          const active = filter.category === cat.id;
          return (
            <PressableScale
              key={cat.id}
              scaleTo={0.96}
              animateColor
              onPress={() => handleToggleCategory(cat.id)}
              hitSlop={CHIP_HIT_SLOP}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? palette.accent : palette.surface,
                },
              ]}
            >
              <Ionicons
                name={cat.icon}
                size={14}
                color={active ? palette.accentOnColor : palette.textMuted}
              />
              <Text
                style={[
                  styles.chipText,
                  {
                    color: active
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: SPACING.md,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm + 2,
  },
  searchBox: {
    flex: 1,
    height: 48,
    borderRadius: RADIUS.pill,
    borderWidth: 1.5,
    paddingHorizontal: SPACING.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm + 2,
  },
  searchInput: {
    flex: 1,
    fontSize: 14.5,
    paddingVertical: 0,
  },
  sortBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  chipsContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingVertical: 2,
    paddingRight: SPACING.xs,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
});

export default FilterBar;
