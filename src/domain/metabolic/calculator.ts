import { isValidISODate, toLocalISODate } from '@/domain/tracker/dateUtils';
import type { ActivityLevel, BiologicalSex, ISODateString } from '@/domain/types';

export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export const ACTIVITY_LABELS: Record<
  ActivityLevel,
  { label: string; description: string; factor: number }
> = {
  sedentary: {
    label: 'Sedentário',
    description: 'Pouco ou nenhum exercício estruturado; rotina majoritariamente sentada.',
    factor: 1.2,
  },
  light: {
    label: 'Leve',
    description: 'Exercício leve ou caminhadas de 1 a 3 dias por semana.',
    factor: 1.375,
  },
  moderate: {
    label: 'Moderado',
    description: 'Exercício moderado de 3 a 5 dias por semana.',
    factor: 1.55,
  },
  active: {
    label: 'Intenso',
    description: 'Exercício intenso de 6 a 7 dias por semana.',
    factor: 1.725,
  },
  very_active: {
    label: 'Muito intenso',
    description: 'Treinos intensos diários combinados a trabalho físico exigente.',
    factor: 1.9,
  },
};

export const METABOLIC_BOUNDS = {
  minAgeYears: 14,
  maxAgeYears: 100,
  minWeightKg: 30,
  maxWeightKg: 300,
  minHeightCm: 100,
  maxHeightCm: 250,
} as const;

export interface MetabolicInput {
  sex: BiologicalSex;
  ageYears: number;
  weightKg: number;
  heightCm: number;
  activityLevel: ActivityLevel;
}

export interface MetabolicMetrics {
  bmrKcal: number;
  tdeeKcal: number;
  maintenanceCalories: number;
  activityFactor: number;
  /** Sugestão inicial configurável baseada em 35 ml/kg (não é prescrição clínica). */
  suggestedWaterMl: number;
}

export function validateMetabolicInput(input: MetabolicInput): string | null {
  if (input.sex !== 'male' && input.sex !== 'female') {
    return 'Selecione o sexo biológico.';
  }

  if (
    !Number.isFinite(input.ageYears) ||
    input.ageYears < METABOLIC_BOUNDS.minAgeYears ||
    input.ageYears > METABOLIC_BOUNDS.maxAgeYears
  ) {
    return `A idade deve estar entre ${METABOLIC_BOUNDS.minAgeYears} e ${METABOLIC_BOUNDS.maxAgeYears} anos.`;
  }

  if (
    !Number.isFinite(input.weightKg) ||
    input.weightKg < METABOLIC_BOUNDS.minWeightKg ||
    input.weightKg > METABOLIC_BOUNDS.maxWeightKg
  ) {
    return `O peso deve estar entre ${METABOLIC_BOUNDS.minWeightKg} e ${METABOLIC_BOUNDS.maxWeightKg} kg.`;
  }

  if (
    !Number.isFinite(input.heightCm) ||
    input.heightCm < METABOLIC_BOUNDS.minHeightCm ||
    input.heightCm > METABOLIC_BOUNDS.maxHeightCm
  ) {
    return `A altura deve estar entre ${METABOLIC_BOUNDS.minHeightCm} e ${METABOLIC_BOUNDS.maxHeightCm} cm.`;
  }

  if (!(input.activityLevel in ACTIVITY_FACTORS)) {
    return 'Selecione um nível de atividade física válido.';
  }

  return null;
}

/**
 * Equação de Mifflin-St Jeor (1990) para Taxa Metabólica Basal (TMB).
 */
export function calculateBmr(
  sex: BiologicalSex,
  weightKg: number,
  heightCm: number,
  ageYears: number,
): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * ageYears;
  return Math.round(sex === 'male' ? base + 5 : base - 161);
}

export function calculateTdee(bmrKcal: number, activityLevel: ActivityLevel): number {
  const factor = ACTIVITY_FACTORS[activityLevel];
  return Math.round(bmrKcal * factor);
}

/**
 * Sugestão inicial configurável de referência geral: 35 ml por kg de peso corporal,
 * arredondada em múltiplos de 50 ml. Não constitui prescrição médica ou nutricional.
 */
export function calculateSuggestedWaterMl(weightKg: number): number {
  return Math.round((weightKg * 35) / 50) * 50;
}

export function calculateAgeFromBirthDate(
  birthDate: ISODateString | string | null | undefined,
  referenceDate: ISODateString = toLocalISODate(),
): number | null {
  if (!birthDate || !isValidISODate(birthDate) || !isValidISODate(referenceDate)) {
    return null;
  }
  const [by, bm, bd] = birthDate.split('-').map(Number);
  const [ry, rm, rd] = referenceDate.split('-').map(Number);
  let age = ry - by;
  if (rm < bm || (rm === bm && rd < bd)) {
    age -= 1;
  }
  if (age < METABOLIC_BOUNDS.minAgeYears || age > METABOLIC_BOUNDS.maxAgeYears) {
    return null;
  }
  return age;
}

export function calculateMetabolicMetrics(input: MetabolicInput): MetabolicMetrics {
  const error = validateMetabolicInput(input);
  if (error) {
    throw new Error(error);
  }

  const bmrKcal = calculateBmr(input.sex, input.weightKg, input.heightCm, input.ageYears);
  const activityFactor = ACTIVITY_FACTORS[input.activityLevel];
  const tdeeKcal = calculateTdee(bmrKcal, input.activityLevel);

  return {
    bmrKcal,
    tdeeKcal,
    maintenanceCalories: tdeeKcal,
    activityFactor,
    suggestedWaterMl: calculateSuggestedWaterMl(input.weightKg),
  };
}
