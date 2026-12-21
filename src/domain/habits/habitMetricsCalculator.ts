import { diffISODays, isValidISODate, shiftISODate } from '@/domain/tracker/dateUtils';
import { calculateDailyTotals } from '@/domain/tracker/mealAggregator';
import type {
  DailyHabitRecord,
  DailyMealLog,
  HabitDailyChartPoint,
  HabitMetricsPeriod,
  HabitMetricsSummary,
  HabitWeeklyBucket,
  ISODateString,
  ResolvedHabitGoals,
  WeightEntry,
} from '@/domain/types';

export const HABIT_METRICS_PERIOD_DAYS: Record<'7d' | '30d' | '90d', number> = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
};

export function resolveMetricsWindow(
  period: HabitMetricsPeriod,
  endDate: ISODateString,
  candidateDates: readonly ISODateString[],
): { startDate: ISODateString; totalDays: number } {
  if (period !== 'all') {
    const totalDays = HABIT_METRICS_PERIOD_DAYS[period];
    return {
      totalDays,
      startDate: shiftISODate(endDate, -(totalDays - 1)),
    };
  }

  let earliest: ISODateString | null = null;
  for (const date of candidateDates) {
    if (!isValidISODate(date) || date > endDate) continue;
    if (earliest === null || date < earliest) {
      earliest = date;
    }
  }

  const totalDays = earliest
    ? Math.min(1825, Math.max(1, diffISODays(earliest, endDate) + 1))
    : 7;

  return {
    totalDays,
    startDate: shiftISODate(endDate, -(totalDays - 1)),
  };
}

export const DEFAULT_HABIT_GOALS = {
  waterMl: 2000,
  sleepHours: 7,
  steps: 8000,
} as const;

export interface BuildHabitMetricsInput {
  habitRecords: readonly DailyHabitRecord[];
  mealLogs: readonly DailyMealLog[];
  weightEntries: readonly WeightEntry[];
  goals: ResolvedHabitGoals;
  calorieTargetKcal: number | null;
  period: HabitMetricsPeriod;
  endDate: ISODateString;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Formata uma duração em horas decimais para leitura natural em português
 * (ex.: `7` -> `"7h"`, `7.5` -> `"7h 30min"`, `null` -> `"—"`).
 */
export function formatSleepDuration(hours: number | null): string {
  if (hours === null || !Number.isFinite(hours) || hours <= 0) {
    return '—';
  }
  const totalMinutes = Math.round(hours * 60);
  const wholeHours = Math.floor(totalMinutes / 60);
  const remainingMinutes = totalMinutes % 60;
  if (remainingMinutes === 0) {
    return `${wholeHours}h`;
  }
  return `${wholeHours}h ${String(remainingMinutes).padStart(2, '0')}min`;
}

function isWithinRange(
  date: ISODateString,
  startDate: ISODateString,
  endDate: ISODateString,
): boolean {
  return isValidISODate(date) && date >= startDate && date <= endDate;
}

/**
 * Calcula métricas consolidadas de hábitos diários (Hidratação, Sono e Passos),
 * cruzamento de rotina (calorias e peso) e blocos semanais para janelas móveis de 7, 30 ou 90 dias.
 *
 * Regras de integridade:
 * - Ignora registros futuros (`date > endDate`) ou anteriores à janela (`date < startDate`).
 * - Dias sem registro (ou valores zerados / `sleepHours: null | 0`) nunca distorcem as médias diárias.
 * - Proteção total contra divisão por zero (retorna `null` em médias e taxas quando `loggedDays === 0`).
 */
export function buildHabitMetricsSummary(input: BuildHabitMetricsInput): HabitMetricsSummary {
  const endDate = input.endDate;
  const candidateDates: ISODateString[] = [
    ...input.habitRecords.map((r) => r.date),
    ...input.mealLogs.map((l) => l.date),
    ...input.weightEntries.map((w) => w.date),
  ];
  const { startDate, totalDays } = resolveMetricsWindow(input.period, endDate, candidateDates);

  // Indexa registros dentro da janela por data local (deduplicando caso haja repetição)
  const habitsByDate = new Map<ISODateString, DailyHabitRecord>();
  for (const record of input.habitRecords) {
    if (!isWithinRange(record.date, startDate, endDate)) continue;
    const prev = habitsByDate.get(record.date);
    if (!prev || record.updatedAt >= prev.updatedAt) {
      habitsByDate.set(record.date, record);
    }
  }

  const kcalByDate = new Map<ISODateString, number>();
  for (const log of input.mealLogs) {
    if (!isWithinRange(log.date, startDate, endDate)) continue;
    const hasItems = log.meals.some((meal) => meal.items.length > 0);
    if (!hasItems) continue;
    const totals = calculateDailyTotals(log.meals);
    kcalByDate.set(log.date, totals.kcal);
  }

  const weightsInWindow: WeightEntry[] = [];
  const weightByDate = new Map<ISODateString, WeightEntry>();
  for (const entry of input.weightEntries) {
    if (!isWithinRange(entry.date, startDate, endDate)) continue;
    const prev = weightByDate.get(entry.date);
    if (!prev || entry.updatedAt >= prev.updatedAt) {
      weightByDate.set(entry.date, entry);
    }
  }
  for (const entry of weightByDate.values()) {
    weightsInWindow.push(entry);
  }
  weightsInWindow.sort((a, b) => a.date.localeCompare(b.date));

  // Agregação dos hábitos na janela
  let waterTotalMl = 0;
  let waterLoggedDays = 0;
  let waterGoalDays = 0;

  let sleepTotalHours = 0;
  let sleepLoggedDays = 0;
  let sleepGoalDays = 0;

  let stepsTotal = 0;
  let stepsLoggedDays = 0;
  let stepsGoalDays = 0;

  let habitActiveDays = 0;

  for (const record of habitsByDate.values()) {
    const hasWater = record.waterMl > 0;
    const hasSleep = record.sleepHours !== null && record.sleepHours > 0;
    const hasSteps = record.steps > 0;

    if (hasWater || hasSleep || hasSteps) {
      habitActiveDays += 1;
    }

    if (hasWater) {
      waterLoggedDays += 1;
      waterTotalMl += record.waterMl;
      if (record.waterMl >= input.goals.water.ml) {
        waterGoalDays += 1;
      }
    }

    if (hasSleep && record.sleepHours !== null) {
      sleepLoggedDays += 1;
      sleepTotalHours += record.sleepHours;
      if (record.sleepHours >= input.goals.sleep.hours) {
        sleepGoalDays += 1;
      }
    }

    if (hasSteps) {
      stepsLoggedDays += 1;
      stepsTotal += record.steps;
      if (record.steps >= input.goals.steps.steps) {
        stepsGoalDays += 1;
      }
    }
  }

  const hydration = {
    averageMl: waterLoggedDays > 0 ? Math.round(waterTotalMl / waterLoggedDays) : null,
    totalMl: Math.round(waterTotalMl),
    loggedDays: waterLoggedDays,
    daysMeetingGoal: waterGoalDays,
    goalHitRatePct:
      waterLoggedDays > 0 ? round1((waterGoalDays / waterLoggedDays) * 100) : null,
    consistencyRatePct: round1((waterLoggedDays / totalDays) * 100),
    goalMl: input.goals.water.ml,
    goalSource: input.goals.water.source,
  };

  const sleep = {
    averageHours: sleepLoggedDays > 0 ? round2(sleepTotalHours / sleepLoggedDays) : null,
    totalHours: round1(sleepTotalHours),
    loggedDays: sleepLoggedDays,
    daysMeetingGoal: sleepGoalDays,
    goalHitRatePct:
      sleepLoggedDays > 0 ? round1((sleepGoalDays / sleepLoggedDays) * 100) : null,
    consistencyRatePct: round1((sleepLoggedDays / totalDays) * 100),
    goalHours: input.goals.sleep.hours,
    goalSource: input.goals.sleep.source,
  };

  const steps = {
    averageSteps: stepsLoggedDays > 0 ? Math.round(stepsTotal / stepsLoggedDays) : null,
    totalSteps: Math.round(stepsTotal),
    loggedDays: stepsLoggedDays,
    daysMeetingGoal: stepsGoalDays,
    goalHitRatePct:
      stepsLoggedDays > 0 ? round1((stepsGoalDays / stepsLoggedDays) * 100) : null,
    consistencyRatePct: round1((stepsLoggedDays / totalDays) * 100),
    goalSteps: input.goals.steps.steps,
    goalSource: input.goals.steps.source,
  };

  // Cruzamento de rotina (calorias + peso + aderência)
  let totalKcal = 0;
  for (const kcal of kcalByDate.values()) {
    totalKcal += kcal;
  }
  const loggedMealDays = kcalByDate.size;
  const averageDailyKcal = loggedMealDays > 0 ? round1(totalKcal / loggedMealDays) : null;
  const calorieTargetKcal =
    input.calorieTargetKcal !== null && Number.isFinite(input.calorieTargetKcal)
      ? input.calorieTargetKcal
      : null;
  const calorieDeltaVsTarget =
    averageDailyKcal !== null && calorieTargetKcal !== null
      ? round1(averageDailyKcal - calorieTargetKcal)
      : null;

  const weighInsCount = weightsInWindow.length;
  const weightStartKg = weighInsCount > 0 ? weightsInWindow[0].weightKg : null;
  const weightEndKg = weighInsCount > 0 ? weightsInWindow[weighInsCount - 1].weightKg : null;
  const weightDeltaKg =
    weighInsCount >= 2 && weightStartKg !== null && weightEndKg !== null
      ? round1(weightEndKg - weightStartKg)
      : null;

  const availableHitRates = [
    hydration.goalHitRatePct,
    sleep.goalHitRatePct,
    steps.goalHitRatePct,
  ].filter((pct): pct is number => pct !== null);

  const overallGoalHitRatePct =
    availableHitRates.length > 0
      ? round1(availableHitRates.reduce((acc, val) => acc + val, 0) / availableHitRates.length)
      : null;

  // Blocos semanais de até 7 dias (estrutura pronta para séries/gráficos da v2.0.0)
  const weeklyBuckets: HabitWeeklyBucket[] = [];
  for (let offset = 0; offset < totalDays; offset += 7) {
    const bucketSize = Math.min(7, totalDays - offset);
    const bucketStart = shiftISODate(startDate, offset);
    const bucketEnd = shiftISODate(startDate, offset + bucketSize - 1);

    let bWaterSum = 0;
    let bWaterDays = 0;
    let bSleepSum = 0;
    let bSleepDays = 0;
    let bStepsSum = 0;
    let bStepsDays = 0;
    let bHabitDays = 0;
    let bKcalSum = 0;
    let bKcalDays = 0;
    let bEndWeight: number | null = null;

    for (let i = 0; i < bucketSize; i += 1) {
      const dateStr = shiftISODate(bucketStart, i);
      const habit = habitsByDate.get(dateStr);
      if (habit) {
        const w = habit.waterMl > 0;
        const sl = habit.sleepHours !== null && habit.sleepHours > 0;
        const st = habit.steps > 0;
        if (w || sl || st) bHabitDays += 1;
        if (w) {
          bWaterSum += habit.waterMl;
          bWaterDays += 1;
        }
        if (sl && habit.sleepHours !== null) {
          bSleepSum += habit.sleepHours;
          bSleepDays += 1;
        }
        if (st) {
          bStepsSum += habit.steps;
          bStepsDays += 1;
        }
      }

      const dayKcal = kcalByDate.get(dateStr);
      if (dayKcal !== undefined) {
        bKcalSum += dayKcal;
        bKcalDays += 1;
      }

      const dayWeight = weightByDate.get(dateStr);
      if (dayWeight) {
        bEndWeight = dayWeight.weightKg;
      }
    }

    weeklyBuckets.push({
      startDate: bucketStart,
      endDate: bucketEnd,
      totalDays: bucketSize,
      habitLoggedDays: bHabitDays,
      avgWaterMl: bWaterDays > 0 ? Math.round(bWaterSum / bWaterDays) : null,
      avgSleepHours: bSleepDays > 0 ? round2(bSleepSum / bSleepDays) : null,
      avgSteps: bStepsDays > 0 ? Math.round(bStepsSum / bStepsDays) : null,
      avgKcal: bKcalDays > 0 ? round1(bKcalSum / bKcalDays) : null,
      endWeightKg: bEndWeight,
    });
  }

  const dailyPoints: HabitDailyChartPoint[] = [];
  for (let offset = 0; offset < totalDays; offset += 1) {
    const date = shiftISODate(startDate, offset);
    const habit = habitsByDate.get(date);
    const waterMl = habit?.waterMl ?? 0;
    const sleepHours = habit?.sleepHours ?? null;
    const stepsCount = habit?.steps ?? 0;

    let loggedCount = 0;
    let goalsMetCount = 0;
    if (waterMl > 0) {
      loggedCount += 1;
      if (waterMl >= input.goals.water.ml) goalsMetCount += 1;
    }
    if (sleepHours !== null && sleepHours > 0) {
      loggedCount += 1;
      if (sleepHours >= input.goals.sleep.hours) goalsMetCount += 1;
    }
    if (stepsCount > 0) {
      loggedCount += 1;
      if (stepsCount >= input.goals.steps.steps) goalsMetCount += 1;
    }

    dailyPoints.push({
      date,
      waterMl,
      sleepHours,
      steps: stepsCount,
      goalsMetCount,
      loggedCount,
    });
  }

  return {
    period: input.period,
    startDate,
    endDate,
    totalDays,
    hasAnyHabitData: habitActiveDays > 0,
    hydration,
    sleep,
    steps,
    routineCorrelation: {
      averageDailyKcal,
      loggedMealDays,
      calorieTargetKcal,
      calorieDeltaVsTarget,
      weightStartKg,
      weightEndKg,
      weightDeltaKg,
      weighInsCount,
      habitActiveDays,
      overallGoalHitRatePct,
    },
    weeklyBuckets,
    dailyPoints,
  };
}
