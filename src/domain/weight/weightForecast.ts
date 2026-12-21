import { diffISODays } from '@/domain/tracker/dateUtils';
import type { WeightChartPoint } from './weightAnalytics';

export type WeightForecastStatus =
  | 'no_target'
  | 'insufficient_data'
  | 'already_reached'
  | 'stalled_or_wrong_direction'
  | 'on_track';

export interface WeightGoalForecast {
  status: WeightForecastStatus;
  remainingKg: number | null;
  weeklyRateKg: number | null;
  estimatedWeeks: number | null;
  label: string;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Estima quantas semanas restam para atingir `targetWeightKg` com base
 * na tendência recente (janela de até 28 dias, ou maior intervalo disponível >= 1 dia).
 */
export function calculateWeightGoalForecast(
  points: readonly WeightChartPoint[],
  targetWeightKg: number | null,
): WeightGoalForecast {
  if (targetWeightKg === null || !Number.isFinite(targetWeightKg) || targetWeightKg <= 0) {
    return {
      status: 'no_target',
      remainingKg: null,
      weeklyRateKg: null,
      estimatedWeeks: null,
      label: 'Defina uma meta de peso',
    };
  }

  if (points.length === 0) {
    return {
      status: 'insufficient_data',
      remainingKg: null,
      weeklyRateKg: null,
      estimatedWeeks: null,
      label: 'Registre pesagens para calcular',
    };
  }

  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  const latest = sorted[sorted.length - 1];
  const diffKg = targetWeightKg - latest.weightKg;
  const remainingKg = round1(Math.abs(diffKg));

  if (Math.abs(diffKg) <= 0.2) {
    return {
      status: 'already_reached',
      remainingKg: 0,
      weeklyRateKg: null,
      estimatedWeeks: 0,
      label: 'Meta alcançada',
    };
  }

  if (sorted.length < 2) {
    return {
      status: 'insufficient_data',
      remainingKg,
      weeklyRateKg: null,
      estimatedWeeks: null,
      label: 'Registre ao menos 2 pesagens',
    };
  }

  // Usa o ponto mais antigo dentro dos últimos 28 dias (ou o penúltimo se o histórico for maior sem pontos nos últimos 28d)
  let anchor = sorted[0];
  for (const point of sorted) {
    const daysToLatest = diffISODays(point.date, latest.date);
    if (daysToLatest <= 28 && daysToLatest >= 1) {
      anchor = point;
      break;
    }
  }

  const spanDays = diffISODays(anchor.date, latest.date);
  if (spanDays <= 0) {
    return {
      status: 'insufficient_data',
      remainingKg,
      weeklyRateKg: null,
      estimatedWeeks: null,
      label: 'Registre em datas diferentes',
    };
  }

  const deltaKg = latest.weightKg - anchor.weightKg;
  const weeklyRateKg = deltaKg / (spanDays / 7);

  if (Math.abs(weeklyRateKg) < 0.05 || diffKg * weeklyRateKg <= 0) {
    return {
      status: 'stalled_or_wrong_direction',
      remainingKg,
      weeklyRateKg: round2(weeklyRateKg),
      estimatedWeeks: null,
      label: 'Tendência fora da direção da meta',
    };
  }

  const estimatedWeeks = Math.max(
    1,
    Math.min(260, Math.round(Math.abs(diffKg) / Math.abs(weeklyRateKg))),
  );

  return {
    status: 'on_track',
    remainingKg,
    weeklyRateKg: round2(weeklyRateKg),
    estimatedWeeks,
    label:
      estimatedWeeks === 1
        ? '1 semana até alcançá-la'
        : `${estimatedWeeks} semanas até alcançá-la`,
  };
}
