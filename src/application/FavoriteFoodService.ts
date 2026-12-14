import { getGenericSupplementById } from '@/data/supplements/genericSupplements';
import {
  customFoodToCatalogFood,
  genericSupplementToCatalogFood,
  tacoFoodToCatalogFood,
  tbcaFoodToCatalogFood,
} from '@/domain/tracker/customFoodValidators';
import { buildFoodFavoriteKey } from '@/domain/tracker/foodSearch';
import type { CatalogFood, CustomFood, FavoriteFoodRef, FoodSource } from '@/domain/types';
import type {
  CustomFoodRepository,
  FoodCatalogRepository,
  PreferencesRepository,
  TbcaCatalogRepository,
} from '@/persistence/contracts';

export const MAX_FAVORITE_FOODS_PER_USER = 100;

export class FavoriteFoodError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FavoriteFoodError';
  }
}

export interface ToggleFavoriteResult {
  isFavorite: boolean;
  refs: FavoriteFoodRef[];
}

export class FavoriteFoodService {
  private readonly preferences: PreferencesRepository;
  private readonly foodCatalog: FoodCatalogRepository;
  private readonly customFoods?: CustomFoodRepository;
  private readonly tbcaCatalog?: TbcaCatalogRepository;

  constructor(
    preferences: PreferencesRepository,
    foodCatalog: FoodCatalogRepository,
    customFoods?: CustomFoodRepository,
    tbcaCatalog?: TbcaCatalogRepository,
  ) {
    this.preferences = preferences;
    this.foodCatalog = foodCatalog;
    this.customFoods = customFoods;
    this.tbcaCatalog = tbcaCatalog;
  }

  private async resolveCatalogFood(
    userId: string,
    foodId: string,
    foodSource: FoodSource,
    customById?: ReadonlyMap<string, CustomFood>,
  ): Promise<CatalogFood | null> {
    if (foodSource === 'custom') {
      if (customById) {
        const found = customById.get(foodId);
        return found && found.userId === userId ? customFoodToCatalogFood(found) : null;
      }
      if (!this.customFoods) return null;
      const custom = await this.customFoods.getById(foodId);
      if (!custom || custom.userId !== userId) return null;
      return customFoodToCatalogFood(custom);
    }

    if (foodSource === 'supplement') {
      const supplement = getGenericSupplementById(foodId);
      return supplement ? genericSupplementToCatalogFood(supplement) : null;
    }

    if (foodSource === 'tbca') {
      if (!this.tbcaCatalog) return null;
      const tbca = await this.tbcaCatalog.getById(foodId);
      return tbca ? tbcaFoodToCatalogFood(tbca) : null;
    }

    const taco = await this.foodCatalog.getById(foodId);
    return taco ? tacoFoodToCatalogFood(taco) : null;
  }

  async listFavoriteRefs(userId: string): Promise<FavoriteFoodRef[]> {
    const prefs = await this.preferences.getPreferences();
    const raw = prefs.favoriteFoodsByUser?.[userId] ?? [];
    // Ordena do mais recentemente favoritado para o mais antigo, sem mutar a referência salva
    return [...raw].sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  }

  async listFavoriteCatalogFoods(
    userId: string,
    preloadedCustomFoods?: readonly CustomFood[],
  ): Promise<CatalogFood[]> {
    const refs = await this.listFavoriteRefs(userId);
    if (refs.length === 0) return [];

    let customById: Map<string, CustomFood> | undefined;
    const hasCustomRef = refs.some((ref) => ref.foodSource === 'custom');
    if (hasCustomRef) {
      const list =
        preloadedCustomFoods !== undefined
          ? preloadedCustomFoods
          : this.customFoods
            ? await this.customFoods.listByUser(userId)
            : [];
      customById = new Map<string, CustomFood>();
      for (const item of list) {
        if (item.userId === userId) {
          customById.set(item.id, item);
        }
      }
    }

    const resolved = await Promise.all(
      refs.map((ref) => this.resolveCatalogFood(userId, ref.foodId, ref.foodSource, customById)),
    );

    const seen = new Set<string>();
    const result: CatalogFood[] = [];
    for (const food of resolved) {
      if (!food) continue;
      const key = buildFoodFavoriteKey(food.source, food.id);
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(food);
    }

    return result;
  }

  async toggleFavorite(
    userId: string,
    foodId: string,
    foodSource: FoodSource,
  ): Promise<ToggleFavoriteResult> {
    const prefs = await this.preferences.getPreferences();
    const current = prefs.favoriteFoodsByUser?.[userId] ?? [];
    const targetKey = buildFoodFavoriteKey(foodSource, foodId);
    const existingIndex = current.findIndex(
      (item) => buildFoodFavoriteKey(item.foodSource, item.foodId) === targetKey,
    );

    let nextUserRefs: FavoriteFoodRef[];
    let isFavorite: boolean;

    if (existingIndex >= 0) {
      nextUserRefs = current.filter((_, idx) => idx !== existingIndex);
      isFavorite = false;
    } else {
      if (current.length >= MAX_FAVORITE_FOODS_PER_USER) {
        throw new FavoriteFoodError(
          `Limite de ${MAX_FAVORITE_FOODS_PER_USER} alimentos favoritos atingido. Remova um favorito antes de adicionar outro.`,
        );
      }

      const resolved = await this.resolveCatalogFood(userId, foodId, foodSource);
      if (!resolved) {
        throw new FavoriteFoodError('Alimento não encontrado para adicionar aos favoritos.');
      }

      const added: FavoriteFoodRef = {
        foodId: resolved.id,
        foodSource: resolved.source,
        addedAt: new Date().toISOString(),
      };
      nextUserRefs = [added, ...current];
      isFavorite = true;
    }

    const nextMap: Record<string, FavoriteFoodRef[]> = {
      ...(prefs.favoriteFoodsByUser ?? {}),
    };
    if (nextUserRefs.length > 0) {
      nextMap[userId] = nextUserRefs;
    } else {
      delete nextMap[userId];
    }

    await this.preferences.savePreferences({
      ...prefs,
      favoriteFoodsByUser: nextMap,
    });

    return {
      isFavorite,
      refs: nextUserRefs,
    };
  }
}
