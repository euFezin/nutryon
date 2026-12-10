import {
  GENERIC_SUPPLEMENT_CATEGORY,
  GENERIC_SUPPLEMENTS,
  getGenericSupplementById,
} from '@/data/supplements/genericSupplements';
import {
  customFoodToCatalogFood,
  genericSupplementToCatalogFood,
  tacoFoodToCatalogFood,
  tbcaFoodToCatalogFood,
} from '@/domain/tracker/customFoodValidators';
import { isValidISODate } from '@/domain/tracker/dateUtils';
import {
  compareScoredFoodEntries,
  getCatalogFoodIndexEntry,
  indexCustomFood,
  indexGenericSupplement,
  matchesFoodSearchEntry,
  parseFoodSearchQuery,
  scoreFoodSearchEntry,
  type FoodSearchIndexEntry,
} from '@/domain/tracker/foodSearch';
import { createDefaultMealSections } from '@/domain/tracker/mealAggregator';
import { calculatePortionNutrients } from '@/domain/tracker/tacoCalculator';
import type {
  CatalogFood,
  CustomFood,
  DailyMealLog,
  FoodSource,
  ISODateString,
  MealFoodItem,
  MealSection,
  TacoFood,
} from '@/domain/types';
import type {
  CustomFoodRepository,
  FoodCatalogRepository,
  FoodSearchOptions,
  MealLogRepository,
  TbcaCatalogRepository,
} from '@/persistence/contracts';

export class CalorieTrackerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CalorieTrackerError';
  }
}

export interface UnifiedCatalogSearchOptions {
  query?: string;
  category?: string;
  source?: 'all' | FoodSource;
  limit?: number;
  /** Alimentos personalizados pré-carregados na sessão do modal para evitar leituras repetidas no IndexedDB. */
  preloadedCustomFoods?: readonly CustomFood[];
}

export interface UnifiedCatalogSearchResult {
  items: CatalogFood[];
  totalMatches: number;
  tacoMatches: number;
  tbcaMatches: number;
  supplementMatches: number;
  customMatches: number;
  hasMore: boolean;
}

const MAX_GRAMS_PER_ITEM = 5000;
const MIN_MEAL_NAME_LENGTH = 2;
const MAX_MEAL_NAME_LENGTH = 60;
const ptBrCollator = new Intl.Collator('pt-BR');

function inferFoodSource(foodId: string, explicit?: FoodSource): FoodSource {
  if (explicit) return explicit;
  if (foodId.startsWith('custom-')) return 'custom';
  if (foodId.startsWith('supp-')) return 'supplement';
  if (foodId.startsWith('tbca-')) return 'tbca';
  return 'taco';
}

export class CalorieTrackerService {
  private readonly mealLogs: MealLogRepository;
  private readonly foodCatalog: FoodCatalogRepository;
  private readonly customFoods?: CustomFoodRepository;
  private readonly tbcaCatalog?: TbcaCatalogRepository;
  private readonly pendingMutations = new Map<string, Promise<unknown>>();

  constructor(
    mealLogs: MealLogRepository,
    foodCatalog: FoodCatalogRepository,
    customFoods?: CustomFoodRepository,
    tbcaCatalog?: TbcaCatalogRepository,
  ) {
    this.mealLogs = mealLogs;
    this.foodCatalog = foodCatalog;
    this.customFoods = customFoods;
    this.tbcaCatalog = tbcaCatalog;
  }

  private enqueue<T>(key: string, task: () => Promise<T>): Promise<T> {
    const previous = this.pendingMutations.get(key) ?? Promise.resolve();
    const run = previous.then(task);
    const settled = run.then(
      () => undefined,
      () => undefined,
    );
    const cleanup = settled.finally(() => {
      if (this.pendingMutations.get(key) === cleanup) {
        this.pendingMutations.delete(key);
      }
    });
    this.pendingMutations.set(key, cleanup);
    return run;
  }

  private assertValidDate(date: ISODateString): void {
    if (!isValidISODate(date)) {
      throw new CalorieTrackerError('Data inválida. Use o formato AAAA-MM-DD.');
    }
  }

  private assertValidGrams(grams: number): void {
    if (!Number.isFinite(grams) || grams <= 0 || grams > MAX_GRAMS_PER_ITEM) {
      throw new CalorieTrackerError(
        `Informe uma quantidade válida entre 1 e ${MAX_GRAMS_PER_ITEM} gramas.`,
      );
    }
  }

  private async resolveCatalogFood(
    userId: string,
    foodId: string,
    foodSource?: FoodSource,
  ): Promise<CatalogFood | null> {
    const inferredSource = inferFoodSource(foodId, foodSource);

    if (inferredSource === 'custom') {
      if (!this.customFoods) return null;
      const custom = await this.customFoods.getById(foodId);
      if (!custom || custom.userId !== userId) return null;
      return customFoodToCatalogFood(custom);
    }

    if (inferredSource === 'supplement') {
      const supplement = getGenericSupplementById(foodId);
      return supplement ? genericSupplementToCatalogFood(supplement) : null;
    }

    if (inferredSource === 'tbca') {
      if (!this.tbcaCatalog) return null;
      const tbca = await this.tbcaCatalog.getById(foodId);
      return tbca ? tbcaFoodToCatalogFood(tbca) : null;
    }

    const taco = await this.foodCatalog.getById(foodId);
    return taco ? tacoFoodToCatalogFood(taco) : null;
  }

  async getDailyLog(userId: string, date: ISODateString): Promise<DailyMealLog> {
    this.assertValidDate(date);
    const existing = await this.mealLogs.getByUserAndDate(userId, date);
    if (existing) {
      return existing;
    }

    return {
      id: `${userId}:${date}`,
      userId,
      date,
      meals: createDefaultMealSections(),
      updatedAt: new Date().toISOString(),
    };
  }

  async addFoodToMeal(
    userId: string,
    date: ISODateString,
    mealId: string,
    foodId: string,
    grams: number,
    foodSource?: FoodSource,
  ): Promise<DailyMealLog> {
    this.assertValidDate(date);
    this.assertValidGrams(grams);

    const food = await this.resolveCatalogFood(userId, foodId, foodSource);
    if (!food) {
      throw new CalorieTrackerError('Alimento não encontrado no catálogo.');
    }

    const portion = calculatePortionNutrients(food, grams);
    if (!portion.isLoggable) {
      throw new CalorieTrackerError(
        `Os dados de calorias e macronutrientes de "${food.name}" não estão disponíveis nesta fonte. Utilize um equivalente na TBCA/USP ou cadastre um alimento personalizado.`,
      );
    }

    return this.enqueue(`${userId}:${date}`, async () => {
      const log = await this.getDailyLog(userId, date);
      const targetMeal = log.meals.find((m) => m.id === mealId);
      if (!targetMeal) {
        throw new CalorieTrackerError('Refeição não encontrada para esta data.');
      }

      const newItem: MealFoodItem = {
        id: crypto.randomUUID(),
        foodId: food.id,
        foodSource: food.source,
        foodName: food.name,
        grams: portion.grams,
        kcal: portion.totals.kcal,
        proteinG: portion.totals.proteinG,
        carbsG: portion.totals.carbsG,
        fatG: portion.totals.fatG,
        addedAt: new Date().toISOString(),
      };

      const updatedLog: DailyMealLog = {
        ...log,
        meals: log.meals.map((meal) =>
          meal.id === mealId ? { ...meal, items: [...meal.items, newItem] } : meal,
        ),
        updatedAt: new Date().toISOString(),
      };

      return this.mealLogs.save(updatedLog);
    });
  }

  async updateFoodItemGrams(
    userId: string,
    date: ISODateString,
    mealId: string,
    itemId: string,
    newGrams: number,
  ): Promise<DailyMealLog> {
    this.assertValidDate(date);
    this.assertValidGrams(newGrams);

    return this.enqueue(`${userId}:${date}`, async () => {
      const log = await this.getDailyLog(userId, date);
      const meal = log.meals.find((m) => m.id === mealId);
      const item = meal?.items.find((entry) => entry.id === itemId);

      if (!meal || !item) {
        throw new CalorieTrackerError('Item alimentar não encontrado.');
      }

      const food = await this.resolveCatalogFood(userId, item.foodId, item.foodSource);
      let updatedItem: MealFoodItem;

      if (food) {
        const portion = calculatePortionNutrients(food, newGrams);
        updatedItem = {
          ...item,
          grams: portion.grams,
          kcal: portion.totals.kcal,
          proteinG: portion.totals.proteinG,
          carbsG: portion.totals.carbsG,
          fatG: portion.totals.fatG,
        };
      } else {
        // Fallback seguro sobre snapshot salvo caso um alimento personalizado tenha sido excluído
        const ratio = newGrams / item.grams;
        updatedItem = {
          ...item,
          grams: Math.round(newGrams * 10) / 10,
          kcal: Math.round(item.kcal * ratio * 10) / 10,
          proteinG: Math.round(item.proteinG * ratio * 10) / 10,
          carbsG: Math.round(item.carbsG * ratio * 10) / 10,
          fatG: Math.round(item.fatG * ratio * 10) / 10,
        };
      }

      const updatedLog: DailyMealLog = {
        ...log,
        meals: log.meals.map((m) =>
          m.id === mealId
            ? { ...m, items: m.items.map((entry) => (entry.id === itemId ? updatedItem : entry)) }
            : m,
        ),
        updatedAt: new Date().toISOString(),
      };

      return this.mealLogs.save(updatedLog);
    });
  }

  async removeFoodItem(
    userId: string,
    date: ISODateString,
    mealId: string,
    itemId: string,
  ): Promise<DailyMealLog> {
    this.assertValidDate(date);

    return this.enqueue(`${userId}:${date}`, async () => {
      const log = await this.getDailyLog(userId, date);

      const updatedLog: DailyMealLog = {
        ...log,
        meals: log.meals.map((meal) =>
          meal.id === mealId
            ? { ...meal, items: meal.items.filter((item) => item.id !== itemId) }
            : meal,
        ),
        updatedAt: new Date().toISOString(),
      };

      return this.mealLogs.save(updatedLog);
    });
  }

  async addCustomMeal(
    userId: string,
    date: ISODateString,
    mealName: string,
  ): Promise<DailyMealLog> {
    this.assertValidDate(date);
    const trimmed = mealName.trim().replace(/\s+/g, ' ');
    if (trimmed.length < MIN_MEAL_NAME_LENGTH || trimmed.length > MAX_MEAL_NAME_LENGTH) {
      throw new CalorieTrackerError(
        `O nome da refeição deve ter entre ${MIN_MEAL_NAME_LENGTH} e ${MAX_MEAL_NAME_LENGTH} caracteres.`,
      );
    }

    return this.enqueue(`${userId}:${date}`, async () => {
      const log = await this.getDailyLog(userId, date);
      const newMeal: MealSection = {
        id: `meal-custom-${crypto.randomUUID()}`,
        name: trimmed,
        slot: 'custom',
        items: [],
      };

      const updatedLog: DailyMealLog = {
        ...log,
        meals: [...log.meals, newMeal],
        updatedAt: new Date().toISOString(),
      };

      return this.mealLogs.save(updatedLog);
    });
  }

  async removeCustomMeal(
    userId: string,
    date: ISODateString,
    mealId: string,
  ): Promise<DailyMealLog> {
    this.assertValidDate(date);

    return this.enqueue(`${userId}:${date}`, async () => {
      const log = await this.getDailyLog(userId, date);
      const target = log.meals.find((m) => m.id === mealId);

      if (!target) {
        throw new CalorieTrackerError('Refeição não encontrada.');
      }
      if (target.slot !== 'custom') {
        throw new CalorieTrackerError('Refeições padrão não podem ser removidas.');
      }

      const updatedLog: DailyMealLog = {
        ...log,
        meals: log.meals.filter((m) => m.id !== mealId),
        updatedAt: new Date().toISOString(),
      };

      return this.mealLogs.save(updatedLog);
    });
  }

  async listUserCustomFoods(userId: string): Promise<CustomFood[]> {
    if (!this.customFoods) return [];
    return this.customFoods.listByUser(userId);
  }

  async searchCatalogWithMeta(
    userId: string,
    options: UnifiedCatalogSearchOptions = {},
  ): Promise<UnifiedCatalogSearchResult> {
    const source = options.source ?? 'all';
    const limit = options.limit ?? 50;
    const parsedQuery = parseFoodSearchQuery(options.query ?? '');
    const hasQuery = parsedQuery.meaningfulTokens.length > 0;
    const category = options.category?.trim() || '';

    const [customAll, tacoRes, tbcaRes] = await Promise.all([
      source === 'all' || source === 'custom'
        ? options.preloadedCustomFoods !== undefined
          ? Promise.resolve(options.preloadedCustomFoods)
          : this.customFoods
            ? this.customFoods.listByUser(userId)
            : Promise.resolve([])
        : Promise.resolve([]),
      source === 'all' || source === 'taco'
        ? this.foodCatalog.searchWithCount({
            query: options.query,
            category: category || undefined,
            limit: Number.MAX_SAFE_INTEGER,
            skipSort: true,
          })
        : Promise.resolve({ items: [], totalMatches: 0 }),
      (source === 'all' || source === 'tbca') && this.tbcaCatalog
        ? this.tbcaCatalog.searchWithCount({
            query: options.query,
            category: category || undefined,
            limit: Number.MAX_SAFE_INTEGER,
            skipSort: true,
          })
        : Promise.resolve({ items: [], totalMatches: 0 }),
    ]);

    // Pré-computa score uma única vez por item (O(N)) reutilizando os índices já cacheados
    const combinedScored: Array<{
      food: CatalogFood;
      entry: FoodSearchIndexEntry;
      score: number;
    }> = [];

    let customMatches = 0;
    for (const food of customAll) {
      if (category && food.category !== category) continue;
      const entry = indexCustomFood(food);
      if (hasQuery && !matchesFoodSearchEntry(entry, parsedQuery)) continue;
      customMatches += 1;
      combinedScored.push({
        food: customFoodToCatalogFood(food),
        entry,
        score: scoreFoodSearchEntry(entry, parsedQuery),
      });
    }

    let supplementMatches = 0;
    if (source === 'all' || source === 'supplement') {
      for (const supplement of GENERIC_SUPPLEMENTS) {
        if (category && supplement.category !== category) continue;
        const entry = indexGenericSupplement(supplement);
        if (hasQuery && !matchesFoodSearchEntry(entry, parsedQuery)) continue;
        supplementMatches += 1;
        combinedScored.push({
          food: genericSupplementToCatalogFood(supplement),
          entry,
          score: scoreFoodSearchEntry(entry, parsedQuery),
        });
      }
    }

    for (const tacoFood of tacoRes.items) {
      const food = tacoFoodToCatalogFood(tacoFood);
      const entry = getCatalogFoodIndexEntry(food);
      combinedScored.push({
        food,
        entry,
        score: scoreFoodSearchEntry(entry, parsedQuery),
      });
    }

    for (const tbcaFood of tbcaRes.items) {
      const food = tbcaFoodToCatalogFood(tbcaFood);
      const entry = getCatalogFoodIndexEntry(food);
      combinedScored.push({
        food,
        entry,
        score: scoreFoodSearchEntry(entry, parsedQuery),
      });
    }

    combinedScored.sort((a, b) => compareScoredFoodEntries(a, b, hasQuery));

    const totalMatches = combinedScored.length;
    const sliced = combinedScored.slice(0, limit).map((row) => row.food);

    return {
      items: sliced,
      totalMatches,
      tacoMatches: tacoRes.totalMatches,
      tbcaMatches: tbcaRes.totalMatches,
      supplementMatches,
      customMatches,
      hasMore: totalMatches > sliced.length,
    };
  }

  listGenericSupplements(): CatalogFood[] {
    return GENERIC_SUPPLEMENTS.map(genericSupplementToCatalogFood);
  }

  async searchCatalog(
    userId: string,
    options: UnifiedCatalogSearchOptions = {},
  ): Promise<CatalogFood[]> {
    const result = await this.searchCatalogWithMeta(userId, options);
    return result.items;
  }

  async searchFoods(options?: FoodSearchOptions): Promise<TacoFood[]> {
    return this.foodCatalog.search(options);
  }

  async listCategoriesBySource(
    userId: string,
    source: 'all' | FoodSource,
    preloadedCustomFoods?: readonly CustomFood[],
  ): Promise<string[]> {
    const [tacoCats, tbcaCats, customCats] = await Promise.all([
      source === 'all' || source === 'taco'
        ? this.foodCatalog.listCategories()
        : Promise.resolve<string[]>([]),
      (source === 'all' || source === 'tbca') && this.tbcaCatalog
        ? this.tbcaCatalog.listCategories()
        : Promise.resolve<string[]>([]),
      source === 'all' || source === 'custom'
        ? preloadedCustomFoods !== undefined
          ? Promise.resolve(preloadedCustomFoods.map((f) => f.category))
          : this.customFoods
            ? this.customFoods.listByUser(userId).then((items) => items.map((f) => f.category))
            : Promise.resolve<string[]>([])
        : Promise.resolve<string[]>([]),
    ]);

    const supplementCats =
      source === 'all' || source === 'supplement' ? [GENERIC_SUPPLEMENT_CATEGORY] : [];

    return Array.from(
      new Set([...tacoCats, ...tbcaCats, ...supplementCats, ...customCats]),
    ).sort((a, b) => ptBrCollator.compare(a, b));
  }

  async listFoodCategories(userId?: string): Promise<string[]> {
    if (!userId) {
      const [tacoCategories, tbcaCategories] = await Promise.all([
        this.foodCatalog.listCategories(),
        this.tbcaCatalog ? this.tbcaCatalog.listCategories() : Promise.resolve<string[]>([]),
      ]);
      return Array.from(new Set([...tacoCategories, ...tbcaCategories])).sort((a, b) =>
        ptBrCollator.compare(a, b),
      );
    }
    return this.listCategoriesBySource(userId, 'all');
  }
}
