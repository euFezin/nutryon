import { getExerciseCategoryLabel } from '@/domain/exercises/exerciseCalculator';
import { resolveMetricsWindow } from '@/domain/habits/habitMetricsCalculator';
import { isValidISODate, shiftISODate } from '@/domain/tracker/dateUtils';
import type {
  ExerciseCategory,
  ExerciseCategoryDistribution,
  ExerciseEntry,
  ExerciseMetricsPeriod,
  ExerciseMetricsSummary,
  ExerciseWeeklyBucket,
  ISODateString,
} from '@/domain/types';

export interface BuildExerciseMetricsInput {
  entries: readonly ExerciseEntry[];
  period: ExerciseMetricsPeriod;
  endDate: ISODateString;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function isWithinRange(
  date: ISODateString,
  startDate: ISODateString,
  endDate: ISODateString,
): boolean {
  return isValidISODate(date) && date >= startDate && date <= endDate;
}

/**
 * Formata minutos totais em texto legível em português
 * (ex.: `45` -> `"45 min"`, `90` -> `"1h 30min"`, `120` -> `"2h"`, `0` / `null` -> `"—"`).
 */
export function formatExerciseDuration(minutes: number | null): string {
  if (minutes === null || !Number.isFinite(minutes) || minutes <= 0) {
    return '—';
  }

  const rounded = Math.round(minutes);
  const hours = Math.floor(rounded / 60);
  const remainingMinutes = rounded % 60;

  if (hours === 0) {
    return `${remainingMinutes} min`;
  }
  if (remainingMinutes === 0) {
    return `${hours}h`;
  }
  return `${hours}h ${String(remainingMinutes).padStart(2, '0')}min`;
}

/**
 * Calcula métricas consolidadas de exercícios para janelas móveis de 7, 30 ou 90 dias.
 *
 * Regras de integridade:
 * - Ignora registros futuros (`date > endDate`) e anteriores à janela (`date < startDate`).
 * - Suporta múltiplos registros no mesmo dia (`activeDays` conta datas únicas; `sessionsCount` conta todas as sessões).
 * - Sessões sem estimativa calórica (`estimatedKcal: null`) não distorcem `averageEstimatedKcalPerSession`.
 * - Proteção total contra divisão por zero em períodos vazios.
 */
export function buildExerciseMetricsSummary(
  input: BuildExerciseMetricsInput,
): ExerciseMetricsSummary {
  const endDate = input.endDate;
  const { startDate, totalDays } = resolveMetricsWindow(
    input.period,
    endDate,
    input.entries.map((entry) => entry.date),
  );

  const entriesInRange = input.entries.filter((entry) =>
    isWithinRange(entry.date, startDate, endDate),
  );

  const activeDateSet = new Set<ISODateString>();
  const entriesByDate = new Map<ISODateString, ExerciseEntry[]>();
  const categoryAccumulator = new Map<
    ExerciseCategory,
    { sessionsCount: number; totalDurationMinutes: number; totalEstimatedKcal: number }
  >();

  let totalDurationMinutes = 0;
  let totalDistanceKm = 0;
  let totalEstimatedKcal = 0;
  let sessionsWithEstimate = 0;
  let sessionsWithoutEstimate = 0;

  for (const entry of entriesInRange) {
    activeDateSet.add(entry.date);

    const dayList = entriesByDate.get(entry.date);
    if (dayList) {
      dayList.push(entry);
    } else {
      entriesByDate.set(entry.date, [entry]);
    }

    totalDurationMinutes += entry.durationMinutes;
    if (entry.distanceKm !== null && Number.isFinite(entry.distanceKm)) {
      totalDistanceKm += entry.distanceKm;
    }

    if (entry.estimatedKcal !== null && Number.isFinite(entry.estimatedKcal)) {
      totalEstimatedKcal += entry.estimatedKcal;
      sessionsWithEstimate += 1;
    } else {
      sessionsWithoutEstimate += 1;
    }

    const currentCategory = categoryAccumulator.get(entry.category) ?? {
      sessionsCount: 0,
      totalDurationMinutes: 0,
      totalEstimatedKcal: 0,
    };
    currentCategory.sessionsCount += 1;
    currentCategory.totalDurationMinutes += entry.durationMinutes;
    if (entry.estimatedKcal !== null && Number.isFinite(entry.estimatedKcal)) {
      currentCategory.totalEstimatedKcal += entry.estimatedKcal;
    }
    categoryAccumulator.set(entry.category, currentCategory);
  }

  const sessionsCount = entriesInRange.length;
  const activeDays = activeDateSet.size;
  const weeksInWindow = totalDays / 7;

  const categoryDistribution: ExerciseCategoryDistribution[] = Array.from(
    categoryAccumulator.entries(),
  )
    .map(([category, acc]) => ({
      category,
      label: getExerciseCategoryLabel(category),
      sessionsCount: acc.sessionsCount,
      totalDurationMinutes: round1(acc.totalDurationMinutes),
      totalEstimatedKcal: Math.round(acc.totalEstimatedKcal),
      durationSharePct:
        totalDurationMinutes > 0
          ? round1((acc.totalDurationMinutes / totalDurationMinutes) * 100)
          : 0,
      sessionsSharePct:
        sessionsCount > 0 ? round1((acc.sessionsCount / sessionsCount) * 100) : 0,
    }))
    .sort((a, b) => {
      if (b.totalDurationMinutes !== a.totalDurationMinutes) {
        return b.totalDurationMinutes - a.totalDurationMinutes;
      }
      if (b.sessionsCount !== a.sessionsCount) {
        return b.sessionsCount - a.sessionsCount;
      }
      return a.label.localeCompare(b.label, 'pt-BR');
    });

  // Agrupamento cronológico em blocos semanais de até 7 dias (mesma convenção de HabitWeeklyBucket)
  const weeklyBuckets: ExerciseWeeklyBucket[] = [];
  let offset = 0;
  while (offset < totalDays) {
    const chunkSize = Math.min(7, totalDays - offset);
    const bucketStart = shiftISODate(startDate, offset);
    const bucketEnd = shiftISODate(bucketStart, chunkSize - 1);

    let bucketActiveDays = 0;
    let bucketSessions = 0;
    let bucketDuration = 0;
    let bucketDistance = 0;
    let bucketKcal = 0;

    for (let i = 0; i < chunkSize; i++) {
      const dateKey = shiftISODate(bucketStart, i);
      const dayEntries = entriesByDate.get(dateKey);
      if (!dayEntries || dayEntries.length === 0) continue;

      bucketActiveDays += 1;
      bucketSessions += dayEntries.length;
      for (const entry of dayEntries) {
        bucketDuration += entry.durationMinutes;
        if (entry.distanceKm !== null && Number.isFinite(entry.distanceKm)) {
          bucketDistance += entry.distanceKm;
        }
        if (entry.estimatedKcal !== null && Number.isFinite(entry.estimatedKcal)) {
          bucketKcal += entry.estimatedKcal;
        }
      }
    }

    weeklyBuckets.push({
      startDate: bucketStart,
      endDate: bucketEnd,
      totalDays: chunkSize,
      activeDays: bucketActiveDays,
      sessionsCount: bucketSessions,
      totalDurationMinutes: round1(bucketDuration),
      totalDistanceKm: round2(bucketDistance),
      totalEstimatedKcal: Math.round(bucketKcal),
    });

    offset += chunkSize;
  }

  return {
    period: input.period,
    startDate,
    endDate,
    totalDays,
    hasAnyExerciseData: sessionsCount > 0,
    sessionsCount,
    activeDays,
    consistencyRatePct: round1((activeDays / totalDays) * 100),
    totalDurationMinutes: round1(totalDurationMinutes),
    averageDurationPerSessionMinutes:
      sessionsCount > 0 ? round1(totalDurationMinutes / sessionsCount) : null,
    averageDurationPerActiveDayMinutes:
      activeDays > 0 ? round1(totalDurationMinutes / activeDays) : null,
    averageSessionsPerWeek: round1(sessionsCount / weeksInWindow),
    averageActiveDaysPerWeek: round1(activeDays / weeksInWindow),
    totalDistanceKm: round2(totalDistanceKm),
    totalEstimatedKcal: Math.round(totalEstimatedKcal),
    averageEstimatedKcalPerSession:
      sessionsWithEstimate > 0 ? Math.round(totalEstimatedKcal / sessionsWithEstimate) : null,
    sessionsWithEstimate,
    sessionsWithoutEstimate,
    categoryDistribution,
    weeklyBuckets,
  };
}
