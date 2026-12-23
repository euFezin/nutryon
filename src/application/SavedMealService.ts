import { getGenericSupplementById } from '@/data/supplements/genericSupplements';
import {
  customFoodToCatalogFood,
  genericSupplementToCatalogFood,
  tacoFoodToCatalogFood,
  tbcaFoodToCatalogFood,
} from '@/domain/tracker/customFoodValidators';
import { isValidISODate } from '@/domain/tracker/dateUtils';
import { resolveFoodUnit } from '@/domain/tracker/foodUnit';
import { createDefaultMealSections } from '@/domain/tracker/mealAggregator';
import {
  calculateSavedMealItemNutrients,
  calculateSavedMealItemQuality,
  catalogFoodToSnapshotPer100g,
  deriveSnapshotPer100gFromMealItem,
  MAX_SAVED_MEAL_GRAMS,
  resolveRecipeYieldServings,
  validateSavedMealDraft,
  type SavedMealDraftInput,
  type SavedMealItemDraft,
} from '@/domain/tracker/savedMealUtils';
import {
  calculatePortionNutrients,
  normalizeSearchText,
  resolveFoodEnergy,
} from '@/domain/tracker/tacoCalculator';
import type {
  CatalogFood,
  DailyMealLog,
  FoodSource,
  ISODateString,
  MealFoodItem,
  MealSection,
  SavedMeal,
  SavedMealItem,
} from '@/domain/types';
import type {
  CustomFoodRepository,
  FoodCatalogRepository,
  MealLogRepository,
  SavedMealRepository,
  TbcaCatalogRepository,
} from '@/persistence/contracts';

export class SavedMealError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SavedMealError';
  }
}

export class SavedMealService {
  private readonly savedMeals: SavedMealRepository;
  private readonly foodCatalog: FoodCatalogRepository;
  private readonly customFoods: CustomFoodRepository;
  private readonly mealLogs: MealLogRepository;
  private readonly tbcaCatalog?: TbcaCatalogRepository;

  constructor(
    savedMeals: SavedMealRepository,
    foodCatalog: FoodCatalogRepository,
    customFoods: CustomFoodRepository,
    mealLogs: MealLogRepository,
    tbcaCatalog?: TbcaCatalogRepository,
  ) {
    this.savedMeals = savedMeals;
    this.foodCatalog = foodCatalog;
    this.customFoods = customFoods;
    this.mealLogs = mealLogs;
    this.tbcaCatalog = tbcaCatalog;
  }

  private async resolveCatalogFood(
    userId: string,
    foodId: string,
    foodSource: FoodSource,
  ): Promise<CatalogFood | null> {
    if (foodSource === 'custom') {
      const custom = await this.customFoods.getById(foodId);
      if (!custom || custom.userId !== userId) return null;
      return customFoodToCatalogFood(custom);
    }

    if (foodSource === 'supplement') {
      const supplement = getGenericSupplementById(foodId);
      return supplement ? genericSupplementToCatalogFood(supplement) : null;
    }

    if (foodSource === 'tbca') {
      if (!this.tbcaCatalog) return null;
      const tbca = await this.tbcaCatalog.getById(foodId);
      return tbca ? tbcaFoodToCatalogFood(tbca) : null;
    }

    const taco = await this.foodCatalog.getById(foodId);
    return taco ? tacoFoodToCatalogFood(taco) : null;
  }

  private async buildSavedMealItems(
    userId: string,
    drafts: readonly SavedMealItemDraft[],
  ): Promise<SavedMealItem[]> {
    const resolved: SavedMealItem[] = [];

    for (const draft of drafts) {
      const catalogFood = await this.resolveCatalogFood(userId, draft.foodId, draft.foodSource);

      if (catalogFood) {
        const energy = resolveFoodEnergy(catalogFood);
        if (!energy.isLoggable) {
          throw new SavedMealError(
            `Os dados energéticos de "${catalogFood.name}" não estão disponíveis nesta fonte. Escolha um equivalente na TBCA/USP ou um alimento personalizado.`,
          );
        }
        resolved.push({
          id: crypto.randomUUID(),
          foodId: catalogFood.id,
          foodSource: catalogFood.source,
          foodName: catalogFood.name,
          unit: resolveFoodUnit(catalogFood),
          grams: draft.grams,
          snapshotPer100g: catalogFoodToSnapshotPer100g(catalogFood),
        });
      } else if (draft.fallbackFoodName && draft.fallbackSnapshotPer100g) {
        resolved.push({
          id: crypto.randomUUID(),
          foodId: draft.foodId,
          foodSource: draft.foodSource,
          foodName: draft.fallbackFoodName,
          grams: draft.grams,
          snapshotPer100g: { ...draft.fallbackSnapshotPer100g },
        });
      } else {
        throw new SavedMealError(
          'Um dos alimentos selecionados não foi encontrado no catálogo. Remova-o ou selecione outro.',
        );
      }
    }

    return resolved;
  }

  async listByUser(userId: string, query?: string): Promise<SavedMeal[]> {
    const meals = await this.savedMeals.listByUser(userId);
    const normalized = query ? normalizeSearchText(query) : '';
    if (!normalized) {
      return meals;
    }

    const tokens = normalized.split(/\s+/).filter(Boolean);
    return meals.filter((meal) => {
      const itemNames = meal.items.map((item) => item.foodName).join(' ');
      const blob = normalizeSearchText(`${meal.name} ${meal.notes ?? ''} ${itemNames}`);
      return tokens.every((token) => blob.includes(token));
    });
  }

  async getById(userId: string, savedMealId: string): Promise<SavedMeal | null> {
    const existing = await this.savedMeals.getById(savedMealId);
    if (!existing || existing.userId !== userId) {
      return null;
    }
    return existing;
  }

  async create(userId: string, input: SavedMealDraftInput): Promise<SavedMeal> {
    const validated = validateSavedMealDraft(input);
    if (validated.error || !validated.value) {
      throw new SavedMealError(validated.error ?? 'Dados inválidos para a refeição salva.');
    }

    const items = await this.buildSavedMealItems(userId, validated.value.items);
    const now = new Date().toISOString();

    const savedMeal: SavedMeal = {
      id: `saved-meal-${crypto.randomUUID()}`,
      userId,
      name: validated.value.name,
      notes: validated.value.notes,
      ...(validated.value.kind ? { kind: validated.value.kind } : {}),
      ...(validated.value.yieldServings !== undefined
        ? { yieldServings: validated.value.yieldServings }
        : {}),
      items,
      createdAt: now,
      updatedAt: now,
    };

    return this.savedMeals.save(savedMeal);
  }

  async createFromMealSection(
    userId: string,
    mealSection: MealSection,
    name: string,
    notes?: string | null,
  ): Promise<SavedMeal> {
    if (mealSection.items.length === 0) {
      throw new SavedMealError('Adicione pelo menos um alimento à refeição antes de salvar como modelo.');
    }

    const drafts: SavedMealItemDraft[] = mealSection.items.map((item) => ({
      foodId: item.foodId,
      foodSource:
        item.foodSource ??
        (item.foodId.startsWith('custom-')
          ? 'custom'
          : item.foodId.startsWith('supp-')
            ? 'supplement'
            : item.foodId.startsWith('tbca-')
              ? 'tbca'
              : 'taco'),
      grams: item.grams,
      fallbackFoodName: item.foodName,
      fallbackSnapshotPer100g: deriveSnapshotPer100gFromMealItem(item),
    }));

    return this.create(userId, { name, notes, items: drafts });
  }

  async update(
    userId: string,
    savedMealId: string,
    input: SavedMealDraftInput,
  ): Promise<SavedMeal> {
    const existing = await this.savedMeals.getById(savedMealId);
    if (!existing || existing.userId !== userId) {
      throw new SavedMealError('Refeição salva não encontrada para esta conta.');
    }

    const validated = validateSavedMealDraft(input);
    if (validated.error || !validated.value) {
      throw new SavedMealError(validated.error ?? 'Dados inválidos para atualizar a refeição salva.');
    }

    const items = await this.buildSavedMealItems(userId, validated.value.items);
    const updated: SavedMeal = {
      ...existing,
      name: validated.value.name,
      notes: validated.value.notes,
      ...(validated.value.kind !== undefined ? { kind: validated.value.kind } : {}),
      ...(validated.value.yieldServings !== undefined
        ? { yieldServings: validated.value.yieldServings }
        : {}),
      items,
      updatedAt: new Date().toISOString(),
    };

    return this.savedMeals.save(updated);
  }

  async delete(userId: string, savedMealId: string): Promise<void> {
    const existing = await this.savedMeals.getById(savedMealId);
    if (!existing || existing.userId !== userId) {
      throw new SavedMealError('Refeição salva não encontrada para esta conta.');
    }
    await this.savedMeals.deleteById(savedMealId);
  }

  async applyToDailyMeal(
    userId: string,
    date: ISODateString,
    mealId: string,
    savedMealId: string,
    scaleFactor: number = 1,
  ): Promise<DailyMealLog> {
    if (!isValidISODate(date)) {
      throw new SavedMealError('Data inválida. Use o formato AAAA-MM-DD.');
    }
    if (!Number.isFinite(scaleFactor) || scaleFactor <= 0 || scaleFactor > 10) {
      throw new SavedMealError('Informe um multiplicador válido entre 0,1 e 10.');
    }

    const savedMeal = await this.savedMeals.getById(savedMealId);
    if (!savedMeal || savedMeal.userId !== userId) {
      throw new SavedMealError('Refeição salva não encontrada para esta conta.');
    }

    const existingLog = await this.mealLogs.getByUserAndDate(userId, date);
    const log: DailyMealLog = existingLog ?? {
      id: `${userId}:${date}`,
      userId,
      date,
      meals: createDefaultMealSections(),
      updatedAt: new Date().toISOString(),
    };

    const targetMeal = log.meals.find((m) => m.id === mealId);
    if (!targetMeal) {
      throw new SavedMealError('Refeição de destino não encontrada para esta data.');
    }

    const now = new Date().toISOString();
    const newItems: MealFoodItem[] = [];

    for (const item of savedMeal.items) {
      const scaledGrams = Math.round(item.grams * scaleFactor * 10) / 10;
      if (scaledGrams <= 0 || scaledGrams > MAX_SAVED_MEAL_GRAMS) {
        throw new SavedMealError(
          `A quantidade resultante de "${item.foodName}" excede o limite de ${MAX_SAVED_MEAL_GRAMS} g.`,
        );
      }

      const catalogFood = await this.resolveCatalogFood(userId, item.foodId, item.foodSource);

      if (catalogFood) {
        const portion = calculatePortionNutrients(catalogFood, scaledGrams);
        newItems.push({
          id: crypto.randomUUID(),
          foodId: catalogFood.id,
          foodSource: catalogFood.source,
          foodName: catalogFood.name,
          unit: resolveFoodUnit(catalogFood),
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
      } else {
        // Fallback seguro via snapshot caso um alimento personalizado tenha sido excluído
        const totals = calculateSavedMealItemNutrients({
          grams: scaledGrams,
          snapshotPer100g: item.snapshotPer100g,
        });
        const qualityTotals = calculateSavedMealItemQuality({
          grams: scaledGrams,
          snapshotPer100g: item.snapshotPer100g,
        });
        newItems.push({
          id: crypto.randomUUID(),
          foodId: item.foodId,
          foodSource: item.foodSource,
          foodName: item.foodName,
          grams: scaledGrams,
          kcal: totals.kcal,
          proteinG: totals.proteinG,
          carbsG: totals.carbsG,
          fatG: totals.fatG,
          fiberG: qualityTotals.fiberG,
          sodiumMg: qualityTotals.sodiumMg,
          sugarG: qualityTotals.sugarG,
          addedAt: now,
        });
      }
    }

    const updatedLog: DailyMealLog = {
      ...log,
      meals: log.meals.map((meal) =>
        meal.id === mealId ? { ...meal, items: [...meal.items, ...newItems] } : meal,
      ),
      updatedAt: now,
    };

    return this.mealLogs.save(updatedLog);
  }

  async applyRecipeServingsToDailyMeal(
    userId: string,
    date: ISODateString,
    mealId: string,
    savedMealId: string,
    servingsToLog: number = 1,
  ): Promise<DailyMealLog> {
    if (!Number.isFinite(servingsToLog) || servingsToLog <= 0) {
      throw new SavedMealError('Informe uma quantidade válida de porções.');
    }

    const savedMeal = await this.savedMeals.getById(savedMealId);
    if (!savedMeal || savedMeal.userId !== userId) {
      throw new SavedMealError('Receita não encontrada para esta conta.');
    }

    const yieldServings = resolveRecipeYieldServings(savedMeal.yieldServings);
    const scaleFactor = servingsToLog / yieldServings;
    return this.applyToDailyMeal(userId, date, mealId, savedMealId, scaleFactor);
  }
}
