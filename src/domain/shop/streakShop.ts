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

export type ShopCategoryTab = 'all' | 'shields' | 'flames' | 'vix' | 'frames';
export type ShopItemKind = 'shield_standard' | 'shield_reinforced' | 'flame' | 'vix' | 'frame';

export interface ShopTabDefinition {
  id: ShopCategoryTab;
  label: string;
}

export interface FlamePassiveBonus {
  rarityLabel: 'Comum' | 'Rara' | 'Épica' | 'Lendária';
  mealMultiplier: number;
  goalMultiplier: number;
  summaryLabel: string;
}

export type StoreFlameTier = 'flame_cosmic' | 'flame_obsidian' | 'flame_silver' | 'flame_egg';

export const FLAME_PASSIVE_BONUSES: Readonly<Record<StoreFlameTier, FlamePassiveBonus>> = {
  flame_egg: {
    rarityLabel: 'Comum',
    mealMultiplier: 1,
    goalMultiplier: 1,
    summaryLabel: 'Sem multiplicador passivo',
  },
  flame_silver: {
    rarityLabel: 'Rara',
    mealMultiplier: 1,
    goalMultiplier: 1.5,
    summaryLabel: '1,5x NutryCoins em metas',
  },
  flame_obsidian: {
    rarityLabel: 'Épica',
    mealMultiplier: 1,
    goalMultiplier: 2,
    summaryLabel: '2x NutryCoins em metas',
  },
  flame_cosmic: {
    rarityLabel: 'Lendária',
    mealMultiplier: 2,
    goalMultiplier: 1,
    summaryLabel: '2x NutryCoins em refeições',
  },
};

export function getFlamePassiveBonus(
  tier?: SelectableStreakFlameTier | null,
): FlamePassiveBonus | null {
  if (!tier) return null;
  if (tier in FLAME_PASSIVE_BONUSES) {
    return FLAME_PASSIVE_BONUSES[tier as StoreFlameTier];
  }
  return null;
}

export function getEffectiveEquippedShopFlameTier(
  selectedTier: SelectableStreakFlameTier | null | undefined,
  purchasedShopItems: readonly string[],
): StoreFlameTier | null {
  if (!selectedTier || !(selectedTier in FLAME_PASSIVE_BONUSES)) {
    return null;
  }
  return purchasedShopItems.includes(selectedTier) ? (selectedTier as StoreFlameTier) : null;
}

export interface ShopCatalogItem {
  id: string;
  category: Exclude<ShopCategoryTab, 'all'>;
  kind: ShopItemKind;
  title: string;
  description: string;
  tag: string;
  passiveBonusLabel?: string;
  costCoins: number;
  imagePath: string;
  glowColor: string;
  stockLimit?: number;
  flameTier?: SelectableStreakFlameTier;
  vixAvatarId?: string;
  frameId?: string;
}

export const SHOP_TABS: readonly ShopTabDefinition[] = [
  { id: 'all', label: 'Tudo' },
  { id: 'shields', label: 'Escudos' },
  { id: 'flames', label: 'Chamas' },
  { id: 'vix', label: 'VIX' },
  { id: 'frames', label: 'Bordas' },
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
    title: 'Chama Cósmica',
    description:
      'Chama cósmica exclusiva exibida no seu indicador de streak. Bônus passivo: 2x NutryCoins em refeições.',
    tag: 'Lendária',
    passiveBonusLabel: '2x NutryCoins em refeições',
    costCoins: 950,
    imagePath: '/assets/loja/flame-cosmic.png',
    glowColor: 'rgba(192, 132, 252, 0.34)',
    flameTier: 'flame_cosmic',
  },
  {
    id: 'flame_obsidian',
    category: 'flames',
    kind: 'flame',
    title: 'Chama Obsidiana',
    description:
      'Chama escura de obsidiana para destacar sequências avançadas. Bônus passivo: 2x NutryCoins em metas.',
    tag: 'Épica',
    passiveBonusLabel: '2x NutryCoins em metas',
    costCoins: 700,
    imagePath: '/assets/loja/flame-obsidian.png',
    glowColor: 'rgba(129, 140, 248, 0.32)',
    flameTier: 'flame_obsidian',
  },
  {
    id: 'flame_silver',
    category: 'flames',
    kind: 'flame',
    title: 'Chama Prateada',
    description:
      'Chama prateada metálica para equipar no seu indicador de streak. Bônus passivo: 1,5x NutryCoins em metas.',
    tag: 'Rara',
    passiveBonusLabel: '1,5x NutryCoins em metas',
    costCoins: 450,
    imagePath: '/assets/loja/flame-silver.png',
    glowColor: 'rgba(203, 213, 225, 0.28)',
    flameTier: 'flame_silver',
  },
  {
    id: 'flame_egg',
    category: 'flames',
    kind: 'flame',
    title: 'Chama Ovo',
    description:
      'Chama estilizada divertida para acompanhar sua sequência diária. Sem multiplicador passivo.',
    tag: 'Comum',
    passiveBonusLabel: 'Sem multiplicador passivo',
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

  // Bordas do Avatar VIX
  {
    id: 'frame_cosmic_crown',
    category: 'frames',
    kind: 'frame',
    title: 'Coroa Cósmica',
    description:
      'Borda cósmica violeta-dourada com coroa estelar ao redor do seu VIX no Perfil e para seus Amigos.',
    tag: 'Lendária',
    costCoins: 850,
    imagePath: '',
    glowColor: 'rgba(192, 132, 252, 0.38)',
    frameId: 'frame_cosmic_crown',
  },
  {
    id: 'frame_midnight_neon',
    category: 'frames',
    kind: 'frame',
    title: 'Neon Midnight',
    description:
      'Borda elétrica ciano-índigo que destaca seu avatar VIX no Perfil e na lista de Amigos.',
    tag: 'Épica',
    costCoins: 550,
    imagePath: '',
    glowColor: 'rgba(56, 189, 248, 0.36)',
    frameId: 'frame_midnight_neon',
  },
  {
    id: 'frame_solar_ember',
    category: 'frames',
    kind: 'frame',
    title: 'Chama Solar',
    description:
      'Moldura laranja-âmbar luminosa para personalizar seu VIX no Perfil e em Amigos.',
    tag: 'Rara',
    costCoins: 350,
    imagePath: '',
    glowColor: 'rgba(249, 115, 22, 0.34)',
    frameId: 'frame_solar_ember',
  },
];

export interface CalculateNutryCoinsInput {
  mealLogs: readonly DailyMealLog[];
  dailyHabits: readonly DailyHabitRecord[];
  exerciseEntries: readonly ExerciseEntry[];
  waterGoalMl?: number | null;
  habitGoals?: HabitReferenceGoals | null;
  equippedFlameTier?: SelectableStreakFlameTier | null;
  /** Bônus determinístico acumulado pelos graus de medalhas conquistados (v1.36.0). */
  medalBonusCoins?: number;
  /** Total de jejuns intermitentes cumpridos (+10 NutryCoins cada, v1.37.0). */
  completedFastsCount?: number;
}

export const FASTING_COMPLETED_REWARD_COINS = 10;

export interface NutryCoinsBreakdown {
  mealSlotsCompleted: number;
  waterGoalDays: number;
  sleepGoalDays: number;
  stepsGoalDays: number;
  exerciseActiveDays: number;
  completedFastsCount: number;
  mealMultiplier: number;
  goalMultiplier: number;
  mealCoins: number;
  goalCoins: number;
  fastingCoins: number;
  medalCoins: number;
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
  const passiveBonus = getFlamePassiveBonus(input.equippedFlameTier);
  const mealMultiplier = passiveBonus?.mealMultiplier ?? 1;
  const goalMultiplier = passiveBonus?.goalMultiplier ?? 1;
  const mealCoins = Math.round(mealSlotsCompleted * MEAL_SLOT_REWARD_COINS * mealMultiplier);
  const goalCoins = Math.round(totalGoalCompletions * DAILY_GOAL_REWARD_COINS * goalMultiplier);
  const medalCoins =
    typeof input.medalBonusCoins === 'number' && Number.isFinite(input.medalBonusCoins)
      ? Math.max(0, Math.floor(input.medalBonusCoins))
      : 0;
  const completedFastsCount =
    typeof input.completedFastsCount === 'number' && Number.isFinite(input.completedFastsCount)
      ? Math.max(0, Math.floor(input.completedFastsCount))
      : 0;
  const fastingCoins = completedFastsCount * FASTING_COMPLETED_REWARD_COINS;
  const totalCoins = mealCoins + goalCoins + fastingCoins + medalCoins;

  return {
    mealSlotsCompleted,
    waterGoalDays,
    sleepGoalDays,
    stepsGoalDays,
    exerciseActiveDays,
    completedFastsCount,
    mealMultiplier,
    goalMultiplier,
    mealCoins,
    goalCoins,
    fastingCoins,
    medalCoins,
    totalCoins,
  };
}

export function getAvailableCoins(earnedCoins: number, spentCoins: number): number {
  return Math.max(0, Math.floor(earnedCoins) - Math.max(0, Math.floor(spentCoins)));
}
