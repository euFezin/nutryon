import { describe, expect, it } from 'vitest';
import { TBCA_METADATA } from '@/data/tbca/metadata';
import { TbcaFoodRepository } from '@/persistence/local/TbcaFoodRepository';

describe('TbcaFoodRepository & integridade do catálogo TBCA/USP', () => {
  const repo = new TbcaFoodRepository();

  it('contém os alimentos curados da TBCA/USP com códigos canônicos e valores válidos', async () => {
    const res = await repo.searchWithCount({ limit: 5000 });
    const categories = await repo.listCategories();

    expect(res.totalMatches).toBe(TBCA_METADATA.totalFoods);
    expect(res.items).toHaveLength(TBCA_METADATA.totalFoods);
    expect(categories).toHaveLength(TBCA_METADATA.totalCategories);

    const ids = new Set<string>();
    const codes = new Set<string>();

    for (const food of res.items) {
      expect(ids.has(food.id)).toBe(false);
      expect(codes.has(food.tbcaCode)).toBe(false);
      expect(food.id).toBe(`tbca-${food.tbcaCode}`);
      expect(food.tbcaCode).toMatch(/^BR/);
      ids.add(food.id);
      codes.add(food.tbcaCode);

      for (const value of Object.values(food.per100g)) {
        const valid =
          value === null ||
          value === 'Tr' ||
          (typeof value === 'number' && Number.isFinite(value) && value >= 0);
        expect(valid).toBe(true);
      }
    }
  });

  it('disponibiliza alimentos cotidianos preparados e laticínios ausentes na TACO 4ª ed.', async () => {
    const leiteIntegral = await repo.getById('tbca-BRC0044G');
    expect(leiteIntegral).not.toBeNull();
    expect(leiteIntegral?.name.toLowerCase()).toContain('leite, vaca, integral');
    expect(leiteIntegral?.per100g.kcal).toBe(65);
    expect(leiteIntegral?.per100g.proteinG).toBeCloseTo(2.35, 1);

    const arrozCozido = await repo.getById('tbca-BRC0209A');
    expect(arrozCozido).not.toBeNull();
    expect(arrozCozido?.name.toLowerCase()).toContain('arroz, polido, cozido');
    expect(arrozCozido?.per100g.kcal).toBe(138);
  });

  it('suporta busca sem acento, contagem real e filtro por categoria', async () => {
    const res = await repo.searchWithCount({
      query: 'leite vaca uht',
      category: 'Leite e derivados',
      limit: 2,
    });
    expect(res.totalMatches).toBeGreaterThanOrEqual(3);
    expect(res.items).toHaveLength(2);
    expect(res.items.every((f) => f.category === 'Leite e derivados')).toBe(true);
  });
});
