import { DEFAULT_EXERCISE_WEEKLY_DAYS_GOAL } from '@/domain/exercises/exerciseCalculator';
import { expandMuscleGroupsToDetailed } from '@/domain/exercises/muscleGroups';
import { resolveEntryMuscleGroups } from '@/domain/exercises/muscleRecovery';
import { resolveDailyNutritionPlan } from '@/domain/metabolic/weeklyCalorieBank';
import { hasValidMealActivity } from '@/domain/streak/streakCalculator';
import { diffISODays, shiftISODate } from '@/domain/tracker/dateUtils';
import { calculateDailyTotals } from '@/domain/tracker/mealAggregator';
import type {
  BiologicalSex,
  DailyHabitRecord,
  DailyMealLog,
  ExerciseEntry,
  ExerciseWeeklyScore,
  ISODateString,
  NutritionPlan,
  NutritionWeeklyScore,
  ScorePillarSummary,
  ScoreTierKey,
  WeeklyExerciseRoutine,
  WeeklyScoresSummary,
} from '@/domain/types';

export interface BuildWeeklyScoresInput {
  todayIso: ISODateString;
  mealLogs: readonly DailyMealLog[];
  activePlan: NutritionPlan | null;
  userSex?: BiologicalSex;
  dailyHabits: readonly DailyHabitRecord[];
  waterGoalMl: number;
  exerciseEntries: readonly ExerciseEntry[];
  weeklyDaysGoal: number;
  weeklyExerciseRoutine: WeeklyExerciseRoutine;
  weeklyFlexDays?: readonly number[];
  weeklyFlexBonusKcal?: number;
  /** Mapa opcional `${foodSource}:${foodId}` (ou `${foodId}`) -> score `0..100` calculado via `calculateFoodHealthScore`. */
  foodScoresByKey?: ReadonlyMap<string, number | null>;
}

const SCORE_TIERS: ReadonlyArray<{
  min: number;
  tier: Exclude<ScoreTierKey, 'empty'>;
  label: string;
}> = [
  { min: 85, tier: 'excellent', label: 'Excelente' },
  { min: 70, tier: 'very_good', label: 'Muito bom' },
  { min: 50, tier: 'regular', label: 'Regular' },
  { min: 0, tier: 'attention', label: 'Em atenção' },
];

export function resolveScoreTier(score: number | null): { tier: ScoreTierKey; label: string } {
  if (score === null || !Number.isFinite(score)) {
    return { tier: 'empty', label: 'Sem dados recentes' };
  }
  const rounded = Math.round(score);
  for (const item of SCORE_TIERS) {
    if (rounded >= item.min) {
      return { tier: item.tier, label: item.label };
    }
  }
  return { tier: 'attention', label: 'Em atenção' };
}

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function scoreCaloricAdherenceRatio(consumedKcal: number, targetKcal: number): number {
  if (targetKcal <= 0) return 60;
  const deviation = Math.abs(consumedKcal - targetKcal) / targetKcal;
  if (deviation <= 0.1) return 100;
  if (deviation <= 0.35) {
    return 100 - ((deviation - 0.1) / 0.25) * 60;
  }
  if (deviation < 0.75) {
    return 40 - ((deviation - 0.35) / 0.4) * 40;
  }
  return 0;
}

function scoreMacroDay(
  totals: { kcal: number; proteinG: number; carbsG: number; fatG: number },
  target: { proteinG: number; carbsG: number; fatG: number } | null,
): number {
  if (target && target.proteinG > 0) {
    const protRatio = totals.proteinG / target.proteinG;
    let proteinScore: number;
    if (protRatio >= 0.85 && protRatio <= 1.25) {
      proteinScore = 100;
    } else if (protRatio < 0.85) {
      proteinScore = Math.max(0, (protRatio / 0.85) * 100);
    } else {
      proteinScore = Math.max(60, 100 - (protRatio - 1.25) * 50);
    }

    const scoreRatio = (actual: number, goal: number) => {
      if (goal <= 0) return 75;
      const dev = Math.abs(actual - goal) / goal;
      if (dev <= 0.15) return 100;
      return Math.max(20, 100 - (dev - 0.15) * 130);
    };

    const balanceScore = (scoreRatio(totals.carbsG, target.carbsG) + scoreRatio(totals.fatG, target.fatG)) / 2;
    return proteinScore * 0.6 + balanceScore * 0.4;
  }

  // Sem plano cadastrado: avalia distribuição calórica saudável (AMDR simplificado)
  if (totals.kcal <= 0) return 50;
  const protShare = (totals.proteinG * 4) / totals.kcal;
  const fatShare = (totals.fatG * 9) / totals.kcal;
  const protScore = protShare >= 0.2 ? 95 : Math.max(40, (protShare / 0.2) * 95);
  const fatScore = fatShare >= 0.18 && fatShare <= 0.38 ? 90 : 60;
  return protScore * 0.6 + fatScore * 0.4;
}

export function buildNutritionWeeklyScore(input: {
  windowDates: readonly ISODateString[];
  mealLogs: readonly DailyMealLog[];
  activePlan: NutritionPlan | null;
  userSex?: BiologicalSex;
  dailyHabits: readonly DailyHabitRecord[];
  waterGoalMl: number;
  weeklyFlexDays: readonly number[];
  weeklyFlexBonusKcal: number;
  foodScoresByKey?: ReadonlyMap<string, number | null>;
}): NutritionWeeklyScore {
  const windowSet = new Set(input.windowDates);
  const logsInWindow = input.mealLogs.filter(
    (log) => windowSet.has(log.date) && hasValidMealActivity(log),
  );

  if (logsInWindow.length === 0) {
    return {
      score: null,
      tier: 'empty',
      tierLabel: 'Sem dados recentes',
      loggedDaysCount: 0,
      windowDays: input.windowDates.length,
      meanCalories: null,
      meanQualityScore: null,
      pillars: [],
    };
  }

  const habitsByDate = new Map<ISODateString, DailyHabitRecord>();
  for (const h of input.dailyHabits) {
    if (windowSet.has(h.date)) {
      habitsByDate.set(h.date, h);
    }
  }

  let totalCaloricScore = 0;
  let totalMacroScore = 0;
  let totalKcal = 0;
  let qualityWeightedSum = 0;
  let qualityWeightTotal = 0;

  for (const log of logsInWindow) {
    const totals = calculateDailyTotals(log.meals);
    totalKcal += totals.kcal;

    const resolvedPlan = input.activePlan
      ? resolveDailyNutritionPlan(
          input.activePlan,
          input.userSex,
          log.date,
          input.weeklyFlexDays,
          input.weeklyFlexBonusKcal,
        )
      : null;

    totalCaloricScore += resolvedPlan
      ? scoreCaloricAdherenceRatio(totals.kcal, resolvedPlan.targetCalories)
      : 60;

    totalMacroScore += scoreMacroDay(
      totals,
      resolvedPlan
        ? {
            proteinG: resolvedPlan.proteinG,
            carbsG: resolvedPlan.carbsG,
            fatG: resolvedPlan.fatG,
          }
        : null,
    );

    if (input.foodScoresByKey) {
      for (const meal of log.meals) {
        for (const item of meal.items) {
          const compoundKey = `${item.foodSource ?? 'taco'}:${item.foodId}`;
          const itemScore =
            input.foodScoresByKey.get(compoundKey) ?? input.foodScoresByKey.get(item.foodId);
          if (typeof itemScore === 'number' && Number.isFinite(itemScore)) {
            const weight = Math.max(30, item.kcal);
            qualityWeightedSum += itemScore * weight;
            qualityWeightTotal += weight;
          }
        }
      }
    }
  }

  const adherenceScore = clampScore(totalCaloricScore / logsInWindow.length);
  const meanQuality =
    qualityWeightTotal > 0 ? clampScore(qualityWeightedSum / qualityWeightTotal) : null;
  const qualityScore = meanQuality ?? 55;
  const macroScore = clampScore(totalMacroScore / logsInWindow.length);

  const safeWaterGoal = Math.max(500, input.waterGoalMl || 2000);
  let hydrationSum = 0;
  for (const date of input.windowDates) {
    const rec = habitsByDate.get(date);
    if (rec && rec.waterMl > 0) {
      hydrationSum += Math.min(1, rec.waterMl / safeWaterGoal) * 100;
    }
  }
  const hydrationMean = hydrationSum / input.windowDates.length;
  const consistencyRatio = (logsInWindow.length / input.windowDates.length) * 100;
  const hydrationConsistencyScore = clampScore(consistencyRatio * 0.5 + hydrationMean * 0.5);

  const totalScore = clampScore(
    adherenceScore * 0.4 +
      qualityScore * 0.3 +
      macroScore * 0.2 +
      hydrationConsistencyScore * 0.1,
  );
  const { tier, label } = resolveScoreTier(totalScore);

  const pillars: ScorePillarSummary[] = [
    {
      id: 'caloric_adherence',
      label: 'Aderência calórica',
      weightPct: 40,
      score: adherenceScore,
      detail: input.activePlan
        ? `${logsInWindow.length} ${logsInWindow.length === 1 ? 'dia avaliado' : 'dias avaliados'} considerando dias flexíveis`
        : 'Defina uma meta nutricional para precisão completa',
    },
    {
      id: 'food_quality',
      label: 'Qualidade dos alimentos',
      weightPct: 30,
      score: qualityScore,
      detail:
        meanQuality !== null
          ? `Score médio dos alimentos: ${meanQuality}/100`
          : 'Base estimada por registros disponíveis na semana',
    },
    {
      id: 'macro_balance',
      label: 'Equilíbrio de macros',
      weightPct: 20,
      score: macroScore,
      detail: input.activePlan
        ? 'Proteína e distribuição de carboidratos/gorduras frente à meta'
        : 'Proporção energética estimada de proteína e gorduras',
    },
    {
      id: 'hydration_consistency',
      label: 'Hidratação e consistência',
      weightPct: 10,
      score: hydrationConsistencyScore,
      detail: `${logsInWindow.length}/${input.windowDates.length} dias registrados · ${Math.round(hydrationMean)}% da meta de água`,
    },
  ];

  return {
    score: totalScore,
    tier,
    tierLabel: label,
    loggedDaysCount: logsInWindow.length,
    windowDays: input.windowDates.length,
    meanCalories: Math.round(totalKcal / logsInWindow.length),
    meanQualityScore: meanQuality,
    pillars,
  };
}

export function buildExerciseWeeklyScore(input: {
  todayIso: ISODateString;
  windowDates: readonly ISODateString[];
  entries: readonly ExerciseEntry[];
  weeklyDaysGoal: number;
  weeklyExerciseRoutine: WeeklyExerciseRoutine;
}): ExerciseWeeklyScore {
  const windowSet = new Set(input.windowDates);
  const entries7d = input.entries.filter((entry) => windowSet.has(entry.date));

  let routineWorkoutDays = 0;
  for (let day = 0; day <= 6; day += 1) {
    if (input.weeklyExerciseRoutine[day as 0 | 1 | 2 | 3 | 4 | 5 | 6]?.kind === 'workout') {
      routineWorkoutDays += 1;
    }
  }
  const effectiveGoal = Math.max(
    1,
    Math.min(7, routineWorkoutDays > 0 ? routineWorkoutDays : input.weeklyDaysGoal || DEFAULT_EXERCISE_WEEKLY_DAYS_GOAL),
  );

  if (entries7d.length === 0) {
    return {
      score: null,
      tier: 'empty',
      tierLabel: 'Sem treinos recentes',
      sessionsCount: 0,
      activeDaysCount: 0,
      weeklyGoalDays: effectiveGoal,
      totalMinutes: 0,
      totalEstimatedKcal: 0,
      pillars: [],
    };
  }

  const activeDateSet = new Set<ISODateString>();
  const categories = new Set<string>();
  const muscles = new Set<string>();
  let totalMinutes = 0;
  let totalKcal = 0;
  let sessionsWithKcal = 0;
  let latestWorkoutDate: ISODateString = entries7d[0].date;

  for (const entry of entries7d) {
    activeDateSet.add(entry.date);
    if (entry.date > latestWorkoutDate) {
      latestWorkoutDate = entry.date;
    }
    categories.add(entry.category);
    totalMinutes += entry.durationMinutes;
    if (entry.estimatedKcal !== null && Number.isFinite(entry.estimatedKcal)) {
      totalKcal += entry.estimatedKcal;
      sessionsWithKcal += 1;
    }
    for (const m of expandMuscleGroupsToDetailed(resolveEntryMuscleGroups(entry))) {
      muscles.add(m);
    }
  }

  // 1. Frequência vs meta/rotina (45%)
  const frequencyScore = clampScore((activeDateSet.size / effectiveGoal) * 100);

  // 2. Consistência recente sem longos hiatos (30%)
  let currentGap = 0;
  let maxGap = 0;
  for (const isoDate of input.windowDates) {
    const [y, m, d] = isoDate.split('-').map(Number);
    const weekday = new Date(y, m - 1, d).getDay() as 0 | 1 | 2 | 3 | 4 | 5 | 6;
    const isScheduledRest = input.weeklyExerciseRoutine[weekday]?.kind === 'rest';
    if (activeDateSet.has(isoDate) || isScheduledRest) {
      currentGap = 0;
    } else {
      currentGap += 1;
      if (currentGap > maxGap) maxGap = currentGap;
    }
  }
  const daysSinceLast = Math.max(0, diffISODays(latestWorkoutDate, input.todayIso));
  let consistencyScore = 100;
  if (maxGap === 2) consistencyScore = 90;
  else if (maxGap === 3) consistencyScore = 74;
  else if (maxGap === 4) consistencyScore = 54;
  else if (maxGap === 5) consistencyScore = 34;
  else if (maxGap >= 6) consistencyScore = 18;
  if (daysSinceLast >= 4) {
    consistencyScore = Math.min(consistencyScore, 62);
  }

  // 3. Duração média / gasto energético (15%)
  const avgDuration = totalMinutes / entries7d.length;
  const durationPart = Math.min(100, (avgDuration / 45) * 82 + (totalMinutes / 150) * 18);
  let durationEnergyScore: number;
  if (sessionsWithKcal > 0) {
    const avgKcal = totalKcal / sessionsWithKcal;
    const kcalPart = Math.min(100, (avgKcal / 250) * 100);
    durationEnergyScore = clampScore(durationPart * 0.7 + kcalPart * 0.3);
  } else {
    durationEnergyScore = clampScore(durationPart);
  }

  // 4. Variedade de tipos / grupos musculares (10%)
  let varietyScore = 50;
  if (categories.size >= 3 || muscles.size >= 5) {
    varietyScore = 100;
  } else if (categories.size === 2 || muscles.size >= 2) {
    varietyScore = 78;
  }

  const totalScore = clampScore(
    frequencyScore * 0.45 +
      consistencyScore * 0.3 +
      durationEnergyScore * 0.15 +
      varietyScore * 0.1,
  );
  const { tier, label } = resolveScoreTier(totalScore);

  const pillars: ScorePillarSummary[] = [
    {
      id: 'weekly_frequency',
      label: 'Frequência semanal',
      weightPct: 45,
      score: frequencyScore,
      detail: `${activeDateSet.size} de ${effectiveGoal} ${effectiveGoal === 1 ? 'dia planejado' : 'dias planejados'}`,
    },
    {
      id: 'recent_consistency',
      label: 'Consistência recente',
      weightPct: 30,
      score: consistencyScore,
      detail:
        daysSinceLast === 0
          ? 'Treinou hoje · sem hiatos longos'
          : `Última sessão há ${daysSinceLast} ${daysSinceLast === 1 ? 'dia' : 'dias'} (maior hiato: ${maxGap}d)`,
    },
    {
      id: 'duration_energy',
      label: 'Duração e gasto',
      weightPct: 15,
      score: durationEnergyScore,
      detail:
        sessionsWithKcal > 0
          ? `Média de ${Math.round(avgDuration)} min/sessão · ~${Math.round(totalKcal).toLocaleString('pt-BR')} kcal`
          : `Média de ${Math.round(avgDuration)} min/sessão · ${totalMinutes} min totais`,
    },
    {
      id: 'variety',
      label: 'Variedade de estímulos',
      weightPct: 10,
      score: varietyScore,
      detail:
        muscles.size > 0
          ? `${categories.size} ${categories.size === 1 ? 'modalidade' : 'modalidades'} · ${muscles.size} grupos musculares`
          : `${categories.size} ${categories.size === 1 ? 'modalidade registrada' : 'modalidades registradas'}`,
    },
  ];

  return {
    score: totalScore,
    tier,
    tierLabel: label,
    sessionsCount: entries7d.length,
    activeDaysCount: activeDateSet.size,
    weeklyGoalDays: effectiveGoal,
    totalMinutes: Math.round(totalMinutes),
    totalEstimatedKcal: Math.round(totalKcal),
    pillars,
  };
}

export function buildWeeklyWindowDates(todayIso: ISODateString): ISODateString[] {
  const windowDates: ISODateString[] = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    windowDates.push(shiftISODate(todayIso, offset));
  }
  return windowDates;
}

export function buildWeeklyScoresSummary(input: BuildWeeklyScoresInput): WeeklyScoresSummary {
  const windowDates = buildWeeklyWindowDates(input.todayIso);

  const nutrition = buildNutritionWeeklyScore({
    windowDates,
    mealLogs: input.mealLogs,
    activePlan: input.activePlan,
    userSex: input.userSex,
    dailyHabits: input.dailyHabits,
    waterGoalMl: input.waterGoalMl,
    weeklyFlexDays: input.weeklyFlexDays ?? [],
    weeklyFlexBonusKcal: input.weeklyFlexBonusKcal ?? 0,
    foodScoresByKey: input.foodScoresByKey,
  });

  const exercises = buildExerciseWeeklyScore({
    todayIso: input.todayIso,
    windowDates,
    entries: input.exerciseEntries,
    weeklyDaysGoal: input.weeklyDaysGoal,
    weeklyExerciseRoutine: input.weeklyExerciseRoutine,
  });

  return {
    windowStart: windowDates[0],
    windowEnd: windowDates[windowDates.length - 1],
    nutrition,
    exercises,
  };
}
