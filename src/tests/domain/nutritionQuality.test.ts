import { describe, expect, it } from 'vitest';
import { buildNutritionReport } from '@/domain/reports/nutritionReport';
import { validateAndNormalizeCustomFood } from '@/domain/tracker/customFoodValidators';
import {
  calculateDailyQualityTotals,
  sumFoodQuality,
} from '@/domain/tracker/mealAggregator';
import {
  DEFAULT_FIBER_TARGET_G,
  DEFAULT_SODIUM_LIMIT_MG,
  resolveNutritionQualityGoals,
  validateNutritionQualityGoals,
} from '@/domain/tracker/nutritionQualityValidators';
import { calculatePortionNutrients } from '@/domain/tracker/tacoCalculator';
import type { CatalogFood, DailyMealLog, MealFoodItem } from '@/domain/types';

function makeFood(overrides: Partial<CatalogFood['per100g']> = {}): CatalogFood {
  return {
    id: 'test-food',
    source: 'taco',
    tacoCode: 1,
    tbcaCode: null,
    name: 'Alimento teste',
    category: 'Cereais',
    preparation: 'cozido',
    brandOrNotes: null,
    servingLabel: null,
    servingGrams: null,
    per100g: {
      kcal: 150,
      proteinG: 10,
      carbsG: 20,
      fatG: 3,
      fiberG: 4.2,
      sodiumMg: 240,
      calciumMg: 20,
      ironMg: 1.2,
      cholesterolMg: null,
      saturatedFatG: 0.5,
      ...overrides,
    },
  };
}

function makeMealItem(overrides: Partial<MealFoodItem> = {}): MealFoodItem {
  return {
    id: crypto.randomUUID(),
    foodId: 'taco-1',
    foodSource: 'taco',
    foodName: 'Alimento',
    grams: 100,
    kcal: 300,
    proteinG: 20,
    carbsG: 30,
    fatG: 10,
    addedAt: '2026-12-15T12:00:00.000Z',
    ...overrides,
  };
}

describe('Qualidade nutricional — domínio puro (v1.14.0)', () => {
  describe('calculatePortionNutrients (qualityTotals)', () => {
    it('escala fibras, sódio e açúcares proporcionalmente e mantém sugarG null quando ausente na fonte', () => {
      const food = makeFood({ fiberG: 4.5, sodiumMg: 320 });
      const portion = calculatePortionNutrients(food, 150);

      expect(portion.qualityTotals).toEqual({
        fiberG: 6.8,
        sodiumMg: 480,
        sugarG: null,
      });
      expect(portion.nutrients.sugarG).toBeNull();
    });

    it('diferencia traços (Tr -> 0 conhecido) de indisponível (null -> null)', () => {
      const food = makeFood({ fiberG: 'Tr', sodiumMg: null, sugarG: 8.4 });
      const portion = calculatePortionNutrients(food, 50);

      expect(portion.qualityTotals).toEqual({
        fiberG: 0,
        sodiumMg: null,
        sugarG: 4.2,
      });
      expect(portion.nutrients.fiberG).toBe('Tr');
      expect(portion.nutrients.sodiumMg).toBeNull();
      expect(portion.nutrients.sugarG).toBe(4.2);
    });
  });

  describe('sumFoodQuality & calculateDailyQualityTotals', () => {
    it('soma apenas itens com dados conhecidos e contabiliza cobertura real com registros legados', () => {
      const items: MealFoodItem[] = [
        makeMealItem({ fiberG: 6.5, sodiumMg: 850, sugarG: null }),
        makeMealItem({ fiberG: null, sodiumMg: 1400, sugarG: 12.3 }),
        // Item legado pré-v1.14.0 (sem campos fiberG/sodiumMg/sugarG)
        makeMealItem({}),
      ];

      const summary = sumFoodQuality(items);

      expect(summary).toEqual({
        fiberG: 6.5,
        sodiumMg: 2250,
        sugarG: 12.3,
        itemsWithFiber: 1,
        itemsWithSodium: 2,
        itemsWithSugar: 1,
        totalItems: 3,
        exceededSodiumLimit: true,
      });
    });

    it('respeita limite personalizado de sódio e não dispara alerta quando não há dados de sódio', () => {
      const legacyOnly = calculateDailyQualityTotals(
        [
          {
            id: 'meal-lunch',
            name: 'Almoço',
            slot: 'lunch',
            items: [makeMealItem()],
          },
        ],
        1500,
      );

      expect(legacyOnly.itemsWithSodium).toBe(0);
      expect(legacyOnly.exceededSodiumLimit).toBe(false);

      const withCustomLimit = sumFoodQuality([makeMealItem({ sodiumMg: 1800 })], 2400);
      expect(withCustomLimit.exceededSodiumLimit).toBe(false);

      const overCustomLimit = sumFoodQuality([makeMealItem({ sodiumMg: 1800 })], 1500);
      expect(overCustomLimit.exceededSodiumLimit).toBe(true);
    });
  });

  describe('nutritionQualityValidators', () => {
    it('resolve referências padrão informativas (25 g fibras, 2000 mg sódio) quando não configurado', () => {
      expect(resolveNutritionQualityGoals(undefined)).toEqual({
        fiberTargetG: DEFAULT_FIBER_TARGET_G,
        sodiumLimitMg: DEFAULT_SODIUM_LIMIT_MG,
        isFiberCustom: false,
        isSodiumCustom: false,
      });
    });

    it('valida limites permitidos e aceita valores válidos', () => {
      const valid = validateNutritionQualityGoals({ fiberTargetG: 32.4, sodiumLimitMg: 1800 });
      expect(valid.error).toBeNull();
      expect(valid.value).toEqual({ fiberTargetG: 32.4, sodiumLimitMg: 1800 });

      expect(
        validateNutritionQualityGoals({ fiberTargetG: 3, sodiumLimitMg: null }).error,
      ).toMatch(/fibras/i);
      expect(
        validateNutritionQualityGoals({ fiberTargetG: null, sodiumLimitMg: 8000 }).error,
      ).toMatch(/sódio/i);
    });
  });

  describe('validateAndNormalizeCustomFood (sugarG opcional)', () => {
    it('escala açúcares totais por porção para 100 g e rejeita valores acima de 100 g/100g', () => {
      const ok = validateAndNormalizeCustomFood({
        name: 'Iogurte grego tradicional',
        category: 'Laticínios',
        mode: 'perServing',
        servingLabel: '1 pote',
        servingGrams: 100,
        kcal: 120,
        proteinG: 5,
        carbsG: 14,
        fatG: 5,
        fiberG: 0,
        sodiumMg: 65,
        sugarG: 11.5,
      });

      expect(ok.error).toBeNull();
      expect(ok.data?.per100g.sugarG).toBe(11.5);

      const scaled = validateAndNormalizeCustomFood({
        name: 'Biscoito integral',
        category: 'Padaria e lanches',
        mode: 'perServing',
        servingLabel: '30 g',
        servingGrams: 30,
        kcal: 135,
        proteinG: 2.4,
        carbsG: 20,
        fatG: 4.5,
        sugarG: 6,
      });

      expect(scaled.error).toBeNull();
      expect(scaled.data?.per100g.sugarG).toBe(20);

      const invalid = validateAndNormalizeCustomFood({
        name: 'Teste inválido',
        category: 'Outros',
        mode: 'per100g',
        kcal: 400,
        proteinG: 0,
        carbsG: 100,
        fatG: 0,
        sugarG: 120,
      });

      expect(invalid.error).toMatch(/açúcares/i);
    });
  });

  describe('buildNutritionReport (90d e qualityAverages)', () => {
    it('suporta período de 90 dias e exclui dias legados sem snapshot do denominador de médias', () => {
      const logs: DailyMealLog[] = [
        // Dia 1: completo com dados de fibras e sódio (sódio acima do limite de 2000 mg)
        {
          id: 'u1:2026-12-15',
          userId: 'u1',
          date: '2026-12-15',
          updatedAt: '2026-12-15T20:00:00.000Z',
          meals: [
            {
              id: 'meal-lunch',
              name: 'Almoço',
              slot: 'lunch',
              items: [makeMealItem({ kcal: 1000, fiberG: 18, sodiumMg: 2300, sugarG: 10 })],
            },
            {
              id: 'meal-dinner',
              name: 'Jantar',
              slot: 'dinner',
              items: [makeMealItem({ kcal: 900, fiberG: 10, sodiumMg: 200, sugarG: null })],
            },
          ],
        },
        // Dia 2: completo com dados de fibras e sódio (abaixo do limite)
        {
          id: 'u1:2026-12-14',
          userId: 'u1',
          date: '2026-12-14',
          updatedAt: '2026-12-14T20:00:00.000Z',
          meals: [
            {
              id: 'meal-lunch',
              name: 'Almoço',
              slot: 'lunch',
              items: [makeMealItem({ kcal: 1100, fiberG: 20, sodiumMg: 1500 })],
            },
            {
              id: 'meal-dinner',
              name: 'Jantar',
              slot: 'dinner',
              items: [makeMealItem({ kcal: 900, fiberG: null, sodiumMg: null })],
            },
          ],
        },
        // Dia 3: registro legado (completo em calorias, mas sem fiberG/sodiumMg)
        {
          id: 'u1:2026-10-10',
          userId: 'u1',
          date: '2026-10-10',
          updatedAt: '2026-10-10T20:00:00.000Z',
          meals: [
            {
              id: 'meal-lunch',
              name: 'Almoço',
              slot: 'lunch',
              items: [makeMealItem({ kcal: 1100 })],
            },
            {
              id: 'meal-dinner',
              name: 'Jantar',
              slot: 'dinner',
              items: [makeMealItem({ kcal: 900 })],
            },
          ],
        },
      ];

      const report = buildNutritionReport({
        logs,
        target: { targetCalories: 2000, proteinG: 150, carbsG: 220, fatG: 65 },
        period: '90d',
        endDate: '2026-12-15',
        qualityGoals: { fiberTargetG: 30, sodiumLimitMg: 2000 },
      });

      expect(report.totalDays).toBe(90);
      expect(report.days).toHaveLength(90);
      expect(report.effectiveDayCount).toBe(3);

      // Médias de qualidade calculadas apenas nos 2 dias com snapshot (não diluídas pelo dia legado)
      expect(report.qualityAverages).toEqual({
        averageFiberG: 24, // (28 + 20) / 2
        daysWithFiberData: 2,
        averageSodiumMg: 2000, // (2500 + 1500) / 2
        daysWithSodiumData: 2,
        daysExceedingSodiumLimit: 1,
        averageSugarG: 10, // apenas dia 1 tem sugarG
        daysWithSugarData: 1,
        fiberTargetG: 30,
        sodiumLimitMg: 2000,
      });
    });
  });
});
