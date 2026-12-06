import type { TicketCategoryId } from '@/types/ticket';

export interface TicketCategoryConfig {
  id: TicketCategoryId;
  label: string;
  /** Ionicons glyph name */
  icon:
    | 'sparkles-outline'
    | 'airplane-outline'
    | 'restaurant-outline'
    | 'musical-notes-outline'
    | 'film-outline'
    | 'leaf-outline'
    | 'trophy-outline';
  badgeCode: string;
  accent: string;
}

export const TICKET_CATEGORIES: Record<TicketCategoryId, TicketCategoryConfig> = {
  everyday: {
    id: 'everyday',
    label: 'Everyday',
    icon: 'sparkles-outline',
    badgeCode: 'MEM',
    accent: '#8B5CF6',
  },
  travel: {
    id: 'travel',
    label: 'Travel',
    icon: 'airplane-outline',
    badgeCode: 'TRV',
    accent: '#38BDF8',
  },
  food: {
    id: 'food',
    label: 'Food',
    icon: 'restaurant-outline',
    badgeCode: 'EAT',
    accent: '#FB923C',
  },
  concert: {
    id: 'concert',
    label: 'Music',
    icon: 'musical-notes-outline',
    badgeCode: 'GIG',
    accent: '#EC4899',
  },
  film: {
    id: 'film',
    label: 'Film',
    icon: 'film-outline',
    badgeCode: 'FLM',
    accent: '#F59E0B',
  },
  nature: {
    id: 'nature',
    label: 'Nature',
    icon: 'leaf-outline',
    badgeCode: 'OUT',
    accent: '#34D399',
  },
  milestone: {
    id: 'milestone',
    label: 'Milestone',
    icon: 'trophy-outline',
    badgeCode: 'DAY',
    accent: '#A78BFA',
  },
};

export const TICKET_CATEGORY_LIST: TicketCategoryConfig[] = Object.values(TICKET_CATEGORIES);

export function getCategoryConfig(id: TicketCategoryId | string | undefined): TicketCategoryConfig {
  if (id && id in TICKET_CATEGORIES) {
    return TICKET_CATEGORIES[id as TicketCategoryId];
  }
  return TICKET_CATEGORIES.everyday;
}
