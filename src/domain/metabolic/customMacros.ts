import {
  CALORIE_SAFETY_FLOOR,
  KCAL_PER_GRAM,
} from '@/domain/metabolic/recommendations';
import type {
  BiologicalSex,
  GoalType,
  MacroCustomizationMode,
} from '@/domain/types';

export type AutoAdjustMacroKey = 'protein' | 'carbs' | 'fat';

export const CUSTOM_MACRO_BOUNDS = {
  maxCalories: 6000,
  minProteinG: 30,
  maxProteinG: 500,
  minCarbsG: 20,
  maxCarbsG: 1000,
  minFatG: 20,
  maxFatG: 300,
  minNameLength: 2,
  maxNameLength: 60,
} as const;

export interface CustomMacroPreset {
  key: string;
  label: string;
  description: string;
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
}

export const CUSTOM_MACRO_PRESETS: readonly CustomMacroPreset[] = [
  {
    key: 'balanced',
    label: 'Equilibrada (30/45/25)',
    description: 'Distribuição versátil para rotina diária e manutenção.',
    proteinPct: 30,
    carbsPct: 45,
    fatPct: 25,
  },
  {
    key: 'high_protein',
    label: 'Alta proteína (35/40/25)',
    description: 'Maior foco em saciedade e preservação de massa magra.',
    proteinPct: 35,
    carbsPct: 40,
    fatPct: 25,
  },
  {
    key: 'high_carb',
    label: 'Mais carboidratos (25/55/20)',
    description: 'Mais energia disponível para treinos intensos ou bulking.',
    proteinPct: 25,
    carbsPct: 55,
    fatPct: 20,
  },
  {
    key: 'reduced_carb',
    label: 'Carboidrato moderado (35/30/35)',
    description: 'Menor proporção de carboidratos com gorduras elevadas.',
    proteinPct: 35,
    carbsPct: 30,
    fatPct: 35,
  },
];

export interface CustomMacroContext {
  sex: BiologicalSex;
  weightKg: number;
  bmrKcal: number;
  tdeeKcal: number;
  goal: GoalType;
}

export interface CustomMacroPercentageInput extends CustomMacroContext {
  mode: 'percentage';
  name?: string;
  targetCalories: number;
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
}

export interface CustomMacroGramsInput extends CustomMacroContext {
  mode: 'grams';
  name?: string;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export interface CustomMacroLockedCaloriesInput extends CustomMacroContext {
  mode: 'grams_locked_calories';
  name?: string;
  targetCalories: number;
  autoAdjustMacro: AutoAdjustMacroKey;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export type CustomMacroPlanInput =
  | CustomMacroPercentageInput
  | CustomMacroGramsInput
  | CustomMacroLockedCaloriesInput;

export interface ResolvedCustomMacroPlan {
  name: string;
  goal: GoalType;
  strategyKey: 'custom_macros';
  customizationMode: MacroCustomizationMode;
  targetCalories: number;
  requestedCalories: number | null;
  proteinG: number;
  carbsG: number;
  fatG: number;
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
  proteinPerKg: number;
  calorieDelta: number;
  deltaPercent: number;
  warnings: string[];
  explanation: string;
}

export type CustomMacroEvaluation =
  | { valid: true; plan: ResolvedCustomMacroPlan; error: null }
  | { valid: false; plan: null; error: string };

export function calculateAtwaterCalories(proteinG: number, carbsG: number, fatG: number): number {
  return Math.round(
    proteinG * KCAL_PER_GRAM.protein +
      carbsG * KCAL_PER_GRAM.carbs +
      fatG * KCAL_PER_GRAM.fat,
  );
}

export function calculateMacroPercentages(
  proteinG: number,
  carbsG: number,
  fatG: number,
): { proteinPct: number; carbsPct: number; fatPct: number } {
  const totalKcal = calculateAtwaterCalories(proteinG, carbsG, fatG);
  if (totalKcal <= 0) {
    return { proteinPct: 0, carbsPct: 0, fatPct: 0 };
  }
  const proteinPct = Math.round(((proteinG * KCAL_PER_GRAM.protein) / totalKcal) * 100);
  const fatPct = Math.round(((fatG * KCAL_PER_GRAM.fat) / totalKcal) * 100);
  const carbsPct = Math.max(0, 100 - proteinPct - fatPct);
  return { proteinPct, carbsPct, fatPct };
}

function collectAdvisoryWarnings(
  proteinG: number,
  carbsG: number,
  fatG: number,
  proteinPct: number,
  fatPct: number,
  weightKg: number,
): string[] {
  const warnings: string[] = [];
  const proteinPerKg = weightKg > 0 ? proteinG / weightKg : 0;

  if (carbsG < 50) {
    warnings.push(
      `Carboidratos abaixo de 50 g/dia (${carbsG} g). Avalie se essa restrição é adequada à sua rotina e treinos.`,
    );
  }
  if (proteinPct > 35 || proteinPerKg > 2.6) {
    warnings.push(
      `Proteínas elevadas (${proteinPct}% · ${proteinPerKg.toFixed(1).replace('.', ',')} g/kg), acima da faixa usual de referência automática (até 35%).`,
    );
  } else if (proteinPerKg > 0 && proteinPerKg < 0.8) {
    warnings.push(
      `Proteínas abaixo de 0,8 g/kg (${proteinPerKg.toFixed(1).replace('.', ',')} g/kg). Verifique se atende suas necessidades diárias.`,
    );
  }
  if (fatPct < 20) {
    warnings.push(
      `Gorduras abaixo de 20% das calorias (${fatPct}% · ${fatG} g), abaixo da faixa fisiológica usual (20%–30%).`,
    );
  } else if (fatPct > 35) {
    warnings.push(
      `Gorduras acima de 35% das calorias (${fatPct}% · ${fatG} g). Verifique se o equilíbrio atende seu objetivo.`,
    );
  }

  return warnings;
}

function validateMacroGramFloors(
  proteinG: number,
  carbsG: number,
  fatG: number,
): string | null {
  if (
    !Number.isFinite(proteinG) ||
    !Number.isFinite(carbsG) ||
    !Number.isFinite(fatG) ||
    proteinG < 0 ||
    carbsG < 0 ||
    fatG < 0
  ) {
    return 'Informe valores numéricos positivos para proteínas, carboidratos e gorduras.';
  }

  if (proteinG < CUSTOM_MACRO_BOUNDS.minProteinG || proteinG > CUSTOM_MACRO_BOUNDS.maxProteinG) {
    return `Proteínas devem ficar entre ${CUSTOM_MACRO_BOUNDS.minProteinG} g e ${CUSTOM_MACRO_BOUNDS.maxProteinG} g por dia.`;
  }

  if (carbsG < CUSTOM_MACRO_BOUNDS.minCarbsG || carbsG > CUSTOM_MACRO_BOUNDS.maxCarbsG) {
    return `Carboidratos devem ficar entre ${CUSTOM_MACRO_BOUNDS.minCarbsG} g e ${CUSTOM_MACRO_BOUNDS.maxCarbsG} g por dia.`;
  }

  if (fatG < CUSTOM_MACRO_BOUNDS.minFatG || fatG > CUSTOM_MACRO_BOUNDS.maxFatG) {
    return `Gorduras devem ficar entre ${CUSTOM_MACRO_BOUNDS.minFatG} g e ${CUSTOM_MACRO_BOUNDS.maxFatG} g por dia.`;
  }

  return null;
}

export function evaluateCustomMacroPlan(input: CustomMacroPlanInput): CustomMacroEvaluation {
  const safetyFloor = CALORIE_SAFETY_FLOOR[input.sex];
  const rawName = (input.name ?? 'Meta Personalizada').trim().replace(/\s+/g, ' ');
  if (
    rawName.length < CUSTOM_MACRO_BOUNDS.minNameLength ||
    rawName.length > CUSTOM_MACRO_BOUNDS.maxNameLength
  ) {
    return {
      valid: false,
      plan: null,
      error: `O nome do plano deve ter entre ${CUSTOM_MACRO_BOUNDS.minNameLength} e ${CUSTOM_MACRO_BOUNDS.maxNameLength} caracteres.`,
    };
  }

  let proteinG = 0;
  let carbsG = 0;
  let fatG = 0;
  let requestedCalories: number | null = null;

  if (input.mode === 'percentage') {
    if (
      !Number.isFinite(input.targetCalories) ||
      input.targetCalories < safetyFloor ||
      input.targetCalories > CUSTOM_MACRO_BOUNDS.maxCalories
    ) {
      return {
        valid: false,
        plan: null,
        error: `A meta calórica deve ficar entre ${safetyFloor} kcal (piso de segurança) e ${CUSTOM_MACRO_BOUNDS.maxCalories} kcal.`,
      };
    }

    if (
      !Number.isFinite(input.proteinPct) ||
      !Number.isFinite(input.carbsPct) ||
      !Number.isFinite(input.fatPct) ||
      input.proteinPct < 0 ||
      input.carbsPct < 0 ||
      input.fatPct < 0
    ) {
      return {
        valid: false,
        plan: null,
        error: 'Informe porcentagens válidas e não negativas para todos os macronutrientes.',
      };
    }

    const sumPct = Math.round((input.proteinPct + input.carbsPct + input.fatPct) * 10) / 10;
    if (sumPct !== 100) {
      return {
        valid: false,
        plan: null,
        error: `As porcentagens devem somar exatamente 100% (soma atual: ${sumPct.toLocaleString('pt-BR')}%).`,
      };
    }

    requestedCalories = Math.round(input.targetCalories);
    proteinG = Math.round((requestedCalories * (input.proteinPct / 100)) / KCAL_PER_GRAM.protein);
    fatG = Math.round((requestedCalories * (input.fatPct / 100)) / KCAL_PER_GRAM.fat);
    const remainingForCarbs =
      requestedCalories - (proteinG * KCAL_PER_GRAM.protein + fatG * KCAL_PER_GRAM.fat);
    carbsG = Math.max(0, Math.round(remainingForCarbs / KCAL_PER_GRAM.carbs));
  } else if (input.mode === 'grams') {
    proteinG = Math.round(input.proteinG);
    carbsG = Math.round(input.carbsG);
    fatG = Math.round(input.fatG);
  } else {
    // mode === 'grams_locked_calories'
    if (
      !Number.isFinite(input.targetCalories) ||
      input.targetCalories < safetyFloor ||
      input.targetCalories > CUSTOM_MACRO_BOUNDS.maxCalories
    ) {
      return {
        valid: false,
        plan: null,
        error: `A meta calórica fixa deve ficar entre ${safetyFloor} kcal (piso de segurança) e ${CUSTOM_MACRO_BOUNDS.maxCalories} kcal.`,
      };
    }

    requestedCalories = Math.round(input.targetCalories);

    if (input.autoAdjustMacro === 'carbs') {
      proteinG = Math.round(input.proteinG);
      fatG = Math.round(input.fatG);
      const fixedKcal = proteinG * KCAL_PER_GRAM.protein + fatG * KCAL_PER_GRAM.fat;
      const remaining = requestedCalories - fixedKcal;
      if (remaining < CUSTOM_MACRO_BOUNDS.minCarbsG * KCAL_PER_GRAM.carbs) {
        return {
          valid: false,
          plan: null,
          error: `Proteínas (${proteinG} g) e gorduras (${fatG} g) já consomem ${fixedKcal} kcal de ${requestedCalories} kcal, não deixando margem mínima para carboidratos (>= ${CUSTOM_MACRO_BOUNDS.minCarbsG} g).`,
        };
      }
      carbsG = Math.round(remaining / KCAL_PER_GRAM.carbs);
    } else if (input.autoAdjustMacro === 'fat') {
      proteinG = Math.round(input.proteinG);
      carbsG = Math.round(input.carbsG);
      const fixedKcal = proteinG * KCAL_PER_GRAM.protein + carbsG * KCAL_PER_GRAM.carbs;
      const remaining = requestedCalories - fixedKcal;
      if (remaining < CUSTOM_MACRO_BOUNDS.minFatG * KCAL_PER_GRAM.fat) {
        return {
          valid: false,
          plan: null,
          error: `Proteínas (${proteinG} g) e carboidratos (${carbsG} g) já consomem ${fixedKcal} kcal de ${requestedCalories} kcal, não deixando margem mínima para gorduras (>= ${CUSTOM_MACRO_BOUNDS.minFatG} g).`,
        };
      }
      fatG = Math.round(remaining / KCAL_PER_GRAM.fat);
    } else {
      carbsG = Math.round(input.carbsG);
      fatG = Math.round(input.fatG);
      const fixedKcal = carbsG * KCAL_PER_GRAM.carbs + fatG * KCAL_PER_GRAM.fat;
      const remaining = requestedCalories - fixedKcal;
      if (remaining < CUSTOM_MACRO_BOUNDS.minProteinG * KCAL_PER_GRAM.protein) {
        return {
          valid: false,
          plan: null,
          error: `Carboidratos (${carbsG} g) e gorduras (${fatG} g) já consomem ${fixedKcal} kcal de ${requestedCalories} kcal, não deixando margem mínima para proteínas (>= ${CUSTOM_MACRO_BOUNDS.minProteinG} g).`,
        };
      }
      proteinG = Math.round(remaining / KCAL_PER_GRAM.protein);
    }
  }

  const macroError = validateMacroGramFloors(proteinG, carbsG, fatG);
  if (macroError) {
    return { valid: false, plan: null, error: macroError };
  }

  const atwaterCalories = calculateAtwaterCalories(proteinG, carbsG, fatG);
  if (atwaterCalories < safetyFloor) {
    return {
      valid: false,
      plan: null,
      error: `A soma calórica dos macronutrientes (${atwaterCalories} kcal) fica abaixo do piso de segurança de ${safetyFloor} kcal/dia.`,
    };
  }
  if (atwaterCalories > CUSTOM_MACRO_BOUNDS.maxCalories) {
    return {
      valid: false,
      plan: null,
      error: `A soma calórica dos macronutrientes (${atwaterCalories} kcal) excede o limite de ${CUSTOM_MACRO_BOUNDS.maxCalories} kcal/dia.`,
    };
  }

  const { proteinPct, carbsPct, fatPct } = calculateMacroPercentages(proteinG, carbsG, fatG);
  const calorieDelta = atwaterCalories - input.tdeeKcal;
  const deltaPercent =
    input.tdeeKcal > 0 ? Math.round((calorieDelta / input.tdeeKcal) * 100) : 0;
  const proteinPerKg =
    input.weightKg > 0 ? Math.round((proteinG / input.weightKg) * 10) / 10 : 0;

  const warnings = collectAdvisoryWarnings(
    proteinG,
    carbsG,
    fatG,
    proteinPct,
    fatPct,
    input.weightKg,
  );

  const modeDescription =
    input.mode === 'percentage'
      ? 'Personalização por porcentagens (%) sobre a meta calórica'
      : input.mode === 'grams'
        ? 'Personalização em gramas (g) com calorias calculadas pela soma Atwater'
        : 'Personalização em gramas (g) preservando a meta calórica com ajuste automático do macronutriente restante';

  const explanation =
    `${modeDescription}. Total coerente de ${atwaterCalories} kcal/dia ` +
    `(TMB ${input.bmrKcal} kcal · TDEE ${input.tdeeKcal} kcal): ` +
    `${proteinG}g de proteínas (${proteinPct}%), ${carbsG}g de carboidratos (${carbsPct}%) e ${fatG}g de gorduras (${fatPct}%).`;

  return {
    valid: true,
    error: null,
    plan: {
      name: rawName,
      goal: input.goal,
      strategyKey: 'custom_macros',
      customizationMode: input.mode,
      targetCalories: atwaterCalories,
      requestedCalories,
      proteinG,
      carbsG,
      fatG,
      proteinPct,
      carbsPct,
      fatPct,
      proteinPerKg,
      calorieDelta,
      deltaPercent,
      warnings,
      explanation,
    },
  };
}
