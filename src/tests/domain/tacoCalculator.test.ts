import { describe, expect, it } from 'vitest';
import {
  calculatePortionNutrients,
  formatNutrientValue,
  normalizeSearchText,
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
});
