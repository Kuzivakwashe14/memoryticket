import type {
  PhotoFrameId,
  PhotoTintId,
  TicketFontId,
  TicketFooterStyleId,
  TicketStyleId,
} from '@/types/ticket';

export interface TicketStyleOption {
  id: TicketStyleId;
  label: string;
  description: string;
}

export const TICKET_STYLE_LIST: TicketStyleOption[] = [
  { id: 'scalloped', label: 'Scalloped', description: 'Classic wavy top & bottom edges' },
  { id: 'cinema', label: 'Cinema', description: 'Vintage concave corners & inner rule' },
  { id: 'boarding', label: 'Boarding', description: 'Rounded pass with bold tear stub' },
  { id: 'postage', label: 'Postage', description: 'All-around stamp perforations' },
  { id: 'minimal', label: 'Archival', description: 'Clean straight museum card' },
];

export interface TicketFontConfig {
  id: TicketFontId;
  label: string;
  sample: string;
  titleFontFamily?: string;
  metaFontFamily?: string;
  quoteFontFamily?: string;
  quoteItalic?: boolean;
  titleLetterSpacing: number;
  titleSizeScale: number;
  quoteSizeScale: number;
}

export const TICKET_FONTS: Record<TicketFontId, TicketFontConfig> = {
  classic: {
    id: 'classic',
    label: 'Classic',
    sample: 'Aa',
    titleFontFamily: undefined,
    metaFontFamily: undefined,
    quoteFontFamily: 'SpaceMono_400Regular',
    titleLetterSpacing: -0.35,
    titleSizeScale: 1,
    quoteSizeScale: 1,
  },
  editorial: {
    id: 'editorial',
    label: 'Editorial',
    sample: 'Aa',
    titleFontFamily: 'PlayfairDisplay_700Bold',
    metaFontFamily: undefined,
    quoteFontFamily: 'PlayfairDisplay_400Regular_Italic',
    quoteItalic: true,
    titleLetterSpacing: -0.2,
    titleSizeScale: 1.05,
    quoteSizeScale: 1.08,
  },
  typewriter: {
    id: 'typewriter',
    label: 'Typewriter',
    sample: 'Aa',
    titleFontFamily: 'SpaceMono_700Bold',
    metaFontFamily: 'SpaceMono_400Regular',
    quoteFontFamily: 'SpaceMono_400Regular',
    titleLetterSpacing: -0.6,
    titleSizeScale: 0.9,
    quoteSizeScale: 0.96,
  },
  handwritten: {
    id: 'handwritten',
    label: 'Journal',
    sample: 'Aa',
    titleFontFamily: 'Caveat_700Bold',
    metaFontFamily: undefined,
    quoteFontFamily: 'Caveat_500Medium',
    titleLetterSpacing: 0.1,
    titleSizeScale: 1.32,
    quoteSizeScale: 1.35,
  },
  modern: {
    id: 'modern',
    label: 'Modern',
    sample: 'Aa',
    titleFontFamily: 'SpaceGrotesk_700Bold',
    metaFontFamily: 'SpaceGrotesk_500Medium',
    quoteFontFamily: 'SpaceGrotesk_400Regular',
    titleLetterSpacing: -0.5,
    titleSizeScale: 1.02,
    quoteSizeScale: 1.02,
  },
};

export const TICKET_FONT_LIST: TicketFontConfig[] = Object.values(TICKET_FONTS);

export function getTicketFont(id: TicketFontId | string | undefined): TicketFontConfig {
  if (id && id in TICKET_FONTS) {
    return TICKET_FONTS[id as TicketFontId];
  }
  return TICKET_FONTS.classic;
}

export interface PhotoFrameOption {
  id: PhotoFrameId;
  label: string;
}

export const PHOTO_FRAME_LIST: PhotoFrameOption[] = [
  { id: 'sharp', label: 'Sharp' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'film', label: '35mm Film' },
  { id: 'mat', label: 'Gallery Mat' },
];

export interface PhotoTintConfig {
  id: PhotoTintId;
  label: string;
  swatch: string;
  overlayColor: string | null;
  secondaryOverlayColor?: string | null;
  hasVignette?: boolean;
}

export const PHOTO_TINTS: Record<PhotoTintId, PhotoTintConfig> = {
  original: {
    id: 'original',
    label: 'Original',
    swatch: '#9CA3AF',
    overlayColor: null,
  },
  warm_film: {
    id: 'warm_film',
    label: 'Warm Film',
    swatch: '#F59E0B',
    overlayColor: 'rgba(255, 178, 84, 0.14)',
    hasVignette: true,
  },
  cool_fade: {
    id: 'cool_fade',
    label: 'Cool Fade',
    swatch: '#38BDF8',
    overlayColor: 'rgba(72, 149, 214, 0.14)',
    secondaryOverlayColor: 'rgba(235, 245, 255, 0.06)',
  },
  golden_hour: {
    id: 'golden_hour',
    label: 'Golden',
    swatch: '#FB923C',
    overlayColor: 'rgba(251, 146, 60, 0.18)',
    secondaryOverlayColor: 'rgba(244, 114, 182, 0.06)',
    hasVignette: true,
  },
  soft_vignette: {
    id: 'soft_vignette',
    label: 'Vignette',
    swatch: '#3F3F46',
    overlayColor: 'rgba(18, 16, 24, 0.08)',
    hasVignette: true,
  },
};

export const PHOTO_TINT_LIST: PhotoTintConfig[] = Object.values(PHOTO_TINTS);

export function getPhotoTint(id: PhotoTintId | string | undefined): PhotoTintConfig {
  if (id && id in PHOTO_TINTS) {
    return PHOTO_TINTS[id as PhotoTintId];
  }
  return PHOTO_TINTS.original;
}

export interface FooterStyleOption {
  id: TicketFooterStyleId;
  label: string;
}

export const FOOTER_STYLE_LIST: FooterStyleOption[] = [
  { id: 'stamp', label: 'Stamp' },
  { id: 'barcode', label: 'Barcode' },
  { id: 'minimal', label: 'Minimal' },
];
