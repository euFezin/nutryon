import { describe, expect, it } from 'vitest';
import {
  CALORIE_SAFETY_FLOOR,
  generateNutritionScenarios,
} from '@/domain/metabolic/recommendations';

describe('metabolic/recommendations', () => {
  it('gera cenários distintos e coerentes para cutting, manutenção e bulking', () => {
    const cutting = generateNutritionScenarios({
      sex: 'male',
      weightKg: 80,
      bmrKcal: 1780,
      tdeeKcal: 2759,
      goal: 'cutting',
    });
    expect(cutting).toHaveLength(2);
    expect(cutting[0].targetCalories).toBeLessThan(2759);
    expect(cutting[1].targetCalories).toBeLessThan(cutting[0].targetCalories);
    expect(cutting[0].explanation).toContain('2759');

    const maintenance = generateNutritionScenarios({
      sex: 'male',
      weightKg: 80,
      bmrKcal: 1780,
      tdeeKcal: 2759,
      goal: 'maintenance',
    });
    expect(maintenance).toHaveLength(1);
    expect(maintenance[0].targetCalories).toBe(2759);
    expect(maintenance[0].calorieDelta).toBe(0);

    const bulking = generateNutritionScenarios({
      sex: 'male',
      weightKg: 80,
      bmrKcal: 1780,
      tdeeKcal: 2759,
      goal: 'bulking',
    });
    expect(bulking).toHaveLength(2);
    expect(bulking[0].targetCalories).toBeGreaterThan(2759);
    expect(bulking[1].targetCalories).toBeGreaterThan(bulking[0].targetCalories);
  });

  it('aplica piso calórico de segurança em déficits muito baixos', () => {
    const scenarios = generateNutritionScenarios({
      sex: 'female',
      weightKg: 48,
      bmrKcal: 1180,
      tdeeKcal: 1416,
      goal: 'cutting',
    });

    // 1416 * 0.80 = 1133 < 1200 -> piso 1200 aplicado
    const moderateCut = scenarios.find((s) => s.strategyKey === 'cutting_moderate');
    expect(moderateCut).toBeDefined();
    expect(moderateCut!.targetCalories).toBe(CALORIE_SAFETY_FLOOR.female);
    expect(moderateCut!.floorApplied).toBe(true);
    expect(moderateCut!.explanation).toMatch(/piso de segurança calórica/i);
  });

  it('nunca produz carboidratos negativos mesmo em perfis com peso elevado e déficit', () => {
    const scenarios = generateNutritionScenarios({
      sex: 'male',
      weightKg: 145,
      bmrKcal: 2200,
      tdeeKcal: 2640,
      goal: 'cutting',
    });

    for (const scenario of scenarios) {
      expect(scenario.proteinG).toBeGreaterThan(0);
      expect(scenario.fatG).toBeGreaterThan(0);
      expect(scenario.carbsG).toBeGreaterThanOrEqual(50);
      expect(scenario.proteinPct + scenario.carbsPct + scenario.fatPct).toBe(100);

      // Soma calórica Atwater coerente com a meta (tolerância de arredondamento)
      const atwaterKcal = scenario.proteinG * 4 + scenario.carbsG * 4 + scenario.fatG * 9;
      expect(Math.abs(atwaterKcal - scenario.targetCalories)).toBeLessThanOrEqual(25);
    }
  });
});
