import { DEFAULT_HABIT_GOALS } from '@/domain/habits/habitMetricsCalculator';
import { resolveDailyNutritionPlan } from '@/domain/metabolic/weeklyCalorieBank';
import { calculateDailyTotals } from '@/domain/tracker/mealAggregator';
import { DEFAULT_VIX_AVATAR_ID } from '@/domain/types';
import type {
  BiologicalSex,
  DailyHabitRecord,
  DailyMealLog,
  DailyStreakSummary,
  ExerciseEntry,
  HabitReferenceGoals,
  NutritionPlan,
} from '@/domain/types';

export type VixCategory = 'common' | 'habits' | 'legendary' | 'shop';

export interface VixProgressStats {
  waterGoalDays: number;
  stepsGoalDays: number;
  sleepLoggedDays: number;
  totalWorkouts: number;
  runningWorkouts: number;
  martialArtsWorkouts: number;
  bestStreak: number;
  allDailyGoalsMetDays: number;
}

export interface VixAvatarDefinition {
  id: string;
  name: string;
  category: VixCategory;
  imagePath: string;
  haloColor: string;
  requirementText: string;
  shopItemId?: string;
  isUnlocked: (stats: VixProgressStats) => boolean;
  progressText?: (stats: VixProgressStats) => string;
  progressRatio?: (stats: VixProgressStats) => number;
}

export interface VixAvatarWithStatus extends VixAvatarDefinition {
  unlocked: boolean;
  progressLabel: string | null;
  progressPct: number;
}

function clampPct(current: number, target: number): number {
  if (target <= 0) return 100;
  return Math.max(0, Math.min(100, Math.round((current / target) * 100)));
}

export const VIX_CATEGORY_LABELS: Record<VixCategory, string> = {
  common: 'Comum',
  habits: 'Hábitos',
  legendary: 'Lendários',
  shop: 'Lojinha',
};

export const SHOP_VIX_AVATARS: readonly VixAvatarDefinition[] = [
  {
    id: 'vix_sombrio',
    name: 'VIX Sombrio',
    category: 'shop',
    imagePath: '/assets/loja/vix-sombrio.png',
    haloColor: 'rgba(139, 92, 246, 0.42)',
    requirementText: 'Disponível na Lojinha por 600 NutryCoins',
    shopItemId: 'vix_sombrio',
    isUnlocked: () => false,
  },
  {
    id: 'vix_natalino',
    name: 'VIX Natalino',
    category: 'shop',
    imagePath: '/assets/loja/vix-natalino.png',
    haloColor: 'rgba(248, 113, 113, 0.42)',
    requirementText: 'Sazonal · Disponível na Lojinha por 500 NutryCoins',
    shopItemId: 'vix_natalino',
    isUnlocked: () => false,
  },
];

export const VIX_CATALOG: readonly VixAvatarDefinition[] = [
  // 1. COMUM (6)
  {
    id: 'vix_original',
    name: 'VIX Padrão',
    category: 'common',
    imagePath: '/assets/vix/VIX_Original.png',
    haloColor: 'rgba(34, 197, 94, 0.34)',
    requirementText: 'Liberado desde o início',
    isUnlocked: () => true,
  },
  {
    id: 'vix_rosa_bege',
    name: 'VIX Rosa e Bege',
    category: 'common',
    imagePath: '/assets/vix/VIX_Rosa_Bege.png',
    haloColor: 'rgba(244, 114, 182, 0.32)',
    requirementText: 'Liberado desde o início',
    isUnlocked: () => true,
  },
  {
    id: 'vix_branco_rosa',
    name: 'VIX Branco e Rosa',
    category: 'common',
    imagePath: '/assets/vix/VIX_Branco_Rosa.png',
    haloColor: 'rgba(249, 168, 212, 0.32)',
    requirementText: 'Liberado desde o início',
    isUnlocked: () => true,
  },
  {
    id: 'vix_preto_rosa',
    name: 'VIX Preto e Rosa',
    category: 'common',
    imagePath: '/assets/vix/VIX_Preto_Rosa.png',
    haloColor: 'rgba(236, 72, 153, 0.34)',
    requirementText: 'Liberado desde o início',
    isUnlocked: () => true,
  },
  {
    id: 'vix_preto_branco',
    name: 'VIX Preto e Branco',
    category: 'common',
    imagePath: '/assets/vix/VIX_Preto_Branco.png',
    haloColor: 'rgba(148, 163, 184, 0.3)',
    requirementText: 'Liberado desde o início',
    isUnlocked: () => true,
  },
  {
    id: 'vix_branco_verde',
    name: 'VIX Branco e Verde',
    category: 'common',
    imagePath: '/assets/vix/VIX_Branco_Verde.png',
    haloColor: 'rgba(52, 211, 153, 0.32)',
    requirementText: 'Liberado desde o início',
    isUnlocked: () => true,
  },

  // 2. HÁBITOS (6)
  {
    id: 'vix_aqua',
    name: 'VIX Aqua',
    category: 'habits',
    imagePath: '/assets/vix/VIX_Aqua.png',
    haloColor: 'rgba(56, 189, 248, 0.38)',
    requirementText: 'Conclua a meta de água por 14 dias',
    isUnlocked: (s) => s.waterGoalDays >= 14,
    progressText: (s) => `${Math.min(14, s.waterGoalDays)}/14 dias`,
    progressRatio: (s) => clampPct(s.waterGoalDays, 14),
  },
  {
    id: 'vix_terrestre',
    name: 'VIX Terrestre',
    category: 'habits',
    imagePath: '/assets/vix/VIX_Terrestre.png',
    haloColor: 'rgba(163, 230, 53, 0.34)',
    requirementText: 'Conclua a meta de passos por 14 dias',
    isUnlocked: (s) => s.stepsGoalDays >= 14,
    progressText: (s) => `${Math.min(14, s.stepsGoalDays)}/14 dias`,
    progressRatio: (s) => clampPct(s.stepsGoalDays, 14),
  },
  {
    id: 'vix_sonolento',
    name: 'VIX Sonolento',
    category: 'habits',
    imagePath: '/assets/vix/Vix_Sonolento.png',
    haloColor: 'rgba(129, 140, 248, 0.36)',
    requirementText: 'Registre ou conclua o sono por 7 dias',
    isUnlocked: (s) => s.sleepLoggedDays >= 7,
    progressText: (s) => `${Math.min(7, s.sleepLoggedDays)}/7 dias`,
    progressRatio: (s) => clampPct(s.sleepLoggedDays, 7),
  },
  {
    id: 'vix_exercicios',
    name: 'VIX Exercícios',
    category: 'habits',
    imagePath: '/assets/vix/VIX_Exercicios.png',
    haloColor: 'rgba(16, 185, 129, 0.36)',
    requirementText: 'Registre 10 treinos em Exercícios',
    isUnlocked: (s) => s.totalWorkouts >= 10,
    progressText: (s) => `${Math.min(10, s.totalWorkouts)}/10 treinos`,
    progressRatio: (s) => clampPct(s.totalWorkouts, 10),
  },
  {
    id: 'vix_ligeirinho',
    name: 'VIX Ligeirinho',
    category: 'habits',
    imagePath: '/assets/vix/Vix_Ligeirinho.png',
    haloColor: 'rgba(250, 204, 21, 0.34)',
    requirementText: 'Registre 14 corridas em Exercícios',
    isUnlocked: (s) => s.runningWorkouts >= 14,
    progressText: (s) => `${Math.min(14, s.runningWorkouts)}/14 corridas`,
    progressRatio: (s) => clampPct(s.runningWorkouts, 14),
  },
  {
    id: 'vix_lutador',
    name: 'VIX Lutador',
    category: 'habits',
    imagePath: '/assets/vix/Vix_Lutador.png',
    haloColor: 'rgba(248, 113, 113, 0.36)',
    requirementText: 'Registre 14 Lutas e Artes Marciais',
    isUnlocked: (s) => s.martialArtsWorkouts >= 14,
    progressText: (s) => `${Math.min(14, s.martialArtsWorkouts)}/14 lutas`,
    progressRatio: (s) => clampPct(s.martialArtsWorkouts, 14),
  },

  // 3. LENDÁRIOS (4)
  {
    id: 'vix_fogo',
    name: 'VIX Fogo',
    category: 'legendary',
    imagePath: '/assets/vix/VIX_Fogo.png',
    haloColor: 'rgba(249, 115, 22, 0.42)',
    requirementText: 'Conclua uma sequência de 30 dias',
    isUnlocked: (s) => s.bestStreak >= 30,
    progressText: (s) => `${Math.min(30, s.bestStreak)}/30 dias`,
    progressRatio: (s) => clampPct(s.bestStreak, 30),
  },
  {
    id: 'lendario_super_vix',
    name: 'Lendário Super VIX',
    category: 'legendary',
    imagePath: '/assets/vix/Lendario_Super_VIX.png',
    haloColor: 'rgba(250, 204, 21, 0.44)',
    requirementText: 'Registre 50 treinos em Exercícios',
    isUnlocked: (s) => s.totalWorkouts >= 50,
    progressText: (s) => `${Math.min(50, s.totalWorkouts)}/50 treinos`,
    progressRatio: (s) => clampPct(s.totalWorkouts, 50),
  },
  {
    id: 'vix_freaky',
    name: 'VIX Freaky',
    category: 'legendary',
    imagePath: '/assets/vix/VIX_Freaky.png',
    haloColor: 'rgba(168, 85, 247, 0.42)',
    requirementText: 'Bata todas as metas do dia 15 vezes',
    isUnlocked: (s) => s.allDailyGoalsMetDays >= 15,
    progressText: (s) => `${Math.min(15, s.allDailyGoalsMetDays)}/15 dias`,
    progressRatio: (s) => clampPct(s.allDailyGoalsMetDays, 15),
  },
  {
    id: 'vix_divino',
    name: 'VIX Divino',
    category: 'legendary',
    imagePath: '/assets/vix/VIX_Divino.png',
    haloColor: 'rgba(232, 121, 249, 0.46)',
    requirementText: 'Alcance 100 dias de sequência',
    isUnlocked: (s) => s.bestStreak >= 100,
    progressText: (s) => `${Math.min(100, s.bestStreak)}/100 dias`,
    progressRatio: (s) => clampPct(s.bestStreak, 100),
  },
];

export function getVixAvatarById(avatarId?: string | null): VixAvatarDefinition {
  if (avatarId) {
    const match =
      VIX_CATALOG.find((item) => item.id === avatarId) ??
      SHOP_VIX_AVATARS.find((item) => item.id === avatarId);
    if (match) return match;
  }
  return VIX_CATALOG.find((item) => item.id === DEFAULT_VIX_AVATAR_ID) ?? VIX_CATALOG[0];
}

export function evaluateShopVixSkins(purchasedShopItems: readonly string[]): VixAvatarWithStatus[] {
  return SHOP_VIX_AVATARS.map((def) => {
    const unlocked = purchasedShopItems.includes(def.id);
    return {
      ...def,
      unlocked,
      progressLabel: unlocked ? 'Adquirido na Lojinha' : null,
      progressPct: unlocked ? 100 : 0,
    };
  });
}

export interface ComputeVixStatsInput {
  mealLogs: readonly DailyMealLog[];
  dailyHabits: readonly DailyHabitRecord[];
  exerciseEntries: readonly ExerciseEntry[];
  streakSummary: DailyStreakSummary;
  waterGoalMl?: number | null;
  habitGoals?: HabitReferenceGoals | null;
  activePlan?: NutritionPlan | null;
  userSex?: BiologicalSex;
  weeklyFlexDays?: readonly number[];
  weeklyFlexBonusKcal?: number;
}

const DEFAULT_FALLBACK_WATER_ML = 2000;

/**
 * Calcula estatísticas de desbloqueio dos avatares VIX exclusivamente a partir
 * dos dados locais isolados da conta atual.
 */
export function computeVixProgressStats(input: ComputeVixStatsInput): VixProgressStats {
  const effectiveWaterGoal =
    input.waterGoalMl && input.waterGoalMl > 0 ? input.waterGoalMl : DEFAULT_FALLBACK_WATER_ML;
  const effectiveStepsGoal =
    input.habitGoals?.stepsTarget && input.habitGoals.stepsTarget > 0
      ? input.habitGoals.stepsTarget
      : DEFAULT_HABIT_GOALS.steps;
  const effectiveSleepGoal =
    input.habitGoals?.sleepTargetHours && input.habitGoals.sleepTargetHours > 0
      ? input.habitGoals.sleepTargetHours
      : DEFAULT_HABIT_GOALS.sleepHours;

  const waterDays = new Set<string>();
  const stepsDays = new Set<string>();
  const sleepDays = new Set<string>();
  const habitByDate = new Map<string, DailyHabitRecord>();

  for (const h of input.dailyHabits) {
    habitByDate.set(h.date, h);
    if (h.waterMl >= effectiveWaterGoal) {
      waterDays.add(h.date);
    }
    if (h.steps >= effectiveStepsGoal) {
      stepsDays.add(h.date);
    }
    if (h.sleepHours !== null && Number.isFinite(h.sleepHours) && h.sleepHours > 0) {
      sleepDays.add(h.date);
    }
  }

  let runningWorkouts = 0;
  let martialArtsWorkouts = 0;
  const workoutDates = new Set<string>();

  for (const ex of input.exerciseEntries) {
    workoutDates.add(ex.date);
    if (ex.category === 'running') runningWorkouts += 1;
    if (ex.category === 'martial_arts') martialArtsWorkouts += 1;
  }

  // "Bater todas as metas do dia": alinhado com o sistema de medalhas
  // (calorias dentro de ±15% respeitando dias flexíveis + água + treino, passos ou sono)
  let allDailyGoalsMetDays = 0;
  const activePlan = input.activePlan ?? null;
  const flexDays = input.weeklyFlexDays ?? [];
  const flexBonus = input.weeklyFlexBonusKcal ?? 0;

  if (activePlan && activePlan.targetCalories > 0) {
    for (const log of input.mealLogs) {
      const totals = calculateDailyTotals(log.meals);
      if (totals.kcal <= 0) continue;
      const dayPlan = resolveDailyNutritionPlan(
        activePlan,
        input.userSex,
        log.date,
        flexDays,
        flexBonus,
      );
      const dayTarget = dayPlan?.targetCalories ?? activePlan.targetCalories;
      const caloriesOk = totals.kcal >= dayTarget * 0.85 && totals.kcal <= dayTarget * 1.15;
      if (!caloriesOk) continue;

      const habit = habitByDate.get(log.date);
      const waterOk = Boolean(habit && habit.waterMl >= effectiveWaterGoal);
      const sleepOk = Boolean(
        habit && habit.sleepHours !== null && habit.sleepHours >= effectiveSleepGoal,
      );
      const activityOk = Boolean(
        workoutDates.has(log.date) || (habit && habit.steps >= effectiveStepsGoal) || sleepOk,
      );
      if (waterOk && activityOk) {
        allDailyGoalsMetDays += 1;
      }
    }
  }

  return {
    waterGoalDays: waterDays.size,
    stepsGoalDays: stepsDays.size,
    sleepLoggedDays: sleepDays.size,
    totalWorkouts: input.exerciseEntries.length,
    runningWorkouts,
    martialArtsWorkouts,
    bestStreak: input.streakSummary.bestStreak,
    allDailyGoalsMetDays,
  };
}

export function evaluateVixCatalog(input: ComputeVixStatsInput): {
  stats: VixProgressStats;
  items: VixAvatarWithStatus[];
} {
  const stats = computeVixProgressStats(input);
  const items: VixAvatarWithStatus[] = VIX_CATALOG.map((def) => {
    const unlocked = def.isUnlocked(stats);
    return {
      ...def,
      unlocked,
      progressLabel: !unlocked && def.progressText ? def.progressText(stats) : null,
      progressPct: unlocked ? 100 : def.progressRatio ? def.progressRatio(stats) : 0,
    };
  });
  return { stats, items };
}

export function findClosestLockedVix(
  items: readonly VixAvatarWithStatus[],
): { name: string; progressLabel: string; progressPct: number } | null {
  const candidates = items
    .filter((item) => !item.unlocked && item.category !== 'shop' && item.progressLabel)
    .sort((a, b) => b.progressPct - a.progressPct);
  const top = candidates[0];
  if (!top || top.progressPct <= 0 || !top.progressLabel) return null;
  return {
    name: top.name,
    progressLabel: top.progressLabel,
    progressPct: top.progressPct,
  };
}
