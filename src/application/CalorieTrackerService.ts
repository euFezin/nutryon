import { enrichLegacyMealLogsQuality } from '@/application/legacyMealQualityEnricher';
import {
  getDefaultAiCatalog,
  getDefaultTnibCatalog,
  inferFoodSource,
  resolveCatalogFoodFromSources,
} from '@/application/resolveCatalogFood';
import { CustomFoodService } from '@/application/CustomFoodService';
import {
  aiFoodToCatalogFood,
  customFoodToCatalogFood,
  tacoFoodToCatalogFood,
  tbcaFoodToCatalogFood,
  tnibFoodToCatalogFood,
  type CustomFoodDraftInput,
} from '@/domain/tracker/customFoodValidators';
import { isValidISODate, shiftISODate } from '@/domain/tracker/dateUtils';
import {
  buildFoodFavoriteKey,
  compareScoredFoodEntries,
  getCatalogFoodIndexEntry,
  indexCustomFood,
  matchesFoodSearchEntry,
  parseFoodSearchQuery,
  scoreFoodSearchEntry,
  type FoodSearchIndexEntry,
} from '@/domain/tracker/foodSearch';
import { resolveFoodUnit } from '@/domain/tracker/foodUnit';
import { calculateMealTotals, createDefaultMealSections } from '@/domain/tracker/mealAggregator';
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
  AiFoodCatalogRepository,
  CustomFoodRepository,
  FoodCatalogRepository,
  FoodSearchOptions,
  MealLogRepository,
  TbcaCatalogRepository,
  TnibFoodCatalogRepository,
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
  /** Chaves de favoritos pré-carregados (`source:id` ou `id`) para bônus fino de ordenação em O(1). */
  favoriteKeys?: ReadonlySet<string>;
}

export interface UnifiedCatalogSearchResult {
  items: CatalogFood[];
  totalMatches: number;
  tacoMatches: number;
  tbcaMatches: number;
  aiMatches: number;
  tnibMatches?: number;
  supplementMatches: number;
  customMatches: number;
  hasMore: boolean;
}

export interface CopyableMealDay {
  date: ISODateString;
  isYesterday: boolean;
  /** ID da refeição equivalente nesta data (mesmo slot padrão ou mesmo nome normalizado para personalizada), se houver itens. */
  equivalentMealId: string | null;
  /** Todas as refeições desta data que possuem ao menos 1 alimento registrado. */
  meals: MealSection[];
}

export interface CopyMealInput {
  sourceDate: ISODateString;
  sourceMealId: string;
  targetDate: ISODateString;
  targetMealId: string;
}

export interface CopyMealResult {
  updatedLog: DailyMealLog;
  copiedCount: number;
  copiedItemIds: string[];
  sourceMealName: string;
  targetMealName: string;
}

export interface YesterdayMealEquivalent {
  sourceMealId: string;
  sourceMealName: string;
  itemCount: number;
  kcal: number;
}

export interface RecentCatalogFoodItem {
  food: CatalogFood;
  lastGrams: number;
  lastUsedDate: ISODateString;
}

const MAX_GRAMS_PER_ITEM = 5000;
const MIN_MEAL_NAME_LENGTH = 2;
const MAX_MEAL_NAME_LENGTH = 60;
const ptBrCollator = new Intl.Collator('pt-BR');

export class CalorieTrackerService {
  private readonly mealLogs: MealLogRepository;
  private readonly foodCatalog: FoodCatalogRepository;
  private readonly customFoods?: CustomFoodRepository;
  private readonly tbcaCatalog?: TbcaCatalogRepository;
  private readonly aiCatalog: AiFoodCatalogRepository;
  private readonly tnibCatalog: TnibFoodCatalogRepository;
  private readonly pendingMutations = new Map<string, Promise<unknown>>();

  constructor(
    mealLogs: MealLogRepository,
    foodCatalog: FoodCatalogRepository,
    customFoods?: CustomFoodRepository,
    tbcaCatalog?: TbcaCatalogRepository,
    aiCatalog?: AiFoodCatalogRepository,
    tnibCatalog?: TnibFoodCatalogRepository,
  ) {
    this.mealLogs = mealLogs;
    this.foodCatalog = foodCatalog;
    this.customFoods = customFoods;
    this.tbcaCatalog = tbcaCatalog;
    this.aiCatalog = aiCatalog ?? getDefaultAiCatalog();
    this.tnibCatalog = tnibCatalog ?? getDefaultTnibCatalog();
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
    return resolveCatalogFoodFromSources({
      userId,
      foodId,
      foodSource,
      foodCatalog: this.foodCatalog,
      tbcaCatalog: this.tbcaCatalog,
      aiCatalog: this.aiCatalog,
      tnibCatalog: this.tnibCatalog,
      customFoods: this.customFoods,
    });
  }

  async getDailyLog(userId: string, date: ISODateString): Promise<DailyMealLog> {
    this.assertValidDate(date);
    const existing = await this.mealLogs.getByUserAndDate(userId, date);
    if (existing) {
      const [enriched] = await enrichLegacyMealLogsQuality(userId, [existing], {
        foodCatalog: this.foodCatalog,
        tbcaCatalog: this.tbcaCatalog,
        aiCatalog: this.aiCatalog,
        tnibCatalog: this.tnibCatalog,
        customFoods: this.customFoods,
      });
      return enriched;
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
        unit: resolveFoodUnit(food),
        grams: portion.grams,
        kcal: portion.totals.kcal,
        proteinG: portion.totals.proteinG,
        carbsG: portion.totals.carbsG,
        fatG: portion.totals.fatG,
        fiberG: portion.qualityTotals.fiberG,
        sodiumMg: portion.qualityTotals.sodiumMg,
        sugarG: portion.qualityTotals.sugarG,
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
          fiberG: portion.qualityTotals.fiberG,
          sodiumMg: portion.qualityTotals.sodiumMg,
          sugarG: portion.qualityTotals.sugarG,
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
          ...(typeof item.fiberG === 'number' && Number.isFinite(item.fiberG)
            ? { fiberG: Math.round(item.fiberG * ratio * 10) / 10 }
            : {}),
          ...(typeof item.sodiumMg === 'number' && Number.isFinite(item.sodiumMg)
            ? { sodiumMg: Math.round(item.sodiumMg * ratio * 10) / 10 }
            : {}),
          ...(typeof item.sugarG === 'number' && Number.isFinite(item.sugarG)
            ? { sugarG: Math.round(item.sugarG * ratio * 10) / 10 }
            : {}),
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

  async listCopyableMeals(
    userId: string,
    targetDate: ISODateString,
    targetMealSlot: MealSection['slot'],
    targetMealName: string,
    limitDays = 14,
  ): Promise<CopyableMealDay[]> {
    this.assertValidDate(targetDate);
    const yesterday = shiftISODate(targetDate, -1);
    const normalizedTargetName = targetMealName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();

    const allLogs = await this.mealLogs.listByUser(userId);
    const previousDays = allLogs
      .filter((log) => log.userId === userId && log.date < targetDate)
      .sort((a, b) => b.date.localeCompare(a.date));

    const results: CopyableMealDay[] = [];
    for (const log of previousDays) {
      const nonEmptyMeals = log.meals.filter((meal) => meal.items.length > 0);
      if (nonEmptyMeals.length === 0) continue;

      let equivalent: MealSection | undefined;
      if (targetMealSlot !== 'custom') {
        equivalent = nonEmptyMeals.find((meal) => meal.slot === targetMealSlot);
      } else {
        equivalent = nonEmptyMeals.find(
          (meal) =>
            meal.name
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '')
              .toLowerCase()
              .trim() === normalizedTargetName,
        );
      }

      results.push({
        date: log.date,
        isYesterday: log.date === yesterday,
        equivalentMealId: equivalent?.id ?? null,
        meals: nonEmptyMeals,
      });

      if (results.length >= limitDays) break;
    }

    return results;
  }

  async copyMealFromDate(userId: string, input: CopyMealInput): Promise<CopyMealResult> {
    this.assertValidDate(input.sourceDate);
    this.assertValidDate(input.targetDate);

    if (input.sourceDate === input.targetDate && input.sourceMealId === input.targetMealId) {
      throw new CalorieTrackerError('Selecione uma data ou refeição diferente para copiar.');
    }

    return this.enqueue(`${userId}:${input.targetDate}`, async () => {
      const sourceLog = await this.mealLogs.getByUserAndDate(userId, input.sourceDate);
      const sourceMeal = sourceLog?.meals.find((meal) => meal.id === input.sourceMealId);
      if (!sourceMeal || sourceMeal.items.length === 0) {
        throw new CalorieTrackerError(
          'A refeição de origem selecionada não possui alimentos para copiar.',
        );
      }

      const targetLog = await this.getDailyLog(userId, input.targetDate);
      const targetMeal = targetLog.meals.find((meal) => meal.id === input.targetMealId);
      if (!targetMeal) {
        throw new CalorieTrackerError('Refeição de destino não encontrada para esta data.');
      }

      const now = new Date().toISOString();
      const copiedItems: MealFoodItem[] = [];

      for (const item of sourceMeal.items) {
        const inferredSource = inferFoodSource(item.foodId, item.foodSource);
        const resolved = await this.resolveCatalogFood(userId, item.foodId, inferredSource);
        if (resolved) {
          const portion = calculatePortionNutrients(resolved, item.grams);
          if (portion.isLoggable) {
            copiedItems.push({
              id: crypto.randomUUID(),
              foodId: resolved.id,
              foodSource: resolved.source,
              foodName: resolved.name,
              unit: resolveFoodUnit(resolved),
              grams: portion.grams,
              kcal: portion.totals.kcal,
              proteinG: portion.totals.proteinG,
              carbsG: portion.totals.carbsG,
              fatG: portion.totals.fatG,
              fiberG: portion.qualityTotals.fiberG,
              sodiumMg: portion.qualityTotals.sodiumMg,
              sugarG: portion.qualityTotals.sugarG,
              addedAt: now,
            });
            continue;
          }
        }

        // Fallback seguro preservando o snapshot salvo (ex.: alimento personalizado excluído)
        copiedItems.push({
          ...item,
          id: crypto.randomUUID(),
          foodSource: inferredSource,
          addedAt: now,
        });
      }

      const updatedLog: DailyMealLog = {
        ...targetLog,
        meals: targetLog.meals.map((meal) =>
          meal.id === input.targetMealId
            ? { ...meal, items: [...meal.items, ...copiedItems] }
            : meal,
        ),
        updatedAt: now,
      };

      const saved = await this.mealLogs.save(updatedLog);
      return {
        updatedLog: saved,
        copiedCount: copiedItems.length,
        copiedItemIds: copiedItems.map((item) => item.id),
        sourceMealName: sourceMeal.name,
        targetMealName: targetMeal.name,
      };
    });
  }

  /**
   * Remove múltiplos itens específicos de uma refeição em lote (ex.: ação "Desfazer" ao repetir ontem).
   */
  async removeFoodItems(
    userId: string,
    date: ISODateString,
    mealId: string,
    itemIds: readonly string[],
  ): Promise<DailyMealLog> {
    this.assertValidDate(date);
    if (itemIds.length === 0) {
      return this.getDailyLog(userId, date);
    }
    const idSet = new Set(itemIds);
    return this.enqueue(`${userId}:${date}`, async () => {
      const log = await this.getDailyLog(userId, date);
      const updatedLog: DailyMealLog = {
        ...log,
        meals: log.meals.map((meal) =>
          meal.id === mealId
            ? { ...meal, items: meal.items.filter((item) => !idSet.has(item.id)) }
            : meal,
        ),
        updatedAt: new Date().toISOString(),
      };
      return this.mealLogs.save(updatedLog);
    });
  }

  /**
   * Mapeia, para cada refeição da data alvo, se há uma refeição equivalente no dia anterior (ontem)
   * com alimentos registrados, retornando quantidade e kcal para atalho de 1 toque.
   */
  async getYesterdayEquivalents(
    userId: string,
    targetDate: ISODateString,
  ): Promise<Record<string, YesterdayMealEquivalent>> {
    this.assertValidDate(targetDate);
    const yesterday = shiftISODate(targetDate, -1);
    const [sourceLog, targetLog] = await Promise.all([
      this.mealLogs.getByUserAndDate(userId, yesterday),
      this.getDailyLog(userId, targetDate),
    ]);

    if (!sourceLog) {
      return {};
    }

    const nonEmptyYesterdayMeals = sourceLog.meals.filter((meal) => meal.items.length > 0);
    if (nonEmptyYesterdayMeals.length === 0) {
      return {};
    }

    const normalizeName = (name: string) =>
      name
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();

    const map: Record<string, YesterdayMealEquivalent> = {};
    for (const targetMeal of targetLog.meals) {
      let match: MealSection | undefined;
      if (targetMeal.slot !== 'custom') {
        match = nonEmptyYesterdayMeals.find((m) => m.slot === targetMeal.slot);
      } else {
        const normalizedTarget = normalizeName(targetMeal.name);
        match = nonEmptyYesterdayMeals.find((m) => normalizeName(m.name) === normalizedTarget);
      }
      if (!match) continue;
      const totals = calculateMealTotals(match);
      map[targetMeal.id] = {
        sourceMealId: match.id,
        sourceMealName: match.name,
        itemCount: match.items.length,
        kcal: totals.kcal,
      };
    }

    return map;
  }

  /**
   * Repete em 1 toque os alimentos da refeição equivalente do dia anterior (ontem) para a refeição destino.
   */
  async repeatMealFromYesterday(
    userId: string,
    targetDate: ISODateString,
    targetMealId: string,
  ): Promise<CopyMealResult> {
    this.assertValidDate(targetDate);
    const yesterday = shiftISODate(targetDate, -1);
    const equivalents = await this.getYesterdayEquivalents(userId, targetDate);
    const match = equivalents[targetMealId];
    if (!match) {
      throw new CalorieTrackerError('Não há registros equivalentes ontem para esta refeição.');
    }

    return this.copyMealFromDate(userId, {
      sourceDate: yesterday,
      sourceMealId: match.sourceMealId,
      targetDate,
      targetMealId,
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

  async listRecentCatalogFoods(
    userId: string,
    limit = 20,
    preloadedCustomFoods?: readonly CustomFood[],
  ): Promise<RecentCatalogFoodItem[]> {
    const safeLimit = Math.max(1, Math.min(limit, 50));
    const allLogs = await this.mealLogs.listByUser(userId);
    const userLogs = allLogs
      .filter((log) => log.userId === userId)
      .sort((a, b) => b.date.localeCompare(a.date));

    if (userLogs.length === 0) return [];

    const customList =
      preloadedCustomFoods !== undefined
        ? preloadedCustomFoods
        : this.customFoods
          ? await this.customFoods.listByUser(userId)
          : [];
    const customMap = new Map<string, CustomFood>();
    for (const custom of customList) {
      if (custom.userId === userId) {
        customMap.set(custom.id, custom);
      }
    }

    const seenKeys = new Set<string>();
    const results: RecentCatalogFoodItem[] = [];

    for (const log of userLogs) {
      const dayItems: Array<{ item: MealFoodItem; order: number }> = [];
      let orderCounter = 0;
      for (const meal of log.meals) {
        for (const item of meal.items) {
          dayItems.push({ item, order: orderCounter++ });
        }
      }

      dayItems.sort((a, b) => {
        const addedA = a.item.addedAt ?? '';
        const addedB = b.item.addedAt ?? '';
        if (addedA && addedB && addedA !== addedB) {
          return addedB.localeCompare(addedA);
        }
        return b.order - a.order;
      });

      for (const { item } of dayItems) {
        const inferredSource = inferFoodSource(item.foodId, item.foodSource);
        const key = buildFoodFavoriteKey(inferredSource, item.foodId);
        if (seenKeys.has(key)) continue;
        seenKeys.add(key);

        const food = await resolveCatalogFoodFromSources({
          userId,
          foodId: item.foodId,
          foodSource: inferredSource,
          foodCatalog: this.foodCatalog,
          tbcaCatalog: this.tbcaCatalog,
          aiCatalog: this.aiCatalog,
          customById: customMap,
        });

        if (!food) continue;

        results.push({
          food,
          lastGrams: item.grams > 0 ? item.grams : (food.servingGrams ?? 100),
          lastUsedDate: log.date,
        });

        if (results.length >= safeLimit) {
          return results;
        }
      }
    }

    return results;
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

    const perSourceLimit = hasQuery
      ? Number.MAX_SAFE_INTEGER
      : limit < Number.MAX_SAFE_INTEGER
        ? Math.max(limit * 2, 120)
        : Number.MAX_SAFE_INTEGER;

    const [customAll, tacoRes, tbcaRes, aiRes, tnibRes] = await Promise.all([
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
            limit: perSourceLimit,
            skipSort: true,
          })
        : Promise.resolve({ items: [], totalMatches: 0 }),
      (source === 'all' || source === 'tbca') && this.tbcaCatalog
        ? this.tbcaCatalog.searchWithCount({
            query: options.query,
            category: category || undefined,
            limit: perSourceLimit,
            skipSort: true,
          })
        : Promise.resolve({ items: [], totalMatches: 0 }),
      source === 'all' || source === 'ai_estimated' || source === 'supplement'
        ? this.aiCatalog.searchWithCount({
            query: options.query,
            category: category || undefined,
            limit: perSourceLimit,
            skipSort: true,
          })
        : Promise.resolve({ items: [], totalMatches: 0 }),
      source === 'all' || source === 'tnib'
        ? this.tnibCatalog.searchWithCount({
            query: options.query,
            category: category || undefined,
            limit: perSourceLimit,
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

    const favoriteKeys = options.favoriteKeys;
    const seenResultKeys = new Set<string>();
    let customMatches = 0;
    for (const food of customAll) {
      if (category && food.category !== category) continue;
      const entry = indexCustomFood(food);
      if (hasQuery && !matchesFoodSearchEntry(entry, parsedQuery)) continue;
      customMatches += 1;
      const catalogFood = customFoodToCatalogFood(food);
      seenResultKeys.add(`custom:${catalogFood.id}`);
      combinedScored.push({
        food: catalogFood,
        entry,
        score: scoreFoodSearchEntry(entry, parsedQuery, favoriteKeys),
      });
    }

    const aiItems =
      source === 'supplement'
        ? aiRes.items.filter((item) => item.id.startsWith('supp-'))
        : aiRes.items;
    const aiMatches = source === 'supplement' ? aiItems.length : aiRes.totalMatches;
    for (const aiFood of aiItems) {
      const food = aiFoodToCatalogFood(aiFood);
      seenResultKeys.add(`ai_estimated:${food.id}`);
      const entry = getCatalogFoodIndexEntry(food);
      combinedScored.push({
        food,
        entry,
        score: scoreFoodSearchEntry(entry, parsedQuery, favoriteKeys),
      });
    }

    for (const tacoFood of tacoRes.items) {
      const food = tacoFoodToCatalogFood(tacoFood);
      seenResultKeys.add(`taco:${food.id}`);
      const entry = getCatalogFoodIndexEntry(food);
      combinedScored.push({
        food,
        entry,
        score: scoreFoodSearchEntry(entry, parsedQuery, favoriteKeys),
      });
    }

    for (const tbcaFood of tbcaRes.items) {
      const food = tbcaFoodToCatalogFood(tbcaFood);
      seenResultKeys.add(`tbca:${food.id}`);
      const entry = getCatalogFoodIndexEntry(food);
      combinedScored.push({
        food,
        entry,
        score: scoreFoodSearchEntry(entry, parsedQuery, favoriteKeys),
      });
    }

    for (const tnibFood of tnibRes.items) {
      const food = tnibFoodToCatalogFood(tnibFood);
      seenResultKeys.add(`tnib:${food.id}`);
      const entry = getCatalogFoodIndexEntry(food);
      combinedScored.push({
        food,
        entry,
        score: scoreFoodSearchEntry(entry, parsedQuery, favoriteKeys),
      });
    }

    // Garante que favoritos além do recorte inicial apareçam no topo mesmo sem query digitada
    if (!hasQuery && perSourceLimit < Number.MAX_SAFE_INTEGER && favoriteKeys && favoriteKeys.size > 0) {
      const missingLookups: Promise<CatalogFood | null>[] = [];
      for (const favKey of favoriteKeys) {
        const sep = favKey.indexOf(':');
        if (sep <= 0) continue;
        const favSource = favKey.slice(0, sep);
        const favId = favKey.slice(sep + 1);
        const lookupSource = favSource === 'supplement' ? 'ai_estimated' : favSource;
        if (seenResultKeys.has(`${lookupSource}:${favId}`)) continue;
        if (favSource === 'taco' && (source === 'all' || source === 'taco')) {
          missingLookups.push(
            this.foodCatalog.getById(favId).then((item) => (item ? tacoFoodToCatalogFood(item) : null)),
          );
        } else if (
          favSource === 'tbca' &&
          this.tbcaCatalog &&
          (source === 'all' || source === 'tbca')
        ) {
          missingLookups.push(
            this.tbcaCatalog.getById(favId).then((item) => (item ? tbcaFoodToCatalogFood(item) : null)),
          );
        } else if (
          (favSource === 'ai_estimated' || favSource === 'supplement') &&
          (source === 'all' || source === 'ai_estimated' || source === 'supplement')
        ) {
          missingLookups.push(
            this.aiCatalog.getById(favId).then((item) => (item ? aiFoodToCatalogFood(item) : null)),
          );
        } else if (favSource === 'tnib' && (source === 'all' || source === 'tnib')) {
          missingLookups.push(
            this.tnibCatalog.getById(favId).then((item) => (item ? tnibFoodToCatalogFood(item) : null)),
          );
        }
      }
      if (missingLookups.length > 0) {
        const resolvedFavs = await Promise.all(missingLookups);
        for (const favFood of resolvedFavs) {
          if (!favFood) continue;
          if (category && favFood.category !== category) continue;
          const dedupeKey = `${favFood.source}:${favFood.id}`;
          if (seenResultKeys.has(dedupeKey)) continue;
          seenResultKeys.add(dedupeKey);
          const entry = getCatalogFoodIndexEntry(favFood);
          combinedScored.push({
            food: favFood,
            entry,
            score: scoreFoodSearchEntry(entry, parsedQuery, favoriteKeys),
          });
        }
      }
    }

    combinedScored.sort((a, b) => compareScoredFoodEntries(a, b, hasQuery));

    const totalMatches = hasQuery
      ? combinedScored.length
      : customMatches + aiMatches + tnibRes.totalMatches + tacoRes.totalMatches + tbcaRes.totalMatches;
    const sliced = combinedScored.slice(0, limit).map((row) => row.food);

    return {
      items: sliced,
      totalMatches,
      tacoMatches: tacoRes.totalMatches,
      tbcaMatches: tbcaRes.totalMatches,
      aiMatches,
      tnibMatches: tnibRes.totalMatches,
      supplementMatches: source === 'supplement' ? aiMatches : 0,
      customMatches,
      hasMore: totalMatches > sliced.length,
    };
  }

  async listGenericSupplements(): Promise<CatalogFood[]> {
    const items = await this.aiCatalog.search({ limit: 500 });
    return items.filter((item) => item.id.startsWith('supp-')).map(aiFoodToCatalogFood);
  }

  canCreateCustomFood(): boolean {
    return Boolean(this.customFoods);
  }

  async createCustomFood(userId: string, input: CustomFoodDraftInput): Promise<CustomFood> {
    if (!this.customFoods) {
      throw new CalorieTrackerError('Cadastro rápido de alimento indisponível neste contexto.');
    }
    const service = new CustomFoodService(this.customFoods);
    return service.create(userId, input);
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
    const [tacoCats, tbcaCats, aiCats, tnibCats, customCats] = await Promise.all([
      source === 'all' || source === 'taco'
        ? this.foodCatalog.listCategories()
        : Promise.resolve<string[]>([]),
      (source === 'all' || source === 'tbca') && this.tbcaCatalog
        ? this.tbcaCatalog.listCategories()
        : Promise.resolve<string[]>([]),
      source === 'all' || source === 'ai_estimated' || source === 'supplement'
        ? this.aiCatalog.listCategories()
        : Promise.resolve<string[]>([]),
      source === 'all' || source === 'tnib'
        ? this.tnibCatalog.listCategories()
        : Promise.resolve<string[]>([]),
      source === 'all' || source === 'custom'
        ? preloadedCustomFoods !== undefined
          ? Promise.resolve(preloadedCustomFoods.map((f) => f.category))
          : this.customFoods
            ? this.customFoods.listByUser(userId).then((items) => items.map((f) => f.category))
            : Promise.resolve<string[]>([])
        : Promise.resolve<string[]>([]),
    ]);

    return Array.from(
      new Set([...tacoCats, ...tbcaCats, ...aiCats, ...tnibCats, ...customCats]),
    ).sort((a, b) => ptBrCollator.compare(a, b));
  }

  async listFoodCategories(userId?: string): Promise<string[]> {
    if (!userId) {
      const [tacoCategories, tbcaCategories, aiCategories, tnibCategories] = await Promise.all([
        this.foodCatalog.listCategories(),
        this.tbcaCatalog ? this.tbcaCatalog.listCategories() : Promise.resolve<string[]>([]),
        this.aiCatalog.listCategories(),
        this.tnibCatalog.listCategories(),
      ]);
      return Array.from(
        new Set([...tacoCategories, ...tbcaCategories, ...aiCategories, ...tnibCategories]),
      ).sort(
        (a, b) => ptBrCollator.compare(a, b),
      );
    }
    return this.listCategoriesBySource(userId, 'all');
  }
}
