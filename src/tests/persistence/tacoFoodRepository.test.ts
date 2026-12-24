import { describe, expect, it } from 'vitest';
import { TACO_METADATA } from '@/data/taco/metadata';
import { TacoFoodRepository } from '@/persistence/local/TacoFoodRepository';

describe('TacoFoodRepository & integridade do catálogo TACO 4ª ed.', () => {
  const repo = new TacoFoodRepository();

  it('contém os 494 alimentos oficiais curados em 15 grupos sem dados corrompidos ou negativos', async () => {
    const all = await repo.search({ limit: 1000 });
    const categories = await repo.listCategories();

    expect(all).toHaveLength(TACO_METADATA.totalFoods);
    expect(all).toHaveLength(494);
    expect(categories).toHaveLength(15);
    expect(categories).not.toContain('Legenda');

    const ids = new Set<string>();
    const codes = new Set<number>();

    for (const food of all) {
      expect(ids.has(food.id)).toBe(false);
      expect(codes.has(food.tacoCode)).toBe(false);
      ids.add(food.id);
      codes.add(food.tacoCode);

      expect(food.name.length).toBeGreaterThan(0);
      expect(food.category.length).toBeGreaterThan(0);

      for (const value of Object.values(food.per100g)) {
        const valid =
          value === null ||
          value === 'Tr' ||
          (typeof value === 'number' && Number.isFinite(value) && value >= 0);
        expect(valid).toBe(true);
      }
    }
  });

  it('preserva fielmente registros oficiais conhecidos (incluindo colesterol NA como null)', async () => {
    const arrozIntegral = await repo.getById('taco-1');
    expect(arrozIntegral).not.toBeNull();
    expect(arrozIntegral?.name).toBe('Arroz, integral, cozido');
    expect(arrozIntegral?.per100g.kcal).toBeCloseTo(123.53, 1);
    expect(arrozIntegral?.per100g.cholesterolMg).toBeNull();
  });

  it('busca por múltiplos termos sem acento e filtra por grupo alimentar', async () => {
    const chickenResults = await repo.search({ query: 'frango peito grelhado' });
    expect(chickenResults.length).toBeGreaterThan(0);
    expect(chickenResults[0].name.toLowerCase()).toContain('frango');
    expect(chickenResults[0].name.toLowerCase()).toContain('peito');

    const beans = await repo.search({
      query: 'feijao carioca cozido',
      category: 'Leguminosas e derivados',
    });
    expect(beans.length).toBeGreaterThan(0);
    expect(beans.every((item) => item.category === 'Leguminosas e derivados')).toBe(true);
  });
});
