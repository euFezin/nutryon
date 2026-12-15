import type {
  CatalogFood,
  FoodEnergyStatus,
  TacoFood,
  TacoNutrientsPer100g,
  TacoNutrientValue,
  TbcaFood,
} from '@/domain/types';

/**
 * Códigos oficiais da TACO 4ª ed. onde energia é legitimamente NA (não aplicável):
 * #516 Sal, dietético e #517 Sal, grosso.
 */
const NON_CALORIC_TACO_CODES = new Set<number>([516, 517]);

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

/**
 * Converte um valor nutricional da fonte para número quando conhecido:
 * - number -> arredondado para `decimals`
 * - 'Tr' (traços) -> 0 (dado conhecido abaixo do limite de quantificação)
 * - null / undefined -> null (dado indisponível ou não aplicável na fonte)
 */
export function resolveKnownNutrientNumber(
  value: TacoNutrientValue | undefined,
  decimals: number = 1,
): number | null {
  if (value === undefined || value === null) return null;
  if (value === 'Tr') return 0;
  return Number.isFinite(value) ? roundNutrient(value, decimals) : null;
}

export interface ResolvedFoodEnergy {
  kcalPer100g: TacoNutrientValue;
  status: FoodEnergyStatus;
  /** False quando não há calorias nem macronutrientes disponíveis na fonte (ex.: itens '*' da TACO). */
  isLoggable: boolean;
}

/**
 * Resolve o valor energético por 100 g preservando fidelidade à fonte:
 * 1. Usa o valor oficial quando numérico.
 * 2. Quando ausente (null/Tr), calcula por Atwater (4P + 4C + 9G) se houver macronutrientes numéricos,
 *    identificando explicitamente como `atwater_calculated`.
 * 3. Identifica itens legitimamente sem valor calórico (`not_applicable`, como sal).
 * 4. Sinaliza `unavailable_in_source` (`isLoggable: false`) quando a fonte não possui energia nem macros.
 */
export function resolveFoodEnergy(
  food: Pick<TacoFood | TbcaFood | CatalogFood, 'per100g'> & { tacoCode?: number | null },
): ResolvedFoodEnergy {
  const p = food.per100g;

  if (typeof p.kcal === 'number' && Number.isFinite(p.kcal)) {
    return {
      kcalPer100g: p.kcal,
      status: 'official',
      isLoggable: true,
    };
  }

  const hasNumericProtein = typeof p.proteinG === 'number' && Number.isFinite(p.proteinG);
  const hasNumericCarbs = typeof p.carbsG === 'number' && Number.isFinite(p.carbsG);
  const hasNumericFat = typeof p.fatG === 'number' && Number.isFinite(p.fatG);

  if (hasNumericProtein || hasNumericCarbs || hasNumericFat) {
    const estimated = roundNutrient(
      numericNutrientValue(p.proteinG) * 4 +
        numericNutrientValue(p.carbsG) * 4 +
        numericNutrientValue(p.fatG) * 9,
      1,
    );
    return {
      kcalPer100g: estimated,
      status: 'atwater_calculated',
      isLoggable: true,
    };
  }

  if (typeof food.tacoCode === 'number' && NON_CALORIC_TACO_CODES.has(food.tacoCode)) {
    return {
      kcalPer100g: 0,
      status: 'not_applicable',
      isLoggable: true,
    };
  }

  return {
    kcalPer100g: null,
    status: 'unavailable_in_source',
    isLoggable: false,
  };
}

export interface CalculatedPortion {
  grams: number;
  energyStatus: FoodEnergyStatus;
  isLoggable: boolean;
  nutrients: TacoNutrientsPer100g;
  totals: {
    kcal: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
  };
  qualityTotals: {
    fiberG: number | null;
    sodiumMg: number | null;
    sugarG: number | null;
  };
}

export function calculatePortionNutrients(
  food: Pick<TacoFood | TbcaFood | CatalogFood, 'per100g'> & { tacoCode?: number | null },
  grams: number,
): CalculatedPortion {
  if (!Number.isFinite(grams) || grams <= 0) {
    throw new Error('Informe uma quantidade válida em gramas maior que zero.');
  }

  const p = food.per100g;
  const energy = resolveFoodEnergy(food);

  const nutrients: TacoNutrientsPer100g = {
    kcal: scaleNutrientValue(energy.kcalPer100g, grams, 1),
    proteinG: scaleNutrientValue(p.proteinG, grams, 1),
    carbsG: scaleNutrientValue(p.carbsG, grams, 1),
    fatG: scaleNutrientValue(p.fatG, grams, 1),
    fiberG: scaleNutrientValue(p.fiberG, grams, 1),
    sodiumMg: scaleNutrientValue(p.sodiumMg, grams, 1),
    sugarG: scaleNutrientValue(p.sugarG ?? null, grams, 1),
    calciumMg: scaleNutrientValue(p.calciumMg, grams, 1),
    ironMg: scaleNutrientValue(p.ironMg, grams, 2),
    cholesterolMg: scaleNutrientValue(p.cholesterolMg, grams, 1),
    saturatedFatG: scaleNutrientValue(p.saturatedFatG, grams, 2),
  };

  return {
    grams: roundNutrient(grams, 1),
    energyStatus: energy.status,
    isLoggable: energy.isLoggable,
    nutrients,
    totals: {
      kcal: roundNutrient(numericNutrientValue(nutrients.kcal), 1),
      proteinG: roundNutrient(numericNutrientValue(nutrients.proteinG), 1),
      carbsG: roundNutrient(numericNutrientValue(nutrients.carbsG), 1),
      fatG: roundNutrient(numericNutrientValue(nutrients.fatG), 1),
    },
    qualityTotals: {
      fiberG: resolveKnownNutrientNumber(nutrients.fiberG, 1),
      sodiumMg: resolveKnownNutrientNumber(nutrients.sodiumMg, 1),
      sugarG: resolveKnownNutrientNumber(nutrients.sugarG, 1),
    },
  };
}

const numberFormatCache = new Map<number, Intl.NumberFormat>();

function getPtBrNumberFormatter(decimals: number): Intl.NumberFormat {
  let formatter = numberFormatCache.get(decimals);
  if (!formatter) {
    formatter = new Intl.NumberFormat('pt-BR', {
      minimumFractionDigits: 0,
      maximumFractionDigits: decimals,
    });
    numberFormatCache.set(decimals, formatter);
  }
  return formatter;
}

export function formatNutrientValue(
  value: TacoNutrientValue,
  unit: string,
  decimals: number = 1,
): string {
  if (value === null) return '—';
  if (value === 'Tr') return 'Traços';
  const formatted = getPtBrNumberFormatter(decimals).format(value);
  return unit ? `${formatted} ${unit}` : formatted;
}
