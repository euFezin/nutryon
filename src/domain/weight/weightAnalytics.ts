import { METABOLIC_BOUNDS } from '@/domain/metabolic/calculator';
import type { ISODateString, WeightEntry, WeightGoals } from '@/domain/types';

export const MIN_ENTRIES_FOR_MOVING_AVERAGE = 3;
export const MOVING_AVERAGE_WINDOW_DAYS = 7;
export const MAX_WEIGHT_NOTES_LENGTH = 240;

export interface WeightChartPoint {
  id: string;
  date: ISODateString;
  weightKg: number;
  movingAverage7d: number | null;
  notes: string | null;
}

export interface WeightSummary {
  totalEntries: number;
  latestEntry: WeightEntry | null;
  currentWeightKg: number | null;
  effectiveInitialWeightKg: number | null;
  targetWeightKg: number | null;
  /** Diferença (atual - meta): positivo indica acima da meta; negativo indica abaixo. */
  differenceToGoalKg: number | null;
  /** Variação acumulada (atual - inicial). */
  totalChangeKg: number | null;
  latestMovingAverage7d: number | null;
  hasEnoughForMovingAverage: boolean;
  progressPercent: number | null;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function parseIsoDateToUtcDay(dateStr: ISODateString): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

export function validateWeightKg(weightKg: number): string | null {
  if (
    !Number.isFinite(weightKg) ||
    weightKg < METABOLIC_BOUNDS.minWeightKg ||
    weightKg > METABOLIC_BOUNDS.maxWeightKg
  ) {
    return `O peso deve estar entre ${METABOLIC_BOUNDS.minWeightKg} e ${METABOLIC_BOUNDS.maxWeightKg} kg.`;
  }
  return null;
}

export function normalizeWeightNotes(notes: string | null | undefined): string | null {
  if (!notes) return null;
  const cleaned = notes.trim().replace(/\s+/g, ' ');
  return cleaned.length > 0 ? cleaned : null;
}

export function validateWeightNotes(notes: string | null | undefined): string | null {
  const normalized = normalizeWeightNotes(notes);
  if (normalized && normalized.length > MAX_WEIGHT_NOTES_LENGTH) {
    return `As observações devem ter no máximo ${MAX_WEIGHT_NOTES_LENGTH} caracteres.`;
  }
  return null;
}

/**
 * Calcula a série ordenada cronologicamente com média móvel de 7 dias (janela de calendário
 * [data - 6 dias, data]). A média só é calculada quando existem ao menos 3 medições na janela,
 * evitando interpretações precipitadas com poucos pontos.
 */
export function buildWeightSeries(entries: WeightEntry[]): WeightChartPoint[] {
  const sortedAsc = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const dayNumbers = sortedAsc.map((entry) => parseIsoDateToUtcDay(entry.date));

  return sortedAsc.map((entry, index) => {
    const currentDay = dayNumbers[index];
    const windowStart = currentDay - (MOVING_AVERAGE_WINDOW_DAYS - 1);

    let sum = 0;
    let count = 0;

    for (let j = index; j >= 0; j -= 1) {
      if (dayNumbers[j] < windowStart) break;
      sum += sortedAsc[j].weightKg;
      count += 1;
    }

    const movingAverage7d =
      count >= MIN_ENTRIES_FOR_MOVING_AVERAGE ? round1(sum / count) : null;

    return {
      id: entry.id,
      date: entry.date,
      weightKg: entry.weightKg,
      movingAverage7d,
      notes: entry.notes,
    };
  });
}

export function calculateWeightSummary(
  entries: WeightEntry[],
  goals: WeightGoals,
): WeightSummary {
  const series = buildWeightSeries(entries);
  const oldest = series[0] ?? null;
  const latestPoint = series[series.length - 1] ?? null;
  const latestEntry = latestPoint
    ? (entries.find((e) => e.id === latestPoint.id) ?? null)
    : null;

  const currentWeightKg = latestPoint?.weightKg ?? null;
  const effectiveInitialWeightKg = goals.initialWeightKg ?? oldest?.weightKg ?? null;
  const targetWeightKg = goals.targetWeightKg ?? null;

  const differenceToGoalKg =
    currentWeightKg !== null && targetWeightKg !== null
      ? round1(currentWeightKg - targetWeightKg)
      : null;

  const totalChangeKg =
    currentWeightKg !== null && effectiveInitialWeightKg !== null
      ? round1(currentWeightKg - effectiveInitialWeightKg)
      : null;

  let progressPercent: number | null = null;
  if (
    currentWeightKg !== null &&
    effectiveInitialWeightKg !== null &&
    targetWeightKg !== null &&
    effectiveInitialWeightKg !== targetWeightKg
  ) {
    const totalDistance = targetWeightKg - effectiveInitialWeightKg;
    const covered = currentWeightKg - effectiveInitialWeightKg;
    const rawPct = (covered / totalDistance) * 100;
    progressPercent = Math.max(0, Math.min(100, Math.round(rawPct)));
  }

  const latestMovingAverage7d = latestPoint?.movingAverage7d ?? null;

  return {
    totalEntries: entries.length,
    latestEntry,
    currentWeightKg,
    effectiveInitialWeightKg,
    targetWeightKg,
    differenceToGoalKg,
    totalChangeKg,
    latestMovingAverage7d,
    hasEnoughForMovingAverage: latestMovingAverage7d !== null,
    progressPercent,
  };
}
