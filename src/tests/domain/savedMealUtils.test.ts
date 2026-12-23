import { describe, expect, it } from 'vitest';
import {
  buildScaledSavedMealItems,
  calculateRecipeBreakdown,
  calculateRecipePerServingTotals,
  calculateSavedMealItemNutrients,
  calculateSavedMealTotals,
  deriveSnapshotPer100gFromMealItem,
  validateSavedMealDraft,
} from '@/domain/tracker/savedMealUtils';

describe('savedMealUtils', () => {
  it('calcula nutrientes proporcionais por item e soma total da refeição salva', () => {
    const items = [
      {
        grams: 150,
        snapshotPer100g: { kcal: 159, proteinG: 32, carbsG: 0, fatG: 2.5 },
      },
      {
        grams: 200,
        snapshotPer100g: { kcal: 128, proteinG: 2.5, carbsG: 28.1, fatG: 0.2 },
      },
    ];

    const first = calculateSavedMealItemNutrients(items[0]);
    expect(first.kcal).toBe(238.5);
    expect(first.proteinG).toBe(48);

    const totals = calculateSavedMealTotals(items);
    expect(totals.kcal).toBe(494.5);
    expect(totals.proteinG).toBe(53);
    expect(totals.carbsG).toBe(56.2);
    expect(totals.fatG).toBe(4.2);
  });

  it('deriva snapshot por 100g a partir de MealFoodItem sem perda significativa', () => {
    const snapshot = deriveSnapshotPer100gFromMealItem({
      id: 'item-1',
      foodId: 'custom-1',
      foodSource: 'custom',
      foodName: 'Whey Concentrado',
      grams: 30,
      kcal: 120,
      proteinG: 24,
      carbsG: 3,
      fatG: 1.5,
      addedAt: '2026-12-07T08:00:00.000Z',
    });

    expect(snapshot).toEqual({
      kcal: 400,
      proteinG: 80,
      carbsG: 10,
      fatG: 5,
      fiberG: null,
      sodiumMg: null,
      sugarG: null,
    });
  });

  it('valida nome, lista de itens e gramagem dos alimentos', () => {
    const emptyItems = validateSavedMealDraft({
      name: 'Café padrão',
      items: [],
    });
    expect(emptyItems.error).toMatch(/pelo menos um alimento/i);

    const badGrams = validateSavedMealDraft({
      name: 'Café padrão',
      items: [{ foodId: 'taco-1', foodSource: 'taco', grams: 0 }],
    });
    expect(badGrams.error).toMatch(/quantidade válida/i);

    const valid = validateSavedMealDraft({
      name: '  Café   proteico  ',
      notes: '  Dias de treino ',
      items: [{ foodId: 'taco-1', foodSource: 'taco', grams: 120 }],
    });
    expect(valid.error).toBeNull();
    expect(valid.value?.name).toBe('Café proteico');
    expect(valid.value?.notes).toBe('Dias de treino');
  });

  it('calcula totais e macros por porção de receita e escala porções proporcionalmente', () => {
    const validRecipe = validateSavedMealDraft({
      name: 'Panqueca proteica',
      kind: 'recipe',
      yieldServings: 2,
      items: [
        { foodId: 'taco-1', foodSource: 'taco', grams: 100 },
        { foodId: 'taco-2', foodSource: 'taco', grams: 50 },
      ],
    });
    expect(validRecipe.error).toBeNull();
    expect(validRecipe.value?.kind).toBe('recipe');
    expect(validRecipe.value?.yieldServings).toBe(2);

    const invalidYield = validateSavedMealDraft({
      name: 'Receita inválida',
      kind: 'recipe',
      yieldServings: 50,
      items: [{ foodId: 'taco-1', foodSource: 'taco', grams: 100 }],
    });
    expect(invalidYield.value).toBeNull();
    expect(invalidYield.error).toMatch(/rendimento/i);

    const breakdown = calculateRecipePerServingTotals(
      [
        {
          grams: 100,
          snapshotPer100g: {
            kcal: 200,
            proteinG: 20,
            carbsG: 20,
            fatG: 4,
            fiberG: 6,
            sodiumMg: 120,
            sugarG: 2,
          },
        },
        {
          grams: 100,
          snapshotPer100g: {
            kcal: 100,
            proteinG: 4,
            carbsG: 10,
            fatG: 2,
            fiberG: 2,
            sodiumMg: 40,
            sugarG: null,
          },
        },
      ],
      2,
    );
    expect(breakdown.totals.kcal).toBe(300);
    expect(breakdown.totals.fiberG).toBe(8);
    expect(breakdown.totals.sodiumMg).toBe(160);
    expect(breakdown.perServing.kcal).toBe(150);
    expect(breakdown.perServing.proteinG).toBe(12);
    expect(breakdown.perServing.fiberG).toBe(4);
    expect(breakdown.perServing.sodiumMg).toBe(80);
    expect(breakdown.perServing.sugarG).toBe(1);
    expect(breakdown.perServingGrams).toBe(100);
    expect(calculateRecipeBreakdown([], 1).totals.kcal).toBe(0);

    const scaled = buildScaledSavedMealItems(
      {
        yieldServings: 4,
        items: [
          {
            id: 'i1',
            foodId: 'taco-1',
            foodSource: 'taco',
            foodName: 'Aveia',
            grams: 200,
            snapshotPer100g: { kcal: 394, proteinG: 13.9, carbsG: 66.6, fatG: 8.5 },
          },
        ],
      },
      1,
    );
    expect(scaled[0].scaledGrams).toBe(50);
  });
});
