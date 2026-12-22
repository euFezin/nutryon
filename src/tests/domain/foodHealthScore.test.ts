import { describe, expect, it } from 'vitest';
import {
  calculateFoodHealthScore,
  resolveMicronutrientDailyValues,
} from '@/domain/food/foodHealthScore';
import type { CatalogFood } from '@/domain/types';

function makeFood(overrides: Partial<CatalogFood['per100g']> = {}, extra: Partial<CatalogFood> = {}): CatalogFood {
  return {
    id: 'test-food',
    source: 'taco',
    tacoCode: 1,
    tbcaCode: null,
    name: 'Alimento Teste',
    category: 'Carnes e derivados',
    preparation: 'Grelhado',
    brandOrNotes: null,
    servingLabel: null,
    servingGrams: null,
    per100g: {
      kcal: 159,
      proteinG: 31,
      carbsG: 0,
      fatG: 3.6,
      fiberG: 0,
      sodiumMg: 48,
      calciumMg: 12,
      ironMg: 0.7,
      cholesterolMg: 75,
      saturatedFatG: 1.1,
      ...overrides,
    },
    ...extra,
  };
}

describe('calculateFoodHealthScore & resolveMicronutrientDailyValues', () => {
  it('classifica alimento rico em proteína e baixo em sódio como Muito saudável (80–100)', () => {
    const result = calculateFoodHealthScore(makeFood());
    expect(result.score).toBeGreaterThanOrEqual(80);
    expect(result.tier).toBe('very_healthy');
    expect(result.label).toBe('Muito saudável');
    expect(result.tags).toContain('Rico em proteína');
  });

  it('classifica alimento com sódio elevado e gordura saturada alta como Pouco ou Não saudável', () => {
    const ultra = calculateFoodHealthScore(
      makeFood({
        kcal: 490,
        proteinG: 4,
        carbsG: 52,
        fatG: 29,
        fiberG: 1,
        sodiumMg: 920,
        saturatedFatG: 12,
        sugarG: 26,
      }),
    );
    expect(ultra.score).not.toBeNull();
    expect(ultra.score!).toBeLessThan(40);
    expect(ultra.tier).toBe('unhealthy');
    expect(ultra.label).toBe('Não saudável');
  });

  it('trata campos null e "Tr" de forma neutra sem penalizar micronutrientes ausentes', () => {
    const result = calculateFoodHealthScore(
      makeFood({
        kcal: 130,
        proteinG: 10,
        carbsG: 18,
        fatG: 2,
        fiberG: 3.5,
        sodiumMg: 'Tr',
        saturatedFatG: null,
        calciumMg: null,
        ironMg: null,
      }),
    );
    expect(result.score).toBeGreaterThanOrEqual(80);
    expect(result.tier).toBe('very_healthy');
  });

  it('retorna score null para itens indisponíveis na fonte (*)', () => {
    const result = calculateFoodHealthScore(
      makeFood({
        kcal: null,
        proteinG: null,
        carbsG: null,
        fatG: null,
      }),
    );
    expect(result.score).toBeNull();
    expect(result.tier).toBe('unavailable');
  });

  it('retorna % VD apenas para micronutrientes realmente preenchidos no alimento', () => {
    const onlyCalcium = resolveMicronutrientDailyValues(
      makeFood({ calciumMg: 250, ironMg: null }).per100g,
    );
    expect(onlyCalcium).toEqual([
      {
        id: 'calcium',
        label: 'Cálcio',
        valueFormatted: '250 mg',
        dailyPercent: 25,
      },
    ]);
  });
});
