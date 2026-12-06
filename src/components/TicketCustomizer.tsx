import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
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
import Svg, { Line, Path, Rect } from 'react-native-svg';

import { PressableScale } from '@/components/PressableScale';
import {
  SlidingSegmentedControl,
  type SegmentedOption,
} from '@/components/SlidingSegmentedControl';
import type {
  PaperThemeId,
  PhotoFrameId,
  PhotoTintId,
  TicketCategoryId,
  TicketFontId,
  TicketFooterStyleId,
  TicketStyleId,
} from '@/types/ticket';
import { PAPER_THEME_LIST, getPaperTheme } from '@/constants/papers';
import { TICKET_CATEGORY_LIST } from '@/constants/categories';
import {
  FOOTER_STYLE_LIST,
  PHOTO_FRAME_LIST,
  PHOTO_TINT_LIST,
  TICKET_FONT_LIST,
  TICKET_STYLE_LIST,
} from '@/constants/ticketCustomization';
import { useAppTheme } from '@/theme/ThemeContext';
import {
  COLOR_TRANSITION_DURATION,
  EASE_OUT,
  MOTION_DURATION,
  PRESS_TIMING_FUNCTION,
} from '@/theme/motion';
import { RADIUS, SPACING, TYPOGRAPHY } from '@/theme/tokens';
import { buildMiniTicketPath } from '@/utils/ticketPath';

const RING_TRANSITION = {
  transitionProperty: 'borderColor' as const,
  transitionDuration: COLOR_TRANSITION_DURATION,
  transitionTimingFunction: PRESS_TIMING_FUNCTION,
};

const TAB_ORDER: readonly CustomizerTab[] = [
  'style',
  'paper',
  'font',
  'photo',
  'extras',
];

export interface TicketCustomizationValues {
  ticketStyle: TicketStyleId;
  paperTheme: PaperThemeId;
  fontStyle: TicketFontId;
  photoFrame: PhotoFrameId;
  photoTint: PhotoTintId;
  footerStyle: TicketFooterStyleId;
  category: TicketCategoryId;
  rating: number | null;
  subtitle: string | null;
}

export interface TicketCustomizerProps {
  values: TicketCustomizationValues;
  onChange: (patch: Partial<TicketCustomizationValues>) => void;
  /** Compact mode hides subtitle text input and uses recessed tones (inside Detail sheet) */
  compact?: boolean;
}

type CustomizerTab = 'style' | 'paper' | 'font' | 'photo' | 'extras';

const TABS: Array<{
  id: CustomizerTab;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}> = [
  { id: 'style', label: 'Style', icon: 'ticket-outline' },
  { id: 'paper', label: 'Paper', icon: 'color-palette-outline' },
  { id: 'font', label: 'Font', icon: 'text-outline' },
  { id: 'photo', label: 'Photo', icon: 'image-outline' },
  { id: 'extras', label: 'Extras', icon: 'options-outline' },
];

const FRAME_ICONS: Record<PhotoFrameId, keyof typeof Ionicons.glyphMap> = {
  sharp: 'square-outline',
  rounded: 'tablet-portrait-outline',
  film: 'film-outline',
  mat: 'browsers-outline',
};

const RATING_STARS = [1, 2, 3, 4, 5];
const FOOTER_SEGMENT_OPTIONS: readonly SegmentedOption<TicketFooterStyleId>[] =
  FOOTER_STYLE_LIST.map((footer) => ({
    value: footer.id,
    label: footer.label,
  }));
const THUMB_W = 46;
const THUMB_H = 62;
const CHIP_HIT_SLOP = { top: 5, bottom: 5, left: 2, right: 2 };

export function TicketCustomizer({
  values,
  onChange,
  compact = false,
}: TicketCustomizerProps) {
  const { palette } = useAppTheme();
  const reducedMotion = useReducedMotion();
  const [activeTab, setActiveTab] = useState<CustomizerTab>('style');
  const prevTabIndexRef = useRef(0);

  const panelOpacity = useSharedValue(1);
  const panelTranslateX = useSharedValue(0);

  useEffect(() => {
    const nextIndex = TAB_ORDER.indexOf(activeTab);
    const prevIndex = prevTabIndexRef.current;
    prevTabIndexRef.current = nextIndex;
    if (nextIndex === prevIndex) return;

    if (reducedMotion) {
      panelTranslateX.set(0);
      panelOpacity.set(0.5);
      panelOpacity.set(
        withTiming(1, { duration: MOTION_DURATION.reducedFade, easing: EASE_OUT }),
      );
      return;
    }

    const direction = nextIndex > prevIndex ? 1 : -1;
    panelOpacity.set(0);
    panelTranslateX.set(direction * 16);
    panelOpacity.set(
      withTiming(1, { duration: MOTION_DURATION.panelSwitch, easing: EASE_OUT }),
    );
    panelTranslateX.set(
      withTiming(0, { duration: MOTION_DURATION.panelSwitch, easing: EASE_OUT }),
    );
  }, [activeTab, reducedMotion, panelOpacity, panelTranslateX]);

  const panelContentAnimatedStyle = useAnimatedStyle(() => ({
    opacity: panelOpacity.get(),
    transform: [{ translateX: panelTranslateX.get() }],
  }));

  const activePaper = getPaperTheme(values.paperTheme);
  const panelBg = compact ? palette.surfaceSubtle : palette.surface;
  const inactiveChipBg = compact ? palette.surfaceElevated : palette.surfaceSubtle;
  const inactiveTabBg = compact ? palette.surfaceSubtle : palette.surface;

  const styleThumbPaths = useMemo(() => {
    const map: Record<TicketStyleId, string> = {
      scalloped: buildMiniTicketPath(THUMB_W, THUMB_H, 2.8, 'scalloped'),
      cinema: buildMiniTicketPath(THUMB_W, THUMB_H, 2.8, 'cinema'),
      boarding: buildMiniTicketPath(THUMB_W, THUMB_H, 2.8, 'boarding'),
      postage: buildMiniTicketPath(THUMB_W, THUMB_H, 2.8, 'postage'),
      minimal: buildMiniTicketPath(THUMB_W, THUMB_H, 2.8, 'minimal'),
    };
    return map;
  }, []);

  const handleSelectTab = (tab: CustomizerTab) => {
    if (tab !== activeTab) {
      setActiveTab(tab);
    }
  };

  const handleSelectRating = (star: number) => {
    const nextRating = values.rating === star ? null : star;
    onChange({ rating: nextRating });
  };

  const subtitleText = values.subtitle ?? '';

  return (
    <View style={styles.container}>
      {/* 5-Tab Borderless Pill Selector */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabBarContent}
      >
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <PressableScale
              key={tab.id}
              scaleTo={0.96}
              animateColor
              onPress={() => handleSelectTab(tab.id)}
              hitSlop={CHIP_HIT_SLOP}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={[
                styles.tabPill,
                {
                  backgroundColor: active ? palette.accent : inactiveTabBg,
                },
              ]}
            >
              <Ionicons
                name={tab.icon}
                size={15}
                color={active ? palette.accentOnColor : palette.textMuted}
              />
              <Text
                style={[
                  styles.tabLabel,
                  {
                    color: active
                      ? palette.accentOnColor
                      : palette.textSecondary,
                  },
                ]}
              >
                {tab.label}
              </Text>
            </PressableScale>
          );
        })}
      </ScrollView>

      {/* Active Studio Panel */}
      <View style={[styles.panel, { backgroundColor: panelBg }]}>
        <Animated.View style={panelContentAnimatedStyle}>
          {/* 1. STYLE TAB */}
          {activeTab === 'style' ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.styleRow}
            >
              {TICKET_STYLE_LIST.map((option) => {
                const selected = values.ticketStyle === option.id;
                return (
                  <PressableScale
                    key={option.id}
                    scaleTo={0.96}
                    animateColor
                    onPress={() => {
                      onChange({ ticketStyle: option.id });
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${option.label} ticket style`}
                    style={[
                      styles.styleCard,
                      {
                        backgroundColor: selected
                          ? palette.surfaceElevated
                          : inactiveChipBg,
                        borderColor: selected ? palette.accent : 'transparent',
                      },
                    ]}
                  >
                    <Svg
                      width={THUMB_W}
                      height={THUMB_H}
                      viewBox={`0 0 ${THUMB_W} ${THUMB_H}`}
                    >
                      <Path
                        d={styleThumbPaths[option.id]}
                        fill={activePaper.background}
                        stroke={
                          selected ? palette.accent : activePaper.perforation
                        }
                        strokeWidth={selected ? 1.3 : 0.9}
                      />
                      <Rect
                        x={9}
                        y={9}
                        width={THUMB_W - 18}
                        height={27}
                        rx={1.5}
                        fill={activePaper.surfaceTint}
                        stroke={activePaper.photoFrameBorder}
                        strokeWidth={0.75}
                      />
                      <Line
                        x1={8}
                        y1={44}
                        x2={THUMB_W - 8}
                        y2={44}
                        stroke={activePaper.perforation}
                        strokeWidth={0.9}
                        strokeDasharray="2.5, 2.5"
                      />
                      <Rect
                        x={11}
                        y={49}
                        width={THUMB_W - 22}
                        height={2.5}
                        rx={1}
                        fill={activePaper.inkMuted}
                        opacity={0.45}
                      />
                    </Svg>
                    <Text
                      style={[
                        styles.styleLabel,
                        {
                          color: selected ? palette.text : palette.textSecondary,
                          fontWeight: selected ? '700' : '500',
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {option.label}
                    </Text>
                  </PressableScale>
                );
              })}
            </ScrollView>
          ) : null}

          {/* 2. PAPER TAB */}
          {activeTab === 'paper' ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.paperRow}
            >
              {PAPER_THEME_LIST.map((theme) => {
                const selected = values.paperTheme === theme.id;
                return (
                  <PressableScale
                    key={theme.id}
                    scaleTo={0.93}
                    onPress={() => {
                      onChange({ paperTheme: theme.id });
                    }}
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
                          <Ionicons
                            name="checkmark"
                            size={16}
                            color={theme.ink}
                          />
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
                      numberOfLines={1}
                    >
                      {theme.label}
                    </Text>
                  </PressableScale>
                );
              })}
            </ScrollView>
          ) : null}

          {/* 3. FONT TAB */}
          {activeTab === 'font' ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.fontRow}
            >
              {TICKET_FONT_LIST.map((font) => {
                const selected = values.fontStyle === font.id;
                return (
                  <PressableScale
                    key={font.id}
                    scaleTo={0.96}
                    animateColor
                    onPress={() => {
                      onChange({ fontStyle: font.id });
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${font.label} typography`}
                    style={[
                      styles.fontCard,
                      {
                        backgroundColor: selected
                          ? palette.accent
                          : inactiveChipBg,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.fontSample,
                        {
                          color: selected
                            ? palette.accentOnColor
                            : palette.text,
                          fontSize: Math.round(
                            22 * Math.min(1.2, font.titleSizeScale),
                          ),
                          letterSpacing: font.titleLetterSpacing,
                        },
                        font.titleFontFamily
                          ? {
                              fontFamily: font.titleFontFamily,
                              fontWeight: 'normal',
                              fontStyle: 'normal',
                            }
                          : { fontWeight: '700' },
                      ]}
                    >
                      {font.sample}
                    </Text>
                    <Text
                      style={[
                        styles.fontLabel,
                        {
                          color: selected
                            ? palette.accentOnColor
                            : palette.textSecondary,
                          fontWeight: selected ? '700' : '500',
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {font.label}
                    </Text>
                  </PressableScale>
                );
              })}
            </ScrollView>
          ) : null}

          {/* 4. PHOTO TAB */}
          {activeTab === 'photo' ? (
            <View style={styles.sectionStack}>
              <View style={styles.subGroup}>
                <Text
                  style={[styles.subLabel, { color: palette.textSecondary }]}
                >
                  Frame
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.pillRow}
                >
                  {PHOTO_FRAME_LIST.map((frame) => {
                    const selected = values.photoFrame === frame.id;
                    return (
                      <PressableScale
                        key={frame.id}
                        scaleTo={0.96}
                        animateColor
                        onPress={() => {
                          onChange({ photoFrame: frame.id });
                        }}
                        hitSlop={CHIP_HIT_SLOP}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        style={[
                          styles.optionPill,
                          {
                            backgroundColor: selected
                              ? palette.accent
                              : inactiveChipBg,
                          },
                        ]}
                      >
                        <Ionicons
                          name={FRAME_ICONS[frame.id]}
                          size={14}
                          color={
                            selected ? palette.accentOnColor : palette.textMuted
                          }
                        />
                        <Text
                          style={[
                            styles.optionPillText,
                            {
                              color: selected
                                ? palette.accentOnColor
                                : palette.textSecondary,
                            },
                          ]}
                        >
                          {frame.label}
                        </Text>
                      </PressableScale>
                    );
                  })}
                </ScrollView>
              </View>

              <View style={styles.subGroup}>
                <Text
                  style={[styles.subLabel, { color: palette.textSecondary }]}
                >
                  Tint
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.pillRow}
                >
                  {PHOTO_TINT_LIST.map((tint) => {
                    const selected = values.photoTint === tint.id;
                    return (
                      <PressableScale
                        key={tint.id}
                        scaleTo={0.96}
                        animateColor
                        onPress={() => {
                          onChange({ photoTint: tint.id });
                        }}
                        hitSlop={CHIP_HIT_SLOP}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        style={[
                          styles.optionPill,
                          {
                            backgroundColor: selected
                              ? palette.accent
                              : inactiveChipBg,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.tintDot,
                            {
                              backgroundColor: tint.swatch,
                              borderColor: selected
                                ? palette.accentOnColor
                                : palette.border,
                            },
                          ]}
                        />
                        <Text
                          style={[
                            styles.optionPillText,
                            {
                              color: selected
                                ? palette.accentOnColor
                                : palette.textSecondary,
                            },
                          ]}
                        >
                          {tint.label}
                        </Text>
                      </PressableScale>
                    );
                  })}
                </ScrollView>
              </View>
            </View>
          ) : null}

          {/* 5. EXTRAS TAB */}
          {activeTab === 'extras' ? (
            <View style={styles.sectionStack}>
              <View style={styles.subGroup}>
                <Text
                  style={[styles.subLabel, { color: palette.textSecondary }]}
                >
                  Category
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.pillRow}
                >
                  {TICKET_CATEGORY_LIST.map((cat) => {
                    const selected = values.category === cat.id;
                    return (
                      <PressableScale
                        key={cat.id}
                        scaleTo={0.96}
                        animateColor
                        onPress={() => {
                          onChange({ category: cat.id });
                        }}
                        hitSlop={CHIP_HIT_SLOP}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        style={[
                          styles.optionPill,
                          {
                            backgroundColor: selected
                              ? palette.accent
                              : inactiveChipBg,
                          },
                        ]}
                      >
                        <Ionicons
                          name={cat.icon}
                          size={14}
                          color={
                            selected
                              ? palette.accentOnColor
                              : palette.textSecondary
                          }
                        />
                        <Text
                          style={[
                            styles.optionPillText,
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
              </View>

              <View style={styles.subGroup}>
                <Text
                  style={[styles.subLabel, { color: palette.textSecondary }]}
                >
                  Stub Footer
                </Text>
                <SlidingSegmentedControl
                  variant="pill"
                  options={FOOTER_SEGMENT_OPTIONS}
                  value={values.footerStyle}
                  trackColor={inactiveChipBg}
                  onChange={(footerStyle) => {
                    onChange({ footerStyle });
                  }}
                />
              </View>

              <View style={styles.subGroup}>
                <View style={styles.subLabelRow}>
                  <Text
                    style={[styles.subLabel, { color: palette.textSecondary }]}
                  >
                    Rating
                  </Text>
                  <Text
                    style={[styles.ratingHint, { color: palette.textMuted }]}
                  >
                    {values.rating
                      ? `${values.rating} / 5 · Tap again to clear`
                      : 'Optional'}
                  </Text>
                </View>
                <View style={styles.starsRow}>
                  {RATING_STARS.map((star) => {
                    const active = (values.rating ?? 0) >= star;
                    return (
                      <PressableScale
                        key={`pick-star-${star}`}
                        scaleTo={0.94}
                        animateColor
                        onPress={() => handleSelectRating(star)}
                        hitSlop={4}
                        accessibilityRole="button"
                        accessibilityLabel={`Rate ${star} star${star > 1 ? 's' : ''}`}
                        accessibilityState={{ selected: values.rating === star }}
                        style={[
                          styles.starButton,
                          {
                            backgroundColor: active
                              ? palette.accent
                              : inactiveChipBg,
                          },
                        ]}
                      >
                        <Ionicons
                          name={active ? 'star' : 'star-outline'}
                          size={18}
                          color={
                            active ? palette.accentOnColor : palette.textMuted
                          }
                        />
                      </PressableScale>
                    );
                  })}
                </View>
              </View>

              {!compact ? (
                <View style={styles.subGroup}>
                  <View style={styles.subLabelRow}>
                    <Text
                      style={[styles.subLabel, { color: palette.textSecondary }]}
                    >
                      Stub Tagline
                    </Text>
                    <Text
                      style={[
                        styles.ratingHint,
                        styles.tabularNums,
                        { color: palette.textMuted },
                      ]}
                    >
                      {subtitleText.length}/24
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.taglineBox,
                      { backgroundColor: inactiveChipBg },
                    ]}
                  >
                    <TextInput
                      value={subtitleText}
                      onChangeText={(text) =>
                        onChange({ subtitle: text.slice(0, 24) || null })
                      }
                      placeholder="e.g. ADMIT ONE, 19:30, SEAT 4B"
                      placeholderTextColor={palette.textMuted}
                      selectionColor={palette.accent}
                      maxLength={24}
                      autoCapitalize="characters"
                      autoCorrect={false}
                      style={[styles.taglineInput, { color: palette.text }]}
                    />
                    {subtitleText.length > 0 ? (
                      <PressableScale
                        scaleTo={0.9}
                        onPress={() => {
                          onChange({ subtitle: null });
                        }}
                        hitSlop={15}
                        accessibilityRole="button"
                        accessibilityLabel="Clear tagline"
                      >
                        <Ionicons
                          name="close-circle"
                          size={18}
                          color={palette.textMuted}
                        />
                      </PressableScale>
                    ) : null}
                  </View>
                </View>
              ) : null}
            </View>
          ) : null}
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: SPACING.md,
  },
  tabBarContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingVertical: 2,
  },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
  },
  tabLabel: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  panel: {
    borderRadius: RADIUS.xl,
    padding: SPACING.md + 2,
    overflow: 'hidden',
  },
  styleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm + 2,
  },
  styleCard: {
    minWidth: 82,
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    alignItems: 'center',
    gap: 7,
  },
  styleLabel: {
    fontSize: 12,
    textAlign: 'center',
  },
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
  fontRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm + 2,
  },
  fontCard: {
    minWidth: 80,
    minHeight: 78,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: RADIUS.lg,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  fontSample: {
    lineHeight: 28,
  },
  fontLabel: {
    fontSize: 12,
    textAlign: 'center',
  },
  sectionStack: {
    gap: SPACING.md + 2,
  },
  subGroup: {
    gap: SPACING.sm,
  },
  subLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  subLabel: {
    ...TYPOGRAPHY.caption,
    fontWeight: '600',
  },
  ratingHint: {
    fontSize: 12,
    fontWeight: '500',
  },
  pillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  optionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
  },
  optionPillText: {
    fontSize: 13,
    fontWeight: '600',
  },
  tintDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1,
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  starButton: {
    flex: 1,
    height: 48,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taglineBox: {
    height: 48,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  taglineInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 0.5,
    paddingVertical: 0,
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
});

export default TicketCustomizer;
