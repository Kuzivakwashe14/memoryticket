import type { PaperThemeId } from '@/types/ticket';

export interface PaperThemeConfig {
  id: PaperThemeId;
  label: string;
  background: string;
  surfaceTint: string;
  ink: string;
  inkMuted: string;
  perforation: string;
  quoteIcon: string;
  stampTint: string;
  photoFrameBorder: string;
  isDarkPaper?: boolean;
}

export const PAPER_THEMES: Record<PaperThemeId, PaperThemeConfig> = {
  classic_white: {
    id: 'classic_white',
    label: 'Classic',
    background: '#FAF9F6',
    surfaceTint: '#F2F0EB',
    ink: '#151518',
    inkMuted: '#575760',
    perforation: '#C9C6BE',
    quoteIcon: '#8A8890',
    stampTint: '#6B6874',
    photoFrameBorder: '#E9E6DF',
  },
  warm_cream: {
    id: 'warm_cream',
    label: 'Cream',
    background: '#F6EFE2',
    surfaceTint: '#EDE3D0',
    ink: '#241D15',
    inkMuted: '#6D6052',
    perforation: '#CBBFA9',
    quoteIcon: '#8E7F6B',
    stampTint: '#7C6850',
    photoFrameBorder: '#E5D9C3',
  },
  vintage_kraft: {
    id: 'vintage_kraft',
    label: 'Kraft',
    background: '#E8D8BE',
    surfaceTint: '#DFCBA9',
    ink: '#2A1F14',
    inkMuted: '#634E3A',
    perforation: '#B8A07E',
    quoteIcon: '#7E654A',
    stampTint: '#6E5236',
    photoFrameBorder: '#D5BE9A',
  },
  soft_sage: {
    id: 'soft_sage',
    label: 'Sage',
    background: '#E8F0E8',
    surfaceTint: '#DCE8DD',
    ink: '#19261D',
    inkMuted: '#4E6354',
    perforation: '#B3C6B6',
    quoteIcon: '#6E8574',
    stampTint: '#486A52',
    photoFrameBorder: '#D1E0D3',
  },
  blush_ticket: {
    id: 'blush_ticket',
    label: 'Blush',
    background: '#F6E8EC',
    surfaceTint: '#EEDCE2',
    ink: '#2A1820',
    inkMuted: '#735361',
    perforation: '#D2B5C0',
    quoteIcon: '#936F7F',
    stampTint: '#844F67',
    photoFrameBorder: '#E6CFD7',
  },
  sky_ticket: {
    id: 'sky_ticket',
    label: 'Sky',
    background: '#E6EFF6',
    surfaceTint: '#D8E6F1',
    ink: '#152230',
    inkMuted: '#4D6478',
    perforation: '#B0C5D6',
    quoteIcon: '#6A8399',
    stampTint: '#3A6285',
    photoFrameBorder: '#CADBE9',
  },
  buttercream: {
    id: 'buttercream',
    label: 'Butter',
    background: '#FBF4DC',
    surfaceTint: '#F4E9C4',
    ink: '#292212',
    inkMuted: '#746744',
    perforation: '#D5C799',
    quoteIcon: '#9A8B5E',
    stampTint: '#866F2F',
    photoFrameBorder: '#EBDFB5',
  },
  terracotta: {
    id: 'terracotta',
    label: 'Clay',
    background: '#EFE0D6',
    surfaceTint: '#E6D1C3',
    ink: '#2E1B14',
    inkMuted: '#785547',
    perforation: '#C9AA98',
    quoteIcon: '#997260',
    stampTint: '#8F4E37',
    photoFrameBorder: '#DFC6B6',
  },
  ink_navy: {
    id: 'ink_navy',
    label: 'Navy',
    background: '#162032',
    surfaceTint: '#202D45',
    ink: '#F4EFE4',
    inkMuted: '#9FB0CA',
    perforation: '#3A4B6B',
    quoteIcon: '#D4B475',
    stampTint: '#E2C384',
    photoFrameBorder: '#2A3A57',
    isDarkPaper: true,
  },
  midnight: {
    id: 'midnight',
    label: 'Midnight',
    background: '#1C1D24',
    surfaceTint: '#262833',
    ink: '#F4F4F8',
    inkMuted: '#A1A4B8',
    perforation: '#3E4152',
    quoteIcon: '#7C8099',
    stampTint: '#C4B5FD',
    photoFrameBorder: '#2D303E',
    isDarkPaper: true,
  },
};

export const PAPER_THEME_LIST: PaperThemeConfig[] = Object.values(PAPER_THEMES);

export function getPaperTheme(id: PaperThemeId | string | undefined): PaperThemeConfig {
  if (id && id in PAPER_THEMES) {
    return PAPER_THEMES[id as PaperThemeId];
  }
  return PAPER_THEMES.classic_white;
}
