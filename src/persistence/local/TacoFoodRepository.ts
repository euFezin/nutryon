import {
  compareScoredFoodEntries,
  indexTacoFood,
  matchesFoodSearchEntry,
  parseFoodSearchQuery,
  scoreFoodSearchEntry,
  type FoodSearchIndexEntry,
} from '@/domain/tracker/foodSearch';
import type { TacoFood } from '@/domain/types';
import type {
  FoodCatalogRepository,
  FoodSearchOptions,
  TacoSearchResult,
} from '@/persistence/contracts';

interface IndexedFood {
  food: TacoFood;
  index: FoodSearchIndexEntry;
}

interface CatalogCache {
  indexed: IndexedFood[];
  byId: Map<string, TacoFood>;
  categories: string[];
}

let cachePromise: Promise<CatalogCache> | null = null;

const ptBrCollator = new Intl.Collator('pt-BR');

async function loadCatalog(): Promise<CatalogCache> {
  if (!cachePromise) {
    cachePromise = import('@/data/taco/taco-foods.json').then((mod) => {
      const allFoods = mod.default as TacoFood[];
      const indexed: IndexedFood[] = allFoods.map((food) => ({
        food,
        index: indexTacoFood(food),
      }));

      indexed.sort((a, b) => {
        if (a.index.sortKey < b.index.sortKey) return -1;
        if (a.index.sortKey > b.index.sortKey) return 1;
        return (
          ptBrCollator.compare(a.index.sortName, b.index.sortName) ||
          a.food.tacoCode - b.food.tacoCode
        );
      });

      const byId = new Map<string, TacoFood>(allFoods.map((food) => [food.id, food]));
      const categories = Array.from(new Set(allFoods.map((food) => food.category)));

      return { indexed, byId, categories };
    });
  }

  return cachePromise;
}

export class TacoFoodRepository implements FoodCatalogRepository {
  async searchWithCount(options: FoodSearchOptions = {}): Promise<TacoSearchResult> {
    const { indexed } = await loadCatalog();
    const parsedQuery = parseFoodSearchQuery(options.query ?? '');
    const hasQuery = parsedQuery.meaningfulTokens.length > 0;
    const category = options.category?.trim() || '';
    const limit = options.limit ?? 50;

    const scored: Array<{ food: TacoFood; entry: FoodSearchIndexEntry; score: number }> = [];

    for (const item of indexed) {
      if (category && item.food.category !== category) {
        continue;
      }

      if (!hasQuery) {
        scored.push({ food: item.food, entry: item.index, score: 0 });
        continue;
      }

      if (!matchesFoodSearchEntry(item.index, parsedQuery)) {
        continue;
      }

      scored.push({
        food: item.food,
        entry: item.index,
        score: options.skipSort ? 0 : scoreFoodSearchEntry(item.index, parsedQuery),
      });
    }

    if (hasQuery && !options.skipSort) {
      scored.sort(
        (a, b) =>
          compareScoredFoodEntries(a, b, true) || a.food.tacoCode - b.food.tacoCode,
      );
    }

    return {
      items: scored.slice(0, limit).map((item) => item.food),
      totalMatches: scored.length,
    };
  }

  async search(options: FoodSearchOptions = {}): Promise<TacoFood[]> {
    const { items } = await this.searchWithCount(options);
    return items;
  }

  async getById(id: string): Promise<TacoFood | null> {
    const { byId } = await loadCatalog();
    return byId.get(id) ?? null;
  }

  async listCategories(): Promise<string[]> {
    const { categories } = await loadCatalog();
    return [...categories];
  }
}
