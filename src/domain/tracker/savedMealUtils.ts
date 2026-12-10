import type {
  CatalogFood,
  FoodSource,
  MealFoodItem,
  NutrientSnapshotPer100g,
  SavedMealItem,
  TacoNutrientValue,
} from '@/domain/types';
import { resolveFoodEnergy } from './tacoCalculator';
import type { MacroTotals } from './mealAggregator';

export const MIN_SAVED_MEAL_NAME_LENGTH = 2;
export const MAX_SAVED_MEAL_NAME_LENGTH = 80;
export const MAX_SAVED_MEAL_NOTES_LENGTH = 160;
export const MAX_SAVED_MEAL_ITEMS = 30;
export const MAX_SAVED_MEAL_GRAMS = 5000;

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
  items: SavedMealItemDraft[];
}

export interface ValidatedSavedMealDraft {
  name: string;
  notes: string | null;
  items: SavedMealItemDraft[];
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function toNumericNutrient(value: TacoNutrientValue): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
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

  return {
    value: {
      name,
      notes: rawNotes.length > 0 ? rawNotes : null,
      items: normalizedItems,
    },
    error: null,
  };
}
