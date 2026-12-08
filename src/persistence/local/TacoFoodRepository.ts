import { normalizeSearchText } from '@/domain/tracker/tacoCalculator';
import type { TacoFood } from '@/domain/types';
import type {
  FoodCatalogRepository,
  FoodSearchOptions,
  TacoSearchResult,
} from '@/persistence/contracts';

interface IndexedFood {
  food: TacoFood;
  normalizedName: string;
  normalizedCategory: string;
  normalizedSearchBlob: string;
}

interface CatalogCache {
  indexed: IndexedFood[];
  byId: Map<string, TacoFood>;
  categories: string[];
}

let cachePromise: Promise<CatalogCache> | null = null;

async function loadCatalog(): Promise<CatalogCache> {
  if (!cachePromise) {
    cachePromise = import('@/data/taco/taco-foods.json').then((mod) => {
      const allFoods = mod.default as TacoFood[];
      const indexed: IndexedFood[] = allFoods.map((food) => {
        const normalizedName = normalizeSearchText(food.name);
        const normalizedCategory = normalizeSearchText(food.category);
        const normalizedPrep = food.preparation ? normalizeSearchText(food.preparation) : '';
        return {
          food,
          normalizedName,
          normalizedCategory,
          normalizedSearchBlob: `${normalizedName} ${normalizedCategory} ${normalizedPrep}`,
        };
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
    const query = options.query ? normalizeSearchText(options.query) : '';
    const tokens = query ? query.split(/\s+/).filter(Boolean) : [];
    const category = options.category?.trim() || '';
    const limit = options.limit ?? 50;

    const scored: Array<{ food: TacoFood; score: number }> = [];

    for (const entry of indexed) {
      if (category && entry.food.category !== category) {
        continue;
      }

      if (tokens.length === 0) {
        scored.push({ food: entry.food, score: 0 });
        continue;
      }

      const matchesAll = tokens.every((token) => entry.normalizedSearchBlob.includes(token));
      if (!matchesAll) continue;

      let score = 10;
      if (entry.normalizedName.startsWith(query)) {
        score = 100;
      } else if (entry.normalizedName.startsWith(tokens[0])) {
        score = 70;
      } else if (tokens.every((token) => entry.normalizedName.includes(token))) {
        score = 40;
      }

      scored.push({ food: entry.food, score });
    }

    if (tokens.length > 0 && !options.skipSort) {
      scored.sort((a, b) => b.score - a.score || a.food.tacoCode - b.food.tacoCode);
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
