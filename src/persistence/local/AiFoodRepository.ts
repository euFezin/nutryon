import {
  compareScoredFoodEntries,
  indexAiFood,
  matchesFoodSearchEntry,
  parseFoodSearchQuery,
  scoreFoodSearchEntry,
  type FoodSearchIndexEntry,
} from '@/domain/tracker/foodSearch';
import type { AiFood } from '@/domain/types';
import type {
  AiFoodCatalogRepository,
  AiSearchResult,
  FoodSearchOptions,
} from '@/persistence/contracts';

interface IndexedAiFood {
  food: AiFood;
  index: FoodSearchIndexEntry;
  alphaRank: number;
}

interface AiCatalogCache {
  indexed: IndexedAiFood[];
  byId: Map<string, AiFood>;
  categories: string[];
}

const ptBrCollator = new Intl.Collator('pt-BR');
let cachePromise: Promise<AiCatalogCache> | null = null;

async function loadCatalog(): Promise<AiCatalogCache> {
  if (!cachePromise) {
    cachePromise = import('@/data/ai/ai-foods.json').then((mod) => {
      const allFoods = mod.default as AiFood[];
      const indexed: IndexedAiFood[] = allFoods.map((food) => ({
        food,
        index: indexAiFood(food),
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

      const byId = new Map<string, AiFood>(allFoods.map((food) => [food.id, food]));
      const categories = Array.from(new Set(allFoods.map((food) => food.category)));

      return { indexed, byId, categories };
    });
  }

  return cachePromise;
}

export class AiFoodRepository implements AiFoodCatalogRepository {
  async searchWithCount(options: FoodSearchOptions = {}): Promise<AiSearchResult> {
    const { indexed } = await loadCatalog();
    const parsedQuery = parseFoodSearchQuery(options.query ?? '');
    const hasQuery = parsedQuery.meaningfulTokens.length > 0;
    const category = options.category?.trim() || '';
    const limit = options.limit ?? 50;

    const scored: Array<{
      food: AiFood;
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

  async search(options: FoodSearchOptions = {}): Promise<AiFood[]> {
    const { items } = await this.searchWithCount(options);
    return items;
  }

  async getById(id: string): Promise<AiFood | null> {
    const { byId } = await loadCatalog();
    return byId.get(id) ?? null;
  }

  async listCategories(): Promise<string[]> {
    const { categories } = await loadCatalog();
    return [...categories];
  }
}
