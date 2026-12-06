import React, { useCallback, useId, useMemo, useState } from 'react';
import {
  Image,
  LayoutChangeEvent,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { PressableScale } from '@/components/PressableScale';
import type { Ticket } from '@/types/ticket';
import { getPaperTheme } from '@/constants/papers';
import { getCategoryConfig } from '@/constants/categories';
import { getPhotoTint, getTicketFont } from '@/constants/ticketCustomization';
import { formatTicketDate } from '@/utils/date';
import { buildMiniTicketPath } from '@/utils/ticketPath';

export interface MiniTicketCardProps {
  ticket: Ticket;
  photoUri: string;
  cardWidth: number;
  onPress: () => void;
}

const MINI_SPROCKETS = [0, 1, 2, 3, 4, 5];

function normalizeRating(rating: number | null | undefined): number | null {
  if (typeof rating !== 'number' || !Number.isFinite(rating) || rating < 1) {
    return null;
  }
  return Math.min(5, Math.round(rating));
}

export function MiniTicketCard({
  ticket,
  photoUri,
  cardWidth,
  onPress,
}: MiniTicketCardProps) {
  const paper = getPaperTheme(ticket.paperTheme);
  const category = getCategoryConfig(ticket.category);
  const ticketStyle = ticket.ticketStyle ?? 'scalloped';
  const fontConfig = getTicketFont(ticket.fontStyle);
  const photoFrame = ticket.photoFrame ?? 'sharp';
  const tintConfig = getPhotoTint(ticket.photoTint);
  const normalizedRating = normalizeRating(ticket.rating);

  const rawId = useId();
  const vignetteGradId = `miniVig_${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;

  const safeWidth = Number.isFinite(cardWidth) && cardWidth > 40 ? cardWidth : 160;
  const scallopRadius = 4.4;
  const horizontalPad = ticketStyle === 'postage' ? 11 : 9;
  const hasTopBottomScallops = ticketStyle === 'scalloped' || ticketStyle === 'postage';
  const topPad = hasTopBottomScallops ? Math.round(scallopRadius + 7) : 10;
  const bottomPad = hasTopBottomScallops ? Math.round(scallopRadius + 9) : 11;

  const photoWidth = Math.max(40, safeWidth - horizontalPad * 2);
  const estimatedHeight = Math.round(topPad + photoWidth * (5 / 4) + 52 + bottomPad);
  const [measuredHeight, setMeasuredHeight] = useState<number>(estimatedHeight);

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const nextHeight = Math.ceil(event.nativeEvent.layout.height);
    if (nextHeight > 0) {
      setMeasuredHeight((prev) => (Math.abs(prev - nextHeight) >= 1 ? nextHeight : prev));
    }
  }, []);

  const svgPath = useMemo(
    () => buildMiniTicketPath(safeWidth, measuredHeight, scallopRadius, ticketStyle),
    [safeWidth, measuredHeight, ticketStyle],
  );

  const formattedDate = formatTicketDate(ticket.memoryDate);
  const locationLabel = ticket.locationName?.trim() ?? '';

  const miniTitleSize = Math.max(
    12,
    Math.min(17.5, Math.round(13.5 * fontConfig.titleSizeScale * 10) / 10),
  );
  const miniTitleLineHeight = Math.round(
    miniTitleSize * (ticket.fontStyle === 'handwritten' ? 1.15 : 1.26),
  );

  const photoCornerRadius =
    photoFrame === 'rounded' ? 7 : photoFrame === 'film' ? 1 : 2;

  const renderPhotoViewport = () => (
    <View
      style={[
        styles.photoFrame,
        {
          backgroundColor: paper.surfaceTint,
          borderRadius: photoCornerRadius,
          borderColor:
            photoFrame === 'film'
              ? '#24242C'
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
        <Ionicons name="image-outline" size={22} color={paper.quoteIcon} />
      )}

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
              <Stop offset="100%" stopColor="#0C0A10" stopOpacity="0.44" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100" height="125" fill={`url(#${vignetteGradId})`} />
        </Svg>
      ) : null}
    </View>
  );

  const renderPhoto = () => {
    if (photoFrame === 'film') {
      return (
        <View style={styles.miniFilmOuter}>
          <View pointerEvents="none" style={[styles.miniSprocketRail, { left: 0 }]}>
            {MINI_SPROCKETS.map((idx) => (
              <View
                key={`ms-l-${idx}`}
                style={[styles.miniSprocket, { backgroundColor: paper.background }]}
              />
            ))}
          </View>
          <View pointerEvents="none" style={[styles.miniSprocketRail, { right: 0 }]}>
            {MINI_SPROCKETS.map((idx) => (
              <View
                key={`ms-r-${idx}`}
                style={[styles.miniSprocket, { backgroundColor: paper.background }]}
              />
            ))}
          </View>
          {renderPhotoViewport()}
        </View>
      );
    }

    if (photoFrame === 'mat') {
      return (
        <View
          style={[
            styles.miniMatOuter,
            {
              backgroundColor: paper.surfaceTint,
              borderColor: paper.photoFrameBorder,
            },
          ]}
        >
          {renderPhotoViewport()}
        </View>
      );
    }

    return renderPhotoViewport();
  };

  return (
    <PressableScale
      scaleTo={0.97}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${ticket.title}, ${formattedDate}`}
      style={[
        styles.pressable,
        {
          width: safeWidth,
        },
      ]}
    >
      <Svg
        width={safeWidth}
        height={measuredHeight}
        viewBox={`0 0 ${safeWidth} ${measuredHeight}`}
        style={styles.svgBackdrop}
        pointerEvents="none"
      >
        <Path
          d={svgPath}
          fill={paper.background}
          stroke={paper.photoFrameBorder}
          strokeWidth={1}
        />
      </Svg>

      <View
        collapsable={false}
        onLayout={handleLayout}
        style={{
          paddingHorizontal: horizontalPad,
          paddingTop: topPad,
          paddingBottom: bottomPad,
        }}
      >
        {/* 4:5 Portrait Photo */}
        {renderPhoto()}

        {/* Title */}
        <Text
          style={[
            styles.title,
            {
              color: paper.ink,
              fontSize: miniTitleSize,
              lineHeight: miniTitleLineHeight,
              letterSpacing: fontConfig.titleLetterSpacing * 0.7,
            },
            fontConfig.titleFontFamily
              ? {
                  fontFamily: fontConfig.titleFontFamily,
                  fontWeight: 'normal',
                  fontStyle: 'normal',
                }
              : { fontWeight: '700' },
          ]}
          numberOfLines={1}
        >
          {ticket.title}
        </Text>

        {/* Compact Date + Location + Rating/Category Row */}
        <View style={styles.metaRow}>
          <Text
            style={[
              styles.metaText,
              { color: paper.inkMuted },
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
            {locationLabel ? `${formattedDate} · ${locationLabel}` : formattedDate}
          </Text>

          <View style={styles.metaIcons}>
            {normalizedRating !== null ? (
              <View
                style={[
                  styles.ratingBadge,
                  {
                    backgroundColor: paper.surfaceTint,
                    borderColor: paper.perforation,
                  },
                ]}
              >
                <Ionicons name="star" size={8.5} color={paper.stampTint} />
                <Text
                  style={[
                    styles.ratingBadgeText,
                    { color: paper.stampTint },
                  ]}
                >
                  {normalizedRating}
                </Text>
              </View>
            ) : null}
            <Ionicons name={category.icon} size={11} color={paper.stampTint} />
          </View>
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  pressable: {
    position: 'relative',
    backgroundColor: 'transparent',
  },
  svgBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  photoFrame: {
    width: '100%',
    aspectRatio: 4 / 5,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniFilmOuter: {
    width: '100%',
    backgroundColor: '#121216',
    borderRadius: 2.5,
    paddingHorizontal: 7,
    paddingVertical: 4,
    position: 'relative',
  },
  miniSprocketRail: {
    position: 'absolute',
    top: 6,
    bottom: 6,
    width: 7,
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 2,
  },
  miniSprocket: {
    width: 3,
    height: 4.5,
    borderRadius: 0.8,
    opacity: 0.88,
  },
  miniMatOuter: {
    width: '100%',
    padding: 3.5,
    borderRadius: 2,
    borderWidth: 1,
  },
  title: {
    marginTop: 8,
  },
  metaRow: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  metaText: {
    flex: 1,
    fontSize: 10.5,
    fontVariant: ['tabular-nums'],
  },
  metaIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
  },
  ratingBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});

export default MiniTicketCard;
