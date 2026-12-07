import { describe, expect, it } from 'vitest';
import {
  calculateAtwaterCalories,
  evaluateCustomMacroPlan,
} from '@/domain/metabolic/customMacros';

const BASE_CONTEXT = {
  sex: 'male' as const,
  weightKg: 80,
  bmrKcal: 1780,
  tdeeKcal: 2600,
  goal: 'cutting' as const,
};

describe('customMacros (v1.4.0)', () => {
  it('calcula gramas coerentes no modo porcentagens e bloqueia soma diferente de 100%', () => {
    const invalid = evaluateCustomMacroPlan({
      ...BASE_CONTEXT,
      mode: 'percentage',
      targetCalories: 2200,
      proteinPct: 30,
      carbsPct: 40,
      fatPct: 20,
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.error).toMatch(/somar exatamente 100%/i);

    const valid = evaluateCustomMacroPlan({
      ...BASE_CONTEXT,
      mode: 'percentage',
      name: 'Cutting Alta Proteína',
      targetCalories: 2200,
      proteinPct: 35,
      carbsPct: 40,
      fatPct: 25,
    });
    expect(valid.valid).toBe(true);
    if (valid.valid) {
      expect(valid.plan.targetCalories).toBe(
        calculateAtwaterCalories(valid.plan.proteinG, valid.plan.carbsG, valid.plan.fatG),
      );
      expect(Math.abs(valid.plan.targetCalories - 2200)).toBeLessThanOrEqual(4);
      expect(valid.plan.proteinPct + valid.plan.carbsPct + valid.plan.fatPct).toBe(100);
    }
  });

  it('determina o total calórico pela soma Atwater no modo gramas livre e bloqueia piso de segurança', () => {
    const valid = evaluateCustomMacroPlan({
      ...BASE_CONTEXT,
      mode: 'grams',
      proteinG: 180,
      carbsG: 200,
      fatG: 60,
    });
    expect(valid.valid).toBe(true);
    if (valid.valid) {
      // 180*4 + 200*4 + 60*9 = 720 + 800 + 540 = 2060 kcal
      expect(valid.plan.targetCalories).toBe(2060);
    }

    const belowFloor = evaluateCustomMacroPlan({
      ...BASE_CONTEXT,
      mode: 'grams',
      proteinG: 100,
      carbsG: 100,
      fatG: 30, // 1070 kcal < 1500 kcal floor for male
    });
    expect(belowFloor.valid).toBe(false);
    expect(belowFloor.error).toMatch(/piso de segurança/i);
  });

  it('preserva meta calórica fixa no modo grams_locked_calories ajustando o macronutriente restante', () => {
    const valid = evaluateCustomMacroPlan({
      ...BASE_CONTEXT,
      mode: 'grams_locked_calories',
      targetCalories: 2200,
      autoAdjustMacro: 'carbs',
      proteinG: 170, // 680 kcal
      carbsG: 0,
      fatG: 60, // 540 kcal -> remaining 980 kcal -> 245 g carbs
    });
    expect(valid.valid).toBe(true);
    if (valid.valid) {
      expect(valid.plan.carbsG).toBe(245);
      expect(valid.plan.targetCalories).toBe(2200);
    }

    const overflow = evaluateCustomMacroPlan({
      ...BASE_CONTEXT,
      mode: 'grams_locked_calories',
      targetCalories: 1600,
      autoAdjustMacro: 'carbs',
      proteinG: 250, // 1000 kcal
      carbsG: 0,
      fatG: 80, // 720 kcal -> 1720 > 1600
    });
    expect(overflow.valid).toBe(false);
    expect(overflow.error).toMatch(/não deixando margem mínima para carboidratos/i);
  });

  it('emite avisos informativos quando macros válidos saem da faixa fisiológica usual', () => {
    const result = evaluateCustomMacroPlan({
      ...BASE_CONTEXT,
      mode: 'grams',
      proteinG: 200,
      carbsG: 35,
      fatG: 90, // 800 + 140 + 810 = 1750 kcal
    });
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.plan.warnings.some((w) => w.includes('abaixo de 50 g/dia'))).toBe(true);
      expect(result.plan.warnings.some((w) => w.includes('Gorduras acima de 35%'))).toBe(true);
    }
  });
});
