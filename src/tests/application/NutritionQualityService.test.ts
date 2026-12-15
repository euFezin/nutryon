import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '@/application/AuthService';
import { BackupService } from '@/application/BackupService';
import { CalorieTrackerService } from '@/application/CalorieTrackerService';
import { CustomFoodService } from '@/application/CustomFoodService';
import {
  NutritionQualityError,
  NutritionQualityService,
} from '@/application/NutritionQualityService';
import { NutritionReportService } from '@/application/NutritionReportService';
import { SavedMealService } from '@/application/SavedMealService';
import { calculateDailyQualityTotals } from '@/domain/tracker/mealAggregator';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('Qualidade nutricional — serviços, preferências, backup e isolamento (v1.14.0)', () => {
  let bundle: LocalPersistenceBundle;
  let authService: AuthService;
  let qualityService: NutritionQualityService;
  let trackerService: CalorieTrackerService;
  let customFoodService: CustomFoodService;
  let savedMealService: SavedMealService;
  let reportService: NutritionReportService;
  let backupService: BackupService;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_quality_test_${crypto.randomUUID()}`);

    authService = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    qualityService = new NutritionQualityService(bundle.repositories.preferences);
    trackerService = new CalorieTrackerService(
      bundle.repositories.mealLogs,
      bundle.repositories.foodCatalog,
      bundle.repositories.customFoods,
      bundle.repositories.tbcaCatalog,
    );
    customFoodService = new CustomFoodService(bundle.repositories.customFoods);
    savedMealService = new SavedMealService(
      bundle.repositories.savedMeals,
      bundle.repositories.foodCatalog,
      bundle.repositories.customFoods,
      bundle.repositories.mealLogs,
      bundle.repositories.tbcaCatalog,
    );
    reportService = new NutritionReportService(
      bundle.repositories.mealLogs,
      bundle.repositories.profilePlans,
      bundle.repositories.preferences,
      {
        foodCatalog: bundle.repositories.foodCatalog,
        tbcaCatalog: bundle.repositories.tbcaCatalog,
        customFoods: bundle.repositories.customFoods,
      },
    );
    backupService = new BackupService({
      profilePlans: bundle.repositories.profilePlans,
      mealLogs: bundle.repositories.mealLogs,
      dailyHabits: bundle.repositories.dailyHabits,
      weightEntries: bundle.repositories.weightEntries,
      customFoods: bundle.repositories.customFoods,
      savedMeals: bundle.repositories.savedMeals,
      exerciseEntries: bundle.repositories.exerciseEntries,
      customExercises: bundle.repositories.customExercises,
      preferences: bundle.repositories.preferences,
      userDataBackup: bundle.repositories.userDataBackup,
    });
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('salva, isola por usuário e limpa referências de qualidade sem sobrescrever outras preferências', async () => {
    await bundle.repositories.preferences.savePreferences({
      rememberSessionDefault: false,
      waterSuggestionByUser: { 'user-a': 2800 },
    });

    const defaults = await qualityService.getGoals('user-a');
    expect(defaults).toEqual({
      fiberTargetG: 25,
      sodiumLimitMg: 2000,
      isFiberCustom: false,
      isSodiumCustom: false,
    });

    const saved = await qualityService.saveGoals('user-a', {
      fiberTargetG: 32,
      sodiumLimitMg: 1800,
    });
    expect(saved).toEqual({
      fiberTargetG: 32,
      sodiumLimitMg: 1800,
      isFiberCustom: true,
      isSodiumCustom: true,
    });

    // Isolamento de conta
    const userBGoals = await qualityService.getGoals('user-b');
    expect(userBGoals.fiberTargetG).toBe(25);
    expect(userBGoals.sodiumLimitMg).toBe(2000);

    // Preferências pré-existentes intactas
    const rawPrefs = await bundle.repositories.preferences.getPreferences();
    expect(rawPrefs.rememberSessionDefault).toBe(false);
    expect(rawPrefs.waterSuggestionByUser?.['user-a']).toBe(2800);

    // Validação de limites
    await expect(
      qualityService.saveGoals('user-a', { fiberTargetG: 2, sodiumLimitMg: 2000 }),
    ).rejects.toThrow(NutritionQualityError);

    const reset = await qualityService.resetGoals('user-a');
    expect(reset.isFiberCustom).toBe(false);
    expect(reset.isSodiumCustom).toBe(false);
  });

  it('persiste fiberG, sodiumMg e sugarG ao adicionar, editar, copiar refeição e aplicar refeição salva', async () => {
    const userId = 'user-tracker-quality';

    // 1. Alimento personalizado com fibras, sódio e açúcares totais
    const customFood = await customFoodService.create(userId, {
      name: 'Granola artesanal',
      category: 'Padaria e lanches',
      mode: 'perServing',
      servingLabel: '40 g',
      servingGrams: 40,
      kcal: 180,
      proteinG: 4,
      carbsG: 24,
      fatG: 7,
      fiberG: 3.6,
      sodiumMg: 80,
      sugarG: 6.4,
    });

    expect(customFood.per100g.fiberG).toBe(9);
    expect(customFood.per100g.sodiumMg).toBe(200);
    expect(customFood.per100g.sugarG).toBe(16);

    // 2. Adiciona alimento TACO (sem açúcares) e alimento personalizado (com açúcares)
    const tacoResults = await trackerService.searchFoods({ query: 'arroz', limit: 1 });
    const tacoFood = tacoResults[0];
    expect(tacoFood).toBeDefined();

    await trackerService.addFoodToMeal(
      userId,
      '2026-12-14',
      'meal-breakfast',
      tacoFood.id,
      100,
      'taco',
    );
    const logAfterAdd = await trackerService.addFoodToMeal(
      userId,
      '2026-12-14',
      'meal-breakfast',
      customFood.id,
      50,
      'custom',
    );

    const breakfast = logAfterAdd.meals.find((m) => m.id === 'meal-breakfast')!;
    const tacoItem = breakfast.items[0];
    const customItem = breakfast.items[1];

    expect(tacoItem.sugarG).toBeNull();
    expect(customItem.fiberG).toBe(4.5);
    expect(customItem.sodiumMg).toBe(100);
    expect(customItem.sugarG).toBe(8);

    // 3. Salva refeição como modelo, exclui alimento personalizado e aplica em outra data via fallback
    const savedMeal = await savedMealService.createFromMealSection(
      userId,
      breakfast,
      'Café completo',
    );
    expect(savedMeal.items[1].snapshotPer100g.sugarG).toBe(16);

    await customFoodService.delete(userId, customFood.id);

    // Edição proporcional via fallback após exclusão do alimento personalizado
    const logAfterEdit = await trackerService.updateFoodItemGrams(
      userId,
      '2026-12-14',
      'meal-breakfast',
      customItem.id,
      100,
    );
    const editedCustom = logAfterEdit.meals
      .find((m) => m.id === 'meal-breakfast')!
      .items.find((i) => i.id === customItem.id)!;
    expect(editedCustom.fiberG).toBe(9);
    expect(editedCustom.sodiumMg).toBe(200);
    expect(editedCustom.sugarG).toBe(16);

    // Cópia de refeição para o dia seguinte
    const copyResult = await trackerService.copyMealFromDate(userId, {
      sourceDate: '2026-12-14',
      sourceMealId: 'meal-breakfast',
      targetDate: '2026-12-15',
      targetMealId: 'meal-breakfast',
    });
    const copiedBreakfast = copyResult.updatedLog.meals.find((m) => m.id === 'meal-breakfast')!;
    expect(copiedBreakfast.items[1].sugarG).toBe(16);

    // Aplicação de refeição salva com multiplicador 0.5 via snapshotPer100g
    const appliedLog = await savedMealService.applyToDailyMeal(
      userId,
      '2026-12-15',
      'meal-snack',
      savedMeal.id,
      0.5,
    );
    const snack = appliedLog.meals.find((m) => m.id === 'meal-snack')!;
    expect(snack.items[1].fiberG).toBe(2.3);
    expect(snack.items[1].sodiumMg).toBe(50);
    expect(snack.items[1].sugarG).toBe(4);

    // Relatório de 90 dias usa preferências de qualidade
    await qualityService.saveGoals(userId, { fiberTargetG: 30, sodiumLimitMg: 1500 });
    const { report } = await reportService.getReport(userId, {
      period: '90d',
      endDate: '2026-12-15',
      includePartialDaysInAverages: true,
    });
    expect(report.totalDays).toBe(90);
    expect(report.qualityAverages.fiberTargetG).toBe(30);
    expect(report.qualityAverages.sodiumLimitMg).toBe(1500);
    expect(report.qualityAverages.daysWithSugarData).toBe(2);

    const dailyQuality = calculateDailyQualityTotals(appliedLog.meals, 1500);
    expect(dailyQuality.sugarG).toBe(20); // 16 (breakfast) + 4 (snack)
  });

  it('preserva qualidade nutricional no backup JSON, aceita backups legados e limpa ao excluir conta', async () => {
    const userA = await authService.register({
      name: 'Conta Qualidade',
      email: 'qualidade@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });
    const userB = await authService.register({
      name: 'Conta Isolada',
      email: 'isolada@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });

    await qualityService.saveGoals(userA.id, { fiberTargetG: 28, sodiumLimitMg: 1900 });
    await qualityService.saveGoals(userB.id, { fiberTargetG: 35, sodiumLimitMg: 2200 });

    const food = await customFoodService.create(userA.id, {
      name: 'Barra proteica',
      category: 'Industrializados e suplementos',
      mode: 'per100g',
      kcal: 360,
      proteinG: 30,
      carbsG: 35,
      fatG: 10,
      fiberG: 8,
      sodiumMg: 250,
      sugarG: 5,
    });

    await trackerService.addFoodToMeal(
      userA.id,
      '2026-12-15',
      'meal-snack',
      food.id,
      50,
      'custom',
    );

    const exported = await backupService.exportUserBackup(userA.id);
    expect(exported.data.preferences.nutritionQualityGoals).toEqual({
      fiberTargetG: 28,
      sodiumLimitMg: 1900,
    });
    expect(exported.data.customFoods[0].per100g.sugarG).toBe(5);
    expect(
      exported.data.mealLogs[0].meals.find((m) => m.id === 'meal-snack')?.items[0].sugarG,
    ).toBe(2.5);

    // Validação + restauração em conta limpa
    const raw = backupService.serializeBackup(exported);
    const parsed = backupService.validateRawBackup(raw);
    await qualityService.resetGoals(userA.id);
    await backupService.importUserBackup(userA.id, parsed, '2026-12-15');

    const restoredGoals = await qualityService.getGoals(userA.id);
    expect(restoredGoals.fiberTargetG).toBe(28);
    expect(restoredGoals.sodiumLimitMg).toBe(1900);

    // Retrocompatibilidade com backup legado (sem nutritionQualityGoals nem fiberG/sodiumMg/sugarG)
    const legacyRaw = JSON.stringify({
      app: 'nutryon',
      schemaVersion: 1,
      exportedAt: '2026-12-10T10:00:00.000Z',
      userId: userA.id,
      data: {
        profile: null,
        plans: [],
        mealLogs: [
          {
            id: `${userA.id}:2026-12-10`,
            userId: userA.id,
            date: '2026-12-10',
            updatedAt: '2026-12-10T10:00:00.000Z',
            meals: [
              {
                id: 'meal-lunch',
                name: 'Almoço',
                slot: 'lunch',
                items: [
                  {
                    id: 'legacy-item-1',
                    foodId: 'taco-1',
                    foodSource: 'taco',
                    foodName: 'Arroz cozido',
                    grams: 100,
                    kcal: 128,
                    proteinG: 2.5,
                    carbsG: 28.1,
                    fatG: 0.2,
                    addedAt: '2026-12-10T10:00:00.000Z',
                  },
                ],
              },
            ],
          },
        ],
        dailyHabits: [],
        weightEntries: [],
        customFoods: [],
        savedMeals: [],
        preferences: {
          waterSuggestionMl: 2500,
          weightGoals: null,
          favoriteFoods: [],
        },
      },
    });

    const validatedLegacy = backupService.validateRawBackup(legacyRaw);
    await backupService.importUserBackup(userA.id, validatedLegacy, '2026-12-15');
    const goalsAfterLegacy = await qualityService.getGoals(userA.id);
    expect(goalsAfterLegacy.isFiberCustom).toBe(false);
    expect(goalsAfterLegacy.fiberTargetG).toBe(25);

    // Exclusão de conta A remove preferências de A mas preserva preferências de B
    await qualityService.saveGoals(userA.id, { fiberTargetG: 30, sodiumLimitMg: 1800 });
    await authService.deleteAccount({
      userId: userA.id,
      currentPassword: 'Password123',
    });

    const prefsAfterDelete = await bundle.repositories.preferences.getPreferences();
    expect(prefsAfterDelete.nutritionQualityGoalsByUser?.[userA.id]).toBeUndefined();
    expect(prefsAfterDelete.nutritionQualityGoalsByUser?.[userB.id]).toEqual({
      fiberTargetG: 35,
      sodiumLimitMg: 2200,
    });
  });

  it('enriquece em leitura registros legados pré-v1.14.0 no Rastreador e nos Relatórios sem alterar o IndexedDB', async () => {
    const userId = 'user-legacy-enrich';
    const tacoResults = await trackerService.searchFoods({ query: 'pao frances', limit: 1 });
    const pao = tacoResults[0];
    expect(pao).toBeDefined();

    // Simula um dia completo gravado antes da v1.14.0 (sem fiberG/sodiumMg/sugarG)
    await bundle.repositories.mealLogs.save({
      id: `${userId}:2026-12-11`,
      userId,
      date: '2026-12-11',
      updatedAt: '2026-12-11T19:00:00.000Z',
      meals: [
        {
          id: 'meal-breakfast',
          name: 'Café da manhã',
          slot: 'breakfast',
          items: [
            {
              id: 'legacy-1',
              foodId: pao.id,
              foodSource: 'taco',
              foodName: pao.name,
              grams: 100,
              kcal: 300,
              proteinG: 8,
              carbsG: 58.6,
              fatG: 3.1,
              addedAt: '2026-12-11T08:00:00.000Z',
            },
          ],
        },
        {
          id: 'meal-lunch',
          name: 'Almoço',
          slot: 'lunch',
          items: [
            {
              id: 'legacy-2',
              foodId: pao.id,
              foodSource: 'taco',
              foodName: pao.name,
              grams: 100,
              kcal: 300,
              proteinG: 8,
              carbsG: 58.6,
              fatG: 3.1,
              addedAt: '2026-12-11T12:00:00.000Z',
            },
          ],
        },
      ],
    });

    // 1. CalorieTrackerService.getDailyLog enriquece em memória
    const enrichedDay = await trackerService.getDailyLog(userId, '2026-12-11');
    const enrichedItem = enrichedDay.meals[0].items[0];
    expect(typeof enrichedItem.fiberG).toBe('number');
    expect(typeof enrichedItem.sodiumMg).toBe('number');
    expect(enrichedItem.sugarG).toBeNull();

    // 2. NutritionReportService calcula médias de fibras e sódio sobre o dia legado
    const { report } = await reportService.getReport(userId, {
      period: '7d',
      endDate: '2026-12-15',
    });
    expect(report.qualityAverages.daysWithFiberData).toBe(1);
    expect(report.qualityAverages.daysWithSodiumData).toBe(1);
    expect(report.qualityAverages.averageFiberG).toBeGreaterThan(0);
    expect(report.qualityAverages.averageSodiumMg).toBeGreaterThan(0);

    // 3. Registro bruto no IndexedDB não foi mutado pela leitura
    const rawStored = await bundle.repositories.mealLogs.getByUserAndDate(userId, '2026-12-11');
    expect(rawStored?.meals[0].items[0].fiberG).toBeUndefined();
    expect(rawStored?.meals[0].items[0].sodiumMg).toBeUndefined();
  });
});
