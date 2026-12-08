import { normalizeSearchText } from '@/domain/tracker/tacoCalculator';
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
  normalizedName: string;
  normalizedSearchBlob: string;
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

        const normalizedName = normalizeSearchText(name);
        const normalizedCategory = normalizeSearchText(category);
        const normalizedPrep = preparation ? normalizeSearchText(preparation) : '';
        const normalizedCode = tbcaCode.toLowerCase();

        indexed.push({
          food,
          normalizedName,
          normalizedSearchBlob: `${normalizedName} ${normalizedCategory} ${normalizedPrep} ${normalizedCode}`,
          alphaRank: 0,
        });
        byId.set(food.id, food);
      }

      // Pré-calcula ordem alfabética pt-BR uma única vez para desempate O(1) nas buscas
      const alphaOrder = [...indexed].sort((a, b) =>
        ptBrCollator.compare(a.food.name, b.food.name),
      );
      alphaOrder.forEach((entry, index) => {
        entry.alphaRank = index;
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
    const query = options.query ? normalizeSearchText(options.query) : '';
    const tokens = query ? query.split(/\s+/).filter(Boolean) : [];
    const category = options.category?.trim() || '';
    const limit = options.limit ?? 50;

    const scored: Array<{ entry: IndexedTbcaFood; score: number }> = [];

    for (const entry of indexed) {
      if (category && entry.food.category !== category) {
        continue;
      }

      if (tokens.length === 0) {
        scored.push({ entry, score: 0 });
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

      scored.push({ entry, score });
    }

    if (tokens.length > 0 && !options.skipSort) {
      scored.sort(
        (a, b) =>
          b.score - a.score ||
          a.entry.food.name.length - b.entry.food.name.length ||
          a.entry.alphaRank - b.entry.alphaRank,
      );
    }

    return {
      items: scored.slice(0, limit).map((item) => item.entry.food),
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
