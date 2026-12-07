import { shiftISODate } from '@/domain/tracker/dateUtils';
import {
  calculateDailyTotals,
  type MacroTotals,
  type NutritionTargets,
} from '@/domain/tracker/mealAggregator';
import type { DailyMealLog, ISODateString } from '@/domain/types';

export type ReportPeriod = '7d' | '30d';

/**
 * Classificação heurística da qualidade do registro diário.
 * Importante: NÃO constitui prova definitiva de completude alimentar — um usuário
 * pode genuinamente consumir menos de 50% da meta em determinado dia.
 * O campo `confirmationSource` preserva compatibilidade futura com fechamento manual do dia.
 */
export type DayRecordQuality = 'empty' | 'partial_heuristic' | 'apparently_complete';

export type DayQualityReason =
  | 'no_items'
  | 'below_half_calorie_target'
  | 'single_meal_without_target'
  | 'meets_heuristic';

export type DayConfirmationSource = 'heuristic' | 'manual_closed';

export const PARTIAL_CALORIE_HEURISTIC_RATIO = 0.5;
export const TARGET_ADHERENCE_TOLERANCE_RATIO = 0.1;

export interface DailyNutritionReportPoint {
  date: ISODateString;
  totals: MacroTotals;
  itemCount: number;
  mealsWithItems: number;
  quality: DayRecordQuality;
  qualityReason: DayQualityReason;
  confirmationSource: DayConfirmationSource;
  calorieDeltaVsTarget: number | null;
  caloriePctOfTarget: number | null;
}

export interface MacroComparison {
  average: number;
  target: number | null;
  delta: number | null;
  percentOfTarget: number | null;
}

export interface NutritionReportSummary {
  period: ReportPeriod;
  startDate: ISODateString;
  endDate: ISODateString;
  totalDays: number;
  includePartialDaysInAverages: boolean;
  counts: {
    emptyDays: number;
    partialDays: number;
    apparentlyCompleteDays: number;
    loggedDays: number;
  };
  averagesApparentlyComplete: MacroTotals | null;
  averagesAllLogged: MacroTotals | null;
  effectiveAverages: MacroTotals | null;
  effectiveDayCount: number;
  comparison: {
    kcal: MacroComparison;
    proteinG: MacroComparison;
    carbsG: MacroComparison;
    fatG: MacroComparison;
  } | null;
  daysWithinTargetBand: number;
  days: DailyNutritionReportPoint[];
}

export interface BuildNutritionReportInput {
  logs: readonly DailyMealLog[];
  target: NutritionTargets | null;
  period: ReportPeriod;
  endDate: ISODateString;
  includePartialDaysInAverages?: boolean;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function classifyDayRecordQuality(params: {
  totals: MacroTotals;
  itemCount: number;
  mealsWithItems: number;
  targetCalories: number | null;
  manualClosed?: boolean;
}): {
  quality: DayRecordQuality;
  reason: DayQualityReason;
  confirmationSource: DayConfirmationSource;
} {
  if (params.itemCount === 0) {
    return {
      quality: 'empty',
      reason: 'no_items',
      confirmationSource: 'heuristic',
    };
  }

  if (params.manualClosed) {
    return {
      quality: 'apparently_complete',
      reason: 'meets_heuristic',
      confirmationSource: 'manual_closed',
    };
  }

  if (params.targetCalories !== null && params.targetCalories > 0) {
    if (params.totals.kcal < params.targetCalories * PARTIAL_CALORIE_HEURISTIC_RATIO) {
      return {
        quality: 'partial_heuristic',
        reason: 'below_half_calorie_target',
        confirmationSource: 'heuristic',
      };
    }

    return {
      quality: 'apparently_complete',
      reason: 'meets_heuristic',
      confirmationSource: 'heuristic',
    };
  }

  if (params.mealsWithItems < 2) {
    return {
      quality: 'partial_heuristic',
      reason: 'single_meal_without_target',
      confirmationSource: 'heuristic',
    };
  }

  return {
    quality: 'apparently_complete',
    reason: 'meets_heuristic',
    confirmationSource: 'heuristic',
  };
}

function computeAverageTotals(points: readonly DailyNutritionReportPoint[]): MacroTotals | null {
  if (points.length === 0) return null;

  let kcal = 0;
  let proteinG = 0;
  let carbsG = 0;
  let fatG = 0;

  for (const point of points) {
    kcal += point.totals.kcal;
    proteinG += point.totals.proteinG;
    carbsG += point.totals.carbsG;
    fatG += point.totals.fatG;
  }

  const count = points.length;
  return {
    kcal: Math.round(kcal / count),
    proteinG: round1(proteinG / count),
    carbsG: round1(carbsG / count),
    fatG: round1(fatG / count),
  };
}

function buildMacroComparison(average: number, target: number | null): MacroComparison {
  if (target === null || target <= 0) {
    return {
      average,
      target: null,
      delta: null,
      percentOfTarget: null,
    };
  }

  return {
    average,
    target,
    delta: round1(average - target),
    percentOfTarget: Math.round((average / target) * 100),
  };
}

export function buildNutritionReport(input: BuildNutritionReportInput): NutritionReportSummary {
  const totalDays = input.period === '7d' ? 7 : 30;
  const startDate = shiftISODate(input.endDate, -(totalDays - 1));
  const includePartial = input.includePartialDaysInAverages ?? false;
  const targetCalories = input.target ? input.target.targetCalories : null;

  const logsByDate = new Map<ISODateString, DailyMealLog>();
  for (const log of input.logs) {
    if (log.date >= startDate && log.date <= input.endDate) {
      logsByDate.set(log.date, log);
    }
  }

  const days: DailyNutritionReportPoint[] = [];
  for (let offset = 0; offset < totalDays; offset += 1) {
    const date = shiftISODate(startDate, offset);
    const log = logsByDate.get(date);

    const totals = log
      ? calculateDailyTotals(log.meals)
      : { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 };
    const itemCount = log
      ? log.meals.reduce((acc, meal) => acc + meal.items.length, 0)
      : 0;
    const mealsWithItems = log
      ? log.meals.filter((meal) => meal.items.length > 0).length
      : 0;

    const classification = classifyDayRecordQuality({
      totals,
      itemCount,
      mealsWithItems,
      targetCalories,
    });

    const calorieDeltaVsTarget =
      itemCount > 0 && targetCalories !== null ? Math.round(totals.kcal - targetCalories) : null;
    const caloriePctOfTarget =
      itemCount > 0 && targetCalories !== null && targetCalories > 0
        ? Math.round((totals.kcal / targetCalories) * 100)
        : null;

    days.push({
      date,
      totals,
      itemCount,
      mealsWithItems,
      quality: classification.quality,
      qualityReason: classification.reason,
      confirmationSource: classification.confirmationSource,
      calorieDeltaVsTarget,
      caloriePctOfTarget,
    });
  }

  const emptyPoints = days.filter((d) => d.quality === 'empty');
  const partialPoints = days.filter((d) => d.quality === 'partial_heuristic');
  const apparentlyCompletePoints = days.filter((d) => d.quality === 'apparently_complete');
  const loggedPoints = days.filter((d) => d.quality !== 'empty');

  const averagesApparentlyComplete = computeAverageTotals(apparentlyCompletePoints);
  const averagesAllLogged = computeAverageTotals(loggedPoints);

  const effectivePoints = includePartial ? loggedPoints : apparentlyCompletePoints;
  const effectiveAverages = includePartial ? averagesAllLogged : averagesApparentlyComplete;

  const comparison = effectiveAverages
    ? {
        kcal: buildMacroComparison(effectiveAverages.kcal, input.target?.targetCalories ?? null),
        proteinG: buildMacroComparison(effectiveAverages.proteinG, input.target?.proteinG ?? null),
        carbsG: buildMacroComparison(effectiveAverages.carbsG, input.target?.carbsG ?? null),
        fatG: buildMacroComparison(effectiveAverages.fatG, input.target?.fatG ?? null),
      }
    : null;

  const daysWithinTargetBand =
    targetCalories !== null && targetCalories > 0
      ? apparentlyCompletePoints.filter(
          (day) =>
            Math.abs(day.totals.kcal - targetCalories) <=
            targetCalories * TARGET_ADHERENCE_TOLERANCE_RATIO,
        ).length
      : 0;

  return {
    period: input.period,
    startDate,
    endDate: input.endDate,
    totalDays,
    includePartialDaysInAverages: includePartial,
    counts: {
      emptyDays: emptyPoints.length,
      partialDays: partialPoints.length,
      apparentlyCompleteDays: apparentlyCompletePoints.length,
      loggedDays: loggedPoints.length,
    },
    averagesApparentlyComplete,
    averagesAllLogged,
    effectiveAverages,
    effectiveDayCount: effectivePoints.length,
    comparison,
    daysWithinTargetBand,
    days,
  };
}
