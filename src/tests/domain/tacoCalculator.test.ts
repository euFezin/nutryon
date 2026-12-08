import { describe, expect, it } from 'vitest';
import {
  calculatePortionNutrients,
  formatNutrientValue,
  normalizeSearchText,
  resolveFoodEnergy,
  scaleNutrientValue,
} from '@/domain/tracker/tacoCalculator';
import type { TacoFood } from '@/domain/types';

const SAMPLE_RICE: TacoFood = {
  id: 'taco-1',
  tacoCode: 1,
  name: 'Arroz, integral, cozido',
  category: 'Cereais e derivados',
  preparation: 'cozido',
  per100g: {
    kcal: 123.53,
    proteinG: 2.59,
    carbsG: 25.81,
    fatG: 1.0,
    fiberG: 2.75,
    sodiumMg: 1.24,
    calciumMg: 5.2,
    ironMg: 0.26,
    cholesterolMg: null,
    saturatedFatG: 'Tr',
  },
};

describe('tacoCalculator', () => {
  it('calcula valores proporcionais para qualquer gramagem preservando null e Tr', () => {
    const portion = calculatePortionNutrients(SAMPLE_RICE, 200);

    expect(portion.grams).toBe(200);
    expect(portion.nutrients.kcal).toBe(247.1);
    expect(portion.nutrients.proteinG).toBe(5.2);
    expect(portion.nutrients.carbsG).toBe(51.6);
    expect(portion.nutrients.fatG).toBe(2);
    expect(portion.nutrients.cholesterolMg).toBeNull();
    expect(portion.nutrients.saturatedFatG).toBe('Tr');

    expect(portion.totals).toEqual({
      kcal: 247.1,
      proteinG: 5.2,
      carbsG: 51.6,
      fatG: 2,
    });
  });

  it('formata números, Traços e valores indisponíveis corretamente', () => {
    expect(formatNutrientValue(123.5, 'kcal')).toBe('123,5 kcal');
    expect(formatNutrientValue('Tr', 'g')).toBe('Traços');
    expect(formatNutrientValue(null, 'mg')).toBe('—');
    expect(scaleNutrientValue(null, 150)).toBeNull();
    expect(scaleNutrientValue('Tr', 150)).toBe('Tr');
  });

  it('normaliza acentos e maiúsculas para busca', () => {
    expect(normalizeSearchText('  Feijão, Carioca, Cozido  ')).toBe('feijao, carioca, cozido');
    expect(normalizeSearchText('AÇÚCAR')).toBe('acucar');
  });

  it('rejeita quantidade inválida menor ou igual a zero', () => {
    expect(() => calculatePortionNutrients(SAMPLE_RICE, 0)).toThrow();
    expect(() => calculatePortionNutrients(SAMPLE_RICE, -50)).toThrow();
  });

  it('estima energia por Atwater quando kcal está ausente mas há macronutrientes numéricos', () => {
    const missingKcalWithMacros: TacoFood = {
      ...SAMPLE_RICE,
      id: 'taco-test-atwater',
      tacoCode: 9999,
      per100g: {
        ...SAMPLE_RICE.per100g,
        kcal: null,
        proteinG: 10, // 40 kcal
        carbsG: 20, // 80 kcal
        fatG: 5, // 45 kcal -> total 165 kcal
      },
    };

    const resolved = resolveFoodEnergy(missingKcalWithMacros);
    expect(resolved.status).toBe('atwater_calculated');
    expect(resolved.kcalPer100g).toBe(165);
    expect(resolved.isLoggable).toBe(true);

    const portion = calculatePortionNutrients(missingKcalWithMacros, 200);
    expect(portion.energyStatus).toBe('atwater_calculated');
    expect(portion.nutrients.kcal).toBe(330);
    expect(portion.totals.kcal).toBe(330);
  });

  it('distingue NA legítimo (sal) de dados indisponíveis na fonte (*) sem converter silenciosamente em zero', () => {
    const salt: TacoFood = {
      ...SAMPLE_RICE,
      id: 'taco-517',
      tacoCode: 517,
      name: 'Sal, grosso',
      per100g: {
        ...SAMPLE_RICE.per100g,
        kcal: null,
        proteinG: null,
        carbsG: null,
        fatG: null,
      },
    };
    const saltEnergy = resolveFoodEnergy(salt);
    expect(saltEnergy.status).toBe('not_applicable');
    expect(saltEnergy.isLoggable).toBe(true);

    const unavailableMilk: TacoFood = {
      ...SAMPLE_RICE,
      id: 'taco-458',
      tacoCode: 458,
      name: 'Leite, de vaca, integral',
      per100g: {
        ...SAMPLE_RICE.per100g,
        kcal: null,
        proteinG: null,
        carbsG: null,
        fatG: null,
      },
    };
    const milkEnergy = resolveFoodEnergy(unavailableMilk);
    expect(milkEnergy.status).toBe('unavailable_in_source');
    expect(milkEnergy.kcalPer100g).toBeNull();
    expect(milkEnergy.isLoggable).toBe(false);

    const milkPortion = calculatePortionNutrients(unavailableMilk, 200);
    expect(milkPortion.isLoggable).toBe(false);
    expect(milkPortion.nutrients.kcal).toBeNull();
  });
});
