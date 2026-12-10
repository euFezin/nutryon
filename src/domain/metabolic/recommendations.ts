import type { BiologicalSex, GoalType } from '@/domain/types';

export const KCAL_PER_GRAM = {
  protein: 4,
  carbs: 4,
  fat: 9,
} as const;

export const CALORIE_SAFETY_FLOOR: Record<BiologicalSex, number> = {
  female: 1200,
  male: 1500,
};

export const GOAL_LABELS: Record<GoalType, { label: string; shortLabel: string }> = {
  cutting: { label: 'Emagrecimento', shortLabel: 'Emagrecimento' },
  maintenance: { label: 'Manutenção de peso', shortLabel: 'Manutenção' },
  bulking: { label: 'Ganho de massa muscular', shortLabel: 'Ganho de massa' },
};

const MAX_PROTEIN_CALORIE_SHARE = 0.35;
const MIN_FAT_CALORIE_SHARE = 0.2;
const MAX_FAT_CALORIE_SHARE = 0.3;
const MIN_CARBS_GRAMS = 50;

interface StrategyTemplate {
  strategyKey: string;
  name: string;
  goal: GoalType;
  tdeeMultiplier: number;
  proteinPerKg: number;
  fatPerKg: number;
  summary: string;
}

const STRATEGY_TEMPLATES: Record<GoalType, StrategyTemplate[]> = {
  cutting: [
    {
      strategyKey: 'cutting_controlled',
      name: 'Emagrecimento gradual',
      goal: 'cutting',
      tdeeMultiplier: 0.85,
      proteinPerKg: 2.0,
      fatPerKg: 0.7,
      summary:
        'Redução sustentável de 15% nas calorias para perda gradual de gordura preservando massa magra.',
    },
    {
      strategyKey: 'cutting_moderate',
      name: 'Emagrecimento moderado',
      goal: 'cutting',
      tdeeMultiplier: 0.8,
      proteinPerKg: 2.0,
      fatPerKg: 0.7,
      summary:
        'Redução de 20% nas calorias para ritmo mais intenso, exigindo maior atenção à constância.',
    },
  ],
  maintenance: [
    {
      strategyKey: 'maintenance',
      name: 'Manutenção',
      goal: 'maintenance',
      tdeeMultiplier: 1.0,
      proteinPerKg: 1.8,
      fatPerKg: 0.8,
      summary:
        'Equilíbrio calórico igual ao seu gasto diário para manter peso e energia estáveis.',
    },
  ],
  bulking: [
    {
      strategyKey: 'lean_bulk',
      name: 'Ganho muscular controlado',
      goal: 'bulking',
      tdeeMultiplier: 1.1,
      proteinPerKg: 1.8,
      fatPerKg: 0.8,
      summary:
        'Aumento controlado de 10% nas calorias voltado ao ganho de massa com menor acúmulo de gordura.',
    },
    {
      strategyKey: 'classic_bulk',
      name: 'Ganho muscular clássico',
      goal: 'bulking',
      tdeeMultiplier: 1.15,
      proteinPerKg: 2.0,
      fatPerKg: 0.9,
      summary:
        'Aumento de 15% nas calorias para maior margem energética em fases de ganho de peso e força.',
    },
  ],
};

export interface NutritionScenario {
  strategyKey: string;
  name: string;
  goal: GoalType;
  summary: string;
  targetCalories: number;
  calorieDelta: number;
  deltaPercent: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
  floorApplied: boolean;
  criteriaSummary: string;
  explanation: string;
}

export interface GenerateScenariosInput {
  sex: BiologicalSex;
  weightKg: number;
  bmrKcal: number;
  tdeeKcal: number;
  goal: GoalType;
}

function buildScenario(
  template: StrategyTemplate,
  input: GenerateScenariosInput,
): NutritionScenario {
  const rawTarget = Math.round(input.tdeeKcal * template.tdeeMultiplier);
  const safetyFloor = CALORIE_SAFETY_FLOOR[input.sex];

  let targetCalories = rawTarget;
  let floorApplied = false;

  if (template.goal === 'cutting' && rawTarget < safetyFloor) {
    targetCalories = Math.min(safetyFloor, input.tdeeKcal);
    floorApplied = targetCalories > rawTarget;
  }

  // Proteína com teto de proteção (35% das calorias totais)
  const desiredProteinG = input.weightKg * template.proteinPerKg;
  const maxProteinG = (targetCalories * MAX_PROTEIN_CALORIE_SHARE) / KCAL_PER_GRAM.protein;
  let proteinG = Math.round(Math.min(desiredProteinG, maxProteinG));

  // Gordura dentro da faixa fisiológica (20% a 30% das calorias totais)
  const desiredFatG = input.weightKg * template.fatPerKg;
  const minFatG = (targetCalories * MIN_FAT_CALORIE_SHARE) / KCAL_PER_GRAM.fat;
  const maxFatG = (targetCalories * MAX_FAT_CALORIE_SHARE) / KCAL_PER_GRAM.fat;
  let fatG = Math.round(Math.min(Math.max(desiredFatG, minFatG), maxFatG));

  // Carboidratos com o saldo calórico restante e piso mínimo de segurança
  let remainingKcal =
    targetCalories - (proteinG * KCAL_PER_GRAM.protein + fatG * KCAL_PER_GRAM.fat);
  let carbsG = Math.round(remainingKcal / KCAL_PER_GRAM.carbs);

  if (carbsG < MIN_CARBS_GRAMS) {
    fatG = Math.round(minFatG);
    remainingKcal = targetCalories - (proteinG * KCAL_PER_GRAM.protein + fatG * KCAL_PER_GRAM.fat);
    carbsG = Math.round(remainingKcal / KCAL_PER_GRAM.carbs);

    if (carbsG < MIN_CARBS_GRAMS) {
      const maxProteinForMinCarbs = Math.floor(
        (targetCalories - fatG * KCAL_PER_GRAM.fat - MIN_CARBS_GRAMS * KCAL_PER_GRAM.carbs) /
          KCAL_PER_GRAM.protein,
      );
      proteinG = Math.max(0, Math.min(proteinG, maxProteinForMinCarbs));
      remainingKcal =
        targetCalories - (proteinG * KCAL_PER_GRAM.protein + fatG * KCAL_PER_GRAM.fat);
      carbsG = Math.max(0, Math.round(remainingKcal / KCAL_PER_GRAM.carbs));
    }
  }

  const macroTotalKcal =
    proteinG * KCAL_PER_GRAM.protein +
    carbsG * KCAL_PER_GRAM.carbs +
    fatG * KCAL_PER_GRAM.fat;

  const proteinPct = macroTotalKcal > 0 ? Math.round(((proteinG * 4) / macroTotalKcal) * 100) : 0;
  const fatPct = macroTotalKcal > 0 ? Math.round(((fatG * 9) / macroTotalKcal) * 100) : 0;
  const carbsPct = Math.max(0, 100 - proteinPct - fatPct);

  const calorieDelta = targetCalories - input.tdeeKcal;
  const deltaPercent =
    input.tdeeKcal > 0 ? Math.round((calorieDelta / input.tdeeKcal) * 100) : 0;

  const deltaLabel =
    calorieDelta === 0
      ? 'igual ao seu gasto diário (manutenção)'
      : calorieDelta < 0
        ? `${Math.abs(calorieDelta)} kcal abaixo do gasto diário (${deltaPercent}%)`
        : `${calorieDelta} kcal acima do gasto diário (+${deltaPercent}%)`;

  const floorSentence = floorApplied
    ? ` O piso de segurança calórica (${safetyFloor} kcal/dia) foi aplicado para evitar um déficit excessivo.`
    : '';

  const criteriaSummary = `Proteína: ${template.proteinPerKg.toFixed(1).replace('.', ',')} g/kg (teto 35%) · Gordura: ${template.fatPerKg.toFixed(1).replace('.', ',')} g/kg (20%–30%) · Carboidratos: saldo calórico restante`;

  const explanation =
    `Meta de ${targetCalories} kcal/dia (${deltaLabel}), partindo de um gasto em repouso de ${input.bmrKcal} kcal e gasto diário total de ${input.tdeeKcal} kcal.` +
    ` Distribuição: ${proteinG}g de proteínas (${proteinPct}%), ${carbsG}g de carboidratos (${carbsPct}%) e ${fatG}g de gorduras (${fatPct}%).` +
    floorSentence;

  return {
    strategyKey: template.strategyKey,
    name: template.name,
    goal: template.goal,
    summary: template.summary,
    targetCalories,
    calorieDelta,
    deltaPercent,
    proteinG,
    carbsG,
    fatG,
    proteinPct,
    carbsPct,
    fatPct,
    floorApplied,
    criteriaSummary,
    explanation,
  };
}

export function generateNutritionScenarios(input: GenerateScenariosInput): NutritionScenario[] {
  const templates = STRATEGY_TEMPLATES[input.goal];
  return templates.map((template) => buildScenario(template, input));
}
