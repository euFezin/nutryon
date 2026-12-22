import { describe, expect, it } from 'vitest';
import {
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
});
