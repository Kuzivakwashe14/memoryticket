import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddMemorySheet } from '@/components/AddMemorySheet';
import { FilterBar } from '@/components/FilterBar';
import { FLOATING_TAB_BAR_CLEARANCE } from '@/components/FloatingTabBar';
import { MiniTicketCard } from '@/components/MiniTicketCard';
import { PressableScale } from '@/components/PressableScale';
import { ThrowbackCard } from '@/components/ThrowbackCard';
import { filterTicketsInMemory, pickThrowbackTicket } from '@/db/database';
import { useTickets } from '@/store/TicketsContext';
import { useAppTheme } from '@/theme/ThemeContext';
import { RADIUS, SPACING, TYPOGRAPHY } from '@/theme/tokens';
import type { Ticket, TicketFilter } from '@/types/ticket';
import { extractYear, toIsoDateString } from '@/utils/date';

const HORIZONTAL_PADDING = SPACING.lg;
const COLUMN_GAP = 14;
const DEFAULT_FILTER: TicketFilter = {
  query: '',
  year: null,
  category: null,
  withQuoteOnly: false,
  ratedOnly: false,
  sort: 'newest',
};

export default function GalleryHomeScreen() {
  const { tickets, isLoading, error, refresh, getPhotoUri } = useTickets();
  const { palette } = useAppTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();

  const [filter, setFilter] = useState<TicketFilter>(DEFAULT_FILTER);
  const [refreshing, setRefreshing] = useState(false);
  const [addSheetVisible, setAddSheetVisible] = useState(false);
  const [excludedThrowbackId, setExcludedThrowbackId] = useState<
    string | undefined
  >(undefined);
  const [throwbackSeed, setThrowbackSeed] = useState(0);

  const todayIso = useMemo(() => toIsoDateString(new Date()), []);

  const cardWidth = useMemo(
    () => Math.floor((screenWidth - HORIZONTAL_PADDING * 2 - COLUMN_GAP) / 2),
    [screenWidth],
  );

  const availableYears = useMemo(() => {
    const yearSet = new Set<string>();
    for (const ticket of tickets) {
      const year = extractYear(ticket.memoryDate);
      if (year) yearSet.add(year);
    }
    return Array.from(yearSet).sort((a, b) => b.localeCompare(a));
  }, [tickets]);

  const filteredTickets = useMemo(
    () => filterTicketsInMemory(tickets, filter),
    [tickets, filter],
  );

  const hasActiveFilter = useMemo(
    () =>
      Boolean(
        (filter.query ?? '').trim() ||
          filter.year ||
          filter.category ||
          filter.withQuoteOnly ||
          filter.ratedOnly,
      ),
    [filter],
  );

  const throwback = useMemo(() => {
    if (tickets.length < 2) return null;
    void throwbackSeed;
    return pickThrowbackTicket(tickets, todayIso, excludedThrowbackId);
  }, [tickets, todayIso, excludedThrowbackId, throwbackSeed]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  }, [refresh]);

  const handleResetFilters = useCallback(() => {
    setFilter(DEFAULT_FILTER);
  }, []);

  const handleShuffleThrowback = useCallback(() => {
    setExcludedThrowbackId(throwback?.ticket.id);
    setThrowbackSeed((prev) => prev + 1);
  }, [throwback]);

  const handleOpenTicket = useCallback(
    (id: string) => {
      router.push({ pathname: '/ticket/[id]', params: { id } });
    },
    [router],
  );

  const handleStartCreate = useCallback(
    (source: 'camera' | 'gallery') => {
      setAddSheetVisible(false);
      router.push({ pathname: '/create', params: { source } });
    },
    [router],
  );

  const countLabel = `${tickets.length} ${tickets.length === 1 ? 'memory' : 'memories'}`;

  const renderItem = useCallback(
    ({ item }: { item: Ticket }) => (
      <MiniTicketCard
        ticket={item}
        photoUri={getPhotoUri(item.photoFilename)}
        cardWidth={cardWidth}
        onPress={() => handleOpenTicket(item.id)}
      />
    ),
    [cardWidth, getPhotoUri, handleOpenTicket],
  );

  const keyExtractor = useCallback((item: Ticket) => item.id, []);

  // Memoized React element (not an inline component function) so FilterBar's TextInput keeps focus
  const listHeader = useMemo(() => {
    if (tickets.length === 0 && !error) return undefined;

    return (
      <View style={styles.listHeader}>
        {error ? (
          <View
            style={[
              styles.errorBanner,
              { backgroundColor: palette.dangerSoft },
            ]}
          >
            <Ionicons
              name="alert-circle-outline"
              size={18}
              color={palette.danger}
            />
            <Text style={[styles.errorText, { color: palette.text }]}>
              {error}
            </Text>
            <Pressable
              onPress={handleRefresh}
              hitSlop={15}
              accessibilityRole="button"
              accessibilityLabel="Retry loading tickets"
            >
              <Text style={[styles.retryLink, { color: palette.danger }]}>
                Retry
              </Text>
            </Pressable>
          </View>
        ) : null}

        {throwback ? (
          <ThrowbackCard
            ticket={throwback.ticket}
            photoUri={getPhotoUri(throwback.ticket.photoFilename)}
            reason={throwback.reason}
            onPress={() => handleOpenTicket(throwback.ticket.id)}
            onShuffle={handleShuffleThrowback}
          />
        ) : null}

        {tickets.length > 0 ? (
          <FilterBar
            filter={filter}
            availableYears={availableYears}
            onChange={setFilter}
          />
        ) : null}
      </View>
    );
  }, [
    tickets.length,
    error,
    palette.dangerSoft,
    palette.danger,
    palette.text,
    handleRefresh,
    throwback,
    getPhotoUri,
    handleOpenTicket,
    handleShuffleThrowback,
    filter,
    availableYears,
  ]);

  const listEmpty = useMemo(() => {
    if (isLoading && tickets.length === 0) {
      return (
        <View style={styles.emptyWrap}>
          <ActivityIndicator size="large" color={palette.accent} />
          <Text style={[styles.loadingText, { color: palette.textMuted }]}>
            Loading your memories…
          </Text>
        </View>
      );
    }

    if (tickets.length === 0) {
      return (
        <View style={styles.emptyWrap}>
          <View
            style={[
              styles.emptyIconCircle,
              { backgroundColor: palette.surface },
            ]}
          >
            <Ionicons name="ticket-outline" size={34} color={palette.text} />
          </View>
          <Text style={[styles.emptyTitle, { color: palette.text }]}>
            No tickets yet
          </Text>
          <Text style={[styles.emptyBody, { color: palette.textMuted }]}>
            Capture or pick a photo to frame your first collectible ticket stub
            with its date, place, and note.
          </Text>
          <PressableScale
            scaleTo={0.97}
            onPress={() => {
              setAddSheetVisible(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Create your first memory ticket"
            style={({ pressed }) => [
              styles.emptyCta,
              {
                backgroundColor: pressed
                  ? palette.accentPressed
                  : palette.accent,
              },
            ]}
          >
            <Ionicons name="add" size={20} color={palette.accentOnColor} />
            <Text
              style={[styles.emptyCtaText, { color: palette.accentOnColor }]}
            >
              Create First Ticket
            </Text>
          </PressableScale>
        </View>
      );
    }

    if (hasActiveFilter) {
      return (
        <View style={styles.emptyWrap}>
          <View
            style={[
              styles.emptyIconCircle,
              { backgroundColor: palette.surface },
            ]}
          >
            <Ionicons
              name="search-outline"
              size={30}
              color={palette.textMuted}
            />
          </View>
          <Text style={[styles.emptyTitle, { color: palette.text }]}>
            No matching tickets
          </Text>
          <Text style={[styles.emptyBody, { color: palette.textMuted }]}>
            Try another keyword or clear your filters to browse your full
            collection.
          </Text>
          <PressableScale
            scaleTo={0.97}
            onPress={handleResetFilters}
            accessibilityRole="button"
            accessibilityLabel="Reset filters"
            style={({ pressed }) => [
              styles.resetFilterBtn,
              {
                backgroundColor: pressed
                  ? palette.accentPressed
                  : palette.accent,
              },
            ]}
          >
            <Ionicons
              name="refresh-outline"
              size={17}
              color={palette.accentOnColor}
            />
            <Text
              style={[
                styles.resetFilterText,
                { color: palette.accentOnColor },
              ]}
            >
              Reset Filters
            </Text>
          </PressableScale>
        </View>
      );
    }

    return undefined;
  }, [
    isLoading,
    tickets.length,
    hasActiveFilter,
    palette,
    handleResetFilters,
  ]);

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
            Memory{' '}
          </Text>
          Ticket
        </Text>

        {tickets.length > 0 ? (
          <View
            accessible
            accessibilityLabel={countLabel}
            style={[styles.countPill, { backgroundColor: palette.surface }]}
          >
            <Text style={[styles.countText, { color: palette.textSecondary }]}>
              {tickets.length}
            </Text>
          </View>
        ) : null}
      </View>

      {/* 2-Column Ticket Grid */}
      <FlatList
        data={filteredTickets}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        numColumns={2}
        columnWrapperStyle={styles.columnWrapper}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: FLOATING_TAB_BAR_CLEARANCE + insets.bottom },
        ]}
        ItemSeparatorComponent={GridSeparator}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={palette.accent}
            colors={[palette.accent]}
            progressBackgroundColor={palette.surface}
          />
        }
      />

      <AddMemorySheet
        visible={addSheetVisible}
        onClose={() => setAddSheetVisible(false)}
        onSelectSource={handleStartCreate}
      />
    </View>
  );
}

function GridSeparator() {
  return <View style={styles.gridSeparator} />;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    paddingHorizontal: HORIZONTAL_PADDING,
    paddingTop: SPACING.md + 2,
    paddingBottom: SPACING.md + 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  headerTitle: {
    ...TYPOGRAPHY.displayStrong,
  },
  headerTitleLead: {
    fontFamily: 'SpaceGrotesk_400Regular',
    fontWeight: 'normal',
  },
  countPill: {
    minWidth: 38,
    height: 32,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: {
    fontSize: 13.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  listContent: {
    paddingHorizontal: HORIZONTAL_PADDING,
    flexGrow: 1,
  },
  listHeader: {
    gap: SPACING.md + 2,
    marginBottom: SPACING.lg + 2,
  },
  columnWrapper: {
    gap: COLUMN_GAP,
    alignItems: 'flex-start',
  },
  gridSeparator: {
    height: 14,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm + 2,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.lg,
  },
  errorText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 19,
  },
  retryLink: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.xxl * 1.4,
  },
  loadingText: {
    marginTop: SPACING.md,
    ...TYPOGRAPHY.label,
  },
  emptyIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.lg,
  },
  emptyTitle: {
    ...TYPOGRAPHY.headline,
    textAlign: 'center',
    marginBottom: SPACING.sm,
  },
  emptyBody: {
    ...TYPOGRAPHY.body,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    maxWidth: 290,
  },
  emptyCta: {
    marginTop: SPACING.xl,
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: SPACING.xl,
    borderRadius: RADIUS.pill,
  },
  emptyCtaText: {
    ...TYPOGRAPHY.bodyStrong,
    fontWeight: '700',
  },
  resetFilterBtn: {
    marginTop: SPACING.lg,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: SPACING.xl,
    borderRadius: RADIUS.pill,
  },
  resetFilterText: {
    ...TYPOGRAPHY.label,
    fontSize: 14,
    fontWeight: '700',
  },
});
