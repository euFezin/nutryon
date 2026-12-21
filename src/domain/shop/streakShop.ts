import { DEFAULT_HABIT_GOALS } from '@/domain/habits/habitMetricsCalculator';
import {
  MAX_REINFORCED_SHIELDS,
  MAX_STREAK_SHIELDS,
  type DailyHabitRecord,
  type DailyMealLog,
  type ExerciseEntry,
  type HabitReferenceGoals,
  type SelectableStreakFlameTier,
} from '@/domain/types';

export const NUTRYCOIN_IMAGE_PATH = '/assets/loja/nutry-coin.png';
export const MEAL_SLOT_REWARD_COINS = 10;
export const DAILY_GOAL_REWARD_COINS = 5;

export const STANDARD_SHIELD_COST_COINS = 150;
export const REINFORCED_SHIELD_COST_COINS = 380;

export type ShopCategoryTab = 'all' | 'shields' | 'flames' | 'vix';
export type ShopItemKind = 'shield_standard' | 'shield_reinforced' | 'flame' | 'vix';

export interface ShopTabDefinition {
  id: ShopCategoryTab;
  label: string;
}

export interface ShopCatalogItem {
  id: string;
  category: Exclude<ShopCategoryTab, 'all'>;
  kind: ShopItemKind;
  title: string;
  description: string;
  tag: string;
  costCoins: number;
  imagePath: string;
  glowColor: string;
  stockLimit?: number;
  flameTier?: SelectableStreakFlameTier;
  vixAvatarId?: string;
}

export const SHOP_TABS: readonly ShopTabDefinition[] = [
  { id: 'all', label: 'Tudo' },
  { id: 'shields', label: 'Escudos' },
  { id: 'flames', label: 'Chamas' },
  { id: 'vix', label: 'VIX' },
];

export const SHOP_CATALOG: readonly ShopCatalogItem[] = [
  // Escudos
  {
    id: 'escudo_padrao',
    category: 'shields',
    kind: 'shield_standard',
    title: 'Escudo Padrão',
    description: 'Protege automaticamente 1 dia sem registro para não perder o streak.',
    tag: 'Protege 1 dia',
    costCoins: STANDARD_SHIELD_COST_COINS,
    imagePath: '/assets/loja/escudo-padrao.png',
    glowColor: 'rgba(56, 189, 248, 0.28)',
    stockLimit: MAX_STREAK_SHIELDS,
  },
  {
    id: 'escudo_reforcado',
    category: 'shields',
    kind: 'shield_reinforced',
    title: 'Escudo Reforçado',
    description: 'Protege automaticamente até 3 dias seguidos sem registro.',
    tag: 'Protege até 3 dias',
    costCoins: REINFORCED_SHIELD_COST_COINS,
    imagePath: '/assets/loja/escudo-reforcado.png',
    glowColor: 'rgba(168, 85, 247, 0.30)',
    stockLimit: MAX_REINFORCED_SHIELDS,
  },

  // Chamas (ordem de raridade decrescente)
  {
    id: 'flame_cosmic',
    category: 'flames',
    kind: 'flame',
    title: 'Flame Cosmic',
    description: 'Chama cósmica exclusiva exibida no seu indicador de streak.',
    tag: 'Lendária',
    costCoins: 950,
    imagePath: '/assets/loja/flame-cosmic.png',
    glowColor: 'rgba(192, 132, 252, 0.34)',
    flameTier: 'flame_cosmic',
  },
  {
    id: 'flame_obsidian',
    category: 'flames',
    kind: 'flame',
    title: 'Flame Obsidian',
    description: 'Chama escura de obsidiana para destacar sequências avançadas.',
    tag: 'Épica',
    costCoins: 700,
    imagePath: '/assets/loja/flame-obsidian.png',
    glowColor: 'rgba(129, 140, 248, 0.32)',
    flameTier: 'flame_obsidian',
  },
  {
    id: 'flame_silver',
    category: 'flames',
    kind: 'flame',
    title: 'Flame Silver',
    description: 'Chama prateada metálica para equipar no seu indicador de streak.',
    tag: 'Rara',
    costCoins: 450,
    imagePath: '/assets/loja/flame-silver.png',
    glowColor: 'rgba(203, 213, 225, 0.28)',
    flameTier: 'flame_silver',
  },
  {
    id: 'flame_egg',
    category: 'flames',
    kind: 'flame',
    title: 'Flame EGG',
    description: 'Chama estilizada divertida para acompanhar sua sequência diária.',
    tag: 'Comum',
    costCoins: 250,
    imagePath: '/assets/loja/flame-egg.png',
    glowColor: 'rgba(251, 191, 36, 0.28)',
    flameTier: 'flame_egg',
  },

  // Skins VIX
  {
    id: 'vix_sombrio',
    category: 'vix',
    kind: 'vix',
    title: 'VIX Sombrio',
    description: 'Desbloqueia a skin sombria para equipar no Meu VIX e no cabeçalho.',
    tag: 'Skin VIX',
    costCoins: 600,
    imagePath: '/assets/loja/vix-sombrio.png',
    glowColor: 'rgba(139, 92, 246, 0.32)',
    vixAvatarId: 'vix_sombrio',
  },
  {
    id: 'vix_natalino',
    category: 'vix',
    kind: 'vix',
    title: 'VIX Natalino',
    description: 'Skin especial temática para equipar no Meu VIX e no cabeçalho.',
    tag: 'Sazonal',
    costCoins: 500,
    imagePath: '/assets/loja/vix-natalino.png',
    glowColor: 'rgba(248, 113, 113, 0.32)',
    vixAvatarId: 'vix_natalino',
  },
];

export interface CalculateNutryCoinsInput {
  mealLogs: readonly DailyMealLog[];
  dailyHabits: readonly DailyHabitRecord[];
  exerciseEntries: readonly ExerciseEntry[];
  waterGoalMl?: number | null;
  habitGoals?: HabitReferenceGoals | null;
}

export interface NutryCoinsBreakdown {
  mealSlotsCompleted: number;
  waterGoalDays: number;
  sleepGoalDays: number;
  stepsGoalDays: number;
  exerciseActiveDays: number;
  totalCoins: number;
}

const DEFAULT_FALLBACK_WATER_ML = 2000;

/**
 * Calcula NutryCoins acumuladas deterministicamente conforme `regras-loja.txt`:
 * - +10 NutryCoins por categoria/slot de refeição concluída no dia (com >= 1 alimento);
 * - +5 NutryCoins por meta diária concluída (Sono, Água, Passos e Exercícios).
 */
export function calculateEarnedNutryCoins(input: CalculateNutryCoinsInput): NutryCoinsBreakdown {
  const effectiveWaterGoal =
    input.waterGoalMl && input.waterGoalMl > 0 ? input.waterGoalMl : DEFAULT_FALLBACK_WATER_ML;
  const effectiveSleepGoal =
    input.habitGoals?.sleepTargetHours && input.habitGoals.sleepTargetHours > 0
      ? input.habitGoals.sleepTargetHours
      : DEFAULT_HABIT_GOALS.sleepHours;
  const effectiveStepsGoal =
    input.habitGoals?.stepsTarget && input.habitGoals.stepsTarget > 0
      ? input.habitGoals.stepsTarget
      : DEFAULT_HABIT_GOALS.steps;

  let mealSlotsCompleted = 0;
  for (const log of input.mealLogs) {
    if (!Array.isArray(log.meals)) continue;
    for (const meal of log.meals) {
      if (Array.isArray(meal.items) && meal.items.length > 0) {
        mealSlotsCompleted += 1;
      }
    }
  }

  let waterGoalDays = 0;
  let sleepGoalDays = 0;
  let stepsGoalDays = 0;

  for (const habit of input.dailyHabits) {
    if (Number.isFinite(habit.waterMl) && habit.waterMl >= effectiveWaterGoal) {
      waterGoalDays += 1;
    }
    if (
      habit.sleepHours !== null &&
      Number.isFinite(habit.sleepHours) &&
      habit.sleepHours >= effectiveSleepGoal
    ) {
      sleepGoalDays += 1;
    }
    if (Number.isFinite(habit.steps) && habit.steps >= effectiveStepsGoal) {
      stepsGoalDays += 1;
    }
  }

  const exerciseDates = new Set<string>();
  for (const entry of input.exerciseEntries) {
    if (entry.date) {
      exerciseDates.add(entry.date);
    }
  }
  const exerciseActiveDays = exerciseDates.size;

  const totalGoalCompletions = waterGoalDays + sleepGoalDays + stepsGoalDays + exerciseActiveDays;
  const totalCoins =
    mealSlotsCompleted * MEAL_SLOT_REWARD_COINS +
    totalGoalCompletions * DAILY_GOAL_REWARD_COINS;

  return {
    mealSlotsCompleted,
    waterGoalDays,
    sleepGoalDays,
    stepsGoalDays,
    exerciseActiveDays,
    totalCoins,
  };
}

export function getAvailableCoins(earnedCoins: number, spentCoins: number): number {
  return Math.max(0, Math.floor(earnedCoins) - Math.max(0, Math.floor(spentCoins)));
}
