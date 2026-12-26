import { calculateFoodHealthScore } from '@/domain/food/foodHealthScore';
import { DEFAULT_HABIT_GOALS } from '@/domain/habits/habitMetricsCalculator';
import { resolveDailyNutritionPlan } from '@/domain/metabolic/weeklyCalorieBank';
import { hasValidMealActivity } from '@/domain/streak/streakCalculator';
import { calculateDailyTotals } from '@/domain/tracker/mealAggregator';
import {
  DEFAULT_VIX_AVATAR_ID,
  type BiologicalSex,
  type CatalogFood,
  type CustomFood,
  type DailyHabitRecord,
  type DailyMealLog,
  type DailyStreakSummary,
  type ExerciseEntry,
  type ISODateString,
  type MealFoodItem,
  type NutritionPlan,
  type ResolvedUserUiPreferences,
  type SavedMeal,
  type WeeklyExerciseRoutine,
  type WeightEntry,
} from '@/domain/types';
import { computeVixProgressStats, VIX_CATALOG } from '@/domain/vix/vixCatalog';

export type MedalCategory = 'nutrition' | 'exercises' | 'habits' | 'consistency';
export type MedalTier = 'locked' | 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond';
export type AchievedMedalTier = Exclude<MedalTier, 'locked'>;

export type MedalEmblemKey =
  // Nutrição (6)
  | 'meal_diary'
  | 'protein_master'
  | 'chef_crest'
  | 'calorie_bullseye'
  | 'clean_palate'
  | 'meal_vault'
  // Exercícios (5)
  | 'strength_anvil'
  | 'endurance_wing'
  | 'multimodal_prism'
  | 'metabolic_furnace'
  | 'shielded_week'
  // Hábitos & Jejum (5)
  | 'aqua_crown'
  | 'tireless_walker'
  | 'sleep_guardian'
  | 'fasting_master'
  | 'fasting_hours'
  // Consistência & Maestria (5)
  | 'flame_sentinel'
  | 'vix_collector'
  | 'scale_focus'
  | 'perfect_day'
  | 'nutryon_veteran';

export const MEDAL_TIER_REWARD_COINS: Readonly<Record<AchievedMedalTier, number>> = {
  bronze: 10,
  silver: 25,
  gold: 50,
  platinum: 100,
  diamond: 200,
};

export interface MedalTierStep {
  tier: AchievedMedalTier;
  label: string;
  target: number;
  rewardCoins: number;
  achieved: boolean;
}

export interface MedalEvaluationInput {
  mealLogs: readonly DailyMealLog[];
  dailyHabits: readonly DailyHabitRecord[];
  exerciseEntries: readonly ExerciseEntry[];
  customFoods: readonly CustomFood[];
  savedMeals: readonly SavedMeal[];
  weightEntries?: readonly WeightEntry[];
  activePlan: NutritionPlan | null;
  userSex?: BiologicalSex;
  waterGoalMl: number;
  sleepGoalHours?: number;
  stepsGoal?: number;
  weeklyDaysGoal: number;
  weeklyExerciseRoutine: WeeklyExerciseRoutine;
  weeklyFlexDays?: readonly number[];
  weeklyFlexBonusKcal?: number;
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
  nextTierRewardCoins: number;
  progressToNextPct: number;
  unlocked: boolean;
  achievedTiersCount: number;
  earnedCoins: number;
  maxCoins: number;
  tiers: MedalTierStep[];
}

export interface MedalsCatalogSummary {
  medals: EvaluatedMedal[];
  unlockedCount: number;
  totalCount: number;
  achievedTiersCount: number;
  totalTiersCount: number;
  totalMedalCoins: number;
}

interface InternalMedalSpec {
  id: string;
  title: string;
  description: string;
  category: MedalCategory;
  emblemKey: MedalEmblemKey;
  unitLabel: string;
  thresholds: readonly [number, number, number, number, number];
  computeValue: (ctx: MedalMetricsSnapshot) => number;
}

interface MedalMetricsSnapshot {
  // Nutrição
  loggedMealDays: number;
  proteinGoalDays: number;
  createdFoodOrRecipeCount: number;
  calorieTargetDays: number;
  cleanPalateDays: number;
  totalMealSlots: number;
  // Exercícios
  exerciseCount: number;
  totalExerciseMinutes: number;
  distinctExerciseCategories: number;
  totalExerciseKcal: number;
  weeklyGoalWeeksCount: number;
  // Hábitos & Jejum
  waterGoalDays: number;
  totalSteps: number;
  sleepGoalDays: number;
  completedFastsCount: number;
  totalFastingHours: number;
  // Consistência & Maestria
  bestStreak: number;
  vixCollectorCount: number;
  distinctWeightDays: number;
  perfectDaysCount: number;
}

export const MEDAL_CATEGORY_LABELS: Readonly<Record<MedalCategory, string>> = {
  nutrition: 'Nutrição',
  exercises: 'Exercícios',
  habits: 'Hábitos & Jejum',
  consistency: 'Consistência',
};

export const MEDAL_TIER_LABELS: Readonly<Record<MedalTier, string>> = {
  locked: 'Bloqueada',
  bronze: 'Bronze',
  silver: 'Prata',
  gold: 'Ouro',
  platinum: 'Platina',
  diamond: 'Diamante',
};

const TIER_KEYS: readonly [
  AchievedMedalTier,
  AchievedMedalTier,
  AchievedMedalTier,
  AchievedMedalTier,
  AchievedMedalTier,
] = ['bronze', 'silver', 'gold', 'platinum', 'diamond'];

const MAX_COINS_PER_MEDAL = TIER_KEYS.reduce(
  (sum, key) => sum + MEDAL_TIER_REWARD_COINS[key],
  0,
);

const BASE_MEDAL_SPECS: readonly InternalMedalSpec[] = [
  // Categoria 1 — Nutrição (6)
  {
    id: 'medal_meal_diary',
    title: 'Diário Alimentar',
    description: 'Dias distintos com pelo menos uma refeição registrada no rastreador.',
    category: 'nutrition',
    emblemKey: 'meal_diary',
    unitLabel: 'dias',
    thresholds: [3, 15, 60, 180, 365],
    computeValue: (c) => c.loggedMealDays,
  },
  {
    id: 'medal_protein_master',
    title: 'Mestre da Proteína',
    description: 'Dias atingindo pelo menos 90% da sua meta diária de proteínas.',
    category: 'nutrition',
    emblemKey: 'protein_master',
    unitLabel: 'dias',
    thresholds: [5, 20, 60, 150, 300],
    computeValue: (c) => c.proteinGoalDays,
  },
  {
    id: 'medal_chef_nutryon',
    title: 'Chef Nutryon',
    description: 'Alimentos personalizados e receitas autorais salvos no catálogo.',
    category: 'nutrition',
    emblemKey: 'chef_crest',
    unitLabel: 'criações',
    thresholds: [2, 5, 12, 25, 50],
    computeValue: (c) => c.createdFoodOrRecipeCount,
  },
  {
    id: 'medal_calorie_bullseye',
    title: 'Na Mosca Calórica',
    description: 'Dias dentro de ±10% da sua meta calórica diária (respeitando dias flexíveis).',
    category: 'nutrition',
    emblemKey: 'calorie_bullseye',
    unitLabel: 'dias',
    thresholds: [5, 20, 60, 150, 300],
    computeValue: (c) => c.calorieTargetDays,
  },
  {
    id: 'medal_clean_palate',
    title: 'Paladar Limpo',
    description: 'Dias com média ponderada de Health Score igual ou superior a 75 nas refeições.',
    category: 'nutrition',
    emblemKey: 'clean_palate',
    unitLabel: 'dias',
    thresholds: [5, 15, 45, 120, 240],
    computeValue: (c) => c.cleanPalateDays,
  },
  {
    id: 'medal_meal_vault',
    title: 'Banco de Refeições',
    description: 'Total acumulado de refeições registradas (café, almoço, lanche, jantar e extras).',
    category: 'nutrition',
    emblemKey: 'meal_vault',
    unitLabel: 'refeições',
    thresholds: [15, 75, 250, 600, 1200],
    computeValue: (c) => c.totalMealSlots,
  },

  // Categoria 2 — Exercícios (5)
  {
    id: 'medal_strength_movement',
    title: 'Força em Movimento',
    description: 'Total acumulado de sessões de atividade física registradas no diário.',
    category: 'exercises',
    emblemKey: 'strength_anvil',
    unitLabel: 'treinos',
    thresholds: [5, 25, 75, 150, 300],
    computeValue: (c) => c.exerciseCount,
  },
  {
    id: 'medal_endurance_minutes',
    title: 'Maratonista de Tempo',
    description: 'Volume acumulado de minutos dedicados a atividades físicas.',
    category: 'exercises',
    emblemKey: 'endurance_wing',
    unitLabel: 'min',
    thresholds: [180, 900, 2500, 6000, 12000],
    computeValue: (c) => c.totalExerciseMinutes,
  },
  {
    id: 'medal_multimodal',
    title: 'Polivalente',
    description: 'Modalidades distintas de exercício praticadas no seu histórico.',
    category: 'exercises',
    emblemKey: 'multimodal_prism',
    unitLabel: 'modalidades',
    thresholds: [2, 3, 5, 7, 9],
    computeValue: (c) => c.distinctExerciseCategories,
  },
  {
    id: 'medal_metabolic_furnace',
    title: 'Fornalha Metabólica',
    description: 'Calorias acumuladas gastas em sessões de treino registradas.',
    category: 'exercises',
    emblemKey: 'metabolic_furnace',
    unitLabel: 'kcal',
    thresholds: [2500, 10000, 30000, 75000, 150000],
    computeValue: (c) => c.totalExerciseKcal,
  },
  {
    id: 'medal_shielded_week',
    title: 'Semana Blindada',
    description: 'Semanas em que você atingiu ou superou sua meta semanal de treinos.',
    category: 'exercises',
    emblemKey: 'shielded_week',
    unitLabel: 'semanas',
    thresholds: [2, 8, 20, 40, 75],
    computeValue: (c) => c.weeklyGoalWeeksCount,
  },

  // Categoria 3 — Hábitos & Jejum (5)
  {
    id: 'medal_aqua_crown',
    title: 'Hidratação Exemplar',
    description: 'Dias em que você atingiu ou superou sua meta diária de água.',
    category: 'habits',
    emblemKey: 'aqua_crown',
    unitLabel: 'dias',
    thresholds: [5, 20, 60, 150, 300],
    computeValue: (c) => c.waterGoalDays,
  },
  {
    id: 'medal_tireless_walker',
    title: 'Andarilho Incansável',
    description: 'Total acumulado de passos registrados nos seus hábitos diários.',
    category: 'habits',
    emblemKey: 'tireless_walker',
    unitLabel: 'passos',
    thresholds: [25000, 100000, 350000, 1000000, 2500000],
    computeValue: (c) => c.totalSteps,
  },
  {
    id: 'medal_sleep_guardian',
    title: 'Guardião do Sono',
    description: 'Noites em que você atingiu ou superou sua meta de horas de sono.',
    category: 'habits',
    emblemKey: 'sleep_guardian',
    unitLabel: 'noites',
    thresholds: [7, 21, 60, 150, 300],
    computeValue: (c) => c.sleepGoalDays,
  },
  {
    id: 'medal_fasting_master',
    title: 'Mestre do Jejum',
    description: 'Sessões de jejum intermitente concluídas batendo a meta de horas.',
    category: 'habits',
    emblemKey: 'fasting_master',
    unitLabel: 'jejuns',
    thresholds: [3, 12, 35, 90, 180],
    computeValue: (c) => c.completedFastsCount,
  },
  {
    id: 'medal_fasting_hours',
    title: 'Horas em Jejum',
    description: 'Total acumulado de horas em sessões de jejum intermitente concluídas.',
    category: 'habits',
    emblemKey: 'fasting_hours',
    unitLabel: 'horas',
    thresholds: [48, 200, 600, 1500, 3000],
    computeValue: (c) => c.totalFastingHours,
  },

  // Categoria 4 — Consistência & Maestria (4 base + Veterano Nutryon)
  {
    id: 'medal_flame_guardian',
    title: 'Guardião da Chama',
    description: 'Maior sequência de dias ativos mantida no Nutryon.',
    category: 'consistency',
    emblemKey: 'flame_sentinel',
    unitLabel: 'dias',
    thresholds: [7, 21, 60, 180, 365],
    computeValue: (c) => c.bestStreak,
  },
  {
    id: 'medal_vix_collector',
    title: 'Colecionador VIX',
    description: 'Itens adquiridos na Lojinha e avatares exclusivos do VIX desbloqueados.',
    category: 'consistency',
    emblemKey: 'vix_collector',
    unitLabel: 'itens',
    thresholds: [2, 4, 8, 12, 16],
    computeValue: (c) => c.vixCollectorCount,
  },
  {
    id: 'medal_scale_focus',
    title: 'Foco na Balança',
    description: 'Dias distintos com registro de peso corporal na sua evolução.',
    category: 'consistency',
    emblemKey: 'scale_focus',
    unitLabel: 'pesagens',
    thresholds: [5, 15, 40, 90, 180],
    computeValue: (c) => c.distinctWeightDays,
  },
  {
    id: 'medal_perfect_day',
    title: 'Dia Perfeito',
    description:
      'Dias batendo simultaneamente meta calórica, água e sono ou passos.',
    category: 'consistency',
    emblemKey: 'perfect_day',
    unitLabel: 'dias',
    thresholds: [3, 10, 30, 75, 150],
    computeValue: (c) => c.perfectDaysCount,
  },
];

const VETERAN_SPEC = {
  id: 'medal_nutryon_veteran',
  title: 'Veterano Nutryon',
  description: 'Total acumulado de graus conquistados em todas as outras 20 medalhas.',
  category: 'consistency' as const,
  emblemKey: 'nutryon_veteran' as const,
  unitLabel: 'graus',
  thresholds: [5, 15, 35, 60, 85] as const,
};

function getMondayWeekKey(isoDate: ISODateString): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return isoDate;
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  const day = date.getUTCDay(); // 0=Sun..6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  date.setUTCDate(date.getUTCDate() + diffToMonday);
  return date.toISOString().slice(0, 10);
}

function estimateMealItemHealthScore(item: MealFoodItem): number | null {
  const grams = Number.isFinite(item.grams) && item.grams > 0 ? item.grams : 100;
  const scale = 100 / grams;
  const synthetic: CatalogFood = {
    id: item.foodId,
    source: item.foodSource ?? 'taco',
    tacoCode: null,
    tbcaCode: null,
    name: item.foodName,
    category: '',
    preparation: null,
    brandOrNotes: null,
    unit: item.unit,
    servingGrams: null,
    servingLabel: null,
    per100g: {
      kcal: Number.isFinite(item.kcal) ? item.kcal * scale : null,
      proteinG: Number.isFinite(item.proteinG) ? item.proteinG * scale : null,
      carbsG: Number.isFinite(item.carbsG) ? item.carbsG * scale : null,
      fatG: Number.isFinite(item.fatG) ? item.fatG * scale : null,
      fiberG: typeof item.fiberG === 'number' && Number.isFinite(item.fiberG) ? item.fiberG * scale : null,
      sodiumMg: typeof item.sodiumMg === 'number' && Number.isFinite(item.sodiumMg) ? item.sodiumMg * scale : null,
      sugarG: typeof item.sugarG === 'number' && Number.isFinite(item.sugarG) ? item.sugarG * scale : null,
      saturatedFatG: null,
      calciumMg: null,
      ironMg: null,
      cholesterolMg: null,
    },
  };
  return calculateFoodHealthScore(synthetic).score;
}

function buildEvaluatedMedal(
  spec: {
    id: string;
    title: string;
    description: string;
    category: MedalCategory;
    emblemKey: MedalEmblemKey;
    unitLabel: string;
    thresholds: readonly [number, number, number, number, number];
  },
  rawValue: number,
): EvaluatedMedal {
  const safeValue = Math.max(0, Math.floor(rawValue));
  const tiers: MedalTierStep[] = TIER_KEYS.map((tierKey, idx) => ({
    tier: tierKey,
    label: MEDAL_TIER_LABELS[tierKey],
    target: spec.thresholds[idx],
    rewardCoins: MEDAL_TIER_REWARD_COINS[tierKey],
    achieved: safeValue >= spec.thresholds[idx],
  }));

  let currentTier: MedalTier = 'locked';
  let achievedTiersCount = 0;
  let earnedCoins = 0;

  for (const step of tiers) {
    if (step.achieved) {
      currentTier = step.tier;
      achievedTiersCount += 1;
      earnedCoins += step.rewardCoins;
    }
  }

  const nextStep = tiers.find((step) => !step.achieved) ?? tiers[tiers.length - 1];
  const progressToNextPct =
    currentTier === 'diamond'
      ? 100
      : Math.min(100, Math.round((Math.min(safeValue, nextStep.target) / nextStep.target) * 100));

  return {
    id: spec.id,
    title: spec.title,
    description: spec.description,
    category: spec.category,
    categoryLabel: MEDAL_CATEGORY_LABELS[spec.category],
    emblemKey: spec.emblemKey,
    unitLabel: spec.unitLabel,
    currentValue: safeValue,
    currentTier,
    currentTierLabel: MEDAL_TIER_LABELS[currentTier],
    nextTierTarget: nextStep.target,
    nextTierLabel: nextStep.label,
    nextTierRewardCoins: currentTier === 'diamond' ? 0 : nextStep.rewardCoins,
    progressToNextPct,
    unlocked: currentTier !== 'locked',
    achievedTiersCount,
    earnedCoins,
    maxCoins: MAX_COINS_PER_MEDAL,
    tiers,
  };
}

export function evaluateUserMedals(input: MedalEvaluationInput): MedalsCatalogSummary {
  const loggedMealDaysSet = new Set<string>();
  const proteinGoalDaysSet = new Set<string>();
  const calorieTargetDaysSet = new Set<string>();
  const cleanPalateDaysSet = new Set<string>();

  const defaultProteinTarget = input.activePlan?.proteinG ?? 80;
  const flexDays = input.weeklyFlexDays ?? [];
  const flexBonus = input.weeklyFlexBonusKcal ?? 0;

  let totalMealSlots = 0;

  for (const log of input.mealLogs) {
    if (!hasValidMealActivity(log)) continue;
    loggedMealDaysSet.add(log.date);

    let weightedQualitySum = 0;
    let weightedQualityTotal = 0;

    for (const meal of log.meals) {
      if (Array.isArray(meal.items) && meal.items.length > 0) {
        totalMealSlots += 1;
        for (const item of meal.items) {
          const itemScore = estimateMealItemHealthScore(item);
          if (itemScore !== null) {
            const weight = Math.max(30, Number.isFinite(item.kcal) ? item.kcal : 30);
            weightedQualitySum += itemScore * weight;
            weightedQualityTotal += weight;
          }
        }
      }
    }

    if (weightedQualityTotal > 0 && weightedQualitySum / weightedQualityTotal >= 75) {
      cleanPalateDaysSet.add(log.date);
    }

    const totals = calculateDailyTotals(log.meals);
    const resolvedDayPlan = input.activePlan
      ? resolveDailyNutritionPlan(
          input.activePlan,
          input.userSex,
          log.date,
          flexDays,
          flexBonus,
        )
      : null;

    const dayProteinTarget = resolvedDayPlan?.proteinG ?? defaultProteinTarget;
    if (totals.proteinG >= dayProteinTarget * 0.9) {
      proteinGoalDaysSet.add(log.date);
    }

    if (resolvedDayPlan && resolvedDayPlan.targetCalories > 0) {
      const deviation =
        Math.abs(totals.kcal - resolvedDayPlan.targetCalories) / resolvedDayPlan.targetCalories;
      if (deviation <= 0.1) {
        calorieTargetDaysSet.add(log.date);
      }
    }
  }

  const safeWaterGoal = Math.max(500, input.waterGoalMl || 2000);
  const safeSleepGoal = Math.max(1, input.sleepGoalHours ?? DEFAULT_HABIT_GOALS.sleepHours);
  const safeStepsGoal = Math.max(500, input.stepsGoal ?? DEFAULT_HABIT_GOALS.steps);

  const waterGoalDaysSet = new Set<string>();
  const sleepGoalDaysSet = new Set<string>();
  const stepsGoalDaysSet = new Set<string>();
  let totalSteps = 0;

  for (const habit of input.dailyHabits) {
    if (Number.isFinite(habit.waterMl) && habit.waterMl >= safeWaterGoal) {
      waterGoalDaysSet.add(habit.date);
    }
    if (
      habit.sleepHours !== null &&
      Number.isFinite(habit.sleepHours) &&
      habit.sleepHours >= safeSleepGoal
    ) {
      sleepGoalDaysSet.add(habit.date);
    }
    if (Number.isFinite(habit.steps) && habit.steps > 0) {
      totalSteps += Math.round(habit.steps);
      if (habit.steps >= safeStepsGoal) {
        stepsGoalDaysSet.add(habit.date);
      }
    }
  }

  const exerciseCategories = new Set<string>();
  const exerciseDatesByWeek = new Map<string, Set<string>>();
  let totalExerciseMinutes = 0;
  let totalExerciseKcal = 0;

  for (const ex of input.exerciseEntries) {
    exerciseCategories.add(ex.category);
    totalExerciseMinutes += Math.max(0, Math.round(ex.durationMinutes));
    if (typeof ex.estimatedKcal === 'number' && Number.isFinite(ex.estimatedKcal)) {
      totalExerciseKcal += Math.max(0, ex.estimatedKcal);
    }
    if (ex.date) {
      const weekKey = getMondayWeekKey(ex.date);
      let weekSet = exerciseDatesByWeek.get(weekKey);
      if (!weekSet) {
        weekSet = new Set<string>();
        exerciseDatesByWeek.set(weekKey, weekSet);
      }
      weekSet.add(ex.date);
    }
  }

  const safeWeeklyDaysGoal = Math.max(1, Math.round(input.weeklyDaysGoal || 4));
  let weeklyGoalWeeksCount = 0;
  for (const weekDates of exerciseDatesByWeek.values()) {
    if (weekDates.size >= safeWeeklyDaysGoal) {
      weeklyGoalWeeksCount += 1;
    }
  }

  const fastingHistory = input.uiPreferences.fastingState?.history ?? [];
  let completedFastsCount = 0;
  let totalFastingMinutes = 0;
  for (const entry of fastingHistory) {
    if (entry.completedTarget) {
      completedFastsCount += 1;
    }
    if (Number.isFinite(entry.durationMinutes) && entry.durationMinutes > 0) {
      totalFastingMinutes += entry.durationMinutes;
    }
  }
  const totalFastingHours = Math.floor(totalFastingMinutes / 60);

  const bestStreak = Math.max(
    input.streakSummary?.bestStreak ?? 0,
    input.streakSummary?.currentStreak ?? 0,
  );

  // VIX Colecionador: itens comprados na Lojinha + avatares não-comuns desbloqueados
  const fallbackStreakSummary: DailyStreakSummary = input.streakSummary ?? {
    currentStreak: bestStreak,
    bestStreak,
    isTodayCompleted: false,
    todayCriteria: {
      meal: false,
      secondaryCategories: [],
      secondaryMet: false,
      isValidDay: false,
    },
    lastCompletedDate: null,
    evaluatedDate: '2026-01-01',
  };
  const vixStats = computeVixProgressStats({
    mealLogs: input.mealLogs,
    dailyHabits: input.dailyHabits,
    exerciseEntries: input.exerciseEntries,
    streakSummary: fallbackStreakSummary,
    waterGoalMl: safeWaterGoal,
    habitGoals: {
      sleepTargetHours: safeSleepGoal,
      stepsTarget: safeStepsGoal,
    },
    activePlan: input.activePlan,
  });
  const unlockedNonCommonVixCount = VIX_CATALOG.filter(
    (def) => def.category !== 'common' && def.isUnlocked(vixStats),
  ).length;
  const customIdentityBonus =
    input.uiPreferences.selectedVixAvatarId !== DEFAULT_VIX_AVATAR_ID ||
    Boolean(input.uiPreferences.selectedStreakFlameTier)
      ? 1
      : 0;
  const vixCollectorCount = Math.max(
    input.uiPreferences.purchasedShopItems.length + unlockedNonCommonVixCount,
    customIdentityBonus,
  );

  const distinctWeightDaysSet = new Set<string>();
  for (const w of input.weightEntries ?? []) {
    if (w.date) {
      distinctWeightDaysSet.add(w.date);
    }
  }

  // Dia Perfeito: meta calórica (±10% se plano ativo, senão refeição válida) + água + (sono OU passos)
  const calorieQualifiedDays = input.activePlan ? calorieTargetDaysSet : loggedMealDaysSet;
  let perfectDaysCount = 0;
  for (const date of waterGoalDaysSet) {
    if (
      calorieQualifiedDays.has(date) &&
      (sleepGoalDaysSet.has(date) || stepsGoalDaysSet.has(date))
    ) {
      perfectDaysCount += 1;
    }
  }

  const snapshot: MedalMetricsSnapshot = {
    loggedMealDays: loggedMealDaysSet.size,
    proteinGoalDays: proteinGoalDaysSet.size,
    createdFoodOrRecipeCount: input.customFoods.length + input.savedMeals.length,
    calorieTargetDays: calorieTargetDaysSet.size,
    cleanPalateDays: cleanPalateDaysSet.size,
    totalMealSlots,
    exerciseCount: input.exerciseEntries.length,
    totalExerciseMinutes,
    distinctExerciseCategories: exerciseCategories.size,
    totalExerciseKcal: Math.round(totalExerciseKcal),
    weeklyGoalWeeksCount,
    waterGoalDays: waterGoalDaysSet.size,
    totalSteps,
    sleepGoalDays: sleepGoalDaysSet.size,
    completedFastsCount,
    totalFastingHours,
    bestStreak,
    vixCollectorCount,
    distinctWeightDays: distinctWeightDaysSet.size,
    perfectDaysCount,
  };

  const baseMedals = BASE_MEDAL_SPECS.map((spec) =>
    buildEvaluatedMedal(spec, spec.computeValue(snapshot)),
  );

  const baseAchievedTiers = baseMedals.reduce((sum, medal) => sum + medal.achievedTiersCount, 0);
  const veteranMedal = buildEvaluatedMedal(VETERAN_SPEC, baseAchievedTiers);

  const medals = [...baseMedals, veteranMedal];
  const unlockedCount = medals.filter((m) => m.unlocked).length;
  const achievedTiersCount = medals.reduce((sum, m) => sum + m.achievedTiersCount, 0);
  const totalTiersCount = medals.length * TIER_KEYS.length;
  const totalMedalCoins = medals.reduce((sum, m) => sum + m.earnedCoins, 0);

  return {
    medals,
    unlockedCount,
    totalCount: medals.length,
    achievedTiersCount,
    totalTiersCount,
    totalMedalCoins,
  };
}
