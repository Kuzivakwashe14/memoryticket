import type { AppAccentId } from '@/types/ticket';

export interface AppAccentConfig {
  id: AppAccentId;
  label: string;
  swatch: string;
  dark: {
    accent: string;
    accentPressed: string;
    accentSoft: string;
    accentOnColor: string;
  };
  light: {
    accent: string;
    accentPressed: string;
    accentSoft: string;
    accentOnColor: string;
  };
}

export const APP_ACCENTS: Record<AppAccentId, AppAccentConfig> = {
  mono: {
    id: 'mono',
    label: 'Ink',
    swatch: '#18181B',
    dark: {
      accent: '#F5F4F0',
      accentPressed: '#DFDDD6',
      accentSoft: 'rgba(245, 244, 240, 0.12)',
      accentOnColor: '#0B0B0D',
    },
    light: {
      accent: '#121214',
      accentPressed: '#26262B',
      accentSoft: 'rgba(18, 18, 20, 0.08)',
      accentOnColor: '#F7F6F2',
    },
  },
  emerald: {
    id: 'emerald',
    label: 'Moss',
    swatch: '#3E7351',
    dark: {
      accent: '#63A375',
      accentPressed: '#4F8B60',
      accentSoft: 'rgba(99, 163, 117, 0.16)',
      accentOnColor: '#09150D',
    },
    light: {
      accent: '#2D5A3F',
      accentPressed: '#224530',
      accentSoft: 'rgba(45, 90, 63, 0.10)',
      accentOnColor: '#FFFFFF',
    },
  },
  amber: {
    id: 'amber',
    label: 'Ochre',
    swatch: '#B88433',
    dark: {
      accent: '#D8A24E',
      accentPressed: '#C18C3A',
      accentSoft: 'rgba(216, 162, 78, 0.16)',
      accentOnColor: '#161108',
    },
    light: {
      accent: '#8F5E1A',
      accentPressed: '#754B12',
      accentSoft: 'rgba(143, 94, 26, 0.11)',
      accentOnColor: '#FFFFFF',
    },
  },
  coral: {
    id: 'coral',
    label: 'Terracotta',
    swatch: '#C25F41',
    dark: {
      accent: '#DC7B5C',
      accentPressed: '#C66647',
      accentSoft: 'rgba(220, 123, 92, 0.16)',
      accentOnColor: '#190C08',
    },
    light: {
      accent: '#A8472A',
      accentPressed: '#8C3920',
      accentSoft: 'rgba(168, 71, 42, 0.11)',
      accentOnColor: '#FFFFFF',
    },
  },
  rose: {
    id: 'rose',
    label: 'Signal',
    swatch: '#C94141',
    dark: {
      accent: '#E05A5A',
      accentPressed: '#C94444',
      accentSoft: 'rgba(224, 90, 90, 0.16)',
      accentOnColor: '#190808',
    },
    light: {
      accent: '#B52D2D',
      accentPressed: '#962222',
      accentSoft: 'rgba(181, 45, 45, 0.10)',
      accentOnColor: '#FFFFFF',
    },
  },
  ocean: {
    id: 'ocean',
    label: 'Slate',
    swatch: '#557999',
    dark: {
      accent: '#7BA1C2',
      accentPressed: '#6389AA',
      accentSoft: 'rgba(123, 161, 194, 0.16)',
      accentOnColor: '#0A1219',
    },
    light: {
      accent: '#375978',
      accentPressed: '#2A4660',
      accentSoft: 'rgba(55, 89, 120, 0.10)',
      accentOnColor: '#FFFFFF',
    },
  },
  violet: {
    id: 'violet',
    label: 'Plum',
    swatch: '#7E64A8',
    dark: {
      accent: '#A88ECF',
      accentPressed: '#9276BA',
      accentSoft: 'rgba(168, 142, 207, 0.16)',
      accentOnColor: '#120D19',
    },
    light: {
      accent: '#62488A',
      accentPressed: '#4F3970',
      accentSoft: 'rgba(98, 72, 138, 0.10)',
      accentOnColor: '#FFFFFF',
    },
  },
};

export const APP_ACCENT_LIST: AppAccentConfig[] = [
  APP_ACCENTS.mono,
  APP_ACCENTS.emerald,
  APP_ACCENTS.amber,
  APP_ACCENTS.coral,
  APP_ACCENTS.rose,
  APP_ACCENTS.ocean,
  APP_ACCENTS.violet,
];

export function getAccentConfig(id: AppAccentId | string | undefined): AppAccentConfig {
  if (id && id in APP_ACCENTS) {
    return APP_ACCENTS[id as AppAccentId];
  }
  return APP_ACCENTS.mono;
}
