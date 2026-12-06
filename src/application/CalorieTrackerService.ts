import { isValidISODate } from '@/domain/tracker/dateUtils';
import { createDefaultMealSections } from '@/domain/tracker/mealAggregator';
import { calculatePortionNutrients } from '@/domain/tracker/tacoCalculator';
import type {
  DailyMealLog,
  ISODateString,
  MealFoodItem,
  MealSection,
  TacoFood,
} from '@/domain/types';
import type {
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

const MAX_GRAMS_PER_ITEM = 5000;
const MIN_MEAL_NAME_LENGTH = 2;
const MAX_MEAL_NAME_LENGTH = 60;

export class CalorieTrackerService {
  private readonly mealLogs: MealLogRepository;
  private readonly foodCatalog: FoodCatalogRepository;

  constructor(mealLogs: MealLogRepository, foodCatalog: FoodCatalogRepository) {
    this.mealLogs = mealLogs;
    this.foodCatalog = foodCatalog;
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
  ): Promise<DailyMealLog> {
    this.assertValidDate(date);
    this.assertValidGrams(grams);

    const food = await this.foodCatalog.getById(foodId);
    if (!food) {
      throw new CalorieTrackerError('Alimento não encontrado na tabela TACO.');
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

    const food = await this.foodCatalog.getById(item.foodId);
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

  async searchFoods(options?: FoodSearchOptions): Promise<TacoFood[]> {
    return this.foodCatalog.search(options);
  }

  async listFoodCategories(): Promise<string[]> {
    return this.foodCatalog.listCategories();
  }
}
