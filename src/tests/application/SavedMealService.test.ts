import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '@/application/AuthService';
import { CustomFoodService } from '@/application/CustomFoodService';
import { SavedMealError, SavedMealService } from '@/application/SavedMealService';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('SavedMealService', () => {
  let bundle: LocalPersistenceBundle;
  let savedMealService: SavedMealService;
  let customFoodService: CustomFoodService;
  let authService: AuthService;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_saved_meal_${crypto.randomUUID()}`);
    savedMealService = new SavedMealService(
      bundle.repositories.savedMeals,
      bundle.repositories.foodCatalog,
      bundle.repositories.customFoods,
      bundle.repositories.mealLogs,
    );
    customFoodService = new CustomFoodService(bundle.repositories.customFoods);
    authService = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('cria modelo misto (TACO + Personalizado), aplica ao dia com multiplicador e mantém fallback se o personalizado for excluído', async () => {
    const tacoResults = await bundle.repositories.foodCatalog.search({
      query: 'arroz integral cozido',
      limit: 5,
    });
    const tacoFood = tacoResults[0];
    expect(tacoFood).toBeDefined();

    const customWhey = await customFoodService.create('user-1', {
      name: 'Whey Isolado',
      category: 'Industrializados e suplementos',
      mode: 'perServing',
      servingLabel: '1 scoop',
      servingGrams: 30,
      kcal: 120,
      proteinG: 27,
      carbsG: 1.5,
      fatG: 0.6,
    });

    const created = await savedMealService.create('user-1', {
      name: 'Pós-treino completo',
      notes: 'Refeição padrão',
      items: [
        { foodId: tacoFood.id, foodSource: 'taco', grams: 150 },
        { foodId: customWhey.id, foodSource: 'custom', grams: 30 },
      ],
    });

    expect(created.items).toHaveLength(2);
    expect(created.items[0].foodSource).toBe('taco');
    expect(created.items[1].foodSource).toBe('custom');

    // Aplica ao almoço com multiplicador 1x
    const logDay1 = await savedMealService.applyToDailyMeal(
      'user-1',
      '2026-12-07',
      'meal-lunch',
      created.id,
      1,
    );
    const lunch = logDay1.meals.find((m) => m.id === 'meal-lunch');
    expect(lunch?.items).toHaveLength(2);
    expect(lunch?.items[0].foodId).toBe(tacoFood.id);
    expect(lunch?.items[1].foodId).toBe(customWhey.id);
    expect(lunch?.items[1].kcal).toBe(120);

    // Exclui o alimento personalizado e aplica novamente com multiplicador 2x -> usa snapshot seguro
    await customFoodService.delete('user-1', customWhey.id);
    const logDay2 = await savedMealService.applyToDailyMeal(
      'user-1',
      '2026-12-08',
      'meal-dinner',
      created.id,
      2,
    );
    const dinner = logDay2.meals.find((m) => m.id === 'meal-dinner');
    expect(dinner?.items).toHaveLength(2);
    expect(dinner?.items[1].grams).toBe(60);
    expect(dinner?.items[1].kcal).toBe(240);
  });

  it('isola modelos entre usuários e remove tudo em cascata ao excluir a conta', async () => {
    const userA = await authService.register({
      name: 'Usuario A',
      email: 'a@saved.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });

    const tacoFood = (await bundle.repositories.foodCatalog.search({ query: 'banana', limit: 1 }))[0];
    const templateA = await savedMealService.create(userA.id, {
      name: 'Lanche da tarde',
      items: [{ foodId: tacoFood.id, foodSource: 'taco', grams: 100 }],
    });

    expect(await savedMealService.listByUser('user-b')).toHaveLength(0);
    await expect(savedMealService.delete('user-b', templateA.id)).rejects.toBeInstanceOf(
      SavedMealError,
    );

    await authService.deleteAccount({ userId: userA.id, currentPassword: 'Password123' });
    expect(await savedMealService.listByUser(userA.id)).toHaveLength(0);
  });

  it('suporta suplementos migrados em refeições salvas, preservando compatibilidade com foodSource supplement ao criar e aplicar', async () => {
    const created = await savedMealService.create('user-1', {
      name: 'Shake pós-treino',
      notes: 'Whey com banana',
      items: [
        { foodId: 'supp-wpc', foodSource: 'supplement', grams: 30 },
        { foodId: 'taco-1', foodSource: 'taco', grams: 100 },
      ],
    });

    expect(created.items).toHaveLength(2);
    expect(created.items[0].foodSource).toBe('ai_estimated');
    expect(created.items[0].foodName).toBe('Whey Protein Concentrado (WPC)');

    // Aplica ao lanche com multiplicador 1.5x (30 g -> 45 g)
    const appliedLog = await savedMealService.applyToDailyMeal(
      'user-1',
      '2026-12-10',
      'meal-snack',
      created.id,
      1.5,
    );
    const snack = appliedLog.meals.find((m) => m.id === 'meal-snack')!;
    expect(snack.items).toHaveLength(2);
    expect(snack.items[0].foodId).toBe('supp-wpc');
    expect(snack.items[0].foodSource).toBe('ai_estimated');
    expect(snack.items[0].grams).toBe(45);
    expect(snack.items[0].kcal).toBe(181.8);

    // Salva a refeição do diário novamente como modelo (incluindo inferência de prefixo supp-)
    const clonedFromSection = await savedMealService.createFromMealSection(
      'user-1',
      {
        ...snack,
        items: snack.items.map((item) => ({ ...item, foodSource: undefined })),
      },
      'Shake reforçado',
    );
    expect(clonedFromSection.items[0].foodSource).toBe('ai_estimated');
    expect(clonedFromSection.items[0].foodId).toBe('supp-wpc');

    // Cria uma receita que rende 4 porções e lança 1 porção (1/4 de cada ingrediente)
    const recipe = await savedMealService.create('user-1', {
      name: 'Aveia noturna',
      kind: 'recipe',
      yieldServings: 4,
      items: [{ foodId: 'taco-1', foodSource: 'taco', grams: 200 }],
    });
    const recipeDay = await savedMealService.applyRecipeServingsToDailyMeal(
      'user-1',
      '2026-12-11',
      'meal-breakfast',
      recipe.id,
      1,
    );
    const breakfast = recipeDay.meals.find((m) => m.id === 'meal-breakfast')!;
    expect(breakfast.items[0].grams).toBe(50);
    expect(breakfast.items[0].foodSource).toBe('taco');
  });
});
