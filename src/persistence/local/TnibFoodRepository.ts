import {
  compareScoredFoodEntries,
  indexTnibFood,
  matchesFoodSearchEntry,
  parseFoodSearchQuery,
  scoreFoodSearchEntry,
  type FoodSearchIndexEntry,
} from '@/domain/tracker/foodSearch';
import type { TnibFood } from '@/domain/types';
import type {
  FoodSearchOptions,
  TnibFoodCatalogRepository,
  TnibSearchResult,
} from '@/persistence/contracts';

interface IndexedTnibFood {
  food: TnibFood;
  index: FoodSearchIndexEntry;
  alphaRank: number;
}

interface TnibCatalogCache {
  indexed: IndexedTnibFood[];
  byId: Map<string, TnibFood>;
  categories: string[];
}

const ptBrCollator = new Intl.Collator('pt-BR');
let cachePromise: Promise<TnibCatalogCache> | null = null;

async function loadCatalog(): Promise<TnibCatalogCache> {
  if (!cachePromise) {
    cachePromise = import('@/data/tnib/tnib-foods.json').then((mod) => {
      const allFoods = mod.default as TnibFood[];
      const indexed: IndexedTnibFood[] = allFoods.map((food) => ({
        food,
        index: indexTnibFood(food),
        alphaRank: 0,
      }));

      indexed.sort((a, b) => {
        if (a.index.sortKey < b.index.sortKey) return -1;
        if (a.index.sortKey > b.index.sortKey) return 1;
        return (
          ptBrCollator.compare(a.index.sortName, b.index.sortName) ||
          a.food.id.localeCompare(b.food.id)
        );
      });

      for (let i = 0; i < indexed.length; i += 1) {
        indexed[i].alphaRank = i;
      }

      const byId = new Map<string, TnibFood>(allFoods.map((food) => [food.id, food]));
      const categories = Array.from(new Set(allFoods.map((food) => food.category)));

      return { indexed, byId, categories };
    });
  }

  return cachePromise;
}

export class TnibFoodRepository implements TnibFoodCatalogRepository {
  async searchWithCount(options: FoodSearchOptions = {}): Promise<TnibSearchResult> {
    const { indexed } = await loadCatalog();
    const parsedQuery = parseFoodSearchQuery(options.query ?? '');
    const hasQuery = parsedQuery.meaningfulTokens.length > 0;
    const category = options.category?.trim() || '';
    const limit = options.limit ?? 50;

    const scored: Array<{
      food: TnibFood;
      entry: FoodSearchIndexEntry;
      score: number;
      alphaRank: number;
    }> = [];

    for (const item of indexed) {
      if (category && item.food.category !== category) {
        continue;
      }

      if (!hasQuery) {
        scored.push({
          food: item.food,
          entry: item.index,
          score: 0,
          alphaRank: item.alphaRank,
        });
        continue;
      }

      if (!matchesFoodSearchEntry(item.index, parsedQuery)) {
        continue;
      }

      scored.push({
        food: item.food,
        entry: item.index,
        score: options.skipSort ? 0 : scoreFoodSearchEntry(item.index, parsedQuery),
        alphaRank: item.alphaRank,
      });
    }

    if (hasQuery && !options.skipSort) {
      scored.sort(
        (a, b) => compareScoredFoodEntries(a, b, true) || a.alphaRank - b.alphaRank,
      );
    }

    return {
      items: scored.slice(0, limit).map((item) => item.food),
      totalMatches: scored.length,
    };
  }

  async search(options: FoodSearchOptions = {}): Promise<TnibFood[]> {
    const { items } = await this.searchWithCount(options);
    return items;
  }

  async getById(id: string): Promise<TnibFood | null> {
    const { byId } = await loadCatalog();
    return byId.get(id) ?? null;
  }

  async listCategories(): Promise<string[]> {
    const { categories } = await loadCatalog();
    return [...categories];
  }
}
