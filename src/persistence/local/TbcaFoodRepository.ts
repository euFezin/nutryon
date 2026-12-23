import {
  compareScoredFoodEntries,
  indexTbcaFood,
  matchesFoodSearchEntry,
  parseFoodSearchQuery,
  scoreFoodSearchEntry,
  type FoodSearchIndexEntry,
} from '@/domain/tracker/foodSearch';
import type { TacoNutrientValue, TbcaFood } from '@/domain/types';
import type {
  FoodSearchOptions,
  TbcaCatalogRepository,
  TbcaSearchResult,
} from '@/persistence/contracts';

type CompactTbcaRow = [
  string, // tbcaCode
  string, // name
  number, // categoryIndex
  string | null, // preparation
  TacoNutrientValue, // kcal
  TacoNutrientValue, // proteinG
  TacoNutrientValue, // carbsG
  TacoNutrientValue, // fatG
  TacoNutrientValue, // fiberG
  TacoNutrientValue, // sodiumMg
  TacoNutrientValue, // calciumMg
  TacoNutrientValue, // ironMg
  TacoNutrientValue, // cholesterolMg
  TacoNutrientValue, // saturatedFatG
];

interface CompactTbcaPayload {
  categories: string[];
  rows: CompactTbcaRow[];
}

interface IndexedTbcaFood {
  food: TbcaFood;
  index: FoodSearchIndexEntry;
  alphaRank: number;
}

const ptBrCollator = new Intl.Collator('pt-BR');

interface TbcaCatalogCache {
  indexed: IndexedTbcaFood[];
  byId: Map<string, TbcaFood>;
  categories: string[];
}

let cachePromise: Promise<TbcaCatalogCache> | null = null;

async function loadCatalog(): Promise<TbcaCatalogCache> {
  if (!cachePromise) {
    cachePromise = import('@/data/tbca/tbca-foods.json').then((mod) => {
      const payload = mod.default as CompactTbcaPayload;
      const indexed: IndexedTbcaFood[] = [];
      const byId = new Map<string, TbcaFood>();

      for (const row of payload.rows) {
        const [
          tbcaCode,
          name,
          categoryIndex,
          preparation,
          kcal,
          proteinG,
          carbsG,
          fatG,
          fiberG,
          sodiumMg,
          calciumMg,
          ironMg,
          cholesterolMg,
          saturatedFatG,
        ] = row;

        const category = payload.categories[categoryIndex] ?? 'Outros';
        const food: TbcaFood = {
          id: `tbca-${tbcaCode}`,
          tbcaCode,
          name,
          category,
          preparation,
          per100g: {
            kcal,
            proteinG,
            carbsG,
            fatG,
            fiberG,
            sodiumMg,
            calciumMg,
            ironMg,
            cholesterolMg,
            saturatedFatG,
          },
        };

        const index = indexTbcaFood(food);
        indexed.push({
          food,
          index,
          alphaRank: 0,
        });
        byId.set(food.id, food);
      }

      // Pré-calcula ordem alfabética pt-BR uma única vez para desempate e listagem inicial O(1)
      indexed.sort((a, b) => {
        if (a.index.sortKey < b.index.sortKey) return -1;
        if (a.index.sortKey > b.index.sortKey) return 1;
        return ptBrCollator.compare(a.index.sortName, b.index.sortName);
      });
      indexed.forEach((entry, rankIndex) => {
        entry.alphaRank = rankIndex;
      });

      return {
        indexed,
        byId,
        categories: [...payload.categories],
      };
    });
  }

  return cachePromise;
}

export class TbcaFoodRepository implements TbcaCatalogRepository {
  async searchWithCount(options: FoodSearchOptions = {}): Promise<TbcaSearchResult> {
    const { indexed } = await loadCatalog();
    const parsedQuery = parseFoodSearchQuery(options.query ?? '');
    const hasQuery = parsedQuery.meaningfulTokens.length > 0;
    const category = options.category?.trim() || '';
    const limit = options.limit ?? 50;

    const scored: Array<{
      item: IndexedTbcaFood;
      entry: FoodSearchIndexEntry;
      score: number;
    }> = [];

    for (const item of indexed) {
      if (category && item.food.category !== category) {
        continue;
      }

      if (!hasQuery) {
        scored.push({ item, entry: item.index, score: 0 });
        continue;
      }

      if (!matchesFoodSearchEntry(item.index, parsedQuery)) {
        continue;
      }

      scored.push({
        item,
        entry: item.index,
        score: options.skipSort ? 0 : scoreFoodSearchEntry(item.index, parsedQuery),
      });
    }

    if (hasQuery && !options.skipSort) {
      scored.sort(
        (a, b) =>
          b.score - a.score ||
          a.entry.primaryLength - b.entry.primaryLength ||
          a.entry.secondaryLength - b.entry.secondaryLength ||
          a.item.alphaRank - b.item.alphaRank ||
          compareScoredFoodEntries(a, b, true),
      );
    }

    return {
      items: scored.slice(0, limit).map((row) => row.item.food),
      totalMatches: scored.length,
    };
  }

  async search(options: FoodSearchOptions = {}): Promise<TbcaFood[]> {
    const { items } = await this.searchWithCount(options);
    return items;
  }

  async getById(id: string): Promise<TbcaFood | null> {
    const { byId } = await loadCatalog();
    return byId.get(id) ?? null;
  }

  async listCategories(): Promise<string[]> {
    const { categories } = await loadCatalog();
    return [...categories];
  }
}
