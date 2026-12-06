export type PaperThemeId =
  | 'classic_white'
  | 'warm_cream'
  | 'vintage_kraft'
  | 'soft_sage'
  | 'blush_ticket'
  | 'sky_ticket'
  | 'buttercream'
  | 'terracotta'
  | 'ink_navy'
  | 'midnight';

export type TicketStyleId =
  | 'scalloped'
  | 'cinema'
  | 'boarding'
  | 'postage'
  | 'minimal';

export type TicketFontId =
  | 'classic'
  | 'editorial'
  | 'typewriter'
  | 'handwritten'
  | 'modern';

export type PhotoFrameId = 'sharp' | 'rounded' | 'film' | 'mat';

export type PhotoTintId =
  | 'original'
  | 'warm_film'
  | 'cool_fade'
  | 'golden_hour'
  | 'soft_vignette';

export type TicketFooterStyleId = 'stamp' | 'barcode' | 'minimal';

export type TicketCategoryId =
  | 'everyday'
  | 'travel'
  | 'food'
  | 'concert'
  | 'film'
  | 'nature'
  | 'milestone';

export type AppThemePreference = 'dark' | 'amoled' | 'light' | 'system';

export type AppAccentId =
  | 'violet'
  | 'rose'
  | 'amber'
  | 'emerald'
  | 'ocean'
  | 'coral'
  | 'mono';

export interface Ticket {
  id: string;
  title: string;
  locationName: string | null;
  latitude: number | null;
  longitude: number | null;
  /** ISO calendar date: YYYY-MM-DD */
  memoryDate: string;
  quote: string | null;
  /** Relative filename inside persistent tickets photo directory */
  photoFilename: string;
  paperTheme: PaperThemeId;
  category: TicketCategoryId;
  ticketStyle: TicketStyleId;
  fontStyle: TicketFontId;
  photoFrame: PhotoFrameId;
  photoTint: PhotoTintId;
  footerStyle: TicketFooterStyleId;
  /** Optional 1-5 star rating */
  rating: number | null;
  /** Optional short stub label (e.g. "ADMIT ONE", "19:30", "SEAT 4B") */
  subtitle: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TicketInput {
  title: string;
  locationName?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  memoryDate: string;
  quote?: string | null;
  /** Source file URI to copy/persist into app photo storage */
  photoUri: string;
  paperTheme?: PaperThemeId;
  category?: TicketCategoryId;
  ticketStyle?: TicketStyleId;
  fontStyle?: TicketFontId;
  photoFrame?: PhotoFrameId;
  photoTint?: PhotoTintId;
  footerStyle?: TicketFooterStyleId;
  rating?: number | null;
  subtitle?: string | null;
}

export interface TicketUpdateInput {
  title?: string;
  locationName?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  memoryDate?: string;
  quote?: string | null;
  /** Optional new photo URI; if provided, replaces persisted photo */
  photoUri?: string;
  paperTheme?: PaperThemeId;
  category?: TicketCategoryId;
  ticketStyle?: TicketStyleId;
  fontStyle?: TicketFontId;
  photoFrame?: PhotoFrameId;
  photoTint?: PhotoTintId;
  footerStyle?: TicketFooterStyleId;
  rating?: number | null;
  subtitle?: string | null;
}

export interface TicketFilter {
  query?: string;
  year?: string | null;
  category?: TicketCategoryId | null;
  withQuoteOnly?: boolean;
  ratedOnly?: boolean;
  sort?: 'newest' | 'oldest';
}

export interface ExifExtractionResult {
  memoryDate: string | null;
  latitude: number | null;
  longitude: number | null;
  locationName: string | null;
}

export interface BackupManifest {
  version: 1;
  exportedAt: string;
  appVersion: string;
  tickets: Ticket[];
}

export interface BackupRestoreSummary {
  importedCount: number;
  skippedDuplicates: number;
  missingPhotos: number;
}

export interface AppSettings {
  themePreference: AppThemePreference;
  accentColor: AppAccentId;
  defaultPaperTheme: PaperThemeId;
  defaultCategory: TicketCategoryId;
  defaultTicketStyle: TicketStyleId;
  defaultFontStyle: TicketFontId;
  hasSeenIntro: boolean;
}

export interface StorageStats {
  ticketCount: number;
  placesCount: number;
  photoBytes: number;
}
