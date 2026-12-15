import { getGenericSupplementById } from '@/data/supplements/genericSupplements';
import {
  customFoodToCatalogFood,
  genericSupplementToCatalogFood,
  tacoFoodToCatalogFood,
  tbcaFoodToCatalogFood,
} from '@/domain/tracker/customFoodValidators';
import { calculatePortionNutrients } from '@/domain/tracker/tacoCalculator';
import type {
  CatalogFood,
  CustomFood,
  DailyMealLog,
  FoodSource,
  MealFoodItem,
} from '@/domain/types';
import type {
  CustomFoodRepository,
  FoodCatalogRepository,
  TbcaCatalogRepository,
} from '@/persistence/contracts';

export interface MealQualityCatalogSources {
  foodCatalog?: FoodCatalogRepository;
  tbcaCatalog?: TbcaCatalogRepository;
  customFoods?: CustomFoodRepository;
}

function inferFoodSource(foodId: string, explicit?: FoodSource): FoodSource {
  if (explicit) return explicit;
  if (foodId.startsWith('custom-')) return 'custom';
  if (foodId.startsWith('supp-')) return 'supplement';
  if (foodId.startsWith('tbca-')) return 'tbca';
  return 'taco';
}

function isLegacyItemMissingQuality(item: MealFoodItem): boolean {
  return (
    item.fiberG === undefined &&
    item.sodiumMg === undefined &&
    item.sugarG === undefined
  );
}

/**
 * Enriquece em memória (somente leitura, sem alterar o IndexedDB) itens legados
 * pré-v1.14.0 que ainda não possuíam snapshot de `fiberG`/`sodiumMg`/`sugarG`,
 * consultando as bases locais TACO, TBCA/USP, suplementos e `custom_foods`.
 */
export async function enrichLegacyMealLogsQuality(
  userId: string,
  logs: readonly DailyMealLog[],
  sources: MealQualityCatalogSources,
): Promise<DailyMealLog[]> {
  let hasAnyLegacyItem = false;
  let needsCustomFoods = false;

  for (const log of logs) {
    for (const meal of log.meals) {
      for (const item of meal.items) {
        if (isLegacyItemMissingQuality(item)) {
          hasAnyLegacyItem = true;
          if (inferFoodSource(item.foodId, item.foodSource) === 'custom') {
            needsCustomFoods = true;
          }
        }
      }
    }
  }

  if (!hasAnyLegacyItem) {
    return [...logs];
  }

  const customFoodMap = new Map<string, CustomFood>();
  if (needsCustomFoods && sources.customFoods) {
    const list = await sources.customFoods.listByUser(userId);
    for (const food of list) {
      customFoodMap.set(food.id, food);
    }
  }

  const resolvedCache = new Map<string, CatalogFood | null>();

  async function resolveFood(foodId: string, foodSource?: FoodSource): Promise<CatalogFood | null> {
    const source = inferFoodSource(foodId, foodSource);
    const cacheKey = `${source}:${foodId}`;
    if (resolvedCache.has(cacheKey)) {
      return resolvedCache.get(cacheKey) ?? null;
    }

    let food: CatalogFood | null = null;
    if (source === 'custom') {
      const custom = customFoodMap.get(foodId);
      food = custom ? customFoodToCatalogFood(custom) : null;
    } else if (source === 'supplement') {
      const supp = getGenericSupplementById(foodId);
      food = supp ? genericSupplementToCatalogFood(supp) : null;
    } else if (source === 'tbca') {
      if (sources.tbcaCatalog) {
        const tbca = await sources.tbcaCatalog.getById(foodId);
        food = tbca ? tbcaFoodToCatalogFood(tbca) : null;
      }
    } else if (sources.foodCatalog) {
      const taco = await sources.foodCatalog.getById(foodId);
      food = taco ? tacoFoodToCatalogFood(taco) : null;
    }

    resolvedCache.set(cacheKey, food);
    return food;
  }

  const enrichedLogs: DailyMealLog[] = [];

  for (const log of logs) {
    let logChanged = false;
    const enrichedMeals = await Promise.all(
      log.meals.map(async (meal) => {
        let mealChanged = false;
        const enrichedItems = await Promise.all(
          meal.items.map(async (item) => {
            if (!isLegacyItemMissingQuality(item) || !Number.isFinite(item.grams) || item.grams <= 0) {
              return item;
            }
            const food = await resolveFood(item.foodId, item.foodSource);
            if (!food) return item;
            const portion = calculatePortionNutrients(food, item.grams);
            mealChanged = true;
            logChanged = true;
            return {
              ...item,
              fiberG: portion.qualityTotals.fiberG,
              sodiumMg: portion.qualityTotals.sodiumMg,
              sugarG: portion.qualityTotals.sugarG,
            };
          }),
        );
        return mealChanged ? { ...meal, items: enrichedItems } : meal;
      }),
    );

    enrichedLogs.push(logChanged ? { ...log, meals: enrichedMeals } : log);
  }

  return enrichedLogs;
}
