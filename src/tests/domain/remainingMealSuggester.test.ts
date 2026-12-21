import { describe, expect, it } from 'vitest';
import { buildRemainingMealSuggestions } from '@/domain/tracker/remainingMealSuggester';
import type { CatalogFood } from '@/domain/types';

function makeFood(
  id: string,
  name: string,
  kcal: number,
  proteinG: number,
  carbsG: number,
  fatG: number,
): CatalogFood {
  return {
    id,
    name,
    category: 'Geral',
    preparation: null,
    source: 'taco',
    tacoCode: null,
    tbcaCode: null,
    brandOrNotes: null,
    servingLabel: null,
    servingGrams: 100,
    per100g: {
      kcal,
      proteinG,
      carbsG,
      fatG,
      fiberG: 1,
      sodiumMg: 20,
      calciumMg: 10,
      ironMg: 1,
      cholesterolMg: 0,
      saturatedFatG: 1,
    },
  };
}

describe('remainingMealSuggester', () => {
  const chicken = makeFood('t1', 'Peito de frango grelhado', 160, 32, 0, 3);
  const rice = makeFood('t2', 'Arroz cozido', 128, 2.5, 28, 0.2);
  const banana = makeFood('t3', 'Banana prata', 98, 1.3, 26, 0.1);

  it('retorna low_remaining quando saldo calórico restante for <= 50 kcal', () => {
    const res = buildRemainingMealSuggestions({
      remainingKcal: 40,
      remainingProteinG: 10,
      remainingCarbsG: 5,
      remainingFatG: 2,
      recentFoods: [
        { food: chicken, lastGrams: 120, lastUsedDate: '2026-12-20' },
        { food: rice, lastGrams: 150, lastUsedDate: '2026-12-20' },
        { food: banana, lastGrams: 100, lastUsedDate: '2026-12-20' },
      ],
      favoriteFoods: [],
      today: '2026-12-21',
    });

    expect(res.status).toBe('low_remaining');
    expect(res.suggestions).toEqual([]);
  });

  it('retorna insufficient_history quando há menos de 3 alimentos distintos recentes/favoritos', () => {
    const res = buildRemainingMealSuggestions({
      remainingKcal: 400,
      remainingProteinG: 30,
      remainingCarbsG: 40,
      remainingFatG: 12,
      recentFoods: [
        { food: chicken, lastGrams: 120, lastUsedDate: '2026-12-20' },
        // Registro com mais de 30 dias deve ser ignorado
        { food: rice, lastGrams: 150, lastUsedDate: '2026-10-01' },
      ],
      favoriteFoods: [banana],
      today: '2026-12-21',
    });

    expect(res.status).toBe('insufficient_history');
    expect(res.poolCount).toBe(2);
  });

  it('gera 2 a 3 sugestões exclusivamente do histórico recente/favoritos que cabem no saldo', () => {
    const res = buildRemainingMealSuggestions({
      remainingKcal: 420,
      remainingProteinG: 35,
      remainingCarbsG: 45,
      remainingFatG: 10,
      recentFoods: [
        { food: chicken, lastGrams: 120, lastUsedDate: '2026-12-20' },
        { food: rice, lastGrams: 150, lastUsedDate: '2026-12-19' },
      ],
      favoriteFoods: [banana],
      today: '2026-12-21',
    });

    expect(res.status).toBe('ready');
    expect(res.suggestions.length).toBeGreaterThanOrEqual(2);
    expect(res.suggestions.length).toBeLessThanOrEqual(3);
    const allowedIds = new Set(['t1', 't2', 't3']);
    for (const suggestion of res.suggestions) {
      expect(suggestion.totalKcal).toBeLessThanOrEqual(420 * 1.05);
      for (const item of suggestion.items) {
        expect(allowedIds.has(item.food.id)).toBe(true);
      }
    }
  });
});
