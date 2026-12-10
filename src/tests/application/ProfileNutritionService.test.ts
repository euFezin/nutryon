import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  NutritionValidationError,
  ProfileNutritionService,
} from '@/application/ProfileNutritionService';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('ProfileNutritionService', () => {
  let bundle: LocalPersistenceBundle;
  let service: ProfileNutritionService;

  beforeEach(() => {
    bundle = createLocalPersistence(`nutryon_nutrition_test_${crypto.randomUUID()}`);
    service = new ProfileNutritionService(bundle.repositories.profilePlans);
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('salva perfil físico, calcula cenários e ativa o plano selecionado por usuário', async () => {
    const result = await service.calculateAndSaveProfile('user-1', {
      sex: 'male',
      ageYears: 29,
      weightKg: 82,
      heightCm: 180,
      activityLevel: 'moderate',
      goal: 'cutting',
      targetWeightKg: 76,
    });

    expect(result.profile.userId).toBe('user-1');
    expect(result.profile.targetWeightKg).toBe(76);
    expect(result.scenarios).toHaveLength(2);

    const savedProfile = await service.getProfile('user-1');
    expect(savedProfile?.weightKg).toBe(82);
    expect(await service.getProfile('user-2')).toBeNull();

    const active = await service.activateScenario('user-1', result.metrics, result.scenarios[0]);
    expect(active.name).toBe('Emagrecimento gradual');

    const loadedPlan = await service.getActivePlan('user-1');
    expect(loadedPlan?.id).toBe(active.id);
    expect(await service.getActivePlan('user-2')).toBeNull();
  });

  it('rejeita peso alvo inválido fora dos limites', async () => {
    await expect(
      service.calculateAndSaveProfile('user-1', {
        sex: 'female',
        ageYears: 26,
        weightKg: 62,
        heightCm: 168,
        activityLevel: 'light',
        goal: 'cutting',
        targetWeightKg: 15,
      }),
    ).rejects.toBeInstanceOf(NutritionValidationError);
  });

  it('ativa meta personalizada coerente e permite restaurar recomendação automática', async () => {
    const result = await service.calculateAndSaveProfile('user-1', {
      sex: 'male',
      ageYears: 29,
      weightKg: 80,
      heightCm: 180,
      activityLevel: 'moderate',
      goal: 'maintenance',
    });

    const custom = await service.activateCustomPlan('user-1', {
      sex: 'male',
      weightKg: 80,
      bmrKcal: result.metrics.bmrKcal,
      tdeeKcal: result.metrics.tdeeKcal,
      goal: 'maintenance',
      mode: 'grams',
      name: 'Meu Plano Treino',
      proteinG: 180,
      carbsG: 260,
      fatG: 70,
    });

    expect(custom.isCustom).toBe(true);
    expect(custom.targetCalories).toBe(180 * 4 + 260 * 4 + 70 * 9);

    await expect(
      service.activateCustomPlan('user-1', {
        sex: 'male',
        weightKg: 80,
        bmrKcal: result.metrics.bmrKcal,
        tdeeKcal: result.metrics.tdeeKcal,
        goal: 'maintenance',
        mode: 'percentage',
        targetCalories: 2400,
        proteinPct: 40,
        carbsPct: 40,
        fatPct: 10,
      }),
    ).rejects.toBeInstanceOf(NutritionValidationError);

    const restored = await service.activateScenario('user-1', result.metrics, result.scenarios[0]);
    expect(restored.isCustom).toBe(false);
    expect((await service.getActivePlan('user-1'))?.id).toBe(restored.id);
  });

  it('preserva initialWeightKg e waterGoalMl já salvos ao recalcular o perfil nutricional', async () => {
    const first = await service.calculateAndSaveProfile('user-1', {
      sex: 'male',
      ageYears: 30,
      weightKg: 84,
      heightCm: 178,
      activityLevel: 'moderate',
      goal: 'cutting',
      targetWeightKg: 76,
    });

    await bundle.repositories.profilePlans.saveProfile({
      ...first.profile,
      initialWeightKg: 86.5,
      waterGoalMl: 3200,
    });

    const recalculated = await service.calculateAndSaveProfile('user-1', {
      sex: 'male',
      ageYears: 30,
      weightKg: 81.2,
      heightCm: 178,
      activityLevel: 'active',
      goal: 'maintenance',
      targetWeightKg: 76,
    });

    expect(recalculated.profile.id).toBe(first.profile.id);
    expect(recalculated.profile.weightKg).toBe(81.2);
    expect(recalculated.profile.initialWeightKg).toBe(86.5);
    expect(recalculated.profile.waterGoalMl).toBe(3200);

    const stored = await service.getProfile('user-1');
    expect(stored?.initialWeightKg).toBe(86.5);
    expect(stored?.waterGoalMl).toBe(3200);
  });
});
