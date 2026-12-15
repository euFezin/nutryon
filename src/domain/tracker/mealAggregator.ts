import { roundNutrient } from '@/domain/tracker/tacoCalculator';
import { DEFAULT_SODIUM_LIMIT_MG } from '@/domain/tracker/nutritionQualityValidators';
import type {
  DailyQualityTotals,
  DefaultMealSlot,
  MealFoodItem,
  MealSection,
} from '@/domain/types';

export interface MacroTotals {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export interface NutritionTargets {
  targetCalories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export interface DailyNutritionBalance {
  consumed: MacroTotals;
  target: NutritionTargets | null;
  remaining: {
    kcal: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
  } | null;
  exceededCalories: boolean;
  percentages: {
    kcal: number;
    protein: number;
    carbs: number;
    fat: number;
  } | null;
}

export const DEFAULT_MEAL_SLOTS: ReadonlyArray<{ slot: DefaultMealSlot; name: string }> = [
  { slot: 'breakfast', name: 'Café da manhã' },
  { slot: 'lunch', name: 'Almoço' },
  { slot: 'snack', name: 'Lanche' },
  { slot: 'dinner', name: 'Jantar' },
];

export function createDefaultMealSections(): MealSection[] {
  return DEFAULT_MEAL_SLOTS.map(({ slot, name }) => ({
    id: `meal-${slot}`,
    name,
    slot,
    items: [],
  }));
}

export function sumFoodItems(items: MealFoodItem[]): MacroTotals {
  let kcal = 0;
  let proteinG = 0;
  let carbsG = 0;
  let fatG = 0;

  for (const item of items) {
    kcal += item.kcal;
    proteinG += item.proteinG;
    carbsG += item.carbsG;
    fatG += item.fatG;
  }

  return {
    kcal: roundNutrient(kcal, 1),
    proteinG: roundNutrient(proteinG, 1),
    carbsG: roundNutrient(carbsG, 1),
    fatG: roundNutrient(fatG, 1),
  };
}

export function calculateMealTotals(meal: MealSection): MacroTotals {
  return sumFoodItems(meal.items);
}

export function calculateDailyTotals(meals: MealSection[]): MacroTotals {
  const allItems = meals.flatMap((meal) => meal.items);
  return sumFoodItems(allItems);
}

/**
 * Soma fibras (g), sódio (mg) e açúcares totais (g) de uma lista de itens,
 * contabilizando apenas itens com dado conhecido (números finitos).
 * Campos `null` ou `undefined` (indisponível na fonte ou registros legados) não distorcem a cobertura.
 */
export function sumFoodQuality(
  items: readonly MealFoodItem[],
  sodiumLimitMg: number = DEFAULT_SODIUM_LIMIT_MG,
): DailyQualityTotals {
  let fiberG = 0;
  let sodiumMg = 0;
  let sugarG = 0;
  let itemsWithFiber = 0;
  let itemsWithSodium = 0;
  let itemsWithSugar = 0;

  for (const item of items) {
    if (typeof item.fiberG === 'number' && Number.isFinite(item.fiberG) && item.fiberG >= 0) {
      fiberG += item.fiberG;
      itemsWithFiber += 1;
    }
    if (typeof item.sodiumMg === 'number' && Number.isFinite(item.sodiumMg) && item.sodiumMg >= 0) {
      sodiumMg += item.sodiumMg;
      itemsWithSodium += 1;
    }
    if (typeof item.sugarG === 'number' && Number.isFinite(item.sugarG) && item.sugarG >= 0) {
      sugarG += item.sugarG;
      itemsWithSugar += 1;
    }
  }

  const roundedSodiumMg = roundNutrient(sodiumMg, 1);

  return {
    fiberG: roundNutrient(fiberG, 1),
    sodiumMg: roundedSodiumMg,
    sugarG: roundNutrient(sugarG, 1),
    itemsWithFiber,
    itemsWithSodium,
    itemsWithSugar,
    totalItems: items.length,
    exceededSodiumLimit: itemsWithSodium > 0 && sodiumLimitMg > 0 && roundedSodiumMg > sodiumLimitMg,
  };
}

export function calculateDailyQualityTotals(
  meals: readonly MealSection[],
  sodiumLimitMg: number = DEFAULT_SODIUM_LIMIT_MG,
): DailyQualityTotals {
  const allItems = meals.flatMap((meal) => meal.items);
  return sumFoodQuality(allItems, sodiumLimitMg);
}

function safePercent(value: number, target: number): number {
  if (target <= 0) return 0;
  return Math.round((value / target) * 100);
}

export function calculateDailyBalance(
  consumed: MacroTotals,
  target: NutritionTargets | null,
): DailyNutritionBalance {
  if (!target) {
    return {
      consumed,
      target: null,
      remaining: null,
      exceededCalories: false,
      percentages: null,
    };
  }

  const remainingKcal = roundNutrient(target.targetCalories - consumed.kcal, 1);
  const remainingProtein = roundNutrient(target.proteinG - consumed.proteinG, 1);
  const remainingCarbs = roundNutrient(target.carbsG - consumed.carbsG, 1);
  const remainingFat = roundNutrient(target.fatG - consumed.fatG, 1);

  return {
    consumed,
    target,
    remaining: {
      kcal: remainingKcal,
      proteinG: remainingProtein,
      carbsG: remainingCarbs,
      fatG: remainingFat,
    },
    exceededCalories: remainingKcal < 0,
    percentages: {
      kcal: safePercent(consumed.kcal, target.targetCalories),
      protein: safePercent(consumed.proteinG, target.proteinG),
      carbs: safePercent(consumed.carbsG, target.carbsG),
      fat: safePercent(consumed.fatG, target.fatG),
    },
  };
}
