import type {
  CatalogFood,
  FoodSource,
  MealFoodItem,
  NutrientSnapshotPer100g,
  SavedMeal,
  SavedMealItem,
  SavedMealKind,
  TacoNutrientValue,
} from '@/domain/types';
import { resolveFoodEnergy } from './tacoCalculator';
import type { MacroTotals } from './mealAggregator';

export const MIN_SAVED_MEAL_NAME_LENGTH = 2;
export const MAX_SAVED_MEAL_NAME_LENGTH = 80;
export const MAX_SAVED_MEAL_NOTES_LENGTH = 160;
export const MAX_SAVED_MEAL_ITEMS = 30;
export const MAX_SAVED_MEAL_GRAMS = 5000;
export const MAX_RECIPE_YIELD_SERVINGS = 30;

export interface SavedMealItemDraft {
  foodId: string;
  foodSource: FoodSource;
  grams: number;
  /** Opcional: preservação de nome/snapshot quando o alimento de origem não existir mais no catálogo */
  fallbackFoodName?: string;
  fallbackSnapshotPer100g?: NutrientSnapshotPer100g;
}

export interface SavedMealDraftInput {
  name: string;
  notes?: string | null;
  kind?: SavedMealKind;
  yieldServings?: number | null;
  items: SavedMealItemDraft[];
}

export interface ValidatedSavedMealDraft {
  name: string;
  notes: string | null;
  kind?: SavedMealKind;
  yieldServings?: number | null;
  items: SavedMealItemDraft[];
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function toNumericNutrient(value: TacoNutrientValue): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function toOptionalNumericNutrient(value: TacoNutrientValue | undefined): number | null {
  if (value === undefined || value === null) return null;
  if (value === 'Tr') return 0;
  return Number.isFinite(value) ? round1(value) : null;
}

export function catalogFoodToSnapshotPer100g(
  food: Pick<CatalogFood, 'per100g'> & { tacoCode?: number | null },
): NutrientSnapshotPer100g {
  const energy = resolveFoodEnergy(food);
  return {
    kcal: round1(toNumericNutrient(energy.kcalPer100g)),
    proteinG: round1(toNumericNutrient(food.per100g.proteinG)),
    carbsG: round1(toNumericNutrient(food.per100g.carbsG)),
    fatG: round1(toNumericNutrient(food.per100g.fatG)),
    fiberG: toOptionalNumericNutrient(food.per100g.fiberG),
    sodiumMg: toOptionalNumericNutrient(food.per100g.sodiumMg),
    sugarG: toOptionalNumericNutrient(food.per100g.sugarG),
  };
}

export function deriveSnapshotPer100gFromMealItem(item: MealFoodItem): NutrientSnapshotPer100g {
  const safeGrams = item.grams > 0 ? item.grams : 100;
  const factor = 100 / safeGrams;
  return {
    kcal: round1(item.kcal * factor),
    proteinG: round1(item.proteinG * factor),
    carbsG: round1(item.carbsG * factor),
    fatG: round1(item.fatG * factor),
    fiberG:
      typeof item.fiberG === 'number' && Number.isFinite(item.fiberG)
        ? round1(item.fiberG * factor)
        : null,
    sodiumMg:
      typeof item.sodiumMg === 'number' && Number.isFinite(item.sodiumMg)
        ? round1(item.sodiumMg * factor)
        : null,
    sugarG:
      typeof item.sugarG === 'number' && Number.isFinite(item.sugarG)
        ? round1(item.sugarG * factor)
        : null,
  };
}

export function calculateSavedMealItemNutrients(
  item: Pick<SavedMealItem, 'grams' | 'snapshotPer100g'>,
): MacroTotals {
  const factor = item.grams / 100;
  return {
    kcal: round1(item.snapshotPer100g.kcal * factor),
    proteinG: round1(item.snapshotPer100g.proteinG * factor),
    carbsG: round1(item.snapshotPer100g.carbsG * factor),
    fatG: round1(item.snapshotPer100g.fatG * factor),
  };
}

export function calculateSavedMealItemQuality(
  item: Pick<SavedMealItem, 'grams' | 'snapshotPer100g'>,
): {
  fiberG: number | null;
  sodiumMg: number | null;
  sugarG: number | null;
} {
  const factor = item.grams / 100;
  return {
    fiberG:
      typeof item.snapshotPer100g.fiberG === 'number' && Number.isFinite(item.snapshotPer100g.fiberG)
        ? round1(item.snapshotPer100g.fiberG * factor)
        : null,
    sodiumMg:
      typeof item.snapshotPer100g.sodiumMg === 'number' &&
      Number.isFinite(item.snapshotPer100g.sodiumMg)
        ? round1(item.snapshotPer100g.sodiumMg * factor)
        : null,
    sugarG:
      typeof item.snapshotPer100g.sugarG === 'number' && Number.isFinite(item.snapshotPer100g.sugarG)
        ? round1(item.snapshotPer100g.sugarG * factor)
        : null,
  };
}

export function calculateSavedMealTotals(
  items: readonly Pick<SavedMealItem, 'grams' | 'snapshotPer100g'>[],
): MacroTotals {
  let kcal = 0;
  let proteinG = 0;
  let carbsG = 0;
  let fatG = 0;

  for (const item of items) {
    const totals = calculateSavedMealItemNutrients(item);
    kcal += totals.kcal;
    proteinG += totals.proteinG;
    carbsG += totals.carbsG;
    fatG += totals.fatG;
  }

  return {
    kcal: round1(kcal),
    proteinG: round1(proteinG),
    carbsG: round1(carbsG),
    fatG: round1(fatG),
  };
}

export interface RecipeNutritionMetrics extends MacroTotals {
  totalGrams: number;
  fiberG: number | null;
  sodiumMg: number | null;
  sugarG: number | null;
}

export interface RecipeBreakdown {
  yieldServings: number;
  totalGrams: number;
  perServingGrams: number;
  totals: RecipeNutritionMetrics;
  perServing: RecipeNutritionMetrics;
}

export function resolveRecipeYieldServings(yieldServings?: number | null): number {
  if (typeof yieldServings === 'number' && Number.isFinite(yieldServings) && yieldServings >= 1) {
    return Math.min(MAX_RECIPE_YIELD_SERVINGS, round1(yieldServings));
  }
  return 1;
}

function divideOptionalNutrient(value: number | null, divisor: number): number | null {
  if (value === null) return null;
  return round1(value / divisor);
}

export function calculateRecipePerServingTotals(
  items: readonly Pick<SavedMealItem, 'grams' | 'snapshotPer100g'>[],
  yieldServings?: number | null,
): RecipeBreakdown {
  const safeYield = resolveRecipeYieldServings(yieldServings);
  const macroTotals = calculateSavedMealTotals(items);
  const totalGrams = round1(items.reduce((sum, item) => sum + item.grams, 0));

  let fiberSum = 0;
  let hasFiber = false;
  let sodiumSum = 0;
  let hasSodium = false;
  let sugarSum = 0;
  let hasSugar = false;

  for (const item of items) {
    const quality = calculateSavedMealItemQuality(item);
    if (quality.fiberG !== null) {
      fiberSum += quality.fiberG;
      hasFiber = true;
    }
    if (quality.sodiumMg !== null) {
      sodiumSum += quality.sodiumMg;
      hasSodium = true;
    }
    if (quality.sugarG !== null) {
      sugarSum += quality.sugarG;
      hasSugar = true;
    }
  }

  const fiberTotal = hasFiber ? round1(fiberSum) : null;
  const sodiumTotal = hasSodium ? round1(sodiumSum) : null;
  const sugarTotal = hasSugar ? round1(sugarSum) : null;
  const perServingGrams = round1(totalGrams / safeYield);

  return {
    yieldServings: safeYield,
    totalGrams,
    perServingGrams,
    totals: {
      ...macroTotals,
      totalGrams,
      fiberG: fiberTotal,
      sodiumMg: sodiumTotal,
      sugarG: sugarTotal,
    },
    perServing: {
      kcal: round1(macroTotals.kcal / safeYield),
      proteinG: round1(macroTotals.proteinG / safeYield),
      carbsG: round1(macroTotals.carbsG / safeYield),
      fatG: round1(macroTotals.fatG / safeYield),
      totalGrams: perServingGrams,
      fiberG: divideOptionalNutrient(fiberTotal, safeYield),
      sodiumMg: divideOptionalNutrient(sodiumTotal, safeYield),
      sugarG: divideOptionalNutrient(sugarTotal, safeYield),
    },
  };
}

export function calculateRecipeBreakdown(
  items: readonly Pick<SavedMealItem, 'grams' | 'snapshotPer100g'>[],
  yieldServings?: number | null,
): RecipeBreakdown {
  return calculateRecipePerServingTotals(items, yieldServings);
}

export function buildScaledSavedMealItems(
  meal: Pick<SavedMeal, 'items' | 'yieldServings'>,
  servingsCount: number = 1,
): Array<SavedMealItem & { scaledGrams: number }> {
  const safeYield = resolveRecipeYieldServings(meal.yieldServings);
  const factor = Math.max(0.1, servingsCount) / safeYield;
  return meal.items.map((item) => ({
    ...item,
    scaledGrams: Math.max(0.1, round1(item.grams * factor)),
  }));
}

export function validateSavedMealDraft(
  input: SavedMealDraftInput,
): { value: ValidatedSavedMealDraft; error: null } | { value: null; error: string } {
  const name = input.name.trim().replace(/\s+/g, ' ');
  if (name.length < MIN_SAVED_MEAL_NAME_LENGTH || name.length > MAX_SAVED_MEAL_NAME_LENGTH) {
    return {
      value: null,
      error: `O nome da refeição salva deve ter entre ${MIN_SAVED_MEAL_NAME_LENGTH} e ${MAX_SAVED_MEAL_NAME_LENGTH} caracteres.`,
    };
  }

  const rawNotes = input.notes?.trim().replace(/\s+/g, ' ') ?? '';
  if (rawNotes.length > MAX_SAVED_MEAL_NOTES_LENGTH) {
    return {
      value: null,
      error: `A observação pode ter no máximo ${MAX_SAVED_MEAL_NOTES_LENGTH} caracteres.`,
    };
  }

  if (!Array.isArray(input.items) || input.items.length === 0) {
    return {
      value: null,
      error: 'Adicione pelo menos um alimento para salvar a refeição.',
    };
  }

  if (input.items.length > MAX_SAVED_MEAL_ITEMS) {
    return {
      value: null,
      error: `Uma refeição salva pode conter no máximo ${MAX_SAVED_MEAL_ITEMS} alimentos.`,
    };
  }

  const normalizedItems: SavedMealItemDraft[] = [];
  for (const item of input.items) {
    if (
      !item.foodId ||
      (item.foodSource !== 'taco' &&
        item.foodSource !== 'tbca' &&
        item.foodSource !== 'ai_estimated' &&
        item.foodSource !== 'supplement' &&
        item.foodSource !== 'custom')
    ) {
      return {
        value: null,
        error: 'Um dos alimentos informados possui referência inválida.',
      };
    }
    if (!Number.isFinite(item.grams) || item.grams <= 0 || item.grams > MAX_SAVED_MEAL_GRAMS) {
      return {
        value: null,
        error: `Cada alimento deve ter quantidade válida entre 1 e ${MAX_SAVED_MEAL_GRAMS} gramas.`,
      };
    }

    normalizedItems.push({
      ...item,
      grams: round1(item.grams),
    });
  }

  let resolvedYield: number | null | undefined;
  if (input.yieldServings !== undefined && input.yieldServings !== null) {
    if (
      !Number.isFinite(input.yieldServings) ||
      input.yieldServings < 1 ||
      input.yieldServings > MAX_RECIPE_YIELD_SERVINGS
    ) {
      return {
        value: null,
        error: `O rendimento deve ser entre 1 e ${MAX_RECIPE_YIELD_SERVINGS} porções.`,
      };
    }
    resolvedYield = round1(input.yieldServings);
  }

  return {
    value: {
      name,
      notes: rawNotes.length > 0 ? rawNotes : null,
      ...(input.kind ? { kind: input.kind } : {}),
      ...(resolvedYield !== undefined ? { yieldServings: resolvedYield } : {}),
      items: normalizedItems,
    },
    error: null,
  };
}
