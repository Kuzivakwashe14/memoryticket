import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, {
  DateTimePickerAndroid,
} from '@react-native-community/datetimepicker';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DraggableBottomSheet } from '@/components/DraggableBottomSheet';
import { PressableScale } from '@/components/PressableScale';
import { TicketCropper } from '@/components/TicketCropper';
import {
  TicketCustomizer,
  type TicketCustomizationValues,
} from '@/components/TicketCustomizer';
import { TicketStub } from '@/components/TicketStub';
import {
  extractMetadataFromExif,
  getCurrentLocationMetadata,
  reverseGeocodeCoords,
} from '@/services/exif';
import { useTickets } from '@/store/TicketsContext';
import { useAppTheme } from '@/theme/ThemeContext';
import { RADIUS, SPACING, TYPOGRAPHY } from '@/theme/tokens';
import type {
  ExifExtractionResult,
  PaperThemeId,
  PhotoFrameId,
  PhotoTintId,
  TicketCategoryId,
  TicketFontId,
  TicketFooterStyleId,
  TicketStyleId,
} from '@/types/ticket';
import {
  formatTicketDate,
  parseIsoDateLocal,
  toIsoDateString,
} from '@/utils/date';

const MAX_QUOTE_LENGTH = 180;

interface CropperAsset {
  uri: string;
  width: number;
  height: number;
}

export default function CreateTicketScreen() {
  const params = useLocalSearchParams<{ editId?: string; source?: string }>();
  const editId = Array.isArray(params.editId) ? params.editId[0] : params.editId;
  const rawSource = Array.isArray(params.source)
    ? params.source[0]
    : params.source;
  const initialSource: 'camera' | 'gallery' | undefined =
    rawSource === 'camera' || rawSource === 'gallery' ? rawSource : undefined;

  const {
    settings,
    getTicketById,
    getPhotoUri,
    createTicket,
    updateTicket,
  } = useTickets();
  const { palette } = useAppTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();

  const existingTicket = editId ? getTicketById(editId) : undefined;
  const isEditing = Boolean(editId && existingTicket);

  const [title, setTitle] = useState(existingTicket?.title ?? '');
  const [locationName, setLocationName] = useState(
    existingTicket?.locationName ?? '',
  );
  const [latitude, setLatitude] = useState<number | null>(
    existingTicket?.latitude ?? null,
  );
  const [longitude, setLongitude] = useState<number | null>(
    existingTicket?.longitude ?? null,
  );
  const [memoryDate, setMemoryDate] = useState(
    existingTicket?.memoryDate ?? toIsoDateString(new Date()),
  );
  const [quote, setQuote] = useState(existingTicket?.quote ?? '');
  const [paperTheme, setPaperTheme] = useState<PaperThemeId>(
    existingTicket?.paperTheme ?? settings.defaultPaperTheme,
  );
  const [category, setCategory] = useState<TicketCategoryId>(
    existingTicket?.category ?? settings.defaultCategory,
  );
  const [ticketStyle, setTicketStyle] = useState<TicketStyleId>(
    existingTicket?.ticketStyle ?? settings.defaultTicketStyle,
  );
  const [fontStyle, setFontStyle] = useState<TicketFontId>(
    existingTicket?.fontStyle ?? settings.defaultFontStyle,
  );
  const [photoFrame, setPhotoFrame] = useState<PhotoFrameId>(
    existingTicket?.photoFrame ?? 'sharp',
  );
  const [photoTint, setPhotoTint] = useState<PhotoTintId>(
    existingTicket?.photoTint ?? 'original',
  );
  const [footerStyle, setFooterStyle] = useState<TicketFooterStyleId>(
    existingTicket?.footerStyle ?? 'stamp',
  );
  const [rating, setRating] = useState<number | null>(
    existingTicket?.rating ?? null,
  );
  const [subtitle, setSubtitle] = useState<string>(
    existingTicket?.subtitle ?? '',
  );
  const [photoUri, setPhotoUri] = useState<string | null>(
    existingTicket ? getPhotoUri(existingTicket.photoFilename) : null,
  );
  const [rawPhoto, setRawPhoto] = useState<CropperAsset | null>(
    existingTicket
      ? { uri: getPhotoUri(existingTicket.photoFilename), width: 0, height: 0 }
      : null,
  );
  const [cropperAsset, setCropperAsset] = useState<CropperAsset | null>(null);
  const [photoSheetVisible, setPhotoSheetVisible] = useState(false);
  const [showIosDatePicker, setShowIosDatePicker] = useState(false);
  const [isExtractingExif, setIsExtractingExif] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [isLookingUpPlace, setIsLookingUpPlace] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [offerCurrentLocationHint, setOfferCurrentLocationHint] =
    useState(false);
  const [offerExifLookupHint, setOfferExifLookupHint] = useState(false);
  const [focusedField, setFocusedField] = useState<
    'title' | 'location' | 'quote' | null
  >(null);

  const mountedRef = useRef(true);
  const hydratedEditIdRef = useRef<string | null>(
    existingTicket ? existingTicket.id : null,
  );
  const autoLaunchedRef = useRef(false);
  const pickSeqRef = useRef(0);
  const pendingPickRef = useRef<{
    seq: number;
    source: 'camera' | 'gallery';
    rawPhoto: CropperAsset;
    exifPromise: Promise<ExifExtractionResult>;
  } | null>(null);
  const dateEditedManuallyRef = useRef(Boolean(existingTicket));
  const locationEditedManuallyRef = useRef(
    Boolean(existingTicket?.locationName),
  );
  const hasCoordinatesRef = useRef(
    existingTicket !== undefined &&
      existingTicket.latitude !== null &&
      existingTicket.longitude !== null,
  );
  hasCoordinatesRef.current = latitude !== null && longitude !== null;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (
      !editId ||
      !existingTicket ||
      hydratedEditIdRef.current === existingTicket.id
    ) {
      return;
    }
    hydratedEditIdRef.current = existingTicket.id;
    setTitle(existingTicket.title);
    setLocationName(existingTicket.locationName ?? '');
    setLatitude(existingTicket.latitude);
    setLongitude(existingTicket.longitude);
    setMemoryDate(existingTicket.memoryDate);
    setQuote(existingTicket.quote ?? '');
    setPaperTheme(existingTicket.paperTheme);
    setCategory(existingTicket.category);
    setTicketStyle(existingTicket.ticketStyle);
    setFontStyle(existingTicket.fontStyle);
    setPhotoFrame(existingTicket.photoFrame);
    setPhotoTint(existingTicket.photoTint);
    setFooterStyle(existingTicket.footerStyle);
    setRating(existingTicket.rating);
    setSubtitle(existingTicket.subtitle ?? '');
    const resolvedUri = getPhotoUri(existingTicket.photoFilename);
    setPhotoUri(resolvedUri);
    setRawPhoto({ uri: resolvedUri, width: 0, height: 0 });
    dateEditedManuallyRef.current = true;
    locationEditedManuallyRef.current = Boolean(existingTicket.locationName);
  }, [editId, existingTicket, getPhotoUri]);

  const previewWidth = useMemo(
    () => Math.min(254, Math.max(208, screenWidth - 104)),
    [screenWidth],
  );

  const customizerValues = useMemo<TicketCustomizationValues>(
    () => ({
      ticketStyle,
      paperTheme,
      fontStyle,
      photoFrame,
      photoTint,
      footerStyle,
      category,
      rating,
      subtitle: subtitle || null,
    }),
    [
      ticketStyle,
      paperTheme,
      fontStyle,
      photoFrame,
      photoTint,
      footerStyle,
      category,
      rating,
      subtitle,
    ],
  );

  const handleCustomizationChange = useCallback(
    (patch: Partial<TicketCustomizationValues>) => {
      if (patch.ticketStyle !== undefined) setTicketStyle(patch.ticketStyle);
      if (patch.paperTheme !== undefined) setPaperTheme(patch.paperTheme);
      if (patch.fontStyle !== undefined) setFontStyle(patch.fontStyle);
      if (patch.photoFrame !== undefined) setPhotoFrame(patch.photoFrame);
      if (patch.photoTint !== undefined) setPhotoTint(patch.photoTint);
      if (patch.footerStyle !== undefined) setFooterStyle(patch.footerStyle);
      if (patch.category !== undefined) setCategory(patch.category);
      if (patch.rating !== undefined) setRating(patch.rating);
      if (patch.subtitle !== undefined) setSubtitle(patch.subtitle ?? '');
    },
    [],
  );

  const pickPhoto = useCallback(async (source: 'camera' | 'gallery') => {
    setPhotoSheetVisible(false);

    try {
      let result: ImagePicker.ImagePickerResult;

      if (source === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert(
            'Camera Permission Needed',
            'Please allow camera access in your device settings to capture a memory photo.',
          );
          return;
        }
        result = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          allowsEditing: false,
          exif: true,
          quality: 1,
        });
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          Alert.alert(
            'Photos Permission Needed',
            'Please allow photo library access in your device settings to pick a memory photo.',
          );
          return;
        }
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: false,
          exif: true,
          quality: 1,
        });
      }

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const asset = result.assets[0];
      const nextRaw: CropperAsset = {
        uri: asset.uri,
        width: asset.width ?? 0,
        height: asset.height ?? 0,
      };
      const seq = ++pickSeqRef.current;
      const exifPromise = extractMetadataFromExif(asset.exif);
      pendingPickRef.current = { seq, source, rawPhoto: nextRaw, exifPromise };
      setCropperAsset(nextRaw);
    } catch (err) {
      Alert.alert(
        'Photo Error',
        err instanceof Error ? err.message : 'Could not open the photo picker.',
      );
    }
  }, []);

  useEffect(() => {
    if (editId || !initialSource || autoLaunchedRef.current) return;
    autoLaunchedRef.current = true;
    const timer = setTimeout(() => {
      void pickPhoto(initialSource);
    }, 120);
    return () => clearTimeout(timer);
  }, [editId, initialSource, pickPhoto]);

  const handleRecropCurrent = useCallback(() => {
    setPhotoSheetVisible(false);
    pendingPickRef.current = null;
    if (rawPhoto) {
      setCropperAsset(rawPhoto);
    } else if (photoUri) {
      setCropperAsset({ uri: photoUri, width: 0, height: 0 });
    }
  }, [rawPhoto, photoUri]);

  const handleCancelCrop = useCallback(() => {
    pendingPickRef.current = null;
    setCropperAsset(null);
  }, []);

  const handleConfirmCrop = useCallback((croppedUri: string) => {
    setPhotoUri(croppedUri);
    setCropperAsset(null);

    const pending = pendingPickRef.current;
    pendingPickRef.current = null;
    if (!pending) return;

    setRawPhoto(pending.rawPhoto);
    setIsExtractingExif(true);
    pending.exifPromise
      .then((meta) => {
        if (!mountedRef.current || pickSeqRef.current !== pending.seq) return;
        if (meta.memoryDate && !dateEditedManuallyRef.current) {
          setMemoryDate(meta.memoryDate);
        }
        if (meta.latitude !== null && meta.longitude !== null) {
          setLatitude(meta.latitude);
          setLongitude(meta.longitude);
          setOfferCurrentLocationHint(false);
          if (meta.locationName && !locationEditedManuallyRef.current) {
            setLocationName(meta.locationName);
            setOfferExifLookupHint(false);
          } else if (!meta.locationName && !locationEditedManuallyRef.current) {
            setOfferExifLookupHint(true);
          }
        } else if (pending.source === 'camera' && !hasCoordinatesRef.current) {
          setOfferCurrentLocationHint(true);
          setOfferExifLookupHint(false);
        }
      })
      .catch(() => {
        if (!mountedRef.current || pickSeqRef.current !== pending.seq) return;
        if (pending.source === 'camera' && !hasCoordinatesRef.current) {
          setOfferCurrentLocationHint(true);
        }
      })
      .finally(() => {
        if (mountedRef.current && pickSeqRef.current === pending.seq) {
          setIsExtractingExif(false);
        }
      });
  }, []);

  const handleUseCurrentLocation = useCallback(async () => {
    if (isLocating) return;
    setIsLocating(true);
    try {
      const loc = await getCurrentLocationMetadata();
      if (!loc) {
        Alert.alert(
          'Location Unavailable',
          'Could not get your current location. Make sure location permission and GPS are turned on.',
        );
        return;
      }
      setLatitude(loc.latitude);
      setLongitude(loc.longitude);
      setOfferCurrentLocationHint(false);
      setOfferExifLookupHint(false);
      if (loc.locationName) {
        locationEditedManuallyRef.current = true;
        setLocationName(loc.locationName);
      }
    } finally {
      setIsLocating(false);
    }
  }, [isLocating]);

  const handleLookupExifPlace = useCallback(async () => {
    if (isLookingUpPlace || latitude === null || longitude === null) return;
    setIsLookingUpPlace(true);
    try {
      const place = await reverseGeocodeCoords(latitude, longitude, {
        requestPermission: true,
      });
      if (place) {
        setLocationName(place);
        setOfferExifLookupHint(false);
      } else {
        Alert.alert(
          'Place Name Unavailable',
          'Could not look up the place name for this photo. Make sure location permission and an internet connection are enabled.',
        );
      }
    } finally {
      setIsLookingUpPlace(false);
    }
  }, [isLookingUpPlace, latitude, longitude]);

  const handleClearPin = useCallback(() => {
    setLatitude(null);
    setLongitude(null);
    setOfferCurrentLocationHint(false);
    setOfferExifLookupHint(false);
  }, []);

  const handleOpenDatePicker = useCallback(() => {
    const currentDate = parseIsoDateLocal(memoryDate);
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: currentDate,
        mode: 'date',
        onValueChange: (_event, selectedDate) => {
          dateEditedManuallyRef.current = true;
          setMemoryDate(toIsoDateString(selectedDate));
        },
      });
    } else {
      setShowIosDatePicker(true);
    }
  }, [memoryDate]);

  const handleSave = useCallback(async () => {
    if (isSaving) return;

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      Alert.alert('Title Required', 'Please give your memory ticket a title.');
      return;
    }
    if (!photoUri) {
      Alert.alert(
        'Photo Required',
        'Please pick or take a photo for your memory ticket.',
      );
      return;
    }

    setIsSaving(true);
    try {
      const normalizedSubtitle = subtitle.trim() || null;

      if (isEditing && editId) {
        const updated = await updateTicket(editId, {
          title: trimmedTitle,
          locationName,
          latitude,
          longitude,
          memoryDate,
          quote,
          photoUri,
          paperTheme,
          category,
          ticketStyle,
          fontStyle,
          photoFrame,
          photoTint,
          footerStyle,
          rating,
          subtitle: normalizedSubtitle,
        });
        if (!updated) {
          throw new Error('Could not find this ticket to update.');
        }
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace({
            pathname: '/ticket/[id]',
            params: { id: updated.id },
          });
        }
      } else {
        const created = await createTicket({
          title: trimmedTitle,
          locationName,
          latitude,
          longitude,
          memoryDate,
          quote,
          photoUri,
          paperTheme,
          category,
          ticketStyle,
          fontStyle,
          photoFrame,
          photoTint,
          footerStyle,
          rating,
          subtitle: normalizedSubtitle,
        });
        router.replace({
          pathname: '/ticket/[id]',
          params: { id: created.id },
        });
      }
    } catch (err) {
      Alert.alert(
        'Could Not Save Ticket',
        err instanceof Error ? err.message : 'Please try again.',
      );
    } finally {
      setIsSaving(false);
    }
  }, [
    isSaving,
    title,
    photoUri,
    isEditing,
    editId,
    updateTicket,
    createTicket,
    locationName,
    latitude,
    longitude,
    memoryDate,
    quote,
    paperTheme,
    category,
    ticketStyle,
    fontStyle,
    photoFrame,
    photoTint,
    footerStyle,
    rating,
    subtitle,
    router,
  ]);

  const hasCoords = latitude !== null && longitude !== null;
  const canSave = Boolean(title.trim() && photoUri && !isSaving);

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
      {/* Clean Modal Top Bar: Circular Close + Title + Solid Ink Save Pill */}
      <View style={styles.header}>
        <PressableScale
          scaleTo={0.94}
          onPress={() => router.back()}
          hitSlop={6}
          disabled={isSaving}
          accessibilityRole="button"
          accessibilityLabel="Close"
          style={({ pressed }) => [
            styles.closeCircle,
            {
              backgroundColor: pressed
                ? palette.surfaceElevated
                : palette.surface,
            },
          ]}
        >
          <Ionicons name="close" size={21} color={palette.text} />
        </PressableScale>

        <Text style={[styles.headerTitle, { color: palette.text }]}>
          {isEditing ? 'Edit Ticket' : 'New Ticket'}
        </Text>

        <PressableScale
          scaleTo={0.96}
          onPress={handleSave}
          hitSlop={6}
          disabled={!canSave}
          accessibilityRole="button"
          accessibilityLabel={isEditing ? 'Save changes' : 'Create ticket'}
          style={({ pressed }) => [
            styles.savePill,
            {
              backgroundColor: pressed
                ? palette.accentPressed
                : palette.accent,
              opacity: canSave ? 1 : 0.35,
            },
          ]}
        >
          {isSaving ? (
            <ActivityIndicator size="small" color={palette.accentOnColor} />
          ) : (
            <Text
              style={[styles.saveHeaderText, { color: palette.accentOnColor }]}
            >
              Save
            </Text>
          )}
        </PressableScale>
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, SPACING.xl) + SPACING.lg },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Live Ticket Preview Pedestal */}
          <View
            style={[
              styles.previewStage,
              { backgroundColor: palette.surface },
            ]}
          >
            <TicketStub
              title={title}
              locationName={locationName}
              memoryDate={memoryDate}
              quote={quote}
              photoUri={photoUri}
              paperTheme={paperTheme}
              category={category}
              ticketStyle={ticketStyle}
              fontStyle={fontStyle}
              photoFrame={photoFrame}
              photoTint={photoTint}
              footerStyle={footerStyle}
              rating={rating}
              subtitle={subtitle || null}
              width={previewWidth}
            />

            <PressableScale
              scaleTo={0.97}
              onPress={() => setPhotoSheetVisible(true)}
              accessibilityRole="button"
              accessibilityLabel={
                photoUri ? 'Change or recrop photo' : 'Add memory photo'
              }
              style={({ pressed }) => [
                styles.changePhotoBtn,
                {
                  backgroundColor: pressed
                    ? palette.surfaceElevated
                    : palette.surfaceSubtle,
                },
              ]}
            >
              <Ionicons
                name={photoUri ? 'crop-outline' : 'camera-outline'}
                size={16}
                color={palette.text}
              />
              <Text style={[styles.changePhotoText, { color: palette.text }]}>
                {photoUri ? 'Change / Recrop Photo' : 'Add Photo'}
              </Text>
              {isExtractingExif ? (
                <ActivityIndicator
                  size="small"
                  color={palette.text}
                  style={styles.exifSpinner}
                />
              ) : null}
            </PressableScale>
          </View>

          {/* 5-Tab Ticket Customization Studio */}
          <TicketCustomizer
            values={customizerValues}
            onChange={handleCustomizationChange}
          />

          {/* Details Section */}
          <View style={styles.detailsSection}>
            <Text style={[styles.sectionHeading, { color: palette.text }]}>
              Details
            </Text>

            <View
              style={[
                styles.formCard,
                { backgroundColor: palette.surface },
              ]}
            >
              {/* Title */}
              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: palette.textSecondary }]}>
                  Title
                </Text>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  onFocus={() => setFocusedField('title')}
                  onBlur={() => setFocusedField(null)}
                  placeholder="e.g. Ghibli Park"
                  placeholderTextColor={palette.textMuted}
                  selectionColor={palette.accent}
                  maxLength={80}
                  returnKeyType="next"
                  style={[
                    styles.input,
                    {
                      backgroundColor: palette.surfaceSubtle,
                      borderColor:
                        focusedField === 'title'
                          ? palette.accent
                          : 'transparent',
                      color: palette.text,
                    },
                  ]}
                />
              </View>

              {/* Location + GPS */}
              <View style={styles.fieldGroup}>
                <View style={styles.labelRow}>
                  <Text
                    style={[styles.label, { color: palette.textSecondary }]}
                  >
                    Location
                  </Text>
                  {hasCoords ? (
                    <View style={styles.pinStatusRow}>
                      <View
                        style={[
                          styles.statusDot,
                          { backgroundColor: palette.success },
                        ]}
                      />
                      <Text
                        style={[
                          styles.pinStatusText,
                          { color: palette.success },
                        ]}
                      >
                        GPS saved
                      </Text>
                      <Pressable
                        onPress={handleClearPin}
                        hitSlop={{ top: 14, bottom: 14, left: 12, right: 12 }}
                        accessibilityRole="button"
                        accessibilityLabel="Clear coordinates"
                      >
                        <Text
                          style={[
                            styles.clearPinText,
                            { color: palette.textMuted },
                          ]}
                        >
                          Clear
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>

                <View style={styles.locationRow}>
                  <TextInput
                    value={locationName}
                    onChangeText={(value) => {
                      locationEditedManuallyRef.current = true;
                      setLocationName(value);
                    }}
                    onFocus={() => setFocusedField('location')}
                    onBlur={() => setFocusedField(null)}
                    placeholder="e.g. Nagakute"
                    placeholderTextColor={palette.textMuted}
                    selectionColor={palette.accent}
                    maxLength={80}
                    returnKeyType="done"
                    style={[
                      styles.input,
                      styles.locationInput,
                      {
                        backgroundColor: palette.surfaceSubtle,
                        borderColor:
                          focusedField === 'location'
                            ? palette.accent
                            : 'transparent',
                        color: palette.text,
                      },
                    ]}
                  />

                  <PressableScale
                    scaleTo={0.94}
                    animateColor
                    onPress={handleUseCurrentLocation}
                    disabled={isLocating}
                    accessibilityRole="button"
                    accessibilityLabel="Use current GPS location"
                    style={({ pressed }) => [
                      styles.gpsBtn,
                      {
                        backgroundColor: hasCoords
                          ? palette.accent
                          : pressed
                            ? palette.surfaceElevated
                            : palette.surfaceSubtle,
                        opacity: isLocating ? 0.65 : 1,
                      },
                    ]}
                  >
                    {isLocating ? (
                      <ActivityIndicator
                        size="small"
                        color={
                          hasCoords ? palette.accentOnColor : palette.text
                        }
                      />
                    ) : (
                      <Ionicons
                        name={hasCoords ? 'locate' : 'locate-outline'}
                        size={20}
                        color={
                          hasCoords
                            ? palette.accentOnColor
                            : palette.textSecondary
                        }
                      />
                    )}
                  </PressableScale>
                </View>

                {offerExifLookupHint && hasCoords && !locationName.trim() ? (
                  <Pressable
                    onPress={handleLookupExifPlace}
                    disabled={isLookingUpPlace}
                    hitSlop={4}
                    accessibilityRole="button"
                    accessibilityLabel="Look up place name from photo GPS"
                    style={({ pressed }) => [
                      styles.locationHintPill,
                      {
                        backgroundColor: palette.surfaceElevated,
                        opacity: pressed || isLookingUpPlace ? 0.78 : 1,
                      },
                    ]}
                  >
                    {isLookingUpPlace ? (
                      <ActivityIndicator size="small" color={palette.text} />
                    ) : (
                      <Ionicons
                        name="navigate-outline"
                        size={14}
                        color={palette.text}
                      />
                    )}
                    <Text
                      style={[styles.locationHintText, { color: palette.text }]}
                    >
                      Photo has GPS — tap to look up place name
                    </Text>
                  </Pressable>
                ) : null}

                {offerCurrentLocationHint && !hasCoords ? (
                  <Pressable
                    onPress={handleUseCurrentLocation}
                    disabled={isLocating}
                    hitSlop={4}
                    accessibilityRole="button"
                    accessibilityLabel="Tag with current location"
                    style={({ pressed }) => [
                      styles.locationHintPill,
                      {
                        backgroundColor: palette.surfaceElevated,
                        opacity: pressed ? 0.78 : 1,
                      },
                    ]}
                  >
                    <Ionicons
                      name="location-outline"
                      size={14}
                      color={palette.text}
                    />
                    <Text
                      style={[styles.locationHintText, { color: palette.text }]}
                    >
                      No GPS in photo — tap to use current location
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              {/* Date */}
              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: palette.textSecondary }]}>
                  Date
                </Text>
                <Pressable
                  onPress={handleOpenDatePicker}
                  accessibilityRole="button"
                  accessibilityLabel={`Memory date ${formatTicketDate(memoryDate)}`}
                  style={({ pressed }) => [
                    styles.dateField,
                    {
                      backgroundColor: pressed
                        ? palette.surfaceElevated
                        : palette.surfaceSubtle,
                    },
                  ]}
                >
                  <Ionicons
                    name="calendar-outline"
                    size={18}
                    color={palette.textSecondary}
                  />
                  <Text style={[styles.dateText, { color: palette.text }]}>
                    {formatTicketDate(memoryDate)}
                  </Text>
                  <Ionicons
                    name="chevron-down"
                    size={16}
                    color={palette.textMuted}
                  />
                </Pressable>
              </View>

              {/* Quote / Memory Note */}
              <View style={styles.fieldGroup}>
                <View style={styles.labelRow}>
                  <Text
                    style={[styles.label, { color: palette.textSecondary }]}
                  >
                    Quote or Note
                  </Text>
                  <Text
                    style={[styles.counterText, { color: palette.textMuted }]}
                  >
                    {quote.length}/{MAX_QUOTE_LENGTH}
                  </Text>
                </View>
                <TextInput
                  value={quote}
                  onChangeText={setQuote}
                  onFocus={() => setFocusedField('quote')}
                  onBlur={() => setFocusedField(null)}
                  placeholder="A line worth remembering..."
                  placeholderTextColor={palette.textMuted}
                  selectionColor={palette.accent}
                  multiline
                  maxLength={MAX_QUOTE_LENGTH}
                  textAlignVertical="top"
                  style={[
                    styles.input,
                    styles.quoteInput,
                    {
                      backgroundColor: palette.surfaceSubtle,
                      borderColor:
                        focusedField === 'quote'
                          ? palette.accent
                          : 'transparent',
                      color: palette.text,
                    },
                  ]}
                />
              </View>
            </View>
          </View>

          {/* Bottom Primary Ink CTA */}
          <PressableScale
            scaleTo={0.97}
            onPress={handleSave}
            disabled={!canSave}
            accessibilityRole="button"
            accessibilityLabel={isEditing ? 'Save Changes' : 'Create Ticket'}
            style={({ pressed }) => [
              styles.submitBtn,
              {
                backgroundColor: pressed
                  ? palette.accentPressed
                  : palette.accent,
                opacity: canSave ? 1 : 0.35,
              },
            ]}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color={palette.accentOnColor} />
            ) : (
              <Text
                style={[
                  styles.submitBtnText,
                  { color: palette.accentOnColor },
                ]}
              >
                {isEditing ? 'Save Changes' : 'Create Ticket'}
              </Text>
            )}
          </PressableScale>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Draggable Change / Recrop Photo Sheet */}
      <DraggableBottomSheet
        visible={photoSheetVisible}
        onClose={() => setPhotoSheetVisible(false)}
        backdropAccessibilityLabel="Close photo options"
      >
        <Text style={[styles.sheetTitle, { color: palette.text }]}>
          Memory Photo
        </Text>

        <View style={styles.sheetActions}>
          {photoUri ? (
            <PressableScale
              scaleTo={0.98}
              onPress={handleRecropCurrent}
              accessibilityRole="button"
              accessibilityLabel="Recrop current photo"
              style={({ pressed }) => [
                styles.sheetBtn,
                {
                  backgroundColor: pressed
                    ? palette.surfaceElevated
                    : palette.surfaceSubtle,
                },
              ]}
            >
              <View
                style={[
                  styles.sheetBtnIcon,
                  { backgroundColor: palette.surfaceElevated },
                ]}
              >
                <Ionicons name="crop-outline" size={20} color={palette.text} />
              </View>
              <Text style={[styles.sheetBtnText, { color: palette.text }]}>
                Recrop Current Photo
              </Text>
            </PressableScale>
          ) : null}

          <PressableScale
            scaleTo={0.98}
            onPress={() => pickPhoto('camera')}
            accessibilityRole="button"
            accessibilityLabel="Take Photo"
            style={({ pressed }) => [
              styles.sheetBtn,
              {
                backgroundColor: pressed
                  ? palette.surfaceElevated
                  : palette.surfaceSubtle,
              },
            ]}
          >
            <View
              style={[
                styles.sheetBtnIcon,
                { backgroundColor: palette.surfaceElevated },
              ]}
            >
              <Ionicons name="camera-outline" size={20} color={palette.text} />
            </View>
            <Text style={[styles.sheetBtnText, { color: palette.text }]}>
              Take New Photo
            </Text>
          </PressableScale>

          <PressableScale
            scaleTo={0.98}
            onPress={() => pickPhoto('gallery')}
            accessibilityRole="button"
            accessibilityLabel="Choose from Gallery"
            style={({ pressed }) => [
              styles.sheetBtn,
              {
                backgroundColor: pressed
                  ? palette.surfaceElevated
                  : palette.surfaceSubtle,
              },
            ]}
          >
            <View
              style={[
                styles.sheetBtnIcon,
                { backgroundColor: palette.surfaceElevated },
              ]}
            >
              <Ionicons name="images-outline" size={20} color={palette.text} />
            </View>
            <Text style={[styles.sheetBtnText, { color: palette.text }]}>
              Choose from Gallery
            </Text>
          </PressableScale>
        </View>
      </DraggableBottomSheet>

      {/* Non-Android Date Picker Modal Fallback */}
      {Platform.OS !== 'android' ? (
        <Modal
          visible={showIosDatePicker}
          transparent
          animationType="fade"
          onRequestClose={() => setShowIosDatePicker(false)}
        >
          <View
            style={[styles.modalOverlay, { backgroundColor: palette.overlay }]}
          >
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setShowIosDatePicker(false)}
            />
            <View
              style={[
                styles.sheet,
                {
                  backgroundColor: palette.surface,
                  paddingBottom:
                    Math.max(insets.bottom, SPACING.xl) + SPACING.xs,
                },
              ]}
            >
              <View style={styles.dateModalHeader}>
                <Text style={[styles.sheetTitle, { color: palette.text }]}>
                  Select Date
                </Text>
                <Pressable
                  onPress={() => setShowIosDatePicker(false)}
                  style={[
                    styles.savePill,
                    { backgroundColor: palette.accent },
                  ]}
                >
                  <Text
                    style={[
                      styles.saveHeaderText,
                      { color: palette.accentOnColor },
                    ]}
                  >
                    Done
                  </Text>
                </Pressable>
              </View>
              <DateTimePicker
                value={parseIsoDateLocal(memoryDate)}
                mode="date"
                display="spinner"
                onValueChange={(_event, selectedDate) => {
                  dateEditedManuallyRef.current = true;
                  setMemoryDate(toIsoDateString(selectedDate));
                }}
              />
            </View>
          </View>
        </Modal>
      ) : null}

      {/* Interactive 4:5 Ticket Photo Cropper Modal */}
      <Modal
        visible={cropperAsset !== null}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={handleCancelCrop}
      >
        {cropperAsset ? (
          <TicketCropper
            sourceUri={cropperAsset.uri}
            imageWidth={cropperAsset.width}
            imageHeight={cropperAsset.height}
            onCancel={handleCancelCrop}
            onConfirm={handleConfirmCrop}
          />
        ) : null}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  header: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm + 2,
    paddingBottom: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  closeCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...TYPOGRAPHY.title,
    fontSize: 17,
  },
  savePill: {
    minWidth: 74,
    height: 44,
    paddingHorizontal: 18,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveHeaderText: {
    fontSize: 14,
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.xs,
    gap: SPACING.lg + 2,
  },
  previewStage: {
    borderRadius: RADIUS.xl,
    paddingVertical: SPACING.lg + 2,
    paddingHorizontal: SPACING.md,
    alignItems: 'center',
    gap: SPACING.md + 2,
  },
  changePhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minHeight: 48,
    paddingHorizontal: SPACING.lg + 4,
    borderRadius: RADIUS.pill,
  },
  changePhotoText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  exifSpinner: {
    marginLeft: 2,
  },
  detailsSection: {
    gap: SPACING.md,
  },
  sectionHeading: {
    ...TYPOGRAPHY.sectionTitle,
    paddingLeft: 4,
  },
  formCard: {
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    gap: SPACING.lg,
  },
  fieldGroup: {
    gap: SPACING.sm,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  label: {
    ...TYPOGRAPHY.caption,
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    minHeight: 50,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    paddingHorizontal: SPACING.md + 4,
    paddingVertical: 12,
    fontSize: 15,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm + 2,
  },
  locationInput: {
    flex: 1,
  },
  gpsBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  pinStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  pinStatusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  clearPinText: {
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
    textDecorationLine: 'underline',
  },
  locationHintPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: SPACING.md + 4,
    paddingVertical: 10,
    borderRadius: RADIUS.pill,
  },
  locationHintText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  dateField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm + 2,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md + 4,
    height: 50,
  },
  dateText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  counterText: {
    fontSize: 12,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  quoteInput: {
    minHeight: 96,
    paddingTop: 13,
  },
  submitBtn: {
    height: 54,
    borderRadius: RADIUS.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: {
    ...TYPOGRAPHY.bodyStrong,
    fontSize: 16,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: RADIUS.sheet,
    borderTopRightRadius: RADIUS.sheet,
    paddingTop: SPACING.md,
    paddingHorizontal: SPACING.lg,
    gap: SPACING.md + 2,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
  },
  sheetTitle: {
    ...TYPOGRAPHY.headline,
    marginBottom: SPACING.md + 2,
  },
  sheetActions: {
    gap: SPACING.sm + 2,
  },
  sheetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 60,
    paddingHorizontal: SPACING.md + 2,
    paddingVertical: SPACING.sm + 2,
    borderRadius: RADIUS.lg,
  },
  sheetBtnIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBtnText: {
    ...TYPOGRAPHY.bodyStrong,
  },
  dateModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
