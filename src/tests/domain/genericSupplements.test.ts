import { describe, expect, it } from 'vitest';
import {
  GENERIC_SUPPLEMENT_CATEGORY,
  GENERIC_SUPPLEMENTS,
  getGenericSupplementById,
  listGenericSupplements,
} from '@/data/supplements/genericSupplements';
import tacoFoodsJson from '@/data/taco/taco-foods.json';
import tbcaFoodsJson from '@/data/tbca/tbca-foods.json';
import { genericSupplementToCatalogFood } from '@/domain/tracker/customFoodValidators';
import { formatFoodDisplay } from '@/domain/tracker/foodPresentation';
import { calculatePortionNutrients } from '@/domain/tracker/tacoCalculator';

describe('genericSupplements (Etapa 3A — 1.9.0)', () => {
  it('mantém exatamente os 5 suplementos genéricos auditados, isolados de TACO e TBCA', () => {
    const list = listGenericSupplements();
    expect(list).toHaveLength(5);
    expect(list.map((s) => s.id)).toEqual([
      'supp-wpc',
      'supp-wpi',
      'supp-wph',
      'supp-albumina',
      'supp-hipercalorico',
    ]);

    // Garante separação absoluta das bases oficiais
    expect(tacoFoodsJson).toHaveLength(597);
    expect(tbcaFoodsJson.rows).toHaveLength(2389);
    expect(tacoFoodsJson.some((item) => item.id.startsWith('supp-'))).toBe(false);
    expect(tbcaFoodsJson.rows.some((row) => String(row[0]).startsWith('supp-'))).toBe(false);

    for (const item of GENERIC_SUPPLEMENTS) {
      expect(getGenericSupplementById(item.id)).toEqual(item);
      expect(item.category).toBe(GENERIC_SUPPLEMENT_CATEGORY);
    }
    expect(getGenericSupplementById('supp-inexistente')).toBeNull();
  });

  it('cumpre integridade física (P+C+G <= porção e <= 100g), fidelidade às médias dos 4 rótulos e coerência Atwater (< 1%)', () => {
    for (const supp of GENERIC_SUPPLEMENTS) {
      expect(supp.sources).toHaveLength(4);

      let sumKcal100 = 0;
      let sumProtein100 = 0;
      let sumCarbs100 = 0;
      let sumFat100 = 0;

      for (const src of supp.sources) {
        expect(src.servingGrams).toBeGreaterThan(0);
        expect(src.referenceUrl.startsWith('https://')).toBe(true);
        // Checagem física obrigatória em cada rótulo individual
        const macroSumServing =
          src.proteinPerServingG + src.carbsPerServingG + src.fatPerServingG;
        expect(macroSumServing).toBeLessThanOrEqual(src.servingGrams);

        const factor = 100 / src.servingGrams;
        sumKcal100 += src.kcalPerServing * factor;
        sumProtein100 += src.proteinPerServingG * factor;
        sumCarbs100 += src.carbsPerServingG * factor;
        sumFat100 += src.fatPerServingG * factor;
      }

      const avgKcal100 = Math.round(sumKcal100 / supp.sources.length);
      const avgProtein100 = Math.round((sumProtein100 / supp.sources.length) * 10) / 10;
      const avgCarbs100 = Math.round((sumCarbs100 / supp.sources.length) * 10) / 10;
      const avgFat100 = Math.round((sumFat100 / supp.sources.length) * 10) / 10;

      // Valores adotados devem corresponder exatamente à média aritmética dos 4 rótulos auditados
      expect(supp.per100g.kcal).toBe(avgKcal100);
      expect(supp.per100g.proteinG).toBe(avgProtein100);
      expect(supp.per100g.carbsG).toBe(avgCarbs100);
      expect(supp.per100g.fatG).toBe(avgFat100);

      // Checagem física por 100 g
      expect(
        supp.per100g.proteinG + supp.per100g.carbsG + supp.per100g.fatG,
      ).toBeLessThanOrEqual(100);

      // Coerência energética natural com Atwater (< 1% de diferença por arredondamento de rótulo)
      const atwaterKcal =
        supp.per100g.proteinG * 4 + supp.per100g.carbsG * 4 + supp.per100g.fatG * 9;
      const relativeDiff = Math.abs(supp.per100g.kcal - atwaterKcal) / supp.per100g.kcal;
      expect(relativeDiff).toBeLessThan(0.01);
    }
  });

  it('converte para CatalogFood marcado como estimativa genérica e calcula porção padrão corretamente', () => {
    const wpc = getGenericSupplementById('supp-wpc')!;
    const catalogFood = genericSupplementToCatalogFood(wpc);

    expect(catalogFood.source).toBe('supplement');
    expect(catalogFood.isGenericEstimate).toBe(true);
    expect(catalogFood.referenceNote).toContain('Estimativa genérica');
    expect(catalogFood.servingGrams).toBe(30);
    expect(catalogFood.servingLabel).toBe('1 scoop');

    const portion30g = calculatePortionNutrients(catalogFood, 30);
    expect(portion30g.isLoggable).toBe(true);
    expect(portion30g.totals).toEqual({
      kcal: 121.2,
      proteinG: 20.8,
      carbsG: 4.9,
      fatG: 2.2,
    });

    // Apresentação preserva o nome completo sem quebrar vírgulas de "Hipercalórico (em pó, sem leite)"
    const hiper = genericSupplementToCatalogFood(getGenericSupplementById('supp-hipercalorico')!);
    const display = formatFoodDisplay(hiper);
    expect(display.primaryName).toBe('Hipercalórico (em pó, sem leite)');
    expect(display.preparationState).toBe('neutral');
    expect(display.preparationLabel).toBeNull();
  });
});
