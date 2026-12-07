import type { CatalogFood, TacoFood, TacoNutrientsPer100g, TacoNutrientValue } from '@/domain/types';

export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function roundNutrient(value: number, decimals: number = 1): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function scaleNutrientValue(
  per100g: TacoNutrientValue,
  grams: number,
  decimals: number = 1,
): TacoNutrientValue {
  if (per100g === null || per100g === 'Tr') {
    return per100g;
  }
  const safeGrams = Number.isFinite(grams) && grams > 0 ? grams : 0;
  return roundNutrient((per100g * safeGrams) / 100, decimals);
}

export function numericNutrientValue(value: TacoNutrientValue): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

export interface CalculatedPortion {
  grams: number;
  nutrients: TacoNutrientsPer100g;
  totals: {
    kcal: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
  };
}

export function calculatePortionNutrients(
  food: Pick<TacoFood | CatalogFood, 'per100g'>,
  grams: number,
): CalculatedPortion {
  if (!Number.isFinite(grams) || grams <= 0) {
    throw new Error('Informe uma quantidade válida em gramas maior que zero.');
  }

  const p = food.per100g;
  const nutrients: TacoNutrientsPer100g = {
    kcal: scaleNutrientValue(p.kcal, grams, 1),
    proteinG: scaleNutrientValue(p.proteinG, grams, 1),
    carbsG: scaleNutrientValue(p.carbsG, grams, 1),
    fatG: scaleNutrientValue(p.fatG, grams, 1),
    fiberG: scaleNutrientValue(p.fiberG, grams, 1),
    sodiumMg: scaleNutrientValue(p.sodiumMg, grams, 1),
    calciumMg: scaleNutrientValue(p.calciumMg, grams, 1),
    ironMg: scaleNutrientValue(p.ironMg, grams, 2),
    cholesterolMg: scaleNutrientValue(p.cholesterolMg, grams, 1),
    saturatedFatG: scaleNutrientValue(p.saturatedFatG, grams, 2),
  };

  return {
    grams: roundNutrient(grams, 1),
    nutrients,
    totals: {
      kcal: roundNutrient(numericNutrientValue(nutrients.kcal), 1),
      proteinG: roundNutrient(numericNutrientValue(nutrients.proteinG), 1),
      carbsG: roundNutrient(numericNutrientValue(nutrients.carbsG), 1),
      fatG: roundNutrient(numericNutrientValue(nutrients.fatG), 1),
    },
  };
}

export function formatNutrientValue(
  value: TacoNutrientValue,
  unit: string,
  decimals: number = 1,
): string {
  if (value === null) return '—';
  if (value === 'Tr') return 'Traços';
  const formatted = value.toLocaleString('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
  return unit ? `${formatted} ${unit}` : formatted;
}
