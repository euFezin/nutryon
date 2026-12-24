import { getGenericSupplementById } from '@/data/supplements/genericSupplements';
import {
  aiFoodToCatalogFood,
  customFoodToCatalogFood,
  genericSupplementToCatalogFood,
  tacoFoodToCatalogFood,
  tbcaFoodToCatalogFood,
} from '@/domain/tracker/customFoodValidators';
import type { CatalogFood, CustomFood, FoodSource } from '@/domain/types';
import type {
  AiFoodCatalogRepository,
  CustomFoodRepository,
  FoodCatalogRepository,
  TbcaCatalogRepository,
} from '@/persistence/contracts';
import { AiFoodRepository } from '@/persistence/local/AiFoodRepository';

const defaultAiCatalog = new AiFoodRepository();

export function getDefaultAiCatalog(): AiFoodCatalogRepository {
  return defaultAiCatalog;
}

export function inferFoodSource(foodId: string, explicit?: FoodSource): FoodSource {
  if (explicit) return explicit;
  if (foodId.startsWith('custom-')) return 'custom';
  if (foodId.startsWith('ai-') || foodId.startsWith('supp-')) return 'ai_estimated';
  if (foodId.startsWith('tbca-')) return 'tbca';
  return 'taco';
}

export interface ResolveCatalogFoodParams {
  userId: string;
  foodId: string;
  foodSource?: FoodSource;
  foodCatalog?: FoodCatalogRepository;
  tbcaCatalog?: TbcaCatalogRepository;
  aiCatalog?: AiFoodCatalogRepository;
  customFoods?: CustomFoodRepository;
  customById?: ReadonlyMap<string, CustomFood>;
}

/**
 * Resolve um `CatalogFood` em todas as origens (personalizado, TACO, TBCA, IA estimada
 * e registros históricos `supplement`), preservando compatibilidade retroativa.
 */
export async function resolveCatalogFoodFromSources({
  userId,
  foodId,
  foodSource,
  foodCatalog,
  tbcaCatalog,
  aiCatalog = defaultAiCatalog,
  customFoods,
  customById,
}: ResolveCatalogFoodParams): Promise<CatalogFood | null> {
  const source = inferFoodSource(foodId, foodSource);

  if (source === 'custom') {
    if (customById) {
      const found = customById.get(foodId);
      return found && found.userId === userId ? customFoodToCatalogFood(found) : null;
    }
    if (!customFoods) return null;
    const custom = await customFoods.getById(foodId);
    return custom && custom.userId === userId ? customFoodToCatalogFood(custom) : null;
  }

  if (source === 'ai_estimated') {
    const aiFood = await aiCatalog.getById(foodId);
    if (aiFood) return aiFoodToCatalogFood(aiFood);
    if (foodId.startsWith('supp-')) {
      const legacySupp = getGenericSupplementById(foodId);
      return legacySupp ? genericSupplementToCatalogFood(legacySupp) : null;
    }
    return null;
  }

  if (source === 'supplement') {
    const migrated = await aiCatalog.getById(foodId);
    if (migrated) return aiFoodToCatalogFood(migrated);
    const supplement = getGenericSupplementById(foodId);
    return supplement ? genericSupplementToCatalogFood(supplement) : null;
  }

  if (source === 'tbca') {
    if (!tbcaCatalog) return null;
    const tbca = await tbcaCatalog.getById(foodId);
    return tbca ? tbcaFoodToCatalogFood(tbca) : null;
  }

  if (!foodCatalog) return null;
  const taco = await foodCatalog.getById(foodId);
  return taco ? tacoFoodToCatalogFood(taco) : null;
}
