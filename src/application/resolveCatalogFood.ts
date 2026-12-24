import { getGenericSupplementById } from '@/data/supplements/genericSupplements';
import {
  aiFoodToCatalogFood,
  customFoodToCatalogFood,
  genericSupplementToCatalogFood,
  tacoFoodToCatalogFood,
  tbcaFoodToCatalogFood,
  tnibFoodToCatalogFood,
} from '@/domain/tracker/customFoodValidators';
import type { CatalogFood, CustomFood, FoodSource } from '@/domain/types';
import type {
  AiFoodCatalogRepository,
  CustomFoodRepository,
  FoodCatalogRepository,
  TbcaCatalogRepository,
  TnibFoodCatalogRepository,
} from '@/persistence/contracts';
import { AiFoodRepository } from '@/persistence/local/AiFoodRepository';
import { TnibFoodRepository } from '@/persistence/local/TnibFoodRepository';

const defaultAiCatalog = new AiFoodRepository();
const defaultTnibCatalog = new TnibFoodRepository();

export function getDefaultAiCatalog(): AiFoodCatalogRepository {
  return defaultAiCatalog;
}

export function getDefaultTnibCatalog(): TnibFoodCatalogRepository {
  return defaultTnibCatalog;
}

export function inferFoodSource(foodId: string, explicit?: FoodSource): FoodSource {
  if (explicit) return explicit;
  if (foodId.startsWith('custom-')) return 'custom';
  if (foodId.startsWith('ai-') || foodId.startsWith('supp-')) return 'ai_estimated';
  if (foodId.startsWith('tbca-')) return 'tbca';
  if (foodId.startsWith('tnib-')) return 'tnib';
  return 'taco';
}

export interface ResolveCatalogFoodParams {
  userId: string;
  foodId: string;
  foodSource?: FoodSource;
  foodCatalog?: FoodCatalogRepository;
  tbcaCatalog?: TbcaCatalogRepository;
  aiCatalog?: AiFoodCatalogRepository;
  tnibCatalog?: TnibFoodCatalogRepository;
  customFoods?: CustomFoodRepository;
  customById?: ReadonlyMap<string, CustomFood>;
}

/**
 * Resolve um `CatalogFood` em todas as origens (personalizado, TACO, TBCA, IA estimada,
 * TNIB e registros históricos `supplement`), preservando compatibilidade retroativa.
 */
export async function resolveCatalogFoodFromSources({
  userId,
  foodId,
  foodSource,
  foodCatalog,
  tbcaCatalog,
  aiCatalog = defaultAiCatalog,
  tnibCatalog = defaultTnibCatalog,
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

  if (source === 'tnib') {
    const tnibFood = await tnibCatalog.getById(foodId);
    return tnibFood ? tnibFoodToCatalogFood(tnibFood) : null;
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

  const taco = foodCatalog ? await foodCatalog.getById(foodId) : null;
  if (taco) return tacoFoodToCatalogFood(taco);

  // Fallback seguro para IDs da TNIB caso algum registro antigo tenha omitido foodSource explícito
  if (!foodSource && !foodId.startsWith('taco-') && !/^\d+$/.test(foodId)) {
    const tnibFallback = await tnibCatalog.getById(foodId);
    if (tnibFallback) return tnibFoodToCatalogFood(tnibFallback);
  }

  return null;
}
