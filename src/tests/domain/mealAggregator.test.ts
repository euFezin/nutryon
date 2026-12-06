import { describe, expect, it } from 'vitest';
import { isValidISODate, shiftISODate, toLocalISODate } from '@/domain/tracker/dateUtils';
import {
  calculateDailyBalance,
  calculateDailyTotals,
  calculateMealTotals,
  createDefaultMealSections,
} from '@/domain/tracker/mealAggregator';
import type { MealSection } from '@/domain/types';

describe('dateUtils & mealAggregator', () => {
  it('manipula e valida datas locais no formato AAAA-MM-DD', () => {
    expect(isValidISODate('2026-12-06')).toBe(true);
    expect(isValidISODate('2026-02-30')).toBe(false);
    expect(isValidISODate('06/12/2026')).toBe(false);

    expect(shiftISODate('2026-12-06', -1)).toBe('2026-12-05');
    expect(shiftISODate('2026-12-31', 1)).toBe('2027-01-01');
    expect(toLocalISODate(new Date(2026, 0, 9))).toBe('2026-01-09');
  });

  it('inicializa as 4 refeições padrão na ordem correta', () => {
    const defaults = createDefaultMealSections();
    expect(defaults.map((m) => m.name)).toEqual(['Café da manhã', 'Almoço', 'Lanche', 'Jantar']);
    expect(defaults.map((m) => m.slot)).toEqual(['breakfast', 'lunch', 'snack', 'dinner']);
  });

  it('soma totais por refeição, totais do dia e calcula saldo restante ou excedente', () => {
    const meals: MealSection[] = [
      {
        id: 'meal-breakfast',
        name: 'Café da manhã',
        slot: 'breakfast',
        items: [
          {
            id: '1',
            foodId: 'taco-1',
            foodName: 'Arroz, integral, cozido',
            grams: 100,
            kcal: 123.5,
            proteinG: 2.6,
            carbsG: 25.8,
            fatG: 1.0,
            addedAt: '2026-12-06T08:00:00.000Z',
          },
        ],
      },
      {
        id: 'meal-lunch',
        name: 'Almoço',
        slot: 'lunch',
        items: [
          {
            id: '2',
            foodId: 'taco-2',
            foodName: 'Frango grelhado',
            grams: 200,
            kcal: 320,
            proteinG: 64,
            carbsG: 0,
            fatG: 5,
            addedAt: '2026-12-06T12:00:00.000Z',
          },
        ],
      },
    ];

    expect(calculateMealTotals(meals[0])).toEqual({
      kcal: 123.5,
      proteinG: 2.6,
      carbsG: 25.8,
      fatG: 1,
    });

    const daily = calculateDailyTotals(meals);
    expect(daily).toEqual({
      kcal: 443.5,
      proteinG: 66.6,
      carbsG: 25.8,
      fatG: 6,
    });

    const underTarget = calculateDailyBalance(daily, {
      targetCalories: 2000,
      proteinG: 150,
      carbsG: 220,
      fatG: 60,
    });
    expect(underTarget.exceededCalories).toBe(false);
    expect(underTarget.remaining?.kcal).toBe(1556.5);

    const overTarget = calculateDailyBalance(daily, {
      targetCalories: 400,
      proteinG: 50,
      carbsG: 20,
      fatG: 10,
    });
    expect(overTarget.exceededCalories).toBe(true);
    expect(overTarget.remaining?.kcal).toBe(-43.5);
  });
});
