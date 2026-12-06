export const HABIT_BOUNDS = {
  minWaterMl: 0,
  maxWaterMl: 20_000,
  minWaterSuggestionMl: 500,
  maxWaterSuggestionMl: 10_000,
  minSleepHours: 0,
  maxSleepHours: 24,
  minSteps: 0,
  maxSteps: 200_000,
} as const;

export function validateWaterMl(value: number): string | null {
  if (!Number.isFinite(value) || value < HABIT_BOUNDS.minWaterMl || value > HABIT_BOUNDS.maxWaterMl) {
    return `O consumo de água deve estar entre ${HABIT_BOUNDS.minWaterMl} e ${HABIT_BOUNDS.maxWaterMl} ml.`;
  }
  return null;
}

export function validateWaterSuggestionMl(value: number): string | null {
  if (
    !Number.isFinite(value) ||
    value < HABIT_BOUNDS.minWaterSuggestionMl ||
    value > HABIT_BOUNDS.maxWaterSuggestionMl
  ) {
    return `A sugestão de água deve estar entre ${HABIT_BOUNDS.minWaterSuggestionMl} e ${HABIT_BOUNDS.maxWaterSuggestionMl} ml.`;
  }
  return null;
}

export function validateSleepHours(value: number | null): string | null {
  if (value === null) return null;
  if (
    !Number.isFinite(value) ||
    value < HABIT_BOUNDS.minSleepHours ||
    value > HABIT_BOUNDS.maxSleepHours
  ) {
    return `As horas de sono devem estar entre ${HABIT_BOUNDS.minSleepHours} e ${HABIT_BOUNDS.maxSleepHours} horas.`;
  }
  return null;
}

export function validateSteps(value: number): string | null {
  if (!Number.isFinite(value) || value < HABIT_BOUNDS.minSteps || value > HABIT_BOUNDS.maxSteps) {
    return `A contagem de passos deve estar entre ${HABIT_BOUNDS.minSteps} e ${HABIT_BOUNDS.maxSteps}.`;
  }
  return null;
}
