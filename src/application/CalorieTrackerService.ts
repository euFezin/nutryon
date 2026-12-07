import {
  customFoodToCatalogFood,
  tacoFoodToCatalogFood,
} from '@/domain/tracker/customFoodValidators';
import { isValidISODate } from '@/domain/tracker/dateUtils';
import { createDefaultMealSections } from '@/domain/tracker/mealAggregator';
import {
  calculatePortionNutrients,
  normalizeSearchText,
} from '@/domain/tracker/tacoCalculator';
import type {
  CatalogFood,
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
}

const MAX_GRAMS_PER_ITEM = 5000;
const MIN_MEAL_NAME_LENGTH = 2;
const MAX_MEAL_NAME_LENGTH = 60;

export class CalorieTrackerService {
  private readonly mealLogs: MealLogRepository;
  private readonly foodCatalog: FoodCatalogRepository;
  private readonly customFoods?: CustomFoodRepository;

  constructor(
    mealLogs: MealLogRepository,
    foodCatalog: FoodCatalogRepository,
    customFoods?: CustomFoodRepository,
  ) {
    this.mealLogs = mealLogs;
    this.foodCatalog = foodCatalog;
    this.customFoods = customFoods;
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
    const inferredSource: FoodSource =
      foodSource ?? (foodId.startsWith('custom-') ? 'custom' : 'taco');

    if (inferredSource === 'custom') {
      if (!this.customFoods) return null;
      const custom = await this.customFoods.getById(foodId);
      if (!custom || custom.userId !== userId) return null;
      return customFoodToCatalogFood(custom);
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

    const log = await this.getDailyLog(userId, date);
    const targetMeal = log.meals.find((m) => m.id === mealId);
    if (!targetMeal) {
      throw new CalorieTrackerError('Refeição não encontrada para esta data.');
    }

    const portion = calculatePortionNutrients(food, grams);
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
  }

  async removeFoodItem(
    userId: string,
    date: ISODateString,
    mealId: string,
    itemId: string,
  ): Promise<DailyMealLog> {
    this.assertValidDate(date);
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
  }

  async removeCustomMeal(
    userId: string,
    date: ISODateString,
    mealId: string,
  ): Promise<DailyMealLog> {
    this.assertValidDate(date);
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
  }

  async searchCatalog(
    userId: string,
    options: UnifiedCatalogSearchOptions = {},
  ): Promise<CatalogFood[]> {
    const source = options.source ?? 'all';
    const limit = options.limit ?? 50;
    const query = options.query ? normalizeSearchText(options.query) : '';
    const tokens = query ? query.split(/\s+/).filter(Boolean) : [];
    const category = options.category?.trim() || '';

    const customResults: CatalogFood[] = [];
    if ((source === 'all' || source === 'custom') && this.customFoods) {
      const userFoods = await this.customFoods.listByUser(userId);
      for (const food of userFoods) {
        if (category && food.category !== category) continue;
        if (tokens.length > 0) {
          const blob = normalizeSearchText(
            `${food.name} ${food.brandOrNotes ?? ''} ${food.category} ${food.servingLabel ?? ''}`,
          );
          if (!tokens.every((token) => blob.includes(token))) continue;
        }
        customResults.push(customFoodToCatalogFood(food));
      }
    }

    const tacoResults: CatalogFood[] = [];
    if (source === 'all' || source === 'taco') {
      const remaining = Math.max(0, limit - customResults.length);
      if (remaining > 0) {
        const tacos = await this.foodCatalog.search({
          query: options.query,
          category: options.category,
          limit: remaining,
        });
        for (const taco of tacos) {
          tacoResults.push(tacoFoodToCatalogFood(taco));
        }
      }
    }

    return [...customResults, ...tacoResults].slice(0, limit);
  }

  async searchFoods(options?: FoodSearchOptions): Promise<TacoFood[]> {
    return this.foodCatalog.search(options);
  }

  async listFoodCategories(userId?: string): Promise<string[]> {
    const tacoCategories = await this.foodCatalog.listCategories();
    if (!userId || !this.customFoods) {
      return tacoCategories;
    }
    const userFoods = await this.customFoods.listByUser(userId);
    const customCategories = userFoods.map((f) => f.category);
    return Array.from(new Set([...tacoCategories, ...customCategories]));
  }
}
