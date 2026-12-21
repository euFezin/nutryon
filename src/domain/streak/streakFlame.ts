import { shiftISODate } from '@/domain/tracker/dateUtils';
import type { DailyStreakSummary } from '@/domain/types';

export type StreakFlameTier =
  | 'extinguished'
  | 'normal'
  | 'blue'
  | 'green'
  | 'purple'
  | 'red'
  | 'pink';

export interface StreakFlameDescriptor {
  tier: StreakFlameTier;
  imagePath: string;
  label: string;
}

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

/**
 * Seleciona a chama correspondente ao estado/faixa da sequência diária
 * conforme `REGRAS_VIX_E_STREAK.txt`.
 */
export function resolveStreakFlame(summary: DailyStreakSummary): StreakFlameDescriptor {
  const yesterday = shiftISODate(summary.evaluatedDate, -1);
  const missedYesterday =
    !summary.isTodayCompleted &&
    (summary.lastCompletedDate === null || summary.lastCompletedDate < yesterday);

  if (summary.currentStreak <= 0 || missedYesterday) {
    return STREAK_FLAMES.extinguished;
  }

  const days = summary.currentStreak;
  if (days >= 100) return STREAK_FLAMES.pink;
  if (days >= 60) return STREAK_FLAMES.red;
  if (days >= 30) return STREAK_FLAMES.purple;
  if (days >= 14) return STREAK_FLAMES.green;
  if (days >= 7) return STREAK_FLAMES.blue;
  return STREAK_FLAMES.normal;
}
