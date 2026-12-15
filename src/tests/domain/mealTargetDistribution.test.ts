import { describe, expect, it } from 'vitest';
import {
  estimateMealCalorieTargets,
  orderMealsForDashboard,
} from '@/domain/tracker/mealTargetDistribution';
import type { MealSection } from '@/domain/types';

function makeMeal(id: string, name: string, slot: MealSection['slot']): MealSection {
  return { id, name, slot, items: [] };
}

describe('mealTargetDistribution', () => {
  it('ordena refeições naturalmente como Café da manhã → Almoço → Jantar → Lanche → Personalizadas', () => {
    const unordered: MealSection[] = [
      makeMeal('meal-snack', 'Lanche', 'snack'),
      makeMeal('meal-custom-1', 'Ceia', 'custom'),
      makeMeal('meal-dinner', 'Jantar', 'dinner'),
      makeMeal('meal-breakfast', 'Café da manhã', 'breakfast'),
      makeMeal('meal-lunch', 'Almoço', 'lunch'),
    ];

    const ordered = orderMealsForDashboard(unordered);
    expect(ordered.map((m) => m.slot)).toEqual(['breakfast', 'lunch', 'dinner', 'snack', 'custom']);
    // Não muta o array original
    expect(unordered[0].slot).toBe('snack');
  });

  it('distribui 25% / 35% / 25% / 15% somando exatamente a meta diária mesmo com arredondamento', () => {
    const meals: MealSection[] = [
      makeMeal('m-b', 'Café da manhã', 'breakfast'),
      makeMeal('m-l', 'Almoço', 'lunch'),
      makeMeal('m-d', 'Jantar', 'dinner'),
      makeMeal('m-s', 'Lanche', 'snack'),
      makeMeal('m-c', 'Pré-treino', 'custom'),
    ];

    for (const target of [1500, 1851, 2000, 2294, 2733, 3107]) {
      const map = estimateMealCalorieTargets(target, meals);
      const b = map.get('m-b') ?? 0;
      const l = map.get('m-l') ?? 0;
      const d = map.get('m-d') ?? 0;
      const s = map.get('m-s') ?? 0;

      expect(b + l + d + s).toBe(target);
      expect(map.get('m-c')).toBeNull();
    }

    const sample = estimateMealCalorieTargets(2000, meals);
    expect(sample.get('m-b')).toBe(500);
    expect(sample.get('m-l')).toBe(700);
    expect(sample.get('m-d')).toBe(500);
    expect(sample.get('m-s')).toBe(300);
    expect(sample.get('m-c')).toBeNull();
  });

  it('retorna null para todas as refeições quando não há meta calórica ativa', () => {
    const meals: MealSection[] = [
      makeMeal('m-b', 'Café da manhã', 'breakfast'),
      makeMeal('m-l', 'Almoço', 'lunch'),
    ];

    const mapNull = estimateMealCalorieTargets(null, meals);
    expect(mapNull.get('m-b')).toBeNull();
    expect(mapNull.get('m-l')).toBeNull();

    const mapZero = estimateMealCalorieTargets(0, meals);
    expect(mapZero.get('m-b')).toBeNull();
    expect(mapZero.get('m-l')).toBeNull();
  });
});
