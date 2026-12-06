import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  FadeIn,
  FadeInUp,
  FadeOut,
  FadeOutUp,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ViewShot, { type ViewShotRef } from 'react-native-view-shot';

import { DraggableBottomSheet } from '@/components/DraggableBottomSheet';
import { PressableScale } from '@/components/PressableScale';
import {
  TicketCustomizer,
  type TicketCustomizationValues,
} from '@/components/TicketCustomizer';
import { TicketStub } from '@/components/TicketStub';
import {
  saveTicketImageToGallery,
  shareTicketImage,
} from '@/services/exportTicket';
import { useTickets } from '@/store/TicketsContext';
import { useAppTheme } from '@/theme/ThemeContext';
import { EASE_OUT, MOTION_DURATION } from '@/theme/motion';
import { RADIUS, SPACING, TYPOGRAPHY } from '@/theme/tokens';

const TOAST_ENTER = FadeInUp.duration(MOTION_DURATION.toastEnter).easing(EASE_OUT);
const TOAST_EXIT = FadeOutUp.duration(MOTION_DURATION.toastExit).easing(EASE_OUT);
const TOAST_ENTER_REDUCED = FadeIn.duration(MOTION_DURATION.reducedFade);
const TOAST_EXIT_REDUCED = FadeOut.duration(MOTION_DURATION.reducedFade);

export default function TicketDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const ticketId = Array.isArray(id) ? id[0] : id;

  const {
    getTicketById,
    getPhotoUri,
    updateTicket,
    duplicateTicket,
    deleteTicket,
  } = useTickets();
  const { palette, isDark } = useAppTheme();
  const reducedMotion = useReducedMotion();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  const viewShotRef = useRef<ViewShotRef>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [menuVisible, setMenuVisible] = useState(false);
  const [isSavingImage, setIsSavingImage] = useState(false);
  const [isSharingImage, setIsSharingImage] = useState(false);
  const [isDuplicating, setIsDuplicating] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const stageOpacity = useSharedValue(0);
  const stageScale = useSharedValue(0.97);
  const stageTranslateY = useSharedValue(12);

  const ticket = ticketId ? getTicketById(ticketId) : undefined;
  const stubWidth = useMemo(
    () => Math.min(screenWidth - 44, 344),
    [screenWidth],
  );

  useEffect(() => {
    stageOpacity.set(0);
    stageOpacity.set(
      withTiming(1, {
        duration: reducedMotion ? MOTION_DURATION.reducedFade : 340,
        easing: EASE_OUT,
      }),
    );

    if (reducedMotion) {
      stageScale.set(1);
      stageTranslateY.set(0);
    } else {
      stageScale.set(0.97);
      stageTranslateY.set(12);
      stageScale.set(withTiming(1, { duration: 380, easing: EASE_OUT }));
      stageTranslateY.set(withTiming(0, { duration: 380, easing: EASE_OUT }));
    }
  }, [ticketId, reducedMotion, stageOpacity, stageScale, stageTranslateY]);

  const stageAnimatedStyle = useAnimatedStyle(() => ({
    opacity: stageOpacity.get(),
    transform: [
      { translateY: stageTranslateY.get() },
      { scale: stageScale.get() },
    ],
  }));

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  }, []);

  const captureStubPng = useCallback(async (): Promise<string> => {
    const uri = await viewShotRef.current?.capture?.();
    if (!uri) {
      throw new Error('Could not render ticket image. Please try again.');
    }
    return uri;
  }, []);

  const handleDownload = useCallback(async () => {
    if (!ticket || isSavingImage || isSharingImage) return;
    setIsSavingImage(true);
    try {
      const pngUri = await captureStubPng();
      const result = await saveTicketImageToGallery(pngUri);
      if (result.saved) {
        showToast(result.message ?? `Saved to ${result.albumName} album`);
      } else {
        Alert.alert(
          'Could Not Save',
          result.message ?? 'Unable to save this ticket to your gallery.',
        );
      }
    } catch (err) {
      Alert.alert(
        'Save Failed',
        err instanceof Error ? err.message : 'Unable to save ticket image.',
      );
    } finally {
      setIsSavingImage(false);
    }
  }, [ticket, isSavingImage, isSharingImage, captureStubPng, showToast]);

  const handleShare = useCallback(async () => {
    if (!ticket || isSavingImage || isSharingImage) return;
    setIsSharingImage(true);
    try {
      const pngUri = await captureStubPng();
      await shareTicketImage(pngUri, ticket.title);
    } catch (err) {
      Alert.alert(
        'Share Failed',
        err instanceof Error ? err.message : 'Unable to share ticket image.',
      );
    } finally {
      setIsSharingImage(false);
    }
  }, [ticket, isSavingImage, isSharingImage, captureStubPng]);

  const handleEdit = useCallback(() => {
    if (!ticket) return;
    router.push({ pathname: '/create', params: { editId: ticket.id } });
  }, [router, ticket]);

  const handleQuickRestyle = useCallback(
    async (patch: Partial<TicketCustomizationValues>) => {
      if (!ticket) return;
      try {
        await updateTicket(ticket.id, patch);
      } catch (err) {
        Alert.alert(
          'Update Failed',
          err instanceof Error ? err.message : 'Could not update ticket style.',
        );
      }
    },
    [ticket, updateTicket],
  );

  const handleDuplicate = useCallback(async () => {
    if (!ticket || isDuplicating) return;
    setIsDuplicating(true);
    try {
      const copy = await duplicateTicket(ticket.id);
      setMenuVisible(false);
      if (copy) {
        router.replace({ pathname: '/ticket/[id]', params: { id: copy.id } });
        showToast('Ticket duplicated');
      }
    } catch (err) {
      Alert.alert(
        'Duplicate Failed',
        err instanceof Error ? err.message : 'Could not duplicate this ticket.',
      );
    } finally {
      setIsDuplicating(false);
    }
  }, [ticket, isDuplicating, duplicateTicket, router, showToast]);

  const handleDeletePrompt = useCallback(() => {
    if (!ticket) return;
    setMenuVisible(false);
    Alert.alert(
      'Delete Ticket?',
      `Remove "${ticket.title}" and its saved photo from this device? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteTicket(ticket.id);
              router.back();
            } catch (err) {
              Alert.alert(
                'Delete Failed',
                err instanceof Error
                  ? err.message
                  : 'Could not delete this ticket.',
              );
            }
          },
        },
      ],
    );
  }, [ticket, deleteTicket, router]);

  if (!ticket) {
    return (
      <View
        style={[
          styles.root,
          styles.missingWrap,
          {
            backgroundColor: palette.background,
            paddingTop: insets.top,
            paddingBottom: insets.bottom,
          },
        ]}
      >
        <View
          style={[
            styles.missingIcon,
            { backgroundColor: palette.surface },
          ]}
        >
          <Ionicons name="ticket-outline" size={32} color={palette.textMuted} />
        </View>
        <Text style={[styles.missingTitle, { color: palette.text }]}>
          Ticket not found
        </Text>
        <Text style={[styles.missingBody, { color: palette.textMuted }]}>
          This memory ticket may have been removed.
        </Text>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={({ pressed }) => [
            styles.missingBtn,
            {
              backgroundColor: pressed ? palette.accentPressed : palette.accent,
            },
          ]}
        >
          <Ionicons
            name="arrow-back"
            size={18}
            color={palette.accentOnColor}
          />
          <Text
            style={[styles.missingBtnText, { color: palette.accentOnColor }]}
          >
            Back to Collection
          </Text>
        </Pressable>
      </View>
    );
  }

  const photoUri = getPhotoUri(ticket.photoFilename);

  const customizerValues: TicketCustomizationValues = {
    ticketStyle: ticket.ticketStyle,
    paperTheme: ticket.paperTheme,
    fontStyle: ticket.fontStyle,
    photoFrame: ticket.photoFrame,
    photoTint: ticket.photoTint,
    footerStyle: ticket.footerStyle,
    category: ticket.category,
    rating: ticket.rating,
    subtitle: ticket.subtitle,
  };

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
      {/* Unobstructed Floating Top Controls */}
      <View style={styles.topBar}>
        <PressableScale
          scaleTo={0.94}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={({ pressed }) => [
            styles.circleControl,
            !isDark && styles.lightCircleShadow,
            {
              backgroundColor: pressed
                ? palette.surfaceElevated
                : palette.surface,
            },
          ]}
        >
          <Ionicons name="arrow-back" size={21} color={palette.text} />
        </PressableScale>

        <PressableScale
          scaleTo={0.94}
          onPress={() => {
            setMenuVisible(true);
          }}
          accessibilityRole="button"
          accessibilityLabel="Restyle and more ticket actions"
          style={({ pressed }) => [
            styles.circleControl,
            !isDark && styles.lightCircleShadow,
            {
              backgroundColor: pressed
                ? palette.surfaceElevated
                : palette.surface,
            },
          ]}
        >
          <Ionicons name="options-outline" size={21} color={palette.text} />
        </PressableScale>
      </View>

      {/* High-Contrast Monochrome Status Toast (symmetric top-edge enter/exit) */}
      {toastMessage ? (
        <Animated.View
          pointerEvents="none"
          entering={reducedMotion ? TOAST_ENTER_REDUCED : TOAST_ENTER}
          exiting={reducedMotion ? TOAST_EXIT_REDUCED : TOAST_EXIT}
          style={[styles.toastWrap, { top: insets.top + 66 }]}
        >
          <View
            style={[
              styles.toastPill,
              { backgroundColor: palette.text },
            ]}
          >
            <Ionicons
              name="checkmark-circle"
              size={16}
              color={palette.background}
            />
            <Text style={[styles.toastText, { color: palette.background }]}>
              {toastMessage}
            </Text>
          </View>
        </Animated.View>
      ) : null}

      {/* Centered Ticket Stub on Open Gallery Stage (1:1 PNG ViewShot preserved) */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View style={stageAnimatedStyle}>
          <ViewShot
            ref={viewShotRef}
            options={{ format: 'png', quality: 1, result: 'tmpfile' }}
            style={styles.captureWrap}
          >
            <TicketStub
              title={ticket.title}
              locationName={ticket.locationName}
              memoryDate={ticket.memoryDate}
              quote={ticket.quote}
              photoUri={photoUri}
              paperTheme={ticket.paperTheme}
              category={ticket.category}
              ticketStyle={ticket.ticketStyle}
              fontStyle={ticket.fontStyle}
              photoFrame={ticket.photoFrame}
              photoTint={ticket.photoTint}
              footerStyle={ticket.footerStyle}
              rating={ticket.rating}
              subtitle={ticket.subtitle}
              width={stubWidth}
            />
          </ViewShot>
        </Animated.View>
      </ScrollView>

      {/* Sculpted Bottom Action Dock */}
      <View
        style={[
          styles.bottomBar,
          {
            paddingBottom: Math.max(insets.bottom, SPACING.lg) + SPACING.xs,
          },
        ]}
      >
        <PressableScale
          scaleTo={0.94}
          onPress={handleDownload}
          disabled={isSavingImage || isSharingImage}
          accessibilityRole="button"
          accessibilityLabel="Save ticket to gallery"
          style={({ pressed }) => [
            styles.bottomIconBtn,
            !isDark && styles.lightCircleShadow,
            {
              backgroundColor: pressed
                ? palette.surfaceElevated
                : palette.surface,
              opacity: isSavingImage || isSharingImage ? 0.6 : 1,
            },
          ]}
        >
          {isSavingImage ? (
            <ActivityIndicator size="small" color={palette.text} />
          ) : (
            <Ionicons name="download-outline" size={22} color={palette.text} />
          )}
        </PressableScale>

        <PressableScale
          scaleTo={0.97}
          containerStyle={styles.editPillWrap}
          onPress={handleEdit}
          accessibilityRole="button"
          accessibilityLabel="Edit ticket"
          style={({ pressed }) => [
            styles.editPillBtn,
            {
              backgroundColor: pressed ? palette.accentPressed : palette.accent,
            },
          ]}
        >
          <Text style={[styles.editPillText, { color: palette.accentOnColor }]}>
            Edit Ticket
          </Text>
        </PressableScale>

        <PressableScale
          scaleTo={0.94}
          onPress={handleShare}
          disabled={isSavingImage || isSharingImage}
          accessibilityRole="button"
          accessibilityLabel="Share ticket"
          style={({ pressed }) => [
            styles.bottomIconBtn,
            !isDark && styles.lightCircleShadow,
            {
              backgroundColor: pressed
                ? palette.surfaceElevated
                : palette.surface,
              opacity: isSavingImage || isSharingImage ? 0.6 : 1,
            },
          ]}
        >
          {isSharingImage ? (
            <ActivityIndicator size="small" color={palette.text} />
          ) : (
            <Ionicons
              name="share-outline"
              size={22}
              color={palette.text}
            />
          )}
        </PressableScale>
      </View>

      {/* Draggable Restyle & Actions Bottom Sheet */}
      <DraggableBottomSheet
        visible={menuVisible}
        onClose={() => setMenuVisible(false)}
        backdropAccessibilityLabel="Close restyle menu"
        maxHeight={Math.round(screenHeight * 0.84)}
        header={
          <View style={styles.restyleHeader}>
            <Text style={[styles.restyleSectionLabel, { color: palette.text }]}>
              Restyle Ticket
            </Text>
            <PressableScale
              scaleTo={0.96}
              onPress={() => setMenuVisible(false)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Done restyling"
              style={({ pressed }) => [
                styles.donePill,
                {
                  backgroundColor: pressed
                    ? palette.accentPressed
                    : palette.accent,
                },
              ]}
            >
              <Text style={[styles.doneLink, { color: palette.accentOnColor }]}>
                Done
              </Text>
            </PressableScale>
          </View>
        }
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          bounces={false}
          contentContainerStyle={styles.sheetScrollContent}
        >
          <View style={styles.restyleSection}>
            <TicketCustomizer
              compact
              values={customizerValues}
              onChange={handleQuickRestyle}
            />
          </View>

          {/* Secondary Action */}
          <View style={styles.actionsGroup}>
            <PressableScale
              scaleTo={0.98}
              onPress={handleDuplicate}
              disabled={isDuplicating}
              accessibilityRole="button"
              accessibilityLabel="Duplicate ticket"
              style={({ pressed }) => [
                styles.menuRow,
                {
                  backgroundColor: pressed
                    ? palette.surfaceElevated
                    : palette.surfaceSubtle,
                },
              ]}
            >
              <View
                style={[
                  styles.menuIconWrap,
                  { backgroundColor: palette.surfaceElevated },
                ]}
              >
                <Ionicons
                  name="copy-outline"
                  size={19}
                  color={palette.text}
                />
              </View>
              <Text style={[styles.menuRowLabel, { color: palette.text }]}>
                Duplicate Ticket
              </Text>
              {isDuplicating ? (
                <ActivityIndicator size="small" color={palette.text} />
              ) : (
                <Ionicons
                  name="chevron-forward"
                  size={17}
                  color={palette.textMuted}
                />
              )}
            </PressableScale>
          </View>

          {/* Deliberately Isolated Destructive Action */}
          <View style={styles.destructiveGroup}>
            <PressableScale
              scaleTo={0.98}
              onPress={handleDeletePrompt}
              disabled={isDuplicating}
              accessibilityRole="button"
              accessibilityLabel="Delete ticket"
              style={({ pressed }) => [
                styles.menuRow,
                {
                  backgroundColor: pressed
                    ? palette.dangerSoft
                    : palette.surfaceSubtle,
                },
              ]}
            >
              <View
                style={[
                  styles.menuIconWrap,
                  { backgroundColor: palette.dangerSoft },
                ]}
              >
                <Ionicons
                  name="trash-outline"
                  size={19}
                  color={palette.danger}
                />
              </View>
              <Text style={[styles.menuRowLabel, { color: palette.danger }]}>
                Delete Ticket
              </Text>
            </PressableScale>
          </View>
        </ScrollView>
      </DraggableBottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topBar: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm + 2,
    paddingBottom: SPACING.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  circleControl: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightCircleShadow: {
    shadowColor: '#121214',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  toastWrap: {
    position: 'absolute',
    left: SPACING.lg,
    right: SPACING.lg,
    zIndex: 20,
    alignItems: 'center',
  },
  toastPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm + 3,
    borderRadius: RADIUS.pill,
  },
  toastText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
  },
  captureWrap: {
    backgroundColor: 'transparent',
    padding: 14,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.md,
    paddingTop: SPACING.md,
    paddingHorizontal: SPACING.xl,
  },
  bottomIconBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editPillWrap: {
    flex: 1,
    maxWidth: 200,
  },
  editPillBtn: {
    width: '100%',
    height: 52,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editPillText: {
    ...TYPOGRAPHY.bodyStrong,
    fontWeight: '700',
  },
  sheetScrollContent: {
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xs,
  },
  restyleSection: {
    gap: SPACING.md,
  },
  restyleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  restyleSectionLabel: {
    ...TYPOGRAPHY.headline,
    fontSize: 18,
  },
  donePill: {
    minHeight: 42,
    paddingHorizontal: 18,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneLink: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  actionsGroup: {
    marginTop: SPACING.lg,
  },
  destructiveGroup: {
    marginTop: SPACING.lg,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 56,
    paddingVertical: SPACING.sm + 2,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.lg,
  },
  menuIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuRowLabel: {
    flex: 1,
    ...TYPOGRAPHY.bodyStrong,
  },
  missingWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
  },
  missingIcon: {
    width: 78,
    height: 78,
    borderRadius: 39,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.lg,
  },
  missingTitle: {
    ...TYPOGRAPHY.headline,
    marginBottom: SPACING.xs,
  },
  missingBody: {
    ...TYPOGRAPHY.body,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: SPACING.xl,
  },
  missingBtn: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: SPACING.xl,
    borderRadius: RADIUS.pill,
  },
  missingBtnText: {
    ...TYPOGRAPHY.bodyStrong,
    fontWeight: '700',
  },
});
