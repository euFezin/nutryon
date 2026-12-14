export const HABIT_BOUNDS = {
  minWaterMl: 0,
  maxWaterMl: 20_000,
  minWaterSuggestionMl: 500,
  maxWaterSuggestionMl: 10_000,
  minSleepHours: 0,
  maxSleepHours: 24,
  minSleepTargetHours: 4,
  maxSleepTargetHours: 14,
  minSteps: 0,
  maxSteps: 200_000,
  minStepsTarget: 1_000,
  maxStepsTarget: 100_000,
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

export function validateSleepTargetHours(value: number | null): string | null {
  if (value === null) return null;
  if (
    !Number.isFinite(value) ||
    value < HABIT_BOUNDS.minSleepTargetHours ||
    value > HABIT_BOUNDS.maxSleepTargetHours
  ) {
    return `A meta de sono deve estar entre ${HABIT_BOUNDS.minSleepTargetHours} e ${HABIT_BOUNDS.maxSleepTargetHours} horas.`;
  }
  return null;
}

export function validateStepsTarget(value: number | null): string | null {
  if (value === null) return null;
  if (
    !Number.isFinite(value) ||
    value < HABIT_BOUNDS.minStepsTarget ||
    value > HABIT_BOUNDS.maxStepsTarget
  ) {
    return `A meta de passos deve estar entre ${HABIT_BOUNDS.minStepsTarget} e ${HABIT_BOUNDS.maxStepsTarget}.`;
  }
  return null;
}
