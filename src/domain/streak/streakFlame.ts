import { shiftISODate } from '@/domain/tracker/dateUtils';
import type { DailyStreakSummary, SelectableStreakFlameTier } from '@/domain/types';

export type { SelectableStreakFlameTier };

export type StreakFlameTier = 'extinguished' | SelectableStreakFlameTier;

export interface StreakFlameDescriptor {
  tier: StreakFlameTier;
  imagePath: string;
  label: string;
}

export interface SelectableStreakFlameDescriptor {
  tier: SelectableStreakFlameTier;
  name: string;
  requiredDays: number;
  requirementLabel: string;
  accentColor: string;
  imagePath: string;
}

export const SELECTABLE_STREAK_FLAMES: readonly SelectableStreakFlameDescriptor[] = [
  {
    tier: 'normal',
    name: 'Laranja',
    requiredDays: 1,
    requirementLabel: '1 dia de sequência',
    accentColor: '#fb923c',
    imagePath: '/assets/streaks/Fogo_Normal.png',
  },
  {
    tier: 'blue',
    name: 'Azul',
    requiredDays: 7,
    requirementLabel: 'Alcance 7 dias seguidos',
    accentColor: '#38bdf8',
    imagePath: '/assets/streaks/Fogo_Azul.png',
  },
  {
    tier: 'green',
    name: 'Verde',
    requiredDays: 14,
    requirementLabel: 'Alcance 14 dias seguidos',
    accentColor: '#34d399',
    imagePath: '/assets/streaks/Fogo_Verde.png',
  },
  {
    tier: 'purple',
    name: 'Roxa',
    requiredDays: 30,
    requirementLabel: 'Alcance 30 dias seguidos',
    accentColor: '#a78bfa',
    imagePath: '/assets/streaks/Fogo_Roxo.png',
  },
  {
    tier: 'red',
    name: 'Vermelha',
    requiredDays: 60,
    requirementLabel: 'Alcance 60 dias seguidos',
    accentColor: '#f87171',
    imagePath: '/assets/streaks/Fogo_Vermelho.png',
  },
  {
    tier: 'pink',
    name: 'Rosa',
    requiredDays: 100,
    requirementLabel: 'Alcance 100 dias seguidos',
    accentColor: '#f472b6',
    imagePath: '/assets/streaks/Fogo_Rosa.png',
  },
] as const;

export interface StoreStreakFlameDescriptor {
  tier: 'flame_cosmic' | 'flame_obsidian' | 'flame_silver' | 'flame_egg';
  name: string;
  rarityLabel: string;
  accentColor: string;
  imagePath: string;
}

export const STORE_STREAK_FLAMES: readonly StoreStreakFlameDescriptor[] = [
  {
    tier: 'flame_cosmic',
    name: 'Flame Cosmic',
    rarityLabel: 'Lendária',
    accentColor: '#c084fc',
    imagePath: '/assets/loja/flame-cosmic.png',
  },
  {
    tier: 'flame_obsidian',
    name: 'Flame Obsidian',
    rarityLabel: 'Épica',
    accentColor: '#818cf8',
    imagePath: '/assets/loja/flame-obsidian.png',
  },
  {
    tier: 'flame_silver',
    name: 'Flame Silver',
    rarityLabel: 'Rara',
    accentColor: '#cbd5e1',
    imagePath: '/assets/loja/flame-silver.png',
  },
  {
    tier: 'flame_egg',
    name: 'Flame EGG',
    rarityLabel: 'Comum',
    accentColor: '#fbbf24',
    imagePath: '/assets/loja/flame-egg.png',
  },
] as const;

const STREAK_FLAMES: Record<StreakFlameTier, StreakFlameDescriptor> = {
  extinguished: {
    tier: 'extinguished',
    imagePath: '/assets/streaks/Fogo_Apagado.png',
    label: 'Chama apagada',
  },
  normal: {
    tier: 'normal',
    imagePath: '/assets/streaks/Fogo_Normal.png',
    label: 'Chama laranja (1–6 dias)',
  },
  blue: {
    tier: 'blue',
    imagePath: '/assets/streaks/Fogo_Azul.png',
    label: 'Chama azul (7–13 dias)',
  },
  green: {
    tier: 'green',
    imagePath: '/assets/streaks/Fogo_Verde.png',
    label: 'Chama verde (14–29 dias)',
  },
  purple: {
    tier: 'purple',
    imagePath: '/assets/streaks/Fogo_Roxo.png',
    label: 'Chama roxa (30–59 dias)',
  },
  red: {
    tier: 'red',
    imagePath: '/assets/streaks/Fogo_Vermelho.png',
    label: 'Chama vermelha (60–99 dias)',
  },
  pink: {
    tier: 'pink',
    imagePath: '/assets/streaks/Fogo_Rosa.png',
    label: 'Chama rosa (100+ dias)',
  },
  flame_cosmic: {
    tier: 'flame_cosmic',
    imagePath: '/assets/loja/flame-cosmic.png',
    label: 'Flame Cosmic (Lendária)',
  },
  flame_obsidian: {
    tier: 'flame_obsidian',
    imagePath: '/assets/loja/flame-obsidian.png',
    label: 'Flame Obsidian (Épica)',
  },
  flame_silver: {
    tier: 'flame_silver',
    imagePath: '/assets/loja/flame-silver.png',
    label: 'Flame Silver (Rara)',
  },
  flame_egg: {
    tier: 'flame_egg',
    imagePath: '/assets/loja/flame-egg.png',
    label: 'Flame EGG (Comum)',
  },
};

export function isSelectableStreakFlameTier(value: unknown): value is SelectableStreakFlameTier {
  return (
    value === 'normal' ||
    value === 'blue' ||
    value === 'green' ||
    value === 'purple' ||
    value === 'red' ||
    value === 'pink' ||
    value === 'flame_egg' ||
    value === 'flame_silver' ||
    value === 'flame_obsidian' ||
    value === 'flame_cosmic'
  );
}

export function isStreakFlameUnlocked(
  tier: SelectableStreakFlameTier,
  bestStreak: number,
  purchasedShopItems: readonly string[] = [],
): boolean {
  const storeMatch = STORE_STREAK_FLAMES.find((entry) => entry.tier === tier);
  if (storeMatch) {
    return purchasedShopItems.includes(storeMatch.tier);
  }
  const item = SELECTABLE_STREAK_FLAMES.find((entry) => entry.tier === tier);
  if (!item) return false;
  return bestStreak >= item.requiredDays;
}

/**
 * Seleciona a chama correspondente ao estado/faixa da sequência diária
 * conforme `REGRAS_VIX_E_STREAK.txt` e catálogo da Lojinha, respeitando escolha manual desbloqueada
 * quando o streak está aceso.
 */
export function resolveStreakFlame(
  summary: DailyStreakSummary,
  preferredTier?: SelectableStreakFlameTier | null,
  purchasedShopItems: readonly string[] = [],
): StreakFlameDescriptor {
  const yesterday = shiftISODate(summary.evaluatedDate, -1);
  const missedYesterday =
    !summary.isTodayCompleted &&
    (summary.lastCompletedDate === null || summary.lastCompletedDate < yesterday);

  if (summary.currentStreak <= 0 || missedYesterday) {
    return STREAK_FLAMES.extinguished;
  }

  const effectiveRecord = Math.max(summary.bestStreak, summary.currentStreak);
  if (
    preferredTier &&
    isSelectableStreakFlameTier(preferredTier) &&
    isStreakFlameUnlocked(preferredTier, effectiveRecord, purchasedShopItems)
  ) {
    return STREAK_FLAMES[preferredTier];
  }

  const days = summary.currentStreak;
  if (days >= 100) return STREAK_FLAMES.pink;
  if (days >= 60) return STREAK_FLAMES.red;
  if (days >= 30) return STREAK_FLAMES.purple;
  if (days >= 14) return STREAK_FLAMES.green;
  if (days >= 7) return STREAK_FLAMES.blue;
  return STREAK_FLAMES.normal;
}
