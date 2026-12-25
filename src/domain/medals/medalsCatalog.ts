import { hasValidMealActivity } from '@/domain/streak/streakCalculator';
import { calculateDailyTotals } from '@/domain/tracker/mealAggregator';
import { DEFAULT_VIX_AVATAR_ID } from '@/domain/types';
import type {
  CustomFood,
  DailyHabitRecord,
  DailyMealLog,
  DailyStreakSummary,
  ExerciseEntry,
  NutritionPlan,
  ResolvedUserUiPreferences,
  SavedMeal,
  WeeklyExerciseRoutine,
} from '@/domain/types';

export type MedalCategory = 'nutrition' | 'exercises' | 'consistency';
export type MedalTier = 'locked' | 'bronze' | 'silver' | 'gold' | 'platinum';

export type MedalEmblemKey =
  | 'meal_diary'
  | 'protein_master'
  | 'chef_crest'
  | 'strength_anvil'
  | 'endurance_wing'
  | 'multimodal_prism'
  | 'flame_sentinel'
  | 'aqua_crown'
  | 'vix_collector';

export interface MedalTierStep {
  tier: Exclude<MedalTier, 'locked'>;
  label: string;
  target: number;
  achieved: boolean;
}

export interface MedalEvaluationInput {
  mealLogs: readonly DailyMealLog[];
  dailyHabits: readonly DailyHabitRecord[];
  exerciseEntries: readonly ExerciseEntry[];
  customFoods: readonly CustomFood[];
  savedMeals: readonly SavedMeal[];
  activePlan: NutritionPlan | null;
  waterGoalMl: number;
  weeklyDaysGoal: number;
  weeklyExerciseRoutine: WeeklyExerciseRoutine;
  streakSummary: DailyStreakSummary | null;
  uiPreferences: Pick<
    ResolvedUserUiPreferences,
    'purchasedShopItems' | 'selectedVixAvatarId' | 'selectedStreakFlameTier' | 'fastingState'
  >;
}

export interface EvaluatedMedal {
  id: string;
  title: string;
  description: string;
  category: MedalCategory;
  categoryLabel: string;
  emblemKey: MedalEmblemKey;
  unitLabel: string;
  currentValue: number;
  currentTier: MedalTier;
  currentTierLabel: string;
  nextTierTarget: number;
  nextTierLabel: string;
  progressToNextPct: number;
  unlocked: boolean;
  tiers: MedalTierStep[];
}

export interface MedalsCatalogSummary {
  medals: EvaluatedMedal[];
  unlockedCount: number;
  totalCount: number;
}

interface InternalMedalSpec {
  id: string;
  title: string;
  description: string;
  category: MedalCategory;
  emblemKey: MedalEmblemKey;
  unitLabel: string;
  thresholds: readonly [number, number, number, number];
  computeValue: (ctx: MedalMetricsSnapshot) => number;
}

interface MedalMetricsSnapshot {
  loggedMealDays: number;
  proteinGoalDays: number;
  createdFoodOrRecipeCount: number;
  exerciseCount: number;
  totalExerciseMinutes: number;
  distinctExerciseCategories: number;
  bestStreak: number;
  waterGoalDays: number;
  shopProgressCount: number;
}

const CATEGORY_LABELS: Readonly<Record<MedalCategory, string>> = {
  nutrition: 'Nutrição',
  exercises: 'Exercícios',
  consistency: 'Consistência',
};

export const MEDAL_TIER_LABELS: Readonly<Record<MedalTier, string>> = {
  locked: 'Bloqueada',
  bronze: 'Bronze',
  silver: 'Prata',
  gold: 'Ouro',
  platinum: 'Platina',
};

const TIER_KEYS: readonly [
  Exclude<MedalTier, 'locked'>,
  Exclude<MedalTier, 'locked'>,
  Exclude<MedalTier, 'locked'>,
  Exclude<MedalTier, 'locked'>,
] = ['bronze', 'silver', 'gold', 'platinum'];

const MEDAL_SPECS: readonly InternalMedalSpec[] = [
  // Nutrição (3)
  {
    id: 'medal_meal_diary',
    title: 'Diário Alimentar',
    description: 'Dias com pelo menos uma refeição registrada no rastreador.',
    category: 'nutrition',
    emblemKey: 'meal_diary',
    unitLabel: 'dias',
    thresholds: [1, 7, 30, 90],
    computeValue: (c) => c.loggedMealDays,
  },
  {
    id: 'medal_protein_master',
    title: 'Mestre da Proteína',
    description: 'Dias atingindo pelo menos 90% da sua meta diária de proteínas.',
    category: 'nutrition',
    emblemKey: 'protein_master',
    unitLabel: 'dias',
    thresholds: [3, 10, 30, 60],
    computeValue: (c) => c.proteinGoalDays,
  },
  {
    id: 'medal_chef_nutryon',
    title: 'Chef Nutryon',
    description: 'Alimentos personalizados e receitas autorais salvos no catálogo.',
    category: 'nutrition',
    emblemKey: 'chef_crest',
    unitLabel: 'criações',
    thresholds: [1, 3, 7, 15],
    computeValue: (c) => c.createdFoodOrRecipeCount,
  },

  // Exercícios (3)
  {
    id: 'medal_strength_movement',
    title: 'Força em Movimento',
    description: 'Total de sessões de atividade física registradas no diário.',
    category: 'exercises',
    emblemKey: 'strength_anvil',
    unitLabel: 'treinos',
    thresholds: [1, 10, 30, 75],
    computeValue: (c) => c.exerciseCount,
  },
  {
    id: 'medal_endurance_minutes',
    title: 'Maratonista de Tempo',
    description: 'Volume acumulado de minutos em atividades físicas.',
    category: 'exercises',
    emblemKey: 'endurance_wing',
    unitLabel: 'min',
    thresholds: [60, 300, 900, 2000],
    computeValue: (c) => c.totalExerciseMinutes,
  },
  {
    id: 'medal_multimodal',
    title: 'Polivalente',
    description: 'Modalidades distintas de exercício praticadas.',
    category: 'exercises',
    emblemKey: 'multimodal_prism',
    unitLabel: 'modalidades',
    thresholds: [1, 2, 4, 6],
    computeValue: (c) => c.distinctExerciseCategories,
  },

  // Consistência (3)
  {
    id: 'medal_flame_guardian',
    title: 'Guardião da Chama',
    description: 'Maior sequência de dias ativos mantida no Nutryon.',
    category: 'consistency',
    emblemKey: 'flame_sentinel',
    unitLabel: 'dias',
    thresholds: [3, 7, 30, 100],
    computeValue: (c) => c.bestStreak,
  },
  {
    id: 'medal_aqua_crown',
    title: 'Hidratação Exemplar',
    description: 'Dias em que você atingiu ou superou sua meta de água.',
    category: 'consistency',
    emblemKey: 'aqua_crown',
    unitLabel: 'dias',
    thresholds: [3, 10, 30, 60],
    computeValue: (c) => c.waterGoalDays,
  },
  {
    id: 'medal_vix_collector',
    title: 'Colecionador VIX',
    description: 'Itens e personalizações desbloqueados na Lojinha e no VIX.',
    category: 'consistency',
    emblemKey: 'vix_collector',
    unitLabel: 'itens',
    thresholds: [1, 2, 4, 6],
    computeValue: (c) => c.shopProgressCount,
  },
];

export function evaluateUserMedals(input: MedalEvaluationInput): MedalsCatalogSummary {
  const loggedMealDaysSet = new Set<string>();
  const proteinGoalDaysSet = new Set<string>();
  const targetProtein = input.activePlan?.proteinG ?? 80;

  for (const log of input.mealLogs) {
    if (!hasValidMealActivity(log)) continue;
    loggedMealDaysSet.add(log.date);
    const totals = calculateDailyTotals(log.meals);
    if (totals.proteinG >= targetProtein * 0.9) {
      proteinGoalDaysSet.add(log.date);
    }
  }

  const safeWaterGoal = Math.max(500, input.waterGoalMl || 2000);
  const waterGoalDaysSet = new Set<string>();
  for (const habit of input.dailyHabits) {
    if (habit.waterMl >= safeWaterGoal) {
      waterGoalDaysSet.add(habit.date);
    }
  }

  const exerciseCategories = new Set<string>();
  let totalExerciseMinutes = 0;
  for (const ex of input.exerciseEntries) {
    exerciseCategories.add(ex.category);
    totalExerciseMinutes += Math.max(0, Math.round(ex.durationMinutes));
  }

  const bestStreak = Math.max(
    input.streakSummary?.bestStreak ?? 0,
    input.streakSummary?.currentStreak ?? 0,
  );

  const customIdentityBonus =
    input.uiPreferences.selectedVixAvatarId !== DEFAULT_VIX_AVATAR_ID ||
    Boolean(input.uiPreferences.selectedStreakFlameTier)
      ? 1
      : 0;
  const shopProgressCount = Math.max(
    input.uiPreferences.purchasedShopItems.length,
    customIdentityBonus,
  );

  const snapshot: MedalMetricsSnapshot = {
    loggedMealDays: loggedMealDaysSet.size,
    proteinGoalDays: proteinGoalDaysSet.size,
    createdFoodOrRecipeCount: input.customFoods.length + input.savedMeals.length,
    exerciseCount: input.exerciseEntries.length,
    totalExerciseMinutes,
    distinctExerciseCategories: exerciseCategories.size,
    bestStreak,
    waterGoalDays: waterGoalDaysSet.size,
    shopProgressCount,
  };

  const medals: EvaluatedMedal[] = MEDAL_SPECS.map((spec) => {
    const rawValue = Math.max(0, spec.computeValue(snapshot));
    const tiers: MedalTierStep[] = TIER_KEYS.map((tierKey, idx) => ({
      tier: tierKey,
      label: MEDAL_TIER_LABELS[tierKey],
      target: spec.thresholds[idx],
      achieved: rawValue >= spec.thresholds[idx],
    }));

    let currentTier: MedalTier = 'locked';
    for (const step of tiers) {
      if (step.achieved) {
        currentTier = step.tier;
      }
    }

    const nextStep = tiers.find((step) => !step.achieved) ?? tiers[tiers.length - 1];
    const progressToNextPct = Math.min(
      100,
      Math.round((Math.min(rawValue, nextStep.target) / nextStep.target) * 100),
    );

    return {
      id: spec.id,
      title: spec.title,
      description: spec.description,
      category: spec.category,
      categoryLabel: CATEGORY_LABELS[spec.category],
      emblemKey: spec.emblemKey,
      unitLabel: spec.unitLabel,
      currentValue: rawValue,
      currentTier,
      currentTierLabel: MEDAL_TIER_LABELS[currentTier],
      nextTierTarget: nextStep.target,
      nextTierLabel: nextStep.label,
      progressToNextPct,
      unlocked: currentTier !== 'locked',
      tiers,
    };
  });

  const unlockedCount = medals.filter((m) => m.unlocked).length;

  return {
    medals,
    unlockedCount,
    totalCount: medals.length,
  };
}
