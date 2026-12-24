import { roundNutrient } from '@/domain/tracker/tacoCalculator';
import type {
  AiFood,
  CatalogFood,
  CustomFood,
  CustomFoodNutrientsPer100g,
  FoodUnit,
  GenericSupplementFood,
  TacoFood,
  TbcaFood,
  TnibFood,
} from '@/domain/types';

export type CustomFoodEntryMode = 'per100g' | 'perServing';

export const CUSTOM_FOOD_CATEGORIES = [
  'Industrializados e suplementos',
  'Receitas caseiras',
  'Padaria e lanches',
  'Carnes e proteínas',
  'Laticínios',
  'Bebidas',
  'Outros',
] as const;

export const CUSTOM_FOOD_BOUNDS = {
  minNameLength: 2,
  maxNameLength: 120,
  maxBrandLength: 120,
  maxServingLabelLength: 60,
  minServingGrams: 1,
  maxServingGrams: 2000,
  maxKcalPer100g: 1000,
  maxMacroPer100g: 100,
  maxSodiumMgPer100g: 40_000,
} as const;

export interface CustomFoodDraftInput {
  name: string;
  brandOrNotes?: string | null;
  category: string;
  unit?: FoodUnit;
  mode: CustomFoodEntryMode;
  servingLabel?: string | null;
  servingGrams?: number | null;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG?: number | null;
  sodiumMg?: number | null;
  sugarG?: number | null;
}

export interface NormalizedCustomFoodDraft {
  name: string;
  brandOrNotes: string | null;
  category: string;
  unit: FoodUnit;
  servingLabel: string | null;
  servingGrams: number | null;
  per100g: CustomFoodNutrientsPer100g;
}

function cleanOptionalText(value: string | null | undefined): string | null {
  if (!value) return null;
  const cleaned = value.trim().replace(/\s+/g, ' ');
  return cleaned.length > 0 ? cleaned : null;
}

function scaleToPer100g(value: number, servingGrams: number): number {
  return roundNutrient((value / servingGrams) * 100, 2);
}

export function validateAndNormalizeCustomFood(
  input: CustomFoodDraftInput,
): { data: NormalizedCustomFoodDraft; error: null } | { data: null; error: string } {
  const name = input.name.trim().replace(/\s+/g, ' ');
  if (
    name.length < CUSTOM_FOOD_BOUNDS.minNameLength ||
    name.length > CUSTOM_FOOD_BOUNDS.maxNameLength
  ) {
    return {
      data: null,
      error: `O nome do alimento deve ter entre ${CUSTOM_FOOD_BOUNDS.minNameLength} e ${CUSTOM_FOOD_BOUNDS.maxNameLength} caracteres.`,
    };
  }

  const brandOrNotes = cleanOptionalText(input.brandOrNotes);
  if (brandOrNotes && brandOrNotes.length > CUSTOM_FOOD_BOUNDS.maxBrandLength) {
    return {
      data: null,
      error: `A marca ou observação deve ter no máximo ${CUSTOM_FOOD_BOUNDS.maxBrandLength} caracteres.`,
    };
  }

  const category = input.category.trim() || 'Outros';
  const unit: FoodUnit = input.unit === 'ml' ? 'ml' : 'g';
  const servingLabel = cleanOptionalText(input.servingLabel);
  if (servingLabel && servingLabel.length > CUSTOM_FOOD_BOUNDS.maxServingLabelLength) {
    return {
      data: null,
      error: `A descrição da porção deve ter no máximo ${CUSTOM_FOOD_BOUNDS.maxServingLabelLength} caracteres.`,
    };
  }

  const hasServingGrams =
    input.servingGrams !== undefined && input.servingGrams !== null;
  let servingGrams: number | null = null;

  if (input.mode === 'perServing') {
    if (
      !hasServingGrams ||
      !Number.isFinite(input.servingGrams) ||
      input.servingGrams! < CUSTOM_FOOD_BOUNDS.minServingGrams ||
      input.servingGrams! > CUSTOM_FOOD_BOUNDS.maxServingGrams
    ) {
      return {
        data: null,
        error: `Informe o peso da porção em gramas entre ${CUSTOM_FOOD_BOUNDS.minServingGrams} e ${CUSTOM_FOOD_BOUNDS.maxServingGrams} g.`,
      };
    }
    servingGrams = roundNutrient(input.servingGrams!, 1);
  } else if (hasServingGrams) {
    if (
      !Number.isFinite(input.servingGrams) ||
      input.servingGrams! < CUSTOM_FOOD_BOUNDS.minServingGrams ||
      input.servingGrams! > CUSTOM_FOOD_BOUNDS.maxServingGrams
    ) {
      return {
        data: null,
        error: `O peso opcional da porção deve estar entre ${CUSTOM_FOOD_BOUNDS.minServingGrams} e ${CUSTOM_FOOD_BOUNDS.maxServingGrams} g.`,
      };
    }
    servingGrams = roundNutrient(input.servingGrams!, 1);
  }

  if (
    !Number.isFinite(input.kcal) ||
    !Number.isFinite(input.proteinG) ||
    !Number.isFinite(input.carbsG) ||
    !Number.isFinite(input.fatG)
  ) {
    return {
      data: null,
      error: 'Informe valores numéricos válidos para calorias, proteínas, carboidratos e gorduras.',
    };
  }

  if (input.kcal < 0 || input.proteinG < 0 || input.carbsG < 0 || input.fatG < 0) {
    return { data: null, error: 'Valores nutricionais não podem ser negativos.' };
  }

  if (input.fiberG !== undefined && input.fiberG !== null) {
    if (!Number.isFinite(input.fiberG) || input.fiberG < 0) {
      return { data: null, error: 'O valor de fibras deve ser um número maior ou igual a zero.' };
    }
  }

  if (input.sodiumMg !== undefined && input.sodiumMg !== null) {
    if (!Number.isFinite(input.sodiumMg) || input.sodiumMg < 0) {
      return { data: null, error: 'O valor de sódio deve ser um número maior ou igual a zero.' };
    }
  }

  if (input.sugarG !== undefined && input.sugarG !== null) {
    if (!Number.isFinite(input.sugarG) || input.sugarG < 0) {
      return {
        data: null,
        error: 'O valor de açúcares totais deve ser um número maior ou igual a zero.',
      };
    }
  }

  const baseGrams = input.mode === 'perServing' ? servingGrams! : 100;
  const per100g: CustomFoodNutrientsPer100g = {
    kcal: scaleToPer100g(input.kcal, baseGrams),
    proteinG: scaleToPer100g(input.proteinG, baseGrams),
    carbsG: scaleToPer100g(input.carbsG, baseGrams),
    fatG: scaleToPer100g(input.fatG, baseGrams),
    fiberG:
      input.fiberG !== undefined && input.fiberG !== null
        ? scaleToPer100g(input.fiberG, baseGrams)
        : null,
    sodiumMg:
      input.sodiumMg !== undefined && input.sodiumMg !== null
        ? scaleToPer100g(input.sodiumMg, baseGrams)
        : null,
    sugarG:
      input.sugarG !== undefined && input.sugarG !== null
        ? scaleToPer100g(input.sugarG, baseGrams)
        : null,
  };

  if (per100g.kcal > CUSTOM_FOOD_BOUNDS.maxKcalPer100g) {
    return {
      data: null,
      error: `Calorias equivalentes por 100 g (${per100g.kcal} kcal) excedem o limite máximo de ${CUSTOM_FOOD_BOUNDS.maxKcalPer100g} kcal.`,
    };
  }

  if (
    per100g.proteinG > CUSTOM_FOOD_BOUNDS.maxMacroPer100g ||
    per100g.carbsG > CUSTOM_FOOD_BOUNDS.maxMacroPer100g ||
    per100g.fatG > CUSTOM_FOOD_BOUNDS.maxMacroPer100g
  ) {
    return {
      data: null,
      error: 'Proteínas, carboidratos e gorduras por 100 g não podem ultrapassar 100 g.',
    };
  }

  if (per100g.fiberG !== null && per100g.fiberG > CUSTOM_FOOD_BOUNDS.maxMacroPer100g) {
    return { data: null, error: 'Fibras por 100 g não podem ultrapassar 100 g.' };
  }

  if (
    per100g.sugarG !== undefined &&
    per100g.sugarG !== null &&
    per100g.sugarG > CUSTOM_FOOD_BOUNDS.maxMacroPer100g
  ) {
    return { data: null, error: 'Açúcares totais por 100 g não podem ultrapassar 100 g.' };
  }

  if (per100g.sodiumMg !== null && per100g.sodiumMg > CUSTOM_FOOD_BOUNDS.maxSodiumMgPer100g) {
    return {
      data: null,
      error: `Sódio por 100 g não pode ultrapassar ${CUSTOM_FOOD_BOUNDS.maxSodiumMgPer100g} mg.`,
    };
  }

  return {
    data: {
      name,
      brandOrNotes,
      category,
      unit,
      servingLabel: servingGrams !== null ? (servingLabel ?? `1 porção`) : servingLabel,
      servingGrams,
      per100g,
    },
    error: null,
  };
}

/**
 * Verificação informativa (não bloqueante) entre calorias declaradas no rótulo
 * e estimativa Atwater (4P + 4C + 9G), útil para alertar erros de digitação.
 */
export function getAtwaterDiscrepancyWarning(
  kcal: number,
  proteinG: number,
  carbsG: number,
  fatG: number,
): string | null {
  if (!Number.isFinite(kcal) || kcal <= 0) return null;
  const estimated = Math.round(proteinG * 4 + carbsG * 4 + fatG * 9);
  if (estimated <= 0) return null;

  const diff = Math.abs(kcal - estimated);
  const ratio = diff / Math.max(kcal, estimated);

  if (diff > 35 && ratio > 0.2) {
    return `Atenção: pelos macronutrientes informados (4 kcal/g P/C e 9 kcal/g G), o valor estimado seria ~${estimated} kcal. Confira os dados do rótulo antes de salvar.`;
  }
  return null;
}

const tacoToCatalogCache = new WeakMap<TacoFood, CatalogFood>();
const tbcaToCatalogCache = new WeakMap<TbcaFood, CatalogFood>();
const aiToCatalogCache = new WeakMap<AiFood, CatalogFood>();
const tnibToCatalogCache = new WeakMap<TnibFood, CatalogFood>();

export function tacoFoodToCatalogFood(food: TacoFood): CatalogFood {
  const cached = tacoToCatalogCache.get(food);
  if (cached) return cached;

  const converted: CatalogFood = {
    id: food.id,
    source: 'taco',
    tacoCode: food.tacoCode,
    tbcaCode: null,
    name: food.name,
    category: food.category,
    preparation: food.preparation,
    brandOrNotes: null,
    servingLabel: null,
    servingGrams: null,
    per100g: food.per100g,
  };
  tacoToCatalogCache.set(food, converted);
  return converted;
}

export function tbcaFoodToCatalogFood(food: TbcaFood): CatalogFood {
  const cached = tbcaToCatalogCache.get(food);
  if (cached) return cached;

  const converted: CatalogFood = {
    id: food.id,
    source: 'tbca',
    tacoCode: null,
    tbcaCode: food.tbcaCode,
    name: food.name,
    category: food.category,
    preparation: food.preparation,
    brandOrNotes: null,
    servingLabel: null,
    servingGrams: null,
    per100g: food.per100g,
  };
  tbcaToCatalogCache.set(food, converted);
  return converted;
}

export function aiFoodToCatalogFood(food: AiFood): CatalogFood {
  const cached = aiToCatalogCache.get(food);
  if (cached) return cached;

  const converted: CatalogFood = {
    id: food.id,
    source: 'ai_estimated',
    tacoCode: null,
    tbcaCode: null,
    name: food.name,
    category: food.category,
    unit: food.unit === 'ml' ? 'ml' : 'g',
    preparation: food.preparation,
    brandOrNotes: null,
    servingLabel: food.servingLabel,
    servingGrams: food.servingGrams,
    isGenericEstimate: true,
    per100g: food.per100g,
  };
  aiToCatalogCache.set(food, converted);
  return converted;
}

export function tnibFoodToCatalogFood(food: TnibFood): CatalogFood {
  const cached = tnibToCatalogCache.get(food);
  if (cached) return cached;

  const converted: CatalogFood = {
    id: food.id,
    source: 'tnib',
    tacoCode: null,
    tbcaCode: null,
    name: food.name,
    category: food.category,
    unit: food.unit === 'ml' ? 'ml' : 'g',
    preparation: food.preparation,
    brandOrNotes: food.brandOrNotes ?? null,
    servingLabel: food.servingLabel,
    servingGrams: food.servingGrams,
    per100g: food.per100g,
  };
  tnibToCatalogCache.set(food, converted);
  return converted;
}

export function genericSupplementToCatalogFood(supplement: GenericSupplementFood): CatalogFood {
  return {
    id: supplement.id,
    source: 'supplement',
    tacoCode: null,
    tbcaCode: null,
    name: supplement.name,
    category: supplement.category,
    preparation: null,
    brandOrNotes: supplement.shortDescription,
    servingLabel: supplement.servingLabel,
    servingGrams: supplement.servingGrams,
    isGenericEstimate: true,
    referenceNote: supplement.referenceNote,
    per100g: {
      kcal: supplement.per100g.kcal,
      proteinG: supplement.per100g.proteinG,
      carbsG: supplement.per100g.carbsG,
      fatG: supplement.per100g.fatG,
      fiberG: supplement.per100g.fiberG,
      sodiumMg: supplement.per100g.sodiumMg,
      sugarG: supplement.per100g.sugarG ?? null,
      calciumMg: null,
      ironMg: null,
      cholesterolMg: null,
      saturatedFatG: null,
    },
  };
}

export function customFoodToCatalogFood(food: CustomFood): CatalogFood {
  return {
    id: food.id,
    source: 'custom',
    tacoCode: null,
    tbcaCode: null,
    name: food.name,
    category: food.category,
    unit: food.unit === 'ml' ? 'ml' : 'g',
    preparation: null,
    brandOrNotes: food.brandOrNotes,
    servingLabel: food.servingLabel,
    servingGrams: food.servingGrams,
    per100g: {
      kcal: food.per100g.kcal,
      proteinG: food.per100g.proteinG,
      carbsG: food.per100g.carbsG,
      fatG: food.per100g.fatG,
      fiberG: food.per100g.fiberG,
      sodiumMg: food.per100g.sodiumMg,
      sugarG: food.per100g.sugarG ?? null,
      calciumMg: null,
      ironMg: null,
      cholesterolMg: null,
      saturatedFatG: null,
    },
  };
}
