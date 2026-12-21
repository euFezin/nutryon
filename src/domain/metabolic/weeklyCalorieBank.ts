import {
  MAX_WEEKLY_FLEX_DAYS,
  sanitizeWeeklyFlexBonusKcal,
  sanitizeWeeklyFlexDays,
} from '@/domain/types';
import { isValidISODate, toLocalISODate } from '@/domain/tracker/dateUtils';
import type { BiologicalSex, ISODateString, NutritionPlan } from '@/domain/types';
import { CALORIE_SAFETY_FLOOR, KCAL_PER_GRAM } from './recommendations';

export const WEEKDAY_LABELS: ReadonlyArray<{ dayIndex: number; short: string; label: string }> = [
  { dayIndex: 0, short: 'Dom', label: 'Domingo' },
  { dayIndex: 1, short: 'Seg', label: 'Segunda-feira' },
  { dayIndex: 2, short: 'Ter', label: 'Terça-feira' },
  { dayIndex: 3, short: 'Qua', label: 'Quarta-feira' },
  { dayIndex: 4, short: 'Qui', label: 'Quinta-feira' },
  { dayIndex: 5, short: 'Sex', label: 'Sexta-feira' },
  { dayIndex: 6, short: 'Sáb', label: 'Sábado' },
];

export const WEEKLY_FLEX_BONUS_PRESETS = [200, 300, 400, 500] as const;

export interface DailyCalorieAllocation {
  dayIndex: number;
  shortLabel: string;
  label: string;
  isFlexDay: boolean;
  targetCalories: number;
  deltaKcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export interface WeeklyCalorieSchedule {
  isActive: boolean;
  weeklyTargetCalories: number;
  baseDailyCalories: number;
  flexDays: number[];
  requestedBonusPerFlexKcal: number;
  effectiveTotalPoolKcal: number;
  normalDailyCalories: number;
  flexDailyCalories: number;
  clampedBySafetyFloor: boolean;
  safetyFloorKcal: number;
  days: DailyCalorieAllocation[];
}

export interface AdjustedNutritionPlan extends NutritionPlan {
  flexContext: {
    isActive: boolean;
    isFlexDay: boolean;
    deltaKcal: number;
    baseTargetCalories: number;
    clampedBySafetyFloor: boolean;
  };
}

/**
 * Extrai o dia da semana local (0 = Dom .. 6 = Sáb) a partir de AAAA-MM-DD sem deslocamento UTC.
 */
export function parseWeekdayFromISODate(isoDate: ISODateString): number {
  if (!isValidISODate(isoDate)) {
    const [y, m, d] = toLocalISODate().split('-').map(Number);
    return new Date(y, m - 1, d).getDay();
  }
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}

function adjustMacrosPreservingProtein(
  plan: Pick<NutritionPlan, 'targetCalories' | 'proteinG' | 'carbsG' | 'fatG'>,
  dayCalories: number,
): { proteinG: number; carbsG: number; fatG: number } {
  if (dayCalories === plan.targetCalories) {
    return {
      proteinG: plan.proteinG,
      carbsG: plan.carbsG,
      fatG: plan.fatG,
    };
  }

  const proteinG = plan.proteinG;
  const proteinKcal = proteinG * KCAL_PER_GRAM.protein;
  const targetCarbFatKcal = Math.max(0, dayCalories - proteinKcal);
  const baseCarbFatKcal =
    plan.carbsG * KCAL_PER_GRAM.carbs + plan.fatG * KCAL_PER_GRAM.fat;

  if (baseCarbFatKcal <= 0) {
    const carbsG = Math.max(0, Math.round((targetCarbFatKcal * 0.7) / KCAL_PER_GRAM.carbs));
    const fatG = Math.max(0, Math.round((targetCarbFatKcal * 0.3) / KCAL_PER_GRAM.fat));
    return { proteinG, carbsG, fatG };
  }

  const ratio = targetCarbFatKcal / baseCarbFatKcal;
  return {
    proteinG,
    carbsG: Math.max(0, Math.round(plan.carbsG * ratio)),
    fatG: Math.max(0, Math.round(plan.fatG * ratio)),
  };
}

/**
 * Calcula a distribuição calórica dos 7 dias da semana mantendo o total semanal exato (`targetCalories * 7`),
 * permitindo de 1 a 3 dias flexíveis e preservando o piso mínimo de segurança em todos os dias normais.
 */
export function calculateWeeklyCalorieSchedule(
  plan: Pick<NutritionPlan, 'targetCalories' | 'proteinG' | 'carbsG' | 'fatG'>,
  sex: BiologicalSex,
  rawFlexDays: readonly number[] | undefined,
  rawBonusPerFlexKcal: number | undefined,
): WeeklyCalorieSchedule {
  const baseCalories = Math.max(0, Math.round(plan.targetCalories));
  const safetyFloorKcal = CALORIE_SAFETY_FLOOR[sex];
  const flexDays = sanitizeWeeklyFlexDays(rawFlexDays).slice(0, MAX_WEEKLY_FLEX_DAYS);
  const requestedBonusPerFlexKcal = sanitizeWeeklyFlexBonusKcal(rawBonusPerFlexKcal);
  const weeklyTargetCalories = baseCalories * 7;

  if (flexDays.length === 0 || requestedBonusPerFlexKcal <= 0 || baseCalories <= safetyFloorKcal) {
    const uniformDays = WEEKDAY_LABELS.map((meta) => ({
      dayIndex: meta.dayIndex,
      shortLabel: meta.short,
      label: meta.label,
      isFlexDay: false,
      targetCalories: baseCalories,
      deltaKcal: 0,
      proteinG: plan.proteinG,
      carbsG: plan.carbsG,
      fatG: plan.fatG,
    }));

    return {
      isActive: false,
      weeklyTargetCalories,
      baseDailyCalories: baseCalories,
      flexDays: [],
      requestedBonusPerFlexKcal: 0,
      effectiveTotalPoolKcal: 0,
      normalDailyCalories: baseCalories,
      flexDailyCalories: baseCalories,
      clampedBySafetyFloor: flexDays.length > 0 && requestedBonusPerFlexKcal > 0 && baseCalories <= safetyFloorKcal,
      safetyFloorKcal,
      days: uniformDays,
    };
  }

  const flexSet = new Set(flexDays);
  const flexCount = flexDays.length;
  const normalCount = 7 - flexCount;
  const maxDiscountPerNormalDay = Math.max(0, baseCalories - safetyFloorKcal);
  const maxSafePool = maxDiscountPerNormalDay * normalCount;
  const requestedPool = requestedBonusPerFlexKcal * flexCount;
  const effectivePool = Math.min(requestedPool, maxSafePool);
  const clampedBySafetyFloor = effectivePool < requestedPool;

  if (effectivePool <= 0) {
    return calculateWeeklyCalorieSchedule(plan, sex, [], 0);
  }

  const baseFlexExtra = Math.floor(effectivePool / flexCount);
  const flexExtraRem = effectivePool - baseFlexExtra * flexCount;

  const baseNormalDiscount = Math.floor(effectivePool / normalCount);
  const normalDiscountRem = effectivePool - baseNormalDiscount * normalCount;

  let flexSeen = 0;
  let normalSeen = 0;

  const days: DailyCalorieAllocation[] = WEEKDAY_LABELS.map((meta) => {
    const isFlexDay = flexSet.has(meta.dayIndex);
    let deltaKcal = 0;
    if (isFlexDay) {
      deltaKcal = baseFlexExtra + (flexSeen < flexExtraRem ? 1 : 0);
      flexSeen += 1;
    } else {
      deltaKcal = -(baseNormalDiscount + (normalSeen < normalDiscountRem ? 1 : 0));
      normalSeen += 1;
    }

    const dayCalories = baseCalories + deltaKcal;
    const macros = adjustMacrosPreservingProtein(plan, dayCalories);
    return {
      dayIndex: meta.dayIndex,
      shortLabel: meta.short,
      label: meta.label,
      isFlexDay,
      targetCalories: dayCalories,
      deltaKcal,
      proteinG: macros.proteinG,
      carbsG: macros.carbsG,
      fatG: macros.fatG,
    };
  });

  return {
    isActive: true,
    weeklyTargetCalories,
    baseDailyCalories: baseCalories,
    flexDays,
    requestedBonusPerFlexKcal,
    effectiveTotalPoolKcal: effectivePool,
    normalDailyCalories: baseCalories - baseNormalDiscount,
    flexDailyCalories: baseCalories + baseFlexExtra,
    clampedBySafetyFloor,
    safetyFloorKcal,
    days,
  };
}

/**
 * Resolve o plano diário efetivo para uma data ISO considerando os dias flexíveis configurados.
 */
export function resolveDailyNutritionPlan(
  plan: NutritionPlan | null,
  sex: BiologicalSex | undefined,
  isoDate: ISODateString,
  rawFlexDays: readonly number[] | undefined,
  rawBonusPerFlexKcal: number | undefined,
): AdjustedNutritionPlan | null {
  if (!plan) return null;
  const effectiveSex: BiologicalSex = sex === 'female' ? 'female' : 'male';
  const schedule = calculateWeeklyCalorieSchedule(
    plan,
    effectiveSex,
    rawFlexDays,
    rawBonusPerFlexKcal,
  );
  const weekday = parseWeekdayFromISODate(isoDate);
  const day = schedule.days[weekday];

  if (!schedule.isActive || !day) {
    return {
      ...plan,
      flexContext: {
        isActive: false,
        isFlexDay: false,
        deltaKcal: 0,
        baseTargetCalories: plan.targetCalories,
        clampedBySafetyFloor: schedule.clampedBySafetyFloor,
      },
    };
  }

  return {
    ...plan,
    targetCalories: day.targetCalories,
    proteinG: day.proteinG,
    carbsG: day.carbsG,
    fatG: day.fatG,
    flexContext: {
      isActive: true,
      isFlexDay: day.isFlexDay,
      deltaKcal: day.deltaKcal,
      baseTargetCalories: plan.targetCalories,
      clampedBySafetyFloor: schedule.clampedBySafetyFloor,
    },
  };
}
