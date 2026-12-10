import {
  calculateMetabolicMetrics,
  METABOLIC_BOUNDS,
  validateMetabolicInput,
  type MetabolicInput,
  type MetabolicMetrics,
} from '@/domain/metabolic/calculator';
import {
  evaluateCustomMacroPlan,
  type CustomMacroPlanInput,
} from '@/domain/metabolic/customMacros';
import {
  generateNutritionScenarios,
  type NutritionScenario,
} from '@/domain/metabolic/recommendations';
import type { GoalType, NutritionPlan, PhysicalProfile } from '@/domain/types';
import type { ProfilePlanRepository } from '@/persistence/contracts';

export class NutritionValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NutritionValidationError';
  }
}

export interface SaveProfileAndCalculateInput extends MetabolicInput {
  goal: GoalType;
  targetWeightKg?: number | null;
}

export interface CalculationResult {
  profile: PhysicalProfile;
  metrics: MetabolicMetrics;
  scenarios: NutritionScenario[];
}

export class ProfileNutritionService {
  private readonly repository: ProfilePlanRepository;

  constructor(repository: ProfilePlanRepository) {
    this.repository = repository;
  }

  async getProfile(userId: string): Promise<PhysicalProfile | null> {
    return this.repository.getProfileByUserId(userId);
  }

  async getActivePlan(userId: string): Promise<NutritionPlan | null> {
    return this.repository.getActivePlanByUserId(userId);
  }

  async listPlans(userId: string): Promise<NutritionPlan[]> {
    return this.repository.listPlansByUserId(userId);
  }

  async calculateAndSaveProfile(
    userId: string,
    input: SaveProfileAndCalculateInput,
  ): Promise<CalculationResult> {
    const validationError = validateMetabolicInput(input);
    if (validationError) {
      throw new NutritionValidationError(validationError);
    }

    if (
      input.targetWeightKg !== undefined &&
      input.targetWeightKg !== null &&
      (!Number.isFinite(input.targetWeightKg) ||
        input.targetWeightKg < METABOLIC_BOUNDS.minWeightKg ||
        input.targetWeightKg > METABOLIC_BOUNDS.maxWeightKg)
    ) {
      throw new NutritionValidationError(
        `O peso alvo deve estar entre ${METABOLIC_BOUNDS.minWeightKg} e ${METABOLIC_BOUNDS.maxWeightKg} kg.`,
      );
    }

    const metrics = calculateMetabolicMetrics(input);
    const scenarios = generateNutritionScenarios({
      sex: input.sex,
      weightKg: input.weightKg,
      bmrKcal: metrics.bmrKcal,
      tdeeKcal: metrics.tdeeKcal,
      goal: input.goal,
    });

    const existing = await this.repository.getProfileByUserId(userId);

    const profile: PhysicalProfile = {
      id: existing?.id ?? crypto.randomUUID(),
      userId,
      sex: input.sex,
      ageYears: Math.round(input.ageYears),
      weightKg: Number(input.weightKg.toFixed(1)),
      heightCm: Number(input.heightCm.toFixed(1)),
      activityLevel: input.activityLevel,
      goal: input.goal,
      initialWeightKg: existing?.initialWeightKg ?? null,
      targetWeightKg:
        input.targetWeightKg !== undefined && input.targetWeightKg !== null
          ? Number(input.targetWeightKg.toFixed(1))
          : null,
      waterGoalMl: existing?.waterGoalMl ?? metrics.suggestedWaterMl,
      updatedAt: new Date().toISOString(),
    };

    await this.repository.saveProfile(profile);

    return { profile, metrics, scenarios };
  }

  async activateScenario(
    userId: string,
    metrics: MetabolicMetrics,
    scenario: NutritionScenario,
  ): Promise<NutritionPlan> {
    const plan: NutritionPlan = {
      id: crypto.randomUUID(),
      userId,
      name: scenario.name,
      goal: scenario.goal,
      strategyKey: scenario.strategyKey,
      bmrKcal: metrics.bmrKcal,
      tdeeKcal: metrics.tdeeKcal,
      targetCalories: scenario.targetCalories,
      proteinG: scenario.proteinG,
      carbsG: scenario.carbsG,
      fatG: scenario.fatG,
      explanation: scenario.explanation,
      isCustom: false,
      createdAt: new Date().toISOString(),
    };

    await this.repository.savePlan(plan);
    return plan;
  }

  async activateCustomPlan(
    userId: string,
    input: CustomMacroPlanInput,
  ): Promise<NutritionPlan> {
    const evaluated = evaluateCustomMacroPlan(input);
    if (!evaluated.valid) {
      throw new NutritionValidationError(evaluated.error);
    }

    const resolved = evaluated.plan;
    const plan: NutritionPlan = {
      id: crypto.randomUUID(),
      userId,
      name: resolved.name,
      goal: resolved.goal,
      strategyKey: resolved.strategyKey,
      bmrKcal: input.bmrKcal,
      tdeeKcal: input.tdeeKcal,
      targetCalories: resolved.targetCalories,
      proteinG: resolved.proteinG,
      carbsG: resolved.carbsG,
      fatG: resolved.fatG,
      explanation: resolved.explanation,
      isCustom: true,
      customizationMode: resolved.customizationMode,
      createdAt: new Date().toISOString(),
    };

    await this.repository.savePlan(plan);
    return plan;
  }
}
