import { roundNutrient } from '@/domain/tracker/tacoCalculator';
import type {
  NutritionQualityGoals,
  ResolvedNutritionQualityGoals,
} from '@/domain/types';

export const DEFAULT_FIBER_TARGET_G = 25;
export const DEFAULT_SODIUM_LIMIT_MG = 2000;

export const DEFAULT_NUTRITION_QUALITY_GOALS: Readonly<ResolvedNutritionQualityGoals> = {
  fiberTargetG: DEFAULT_FIBER_TARGET_G,
  sodiumLimitMg: DEFAULT_SODIUM_LIMIT_MG,
  isFiberCustom: false,
  isSodiumCustom: false,
};

export const NUTRITION_QUALITY_BOUNDS = {
  minFiberTargetG: 5,
  maxFiberTargetG: 100,
  minSodiumLimitMg: 500,
  maxSodiumLimitMg: 6000,
} as const;

export function validateFiberTargetG(
  value: number | null,
): { value: number | null; error: null } | { value: null; error: string } {
  if (value === null) {
    return { value: null, error: null };
  }
  if (
    !Number.isFinite(value) ||
    value < NUTRITION_QUALITY_BOUNDS.minFiberTargetG ||
    value > NUTRITION_QUALITY_BOUNDS.maxFiberTargetG
  ) {
    return {
      value: null,
      error: `Informe uma referência de fibras entre ${NUTRITION_QUALITY_BOUNDS.minFiberTargetG} e ${NUTRITION_QUALITY_BOUNDS.maxFiberTargetG} g/dia.`,
    };
  }
  return { value: roundNutrient(value, 1), error: null };
}

export function validateSodiumLimitMg(
  value: number | null,
): { value: number | null; error: null } | { value: null; error: string } {
  if (value === null) {
    return { value: null, error: null };
  }
  if (
    !Number.isFinite(value) ||
    value < NUTRITION_QUALITY_BOUNDS.minSodiumLimitMg ||
    value > NUTRITION_QUALITY_BOUNDS.maxSodiumLimitMg
  ) {
    return {
      value: null,
      error: `Informe um limite referencial de sódio entre ${NUTRITION_QUALITY_BOUNDS.minSodiumLimitMg} e ${NUTRITION_QUALITY_BOUNDS.maxSodiumLimitMg} mg/dia.`,
    };
  }
  return { value: Math.round(value), error: null };
}

export function validateNutritionQualityGoals(
  input: NutritionQualityGoals,
): { value: NutritionQualityGoals; error: null } | { value: null; error: string } {
  const fiberResult = validateFiberTargetG(input.fiberTargetG);
  if (fiberResult.error !== null) {
    return { value: null, error: fiberResult.error };
  }

  const sodiumResult = validateSodiumLimitMg(input.sodiumLimitMg);
  if (sodiumResult.error !== null) {
    return { value: null, error: sodiumResult.error };
  }

  return {
    value: {
      fiberTargetG: fiberResult.value,
      sodiumLimitMg: sodiumResult.value,
    },
    error: null,
  };
}

export function resolveNutritionQualityGoals(
  goals: NutritionQualityGoals | null | undefined,
): ResolvedNutritionQualityGoals {
  const validFiber =
    goals &&
    typeof goals.fiberTargetG === 'number' &&
    Number.isFinite(goals.fiberTargetG) &&
    goals.fiberTargetG >= NUTRITION_QUALITY_BOUNDS.minFiberTargetG &&
    goals.fiberTargetG <= NUTRITION_QUALITY_BOUNDS.maxFiberTargetG
      ? roundNutrient(goals.fiberTargetG, 1)
      : null;

  const validSodium =
    goals &&
    typeof goals.sodiumLimitMg === 'number' &&
    Number.isFinite(goals.sodiumLimitMg) &&
    goals.sodiumLimitMg >= NUTRITION_QUALITY_BOUNDS.minSodiumLimitMg &&
    goals.sodiumLimitMg <= NUTRITION_QUALITY_BOUNDS.maxSodiumLimitMg
      ? Math.round(goals.sodiumLimitMg)
      : null;

  return {
    fiberTargetG: validFiber ?? DEFAULT_FIBER_TARGET_G,
    sodiumLimitMg: validSodium ?? DEFAULT_SODIUM_LIMIT_MG,
    isFiberCustom: validFiber !== null,
    isSodiumCustom: validSodium !== null,
  };
}
