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
};

export function isSelectableStreakFlameTier(value: unknown): value is SelectableStreakFlameTier {
  return (
    value === 'normal' ||
    value === 'blue' ||
    value === 'green' ||
    value === 'purple' ||
    value === 'red' ||
    value === 'pink'
  );
}

export function isStreakFlameUnlocked(
  tier: SelectableStreakFlameTier,
  bestStreak: number,
): boolean {
  const item = SELECTABLE_STREAK_FLAMES.find((entry) => entry.tier === tier);
  if (!item) return false;
  return bestStreak >= item.requiredDays;
}

/**
 * Seleciona a chama correspondente ao estado/faixa da sequência diária
 * conforme `REGRAS_VIX_E_STREAK.txt`, respeitando escolha manual desbloqueada
 * quando o streak está aceso.
 */
export function resolveStreakFlame(
  summary: DailyStreakSummary,
  preferredTier?: SelectableStreakFlameTier | null,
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
    isStreakFlameUnlocked(preferredTier, effectiveRecord)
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
