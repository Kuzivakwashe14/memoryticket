import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FLOATING_TAB_BAR_CLEARANCE } from '@/components/FloatingTabBar';
import { CategoryPicker, PaperThemePicker } from '@/components/PaperThemePicker';
import { PressableScale } from '@/components/PressableScale';
import {
  SlidingSegmentedControl,
  type SegmentedOption,
} from '@/components/SlidingSegmentedControl';
import { APP_ACCENT_LIST } from '@/constants/accents';
import {
  TICKET_FONT_LIST,
  TICKET_STYLE_LIST,
} from '@/constants/ticketCustomization';
import { useTickets } from '@/store/TicketsContext';
import { useAppTheme } from '@/theme/ThemeContext';
import {
  COLOR_TRANSITION_DURATION,
  PRESS_TIMING_FUNCTION,
} from '@/theme/motion';
import { RADIUS, SPACING, TYPOGRAPHY } from '@/theme/tokens';
import type {
  AppAccentId,
  AppThemePreference,
  PaperThemeId,
  TicketCategoryId,
  TicketFontId,
  TicketStyleId,
} from '@/types/ticket';
import { formatBytes } from '@/utils/date';

const RING_TRANSITION = {
  transitionProperty: 'borderColor' as const,
  transitionDuration: COLOR_TRANSITION_DURATION,
  transitionTimingFunction: PRESS_TIMING_FUNCTION,
};

const THEME_OPTIONS: readonly SegmentedOption<AppThemePreference>[] = [
  {
    value: 'dark',
    label: 'Dark',
    icon: 'moon-outline',
    accessibilityLabel: 'Dark surface mode',
  },
  {
    value: 'amoled',
    label: 'AMOLED',
    icon: 'contrast-outline',
    accessibilityLabel: 'AMOLED surface mode',
  },
  {
    value: 'light',
    label: 'Light',
    icon: 'sunny-outline',
    accessibilityLabel: 'Light surface mode',
  },
  {
    value: 'system',
    label: 'System',
    icon: 'phone-portrait-outline',
    accessibilityLabel: 'System surface mode',
  },
];

const CHIP_HIT_SLOP = { top: 5, bottom: 5, left: 2, right: 2 };
const APP_VERSION = Constants.expoConfig?.version ?? '1.0.0';

export default function SettingsScreen() {
  const { settings, stats, updateSettings, exportBackup, restoreBackup } =
    useTickets();
  const { palette, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();

  const [isExporting, setIsExporting] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);

  const handleSelectTheme = useCallback(
    async (themePreference: AppThemePreference) => {
      if (settings.themePreference === themePreference) return;
      try {
        await updateSettings({ themePreference });
      } catch (err) {
        Alert.alert(
          'Could Not Update Theme',
          err instanceof Error ? err.message : 'Please try again.',
        );
      }
    },
    [settings.themePreference, updateSettings],
  );

  const handleSelectAccent = useCallback(
    async (accentColor: AppAccentId) => {
      if (settings.accentColor === accentColor) return;
      try {
        await updateSettings({ accentColor });
      } catch (err) {
        Alert.alert(
          'Could Not Update Accent',
          err instanceof Error ? err.message : 'Please try again.',
        );
      }
    },
    [settings.accentColor, updateSettings],
  );

  const handleSelectTicketStyle = useCallback(
    async (defaultTicketStyle: TicketStyleId) => {
      if (settings.defaultTicketStyle === defaultTicketStyle) return;
      try {
        await updateSettings({ defaultTicketStyle });
      } catch (err) {
        Alert.alert(
          'Could Not Save Default',
          err instanceof Error ? err.message : 'Please try again.',
        );
      }
    },
    [settings.defaultTicketStyle, updateSettings],
  );

  const handleSelectFontStyle = useCallback(
    async (defaultFontStyle: TicketFontId) => {
      if (settings.defaultFontStyle === defaultFontStyle) return;
      try {
        await updateSettings({ defaultFontStyle });
      } catch (err) {
        Alert.alert(
          'Could Not Save Default',
          err instanceof Error ? err.message : 'Please try again.',
        );
      }
    },
    [settings.defaultFontStyle, updateSettings],
  );

  const handleSelectPaper = useCallback(
    async (defaultPaperTheme: PaperThemeId) => {
      if (settings.defaultPaperTheme === defaultPaperTheme) return;
      try {
        await updateSettings({ defaultPaperTheme });
      } catch (err) {
        Alert.alert(
          'Could Not Save Default',
          err instanceof Error ? err.message : 'Please try again.',
        );
      }
    },
    [settings.defaultPaperTheme, updateSettings],
  );

  const handleSelectCategory = useCallback(
    async (defaultCategory: TicketCategoryId) => {
      if (settings.defaultCategory === defaultCategory) return;
      try {
        await updateSettings({ defaultCategory });
      } catch (err) {
        Alert.alert(
          'Could Not Save Default',
          err instanceof Error ? err.message : 'Please try again.',
        );
      }
    },
    [settings.defaultCategory, updateSettings],
  );

  const handleExportBackup = useCallback(async () => {
    if (isExporting || isRestoring) return;
    setIsExporting(true);
    try {
      const result = await exportBackup();
      const countLabel = `${result.ticketCount} ${
        result.ticketCount === 1 ? 'ticket' : 'tickets'
      }`;
      Alert.alert(
        'Backup Ready',
        `Exported ${countLabel} into ${result.filename}.`,
      );
    } catch (err) {
      Alert.alert(
        'Export Failed',
        err instanceof Error ? err.message : 'Could not export backup.',
      );
    } finally {
      setIsExporting(false);
    }
  }, [isExporting, isRestoring, exportBackup]);

  const handleRestoreBackup = useCallback(async () => {
    if (isExporting || isRestoring) return;
    setIsRestoring(true);
    try {
      const summary = await restoreBackup();
      if (!summary) return;
      const lines = [
        `Imported: ${summary.importedCount} ${
          summary.importedCount === 1 ? 'ticket' : 'tickets'
        }`,
        `Skipped duplicates: ${summary.skippedDuplicates}`,
        `Missing photos: ${summary.missingPhotos}`,
      ];
      Alert.alert('Backup Restored', lines.join('\n'));
    } catch (err) {
      Alert.alert(
        'Restore Failed',
        err instanceof Error ? err.message : 'Could not restore backup.',
      );
    } finally {
      setIsRestoring(false);
    }
  }, [isExporting, isRestoring, restoreBackup]);

  const busy = isExporting || isRestoring;

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: palette.background,
          paddingTop: insets.top,
        },
      ]}
    >
      {/* Mixed-Weight Editorial Header */}
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: palette.text }]}>
          <Text style={[styles.headerTitleLead, { color: palette.textMuted }]}>
            Your{' '}
          </Text>
          Settings
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: FLOATING_TAB_BAR_CLEARANCE + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Sculpted Tonal Stat Tiles */}
        <View style={styles.statsRow}>
          <View
            style={[
              styles.statTile,
              { backgroundColor: palette.statTintA },
            ]}
          >
            <Text style={[styles.statValue, { color: palette.text }]}>
              {stats.ticketCount}
            </Text>
            <Text style={[styles.statLabel, { color: palette.textMuted }]}>
              Tickets
            </Text>
          </View>

          <View
            style={[
              styles.statTile,
              { backgroundColor: palette.statTintB },
            ]}
          >
            <Text style={[styles.statValue, { color: palette.text }]}>
              {stats.placesCount}
            </Text>
            <Text style={[styles.statLabel, { color: palette.textMuted }]}>
              Places
            </Text>
          </View>

          <View
            style={[
              styles.statTile,
              { backgroundColor: palette.statTintC },
            ]}
          >
            <Text
              style={[
                styles.statValue,
                styles.statValueCompact,
                { color: palette.text },
              ]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.15}
            >
              {formatBytes(stats.photoBytes)}
            </Text>
            <Text style={[styles.statLabel, { color: palette.textMuted }]}>
              Storage
            </Text>
          </View>
        </View>

        {/* Appearance */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>
            Appearance
          </Text>
          <View
            style={[
              styles.card,
              styles.defaultsCard,
              { backgroundColor: palette.surface },
            ]}
          >
            <View style={styles.defaultGroup}>
              <Text
                style={[styles.defaultLabel, { color: palette.textSecondary }]}
              >
                Surface Mode
              </Text>
              <SlidingSegmentedControl
                variant="stacked"
                options={THEME_OPTIONS}
                value={settings.themePreference}
                trackColor={palette.surfaceSubtle}
                onChange={handleSelectTheme}
              />
            </View>

            <View
              style={[
                styles.horizontalDivider,
                { backgroundColor: palette.borderSubtle },
              ]}
            />

            <View style={styles.defaultGroup}>
              <Text
                style={[styles.defaultLabel, { color: palette.textSecondary }]}
              >
                Accent Palette
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.accentRow}
              >
                {APP_ACCENT_LIST.map((item) => {
                  const selected = settings.accentColor === item.id;
                  const swatchColor =
                    item.id === 'mono'
                      ? isDark
                        ? item.dark.accent
                        : item.light.accent
                      : isDark
                        ? item.dark.accent
                        : item.light.accent;
                  const checkColor = isDark
                    ? item.dark.accentOnColor
                    : item.light.accentOnColor;

                  return (
                    <PressableScale
                      key={item.id}
                      scaleTo={0.93}
                      onPress={() => handleSelectAccent(item.id)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`${item.label} accent color`}
                      style={styles.accentItem}
                    >
                      <Animated.View
                        style={[
                          styles.accentRing,
                          RING_TRANSITION,
                          {
                            borderColor: selected
                              ? palette.accent
                              : 'transparent',
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.accentCircle,
                            {
                              backgroundColor: swatchColor,
                              borderColor: palette.border,
                            },
                          ]}
                        >
                          {selected ? (
                            <Ionicons
                              name="checkmark"
                              size={16}
                              color={checkColor}
                            />
                          ) : null}
                        </View>
                      </Animated.View>
                      <Text
                        style={[
                          styles.accentLabel,
                          {
                            color: selected ? palette.text : palette.textMuted,
                            fontWeight: selected ? '700' : '500',
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {item.label}
                      </Text>
                    </PressableScale>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        </View>

        {/* New Ticket Defaults */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>
            New Ticket Defaults
          </Text>
          <View
            style={[
              styles.card,
              styles.defaultsCard,
              { backgroundColor: palette.surface },
            ]}
          >
            <View style={styles.defaultGroup}>
              <Text
                style={[styles.defaultLabel, { color: palette.textSecondary }]}
              >
                Ticket Silhouette
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                {TICKET_STYLE_LIST.map((styleOpt) => {
                  const selected = settings.defaultTicketStyle === styleOpt.id;
                  return (
                    <PressableScale
                      key={styleOpt.id}
                      scaleTo={0.96}
                      animateColor
                      onPress={() => handleSelectTicketStyle(styleOpt.id)}
                      hitSlop={CHIP_HIT_SLOP}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`${styleOpt.label} ticket style`}
                      style={[
                        styles.chipPill,
                        {
                          backgroundColor: selected
                            ? palette.accent
                            : palette.surfaceElevated,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipLabel,
                          {
                            color: selected
                              ? palette.accentOnColor
                              : palette.textSecondary,
                          },
                        ]}
                      >
                        {styleOpt.label}
                      </Text>
                    </PressableScale>
                  );
                })}
              </ScrollView>
            </View>

            <View
              style={[
                styles.horizontalDivider,
                { backgroundColor: palette.borderSubtle },
              ]}
            />

            <View style={styles.defaultGroup}>
              <Text
                style={[styles.defaultLabel, { color: palette.textSecondary }]}
              >
                Typography
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                {TICKET_FONT_LIST.map((fontOpt) => {
                  const selected = settings.defaultFontStyle === fontOpt.id;
                  return (
                    <PressableScale
                      key={fontOpt.id}
                      scaleTo={0.96}
                      animateColor
                      onPress={() => handleSelectFontStyle(fontOpt.id)}
                      hitSlop={CHIP_HIT_SLOP}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`${fontOpt.label} font`}
                      style={[
                        styles.chipPill,
                        {
                          backgroundColor: selected
                            ? palette.accent
                            : palette.surfaceElevated,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipLabel,
                          {
                            color: selected
                              ? palette.accentOnColor
                              : palette.textSecondary,
                          },
                          fontOpt.titleFontFamily
                            ? {
                                fontFamily: fontOpt.titleFontFamily,
                                fontWeight: 'normal',
                                fontStyle: 'normal',
                              }
                            : { fontWeight: '700' },
                        ]}
                      >
                        {fontOpt.label}
                      </Text>
                    </PressableScale>
                  );
                })}
              </ScrollView>
            </View>

            <View
              style={[
                styles.horizontalDivider,
                { backgroundColor: palette.borderSubtle },
              ]}
            />

            <View style={styles.defaultGroup}>
              <Text
                style={[styles.defaultLabel, { color: palette.textSecondary }]}
              >
                Paper Stock
              </Text>
              <PaperThemePicker
                value={settings.defaultPaperTheme}
                onChange={handleSelectPaper}
              />
            </View>

            <View
              style={[
                styles.horizontalDivider,
                { backgroundColor: palette.borderSubtle },
              ]}
            />

            <View style={styles.defaultGroup}>
              <Text
                style={[styles.defaultLabel, { color: palette.textSecondary }]}
              >
                Category
              </Text>
              <CategoryPicker
                value={settings.defaultCategory}
                onChange={handleSelectCategory}
              />
            </View>
          </View>
        </View>

        {/* Backup & Restore */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>
            Backup & Restore
          </Text>
          <View
            style={[
              styles.card,
              styles.actionCard,
              { backgroundColor: palette.surface },
            ]}
          >
            <PressableScale
              scaleTo={0.985}
              onPress={handleExportBackup}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel="Export Backup zip file"
              style={({ pressed }) => [
                styles.actionRow,
                pressed && { backgroundColor: palette.surfaceElevated },
                busy && { opacity: 0.6 },
              ]}
            >
              <View
                style={[
                  styles.actionIconWrap,
                  { backgroundColor: palette.surfaceElevated },
                ]}
              >
                <Ionicons
                  name="archive-outline"
                  size={20}
                  color={palette.text}
                />
              </View>
              <View style={styles.actionBody}>
                <Text style={[styles.actionTitle, { color: palette.text }]}>
                  Export Backup (.zip)
                </Text>
                <Text
                  style={[styles.actionDesc, { color: palette.textMuted }]}
                >
                  Save all tickets and photos into one portable archive
                </Text>
              </View>
              {isExporting ? (
                <ActivityIndicator size="small" color={palette.text} />
              ) : (
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={palette.textMuted}
                />
              )}
            </PressableScale>

            <View
              style={[
                styles.horizontalDivider,
                {
                  backgroundColor: palette.borderSubtle,
                  marginHorizontal: SPACING.lg,
                },
              ]}
            />

            <PressableScale
              scaleTo={0.985}
              onPress={handleRestoreBackup}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel="Restore Backup zip file"
              style={({ pressed }) => [
                styles.actionRow,
                pressed && { backgroundColor: palette.surfaceElevated },
                busy && { opacity: 0.6 },
              ]}
            >
              <View
                style={[
                  styles.actionIconWrap,
                  { backgroundColor: palette.surfaceElevated },
                ]}
              >
                <Ionicons
                  name="folder-open-outline"
                  size={20}
                  color={palette.text}
                />
              </View>
              <View style={styles.actionBody}>
                <Text style={[styles.actionTitle, { color: palette.text }]}>
                  Restore Backup (.zip)
                </Text>
                <Text
                  style={[styles.actionDesc, { color: palette.textMuted }]}
                >
                  Import memories from a backup archive without duplicates
                </Text>
              </View>
              {isRestoring ? (
                <ActivityIndicator size="small" color={palette.text} />
              ) : (
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={palette.textMuted}
                />
              )}
            </PressableScale>
          </View>
        </View>

        {/* Quiet Offline Privacy Signature */}
        <View
          style={[
            styles.privacyCard,
            { backgroundColor: palette.surface },
          ]}
        >
          <View style={styles.privacyHeader}>
            <Ionicons
              name="shield-checkmark-outline"
              size={18}
              color={palette.success}
            />
            <Text style={[styles.privacyTitle, { color: palette.text }]}>
              Private & Offline-First
            </Text>
          </View>
          <Text style={[styles.privacyBody, { color: palette.textMuted }]}>
            All tickets, photos, and backups remain stored locally on this
            device unless you export or share them.
          </Text>
          <Text style={[styles.versionText, { color: palette.textMuted }]}>
            Memory Ticket · v{APP_VERSION}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md + 2,
    paddingBottom: SPACING.md + 2,
  },
  headerTitle: {
    ...TYPOGRAPHY.displayStrong,
  },
  headerTitleLead: {
    fontFamily: 'SpaceGrotesk_400Regular',
    fontWeight: 'normal',
  },
  scrollContent: {
    paddingHorizontal: SPACING.lg,
    gap: SPACING.xl,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statTile: {
    flex: 1,
    borderRadius: RADIUS.xl - 2,
    paddingVertical: SPACING.lg,
    paddingHorizontal: SPACING.md,
    gap: 4,
  },
  statValue: {
    ...TYPOGRAPHY.stat,
  },
  statValueCompact: {
    fontSize: 20,
    lineHeight: 28,
  },
  statLabel: {
    ...TYPOGRAPHY.caption,
  },
  section: {
    gap: SPACING.md,
  },
  sectionTitle: {
    ...TYPOGRAPHY.sectionTitle,
    paddingLeft: 4,
  },
  card: {
    borderRadius: RADIUS.xl,
    overflow: 'hidden',
  },
  defaultsCard: {
    padding: SPACING.lg,
    gap: SPACING.lg,
  },
  defaultGroup: {
    gap: SPACING.sm + 2,
  },
  defaultLabel: {
    ...TYPOGRAPHY.caption,
    fontSize: 13,
    fontWeight: '600',
  },
  horizontalDivider: {
    height: StyleSheet.hairlineWidth,
  },
  accentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: 2,
  },
  accentItem: {
    alignItems: 'center',
    gap: 6,
    minWidth: 68,
  },
  accentRing: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accentCircle: {
    width: '100%',
    height: '100%',
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accentLabel: {
    fontSize: 12,
    textAlign: 'center',
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingVertical: 2,
  },
  chipPill: {
    minHeight: 38,
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  actionCard: {
    paddingVertical: SPACING.xs,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 70,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  actionIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  actionBody: {
    flex: 1,
    gap: 2,
  },
  actionTitle: {
    ...TYPOGRAPHY.bodyStrong,
  },
  actionDesc: {
    ...TYPOGRAPHY.caption,
  },
  privacyCard: {
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  privacyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  privacyTitle: {
    ...TYPOGRAPHY.bodyStrong,
  },
  privacyBody: {
    ...TYPOGRAPHY.caption,
    fontSize: 13,
    lineHeight: 19,
  },
  versionText: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
});
