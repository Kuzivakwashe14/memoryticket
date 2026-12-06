import React, { useCallback, useId, useMemo, useState } from 'react';
import {
  Image,
  LayoutChangeEvent,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Defs, Line, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import type {
  PaperThemeId,
  PhotoFrameId,
  PhotoTintId,
  TicketCategoryId,
  TicketFontId,
  TicketFooterStyleId,
  TicketStyleId,
} from '@/types/ticket';
import { getPaperTheme } from '@/constants/papers';
import { getCategoryConfig } from '@/constants/categories';
import { getPhotoTint, getTicketFont } from '@/constants/ticketCustomization';
import { formatTicketDate } from '@/utils/date';
import { buildBarcodeBars, buildTicketGeometry } from '@/utils/ticketPath';

export interface TicketStubProps {
  title: string;
  locationName?: string | null;
  memoryDate: string; // 'YYYY-MM-DD'
  quote?: string | null;
  photoUri: string | null;
  paperTheme?: PaperThemeId;
  category?: TicketCategoryId;
  ticketStyle?: TicketStyleId; // default 'scalloped'
  fontStyle?: TicketFontId; // default 'classic'
  photoFrame?: PhotoFrameId; // default 'sharp'
  photoTint?: PhotoTintId; // default 'original'
  footerStyle?: TicketFooterStyleId; // default 'stamp'
  rating?: number | null; // optional 1-5 stars
  subtitle?: string | null; // optional short uppercase tag e.g. "ADMIT ONE" or "19:30"
  width?: number; // default ~300
  showCategoryStamp?: boolean; // default true
  /** Background color behind the ticket cutouts (prefer transparent SVG cutout exterior) */
  backdropColor?: string;
}

const MONO_FONT = Platform.OS === 'android' ? 'monospace' : 'Courier';
const FILM_SPROCKET_SLOTS = [0, 1, 2, 3, 4, 5, 6, 7];
const RATING_STARS = [1, 2, 3, 4, 5];

function QuoteMarksIcon({ color, size = 14 }: { color: string; size?: number }) {
  const height = Math.round(size * 0.72);
  return (
    <Svg width={size} height={height} viewBox="0 0 24 17" fill="none">
      <Path
        d="M10.2 1.2C6.4 2.4 4.1 5.4 4.1 9.1c0 .5.06.95.16 1.35.58-.48 1.32-.75 2.14-.75 1.93 0 3.45 1.52 3.45 3.45S8.33 16.6 6.4 16.6c-2.65 0-4.7-2.25-4.7-5.65C1.7 5.55 4.9 1.9 9.55.25l.65.95Zm11.7 0c-3.8 1.2-6.1 4.2-6.1 7.9 0 .5.06.95.16 1.35.58-.48 1.32-.75 2.14-.75 1.93 0 3.45 1.52 3.45 3.45s-1.52 3.45-3.45 3.45c-2.65 0-4.7-2.25-4.7-5.65 0-5.4 3.2-9.05 7.85-10.7l.65.95Z"
        fill={color}
      />
    </Svg>
  );
}

function buildSerialCode(memoryDate: string): string {
  const digits = memoryDate.replace(/\D/g, '');
  if (digits.length >= 8) {
    return digits.slice(2, 8);
  }
  return digits.padStart(6, '0').slice(0, 6);
}

function normalizeRating(rating: number | null | undefined): number | null {
  if (typeof rating !== 'number' || !Number.isFinite(rating) || rating < 1) {
    return null;
  }
  return Math.min(5, Math.round(rating));
}

export function TicketStub({
  title,
  locationName,
  memoryDate,
  quote,
  photoUri,
  paperTheme = 'classic_white',
  category = 'everyday',
  ticketStyle = 'scalloped',
  fontStyle = 'classic',
  photoFrame = 'sharp',
  photoTint = 'original',
  footerStyle = 'stamp',
  rating = null,
  subtitle = null,
  width = 300,
  showCategoryStamp = true,
}: TicketStubProps) {
  const paper = getPaperTheme(paperTheme);
  const categoryConfig = getCategoryConfig(category);
  const fontConfig = getTicketFont(fontStyle);
  const tintConfig = getPhotoTint(photoTint);

  const rawInstanceId = useId();
  const vignetteGradId = `ticketVignette_${rawInstanceId.replace(/[^a-zA-Z0-9]/g, '')}`;

  const safeWidth = Number.isFinite(width) && width > 60 ? width : 300;
  const scale = safeWidth / 300;
  const scallopRadius = Math.max(5.5, Math.min(8.5, 6.8 * scale));
  const notchRadius = Math.max(8, Math.min(13, 10.5 * scale));

  const horizontalPad =
    ticketStyle === 'postage'
      ? Math.round(21 * scale)
      : ticketStyle === 'cinema'
        ? Math.round(19 * scale)
        : Math.round(18 * scale);

  const hasTopBottomScallops = ticketStyle === 'scalloped' || ticketStyle === 'postage';
  const topContentPad = hasTopBottomScallops
    ? Math.round(scallopRadius + 14 * scale)
    : Math.round(18 * scale);
  const bottomContentPad = hasTopBottomScallops
    ? Math.round(scallopRadius + 15 * scale)
    : Math.round(18 * scale);

  const trimmedTitle = title.trim();
  const trimmedLocation = locationName?.trim() ?? '';
  const trimmedQuote = quote?.trim() ?? '';
  const trimmedSubtitle = subtitle?.trim().toUpperCase() ?? '';
  const normalizedRating = normalizeRating(rating);
  const formattedDate = formatTicketDate(memoryDate);
  const serialCode = buildSerialCode(memoryDate);

  // Accurate initial layout estimates prevent first-frame flicker before onLayout fires
  const estimatedPhotoHeight = (safeWidth - horizontalPad * 2) * (5 / 4);
  const estimatedExtraHeader =
    (trimmedSubtitle ? 20 * scale : 0) + (normalizedRating !== null ? 18 * scale : 0);
  const estimatedNotchY = Math.round(
    topContentPad + estimatedPhotoHeight + 76 * scale + estimatedExtraHeader,
  );
  const estimatedFooterH =
    footerStyle === 'barcode'
      ? (trimmedQuote ? 124 : 78) * scale
      : (trimmedQuote ? 86 : 56) * scale;
  const estimatedTotalHeight = Math.round(estimatedNotchY + estimatedFooterH);

  const [measuredHeight, setMeasuredHeight] = useState<number>(estimatedTotalHeight);
  const [measuredNotchY, setMeasuredNotchY] = useState<number>(estimatedNotchY);

  const handleContentLayout = useCallback((event: LayoutChangeEvent) => {
    const nextHeight = Math.ceil(event.nativeEvent.layout.height);
    if (nextHeight > 0) {
      setMeasuredHeight((prev) => (Math.abs(prev - nextHeight) >= 1 ? nextHeight : prev));
    }
  }, []);

  const handlePerfLayout = useCallback((event: LayoutChangeEvent) => {
    const { y, height } = event.nativeEvent.layout;
    const centerY = Math.round(y + height / 2);
    if (centerY > 0) {
      setMeasuredNotchY((prev) => (Math.abs(prev - centerY) >= 1 ? centerY : prev));
    }
  }, []);

  const geometry = useMemo(
    () =>
      buildTicketGeometry(
        safeWidth,
        measuredHeight,
        measuredNotchY,
        scallopRadius,
        notchRadius,
        ticketStyle,
      ),
    [safeWidth, measuredHeight, measuredNotchY, scallopRadius, notchRadius, ticketStyle],
  );

  const barcodeWidth = Math.max(80, safeWidth - horizontalPad * 2);
  const barcodeHeight = Math.max(22, Math.round(28 * scale));
  const barcodeSeed = `${memoryDate}|${trimmedTitle || 'MEMORY'}|${category}|${serialCode}`;
  const barcodeBars = useMemo(
    () => (footerStyle === 'barcode' ? buildBarcodeBars(barcodeSeed, barcodeWidth) : []),
    [footerStyle, barcodeSeed, barcodeWidth],
  );

  const titleFontSize = Math.max(15, Math.round(20 * scale * fontConfig.titleSizeScale));
  const titleLineHeight = Math.round(
    titleFontSize * (fontStyle === 'handwritten' ? 1.12 : 1.24),
  );
  const metaFontSize = Math.max(11, Math.round(12.5 * scale));
  const quoteFontSize = Math.max(11.5, Math.round(13 * scale * fontConfig.quoteSizeScale));
  const quoteLineHeight = Math.round(
    quoteFontSize * (fontStyle === 'handwritten' ? 1.26 : 1.48),
  );

  const photoCornerRadius =
    photoFrame === 'rounded' ? Math.round(10 * scale) : photoFrame === 'film' ? 1 : 2;

  const shouldShowStamp = showCategoryStamp && footerStyle !== 'minimal';

  const perfInset =
    ticketStyle === 'postage'
      ? Math.max(geometry.notchRadius + 10, Math.round(18 * scale))
      : geometry.notchRadius + 8;

  const renderPhotoSurface = () => (
    <View
      style={[
        styles.photoViewport,
        {
          backgroundColor: paper.surfaceTint,
          borderRadius: photoCornerRadius,
          borderWidth: photoFrame === 'film' ? 1 : photoFrame === 'mat' ? 1 : 1,
          borderColor:
            photoFrame === 'film'
              ? '#26262E'
              : photoFrame === 'mat'
                ? paper.perforation
                : paper.photoFrameBorder,
        },
      ]}
    >
      {photoUri ? (
        <Image
          source={{ uri: photoUri }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
      ) : (
        <View style={[styles.photoPlaceholder, { borderColor: paper.perforation }]}>
          <Ionicons
            name="image-outline"
            size={Math.round(30 * scale)}
            color={paper.quoteIcon}
          />
          <Text
            style={[
              styles.photoPlaceholderText,
              { color: paper.inkMuted, fontSize: Math.max(11, Math.round(12 * scale)) },
            ]}
          >
            4:5 Memory Photo
          </Text>
        </View>
      )}

      {/* Photo Tint & Vignette Overlays (pure View/SVG for identical ViewShot PNG exports) */}
      {tintConfig.overlayColor ? (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: tintConfig.overlayColor }]}
        />
      ) : null}

      {tintConfig.secondaryOverlayColor ? (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: tintConfig.secondaryOverlayColor },
          ]}
        />
      ) : null}

      {tintConfig.hasVignette ? (
        <Svg
          pointerEvents="none"
          width="100%"
          height="100%"
          viewBox="0 0 100 125"
          preserveAspectRatio="none"
          style={StyleSheet.absoluteFill}
        >
          <Defs>
            <RadialGradient id={vignetteGradId} cx="50%" cy="50%" rx="68%" ry="68%">
              <Stop offset="48%" stopColor="#0C0A10" stopOpacity="0" />
              <Stop offset="100%" stopColor="#0C0A10" stopOpacity="0.46" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100" height="125" fill={`url(#${vignetteGradId})`} />
        </Svg>
      ) : null}
    </View>
  );

  const renderPhotoFrame = () => {
    if (photoFrame === 'film') {
      const filmPadX = Math.max(10, Math.round(13 * scale));
      const filmPadY = Math.max(5, Math.round(7 * scale));
      const sprocketW = Math.max(4, Math.round(5.5 * scale));
      const sprocketH = Math.max(6, Math.round(8.5 * scale));
      const sprocketRadius = Math.max(1, Math.round(1.5 * scale));

      return (
        <View
          style={[
            styles.filmOuter,
            {
              paddingHorizontal: filmPadX,
              paddingVertical: filmPadY,
              borderRadius: Math.max(2, Math.round(3.5 * scale)),
            },
          ]}
        >
          {/* Left film sprocket rail */}
          <View
            pointerEvents="none"
            style={[
              styles.filmSprocketRail,
              {
                left: 0,
                width: filmPadX,
                top: filmPadY + 2,
                bottom: filmPadY + 2,
              },
            ]}
          >
            {FILM_SPROCKET_SLOTS.map((slot) => (
              <View
                key={`left-sprocket-${slot}`}
                style={{
                  width: sprocketW,
                  height: sprocketH,
                  borderRadius: sprocketRadius,
                  backgroundColor: paper.background,
                  opacity: 0.9,
                }}
              />
            ))}
          </View>

          {/* Right film sprocket rail */}
          <View
            pointerEvents="none"
            style={[
              styles.filmSprocketRail,
              {
                right: 0,
                width: filmPadX,
                top: filmPadY + 2,
                bottom: filmPadY + 2,
              },
            ]}
          >
            {FILM_SPROCKET_SLOTS.map((slot) => (
              <View
                key={`right-sprocket-${slot}`}
                style={{
                  width: sprocketW,
                  height: sprocketH,
                  borderRadius: sprocketRadius,
                  backgroundColor: paper.background,
                  opacity: 0.9,
                }}
              />
            ))}
          </View>

          {renderPhotoSurface()}
        </View>
      );
    }

    if (photoFrame === 'mat') {
      const matPad = Math.max(5, Math.round(6.5 * scale));
      return (
        <View
          style={[
            styles.matOuter,
            {
              padding: matPad,
              backgroundColor: paper.surfaceTint,
              borderColor: paper.photoFrameBorder,
            },
          ]}
        >
          {renderPhotoSurface()}
        </View>
      );
    }

    return renderPhotoSurface();
  };

  return (
    <View collapsable={false} style={[styles.root, { width: safeWidth }]}>
      {/* True SVG cutout paper body + optional cinema inner rule + aligned perforation */}
      <Svg
        width={geometry.width}
        height={geometry.height}
        viewBox={`0 0 ${geometry.width} ${geometry.height}`}
        style={styles.svgBackdrop}
        pointerEvents="none"
      >
        <Path
          d={geometry.path}
          fill={paper.background}
          stroke={paper.photoFrameBorder}
          strokeWidth={1}
        />
        {geometry.innerBorderPath ? (
          <Path
            d={geometry.innerBorderPath}
            fill="none"
            stroke={paper.perforation}
            strokeWidth={0.9}
            opacity={0.78}
          />
        ) : null}
        <Line
          x1={perfInset}
          y1={geometry.notchY}
          x2={geometry.width - perfInset}
          y2={geometry.notchY}
          stroke={paper.perforation}
          strokeWidth={1.25}
          strokeDasharray="4, 4"
          strokeLinecap="round"
        />
      </Svg>

      {/* Foreground ticket content */}
      <View
        onLayout={handleContentLayout}
        style={{
          paddingHorizontal: horizontalPad,
          paddingTop: topContentPad,
          paddingBottom: bottomContentPad,
        }}
      >
        {/* Optional Stub Tagline Eyebrow */}
        {trimmedSubtitle ? (
          <View style={[styles.eyebrowRow, { marginBottom: Math.round(8 * scale) }]}>
            <View
              style={[
                styles.eyebrowRule,
                { backgroundColor: paper.perforation },
              ]}
            />
            <Text
              style={[
                styles.eyebrowText,
                {
                  color: paper.stampTint,
                  fontSize: Math.max(8.5, Math.round(9.5 * scale)),
                },
              ]}
              numberOfLines={1}
            >
              {trimmedSubtitle}
            </Text>
            <View
              style={[
                styles.eyebrowRule,
                { backgroundColor: paper.perforation },
              ]}
            />
          </View>
        ) : null}

        {/* 4:5 Portrait Photo Frame */}
        {renderPhotoFrame()}

        {/* Title + Metadata Section */}
        <View style={[styles.headerBlock, { marginTop: Math.round(14 * scale) }]}>
          <Text
            style={[
              styles.title,
              {
                color: paper.ink,
                fontSize: titleFontSize,
                lineHeight: titleLineHeight,
                letterSpacing: fontConfig.titleLetterSpacing,
                opacity: trimmedTitle ? 1 : 0.4,
              },
              fontConfig.titleFontFamily
                ? {
                    fontFamily: fontConfig.titleFontFamily,
                    fontWeight: 'normal',
                    fontStyle: 'normal',
                  }
                : { fontWeight: '700' },
            ]}
            numberOfLines={2}
          >
            {trimmedTitle || 'Untitled Memory'}
          </Text>

          <View style={[styles.metaRow, { marginTop: Math.round(7 * scale) }]}>
            <View style={styles.metaLeft}>
              {trimmedLocation ? (
                <View style={styles.metaItem}>
                  <Ionicons
                    name="location-outline"
                    size={Math.round(13 * scale)}
                    color={paper.inkMuted}
                  />
                  <Text
                    style={[
                      styles.metaText,
                      { color: paper.inkMuted, fontSize: metaFontSize },
                      fontConfig.metaFontFamily
                        ? {
                            fontFamily: fontConfig.metaFontFamily,
                            fontWeight: 'normal',
                            fontStyle: 'normal',
                          }
                        : { fontWeight: '500' },
                    ]}
                    numberOfLines={1}
                  >
                    {trimmedLocation}
                  </Text>
                </View>
              ) : null}

              <View style={styles.metaItem}>
                <Ionicons
                  name="calendar-outline"
                  size={Math.round(12.5 * scale)}
                  color={paper.inkMuted}
                />
                <Text
                  style={[
                    styles.metaText,
                    styles.tabularNums,
                    { color: paper.inkMuted, fontSize: metaFontSize },
                    fontConfig.metaFontFamily
                      ? {
                          fontFamily: fontConfig.metaFontFamily,
                          fontWeight: 'normal',
                          fontStyle: 'normal',
                        }
                      : { fontWeight: '500' },
                  ]}
                  numberOfLines={1}
                >
                  {formattedDate}
                </Text>
              </View>
            </View>

            {shouldShowStamp ? (
              <View
                style={[
                  styles.stampPill,
                  {
                    backgroundColor: paper.surfaceTint,
                    borderColor: paper.perforation,
                  },
                ]}
              >
                <Ionicons
                  name={categoryConfig.icon}
                  size={Math.max(9.5, Math.round(10.5 * scale))}
                  color={paper.stampTint}
                />
                <Text
                  style={[
                    styles.stampCode,
                    {
                      color: paper.stampTint,
                      fontSize: Math.max(8.5, Math.round(9.5 * scale)),
                    },
                  ]}
                >
                  {categoryConfig.badgeCode}
                </Text>
              </View>
            ) : null}
          </View>

          {/* Optional 1-5 Star Rating Row */}
          {normalizedRating !== null ? (
            <View
              style={[styles.ratingRow, { marginTop: Math.round(7 * scale) }]}
              accessibilityLabel={`Rated ${normalizedRating} out of 5 stars`}
            >
              {RATING_STARS.map((starIndex) => {
                const filled = starIndex <= normalizedRating;
                return (
                  <Ionicons
                    key={`star-${starIndex}`}
                    name={filled ? 'star' : 'star-outline'}
                    size={Math.max(10, Math.round(11.5 * scale))}
                    color={paper.stampTint}
                    style={{ opacity: filled ? 1 : 0.36 }}
                  />
                );
              })}
            </View>
          ) : null}
        </View>

        {/* Perforation Spacer — measured to align left/right SVG notches & dashed line */}
        <View
          onLayout={handlePerfLayout}
          style={{ height: Math.round(28 * scale) }}
        />

        {/* Bottom Tear-Off Stub Section */}
        <View style={styles.footerWrap}>
          {trimmedQuote ? (
            <View style={styles.quoteBlock}>
              {footerStyle !== 'minimal' ? (
                <View style={styles.quoteIconWrap}>
                  <QuoteMarksIcon
                    color={paper.quoteIcon}
                    size={Math.max(12, Math.round(15 * scale))}
                  />
                </View>
              ) : null}
              <Text
                style={[
                  styles.quoteText,
                  {
                    color: paper.ink,
                    fontSize: quoteFontSize,
                    lineHeight: quoteLineHeight,
                    fontFamily: fontConfig.quoteFontFamily ?? MONO_FONT,
                    fontWeight: 'normal',
                    fontStyle: 'normal',
                  },
                ]}
              >
                {trimmedQuote}
              </Text>
            </View>
          ) : null}

          {footerStyle === 'barcode' ? (
            <View
              style={[
                styles.barcodeSection,
                trimmedQuote ? { marginTop: Math.round(11 * scale) } : null,
              ]}
            >
              <Svg
                width={barcodeWidth}
                height={barcodeHeight}
                viewBox={`0 0 ${barcodeWidth} ${barcodeHeight}`}
              >
                {barcodeBars.map((bar, index) => (
                  <Rect
                    key={`bar-${index}`}
                    x={bar.x}
                    y={0}
                    width={bar.width}
                    height={barcodeHeight}
                    fill={paper.ink}
                    opacity={0.86}
                  />
                ))}
              </Svg>
              <View style={styles.barcodeMetaRow}>
                <Text
                  style={[
                    styles.stubSerial,
                    {
                      color: paper.quoteIcon,
                      fontSize: Math.max(8.5, Math.round(9.5 * scale)),
                    },
                  ]}
                >
                  {categoryConfig.badgeCode} · ARCHIVE
                </Text>
                <Text
                  style={[
                    styles.stubSerial,
                    styles.tabularNums,
                    {
                      color: paper.quoteIcon,
                      fontSize: Math.max(8.5, Math.round(9.5 * scale)),
                    },
                  ]}
                >
                  NO. {serialCode}
                </Text>
              </View>
            </View>
          ) : footerStyle === 'minimal' ? (
            !trimmedQuote ? (
              <View style={styles.minimalEmptyFooter}>
                <View
                  style={[
                    styles.minimalDot,
                    { backgroundColor: paper.perforation },
                  ]}
                />
              </View>
            ) : null
          ) : !trimmedQuote ? (
            <View style={styles.emptyStubFooter}>
              <Text
                style={[
                  styles.stubSerial,
                  {
                    color: paper.quoteIcon,
                    fontSize: Math.max(9.5, Math.round(10 * scale)),
                  },
                ]}
              >
                {categoryConfig.label.toUpperCase()} STUB
              </Text>
              <Text
                style={[
                  styles.stubSerial,
                  styles.tabularNums,
                  {
                    color: paper.quoteIcon,
                    fontSize: Math.max(9.5, Math.round(10 * scale)),
                  },
                ]}
              >
                NO. {serialCode}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'relative',
    backgroundColor: 'transparent',
  },
  svgBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  eyebrowRule: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    opacity: 0.75,
  },
  eyebrowText: {
    fontFamily: MONO_FONT,
    fontWeight: '700',
    letterSpacing: 1.5,
    flexShrink: 1,
  },
  photoViewport: {
    width: '100%',
    aspectRatio: 4 / 5,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filmOuter: {
    width: '100%',
    backgroundColor: '#121216',
    position: 'relative',
  },
  filmSprocketRail: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 2,
  },
  matOuter: {
    width: '100%',
    borderRadius: 2,
    borderWidth: 1,
  },
  photoPlaceholder: {
    width: '86%',
    height: '86%',
    borderRadius: 4,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  photoPlaceholderText: {
    fontWeight: '500',
    letterSpacing: 0.2,
  },
  headerBlock: {
    width: '100%',
  },
  title: {
    letterSpacing: -0.35,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  metaLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: 11,
    rowGap: 4,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
  },
  metaText: {
    flexShrink: 1,
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
  stampPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 4,
    borderWidth: 1,
    flexShrink: 0,
  },
  stampCode: {
    fontFamily: MONO_FONT,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  footerWrap: {
    width: '100%',
  },
  quoteBlock: {
    width: '100%',
    gap: 6,
  },
  quoteIconWrap: {
    opacity: 0.85,
  },
  quoteText: {
    letterSpacing: -0.1,
  },
  barcodeSection: {
    width: '100%',
    gap: 5,
  },
  barcodeMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  emptyStubFooter: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  minimalEmptyFooter: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  minimalDot: {
    width: 24,
    height: 2,
    borderRadius: 1,
    opacity: 0.55,
  },
  stubSerial: {
    fontFamily: MONO_FONT,
    letterSpacing: 1.1,
    fontWeight: '600',
  },
});

export default TicketStub;
