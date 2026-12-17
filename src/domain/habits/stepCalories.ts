import { isValidISODate, shiftISODate } from '@/domain/tracker/dateUtils';
import type { DailyHabitRecord, ISODateString } from '@/domain/types';

export const STEP_CALORIE_FACTOR_PER_KG = 0.0005;
export const STEP_CALORIE_FALLBACK_PER_STEP = 0.04;

export interface StepsCalorieEstimate {
  kcal: number;
  usedFallback: boolean;
  weightKg: number | null;
}

export interface ConsistencyDayStatus {
  date: ISODateString;
  weekdayInitial: string;
  dayNumber: number;
  isSelected: boolean;
  isToday: boolean;
  isActive: boolean;
  completedCount: number;
}

const WEEKDAY_INITIALS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'] as const;

/**
 * Estima o gasto calórico diário proveniente de passos.
 *
 * Fórmula: `0,0005 kcal × peso corporal (kg) × passos`.
 * Fallback transparente quando não há peso salvo: `0,04 kcal/passo` (equivalente a 80 kg).
 */
export function estimateStepsCalories(
  steps: number,
  weightKg: number | null | undefined,
): StepsCalorieEstimate {
  const safeSteps = Number.isFinite(steps) && steps > 0 ? Math.round(steps) : 0;
  const validWeight =
    typeof weightKg === 'number' && Number.isFinite(weightKg) && weightKg > 0 ? weightKg : null;

  if (safeSteps === 0) {
    return { kcal: 0, usedFallback: false, weightKg: validWeight };
  }

  if (validWeight !== null) {
    return {
      kcal: Math.round(STEP_CALORIE_FACTOR_PER_KG * validWeight * safeSteps),
      usedFallback: false,
      weightKg: validWeight,
    };
  }

  return {
    kcal: Math.round(STEP_CALORIE_FALLBACK_PER_STEP * safeSteps),
    usedFallback: true,
    weightKg: null,
  };
}

export function formatStepsBurnLabel(kcal: number): string {
  const rounded = Math.max(0, Math.round(kcal));
  return `~${rounded.toLocaleString('pt-BR')} kcal gastas`;
}

/**
 * Constrói a faixa de consistência dos últimos 7 dias encerrando em `referenceDate`
 * (ou na semana móvel terminando em `today`, destacando `selectedDate`).
 */
export function buildLast7DaysConsistency(
  records: readonly DailyHabitRecord[],
  today: ISODateString,
  selectedDate: ISODateString,
): ConsistencyDayStatus[] {
  const anchor = isValidISODate(today) ? today : selectedDate;
  const byDate = new Map<ISODateString, DailyHabitRecord>();
  for (const rec of records) {
    if (!isValidISODate(rec.date)) continue;
    const prev = byDate.get(rec.date);
    if (!prev || rec.updatedAt >= prev.updatedAt) {
      byDate.set(rec.date, rec);
    }
  }

  const result: ConsistencyDayStatus[] = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const date = shiftISODate(anchor, offset);
    const [year, month, day] = date.split('-').map(Number);
    const weekdayIdx = new Date(year, month - 1, day).getDay();
    const rec = byDate.get(date);
    let completedCount = 0;
    if (rec) {
      if (rec.waterMl > 0) completedCount += 1;
      if (rec.steps > 0) completedCount += 1;
      if (rec.sleepHours !== null && rec.sleepHours > 0) completedCount += 1;
    }

    result.push({
      date,
      weekdayInitial: WEEKDAY_INITIALS[weekdayIdx] ?? 'D',
      dayNumber: day,
      isSelected: date === selectedDate,
      isToday: date === today,
      isActive: completedCount > 0,
      completedCount,
    });
  }

  return result;
}
