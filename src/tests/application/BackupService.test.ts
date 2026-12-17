import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '@/application/AuthService';
import { BackupError, BackupService } from '@/application/BackupService';
import { CalorieTrackerService } from '@/application/CalorieTrackerService';
import { CustomFoodService } from '@/application/CustomFoodService';
import { DailyHabitService } from '@/application/DailyHabitService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { SavedMealService } from '@/application/SavedMealService';
import { StreakService } from '@/application/StreakService';
import { WeightTrackingService } from '@/application/WeightTrackingService';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('BackupService & transação atômica multi-store (Etapa 1 — v1.11.0)', () => {
  let bundle: LocalPersistenceBundle;
  let authService: AuthService;
  let backupService: BackupService;
  let nutritionService: ProfileNutritionService;
  let trackerService: CalorieTrackerService;
  let habitService: DailyHabitService;
  let weightService: WeightTrackingService;
  let customFoodService: CustomFoodService;
  let savedMealService: SavedMealService;
  let streakService: StreakService;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_backup_test_${crypto.randomUUID()}`);

    authService = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    backupService = new BackupService({
      profilePlans: bundle.repositories.profilePlans,
      mealLogs: bundle.repositories.mealLogs,
      dailyHabits: bundle.repositories.dailyHabits,
      weightEntries: bundle.repositories.weightEntries,
      customFoods: bundle.repositories.customFoods,
      savedMeals: bundle.repositories.savedMeals,
      preferences: bundle.repositories.preferences,
      userDataBackup: bundle.repositories.userDataBackup,
    });
    nutritionService = new ProfileNutritionService(bundle.repositories.profilePlans);
    trackerService = new CalorieTrackerService(
      bundle.repositories.mealLogs,
      bundle.repositories.foodCatalog,
      bundle.repositories.customFoods,
      bundle.repositories.tbcaCatalog,
    );
    habitService = new DailyHabitService(
      bundle.repositories.dailyHabits,
      bundle.repositories.profilePlans,
      bundle.repositories.preferences,
    );
    weightService = new WeightTrackingService(
      bundle.repositories.weightEntries,
      bundle.repositories.profilePlans,
      bundle.repositories.preferences,
    );
    customFoodService = new CustomFoodService(bundle.repositories.customFoods);
    savedMealService = new SavedMealService(
      bundle.repositories.savedMeals,
      bundle.repositories.foodCatalog,
      bundle.repositories.customFoods,
      bundle.repositories.mealLogs,
      bundle.repositories.tbcaCatalog,
    );
    streakService = new StreakService(
      bundle.repositories.mealLogs,
      bundle.repositories.dailyHabits,
    );
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  async function seedFullUserData(userId: string) {
    const calc = await nutritionService.calculateAndSaveProfile(userId, {
      sex: 'male',
      ageYears: 27,
      weightKg: 80,
      heightCm: 180,
      activityLevel: 'moderate',
      goal: 'cutting',
    });
    await nutritionService.activateScenario(userId, calc.metrics, calc.scenarios[0]);

    const customWhey = await customFoodService.create(userId, {
      name: 'Whey Concentrado Meu',
      brandOrNotes: 'Rótulo real',
      category: 'Industrializados e suplementos',
      mode: 'perServing',
      servingLabel: '1 scoop',
      servingGrams: 30,
      kcal: 120,
      proteinG: 21,
      carbsG: 4.5,
      fatG: 2,
    });

    await trackerService.addFoodToMeal(userId, '2026-12-12', 'meal-lunch', 'taco-1', 150, 'taco');
    await trackerService.addFoodToMeal(
      userId,
      '2026-12-13',
      'meal-snack',
      customWhey.id,
      30,
      'custom',
    );
    await trackerService.addFoodToMeal(
      userId,
      '2026-12-14',
      'meal-breakfast',
      'supp-wpc',
      30,
      'supplement',
    );

    await habitService.setWaterSuggestion(userId, 2800);
    await habitService.setWaterMl(userId, '2026-12-14', 1750);
    await habitService.setSleepHours(userId, '2026-12-14', 7.5);
    await habitService.setSteps(userId, '2026-12-14', 6500);

    await weightService.saveGoals(userId, { initialWeightKg: 82, targetWeightKg: 76 });
    await weightService.recordWeight(userId, { date: '2026-12-13', weightKg: 80.4, notes: null });
    await weightService.recordWeight(userId, { date: '2026-12-14', weightKg: 80.1, notes: 'Jejum' });

    await savedMealService.create(userId, {
      name: 'Shake pós-treino',
      notes: 'Padrão',
      items: [
        { foodId: customWhey.id, foodSource: 'custom', grams: 30 },
        { foodId: 'supp-wpc', foodSource: 'supplement', grams: 30 },
      ],
    });

    const prefs = await bundle.repositories.preferences.getPreferences();
    await bundle.repositories.preferences.savePreferences({
      ...prefs,
      favoriteFoodsByUser: {
        ...(prefs.favoriteFoodsByUser ?? {}),
        [userId]: [
          { foodId: customWhey.id, foodSource: 'custom', addedAt: '2026-12-14T08:00:00.000Z' },
          { foodId: 'taco-53', foodSource: 'taco', addedAt: '2026-12-14T08:05:00.000Z' },
        ],
      },
    });

    return { customWhey };
  }

  it('exporta backup completo sem credenciais e restaura integralmente dados, preferências e Streak da 1.10.0', async () => {
    const user = await authService.register({
      name: 'Fernando Silva',
      email: 'fernando@backup.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });

    await seedFullUserData(user.id);
    const exported = await backupService.exportUserBackup(user.id);
    const serialized = backupService.serializeBackup(exported);

    // Garante ausência absoluta de credenciais/senhas/sessões no JSON
    expect(serialized).not.toContain('Password123');
    expect(serialized).not.toContain('pbkdf2');
    expect(serialized).not.toContain('rememberSessionDefault');
    expect(exported.app).toBe('nutryon');
    expect(exported.schemaVersion).toBe(1);
    expect(exported.userId).toBe(user.id);
    expect(exported.data.mealLogs).toHaveLength(3);
    expect(exported.data.preferences.favoriteFoods).toHaveLength(2);

    // Limpa todos os dados de domínio do usuário antes de restaurar
    await bundle.repositories.userDataBackup.replaceAllForUserAtomically(user.id, {
      profile: null,
      plans: [],
      mealLogs: [],
      dailyHabits: [],
      weightEntries: [],
      customFoods: [],
      savedMeals: [],
    });
    expect((await streakService.getSummary(user.id, '2026-12-14')).currentStreak).toBe(0);

    // Valida e restaura
    const validated = backupService.validateRawBackup(serialized);
    const result = await backupService.importUserBackup(user.id, validated, '2026-12-14');

    expect(result.isCrossAccount).toBe(false);
    expect(result.streak.currentStreak).toBe(3);
    expect(result.streak.bestStreak).toBe(3);
    expect((await nutritionService.getProfile(user.id))?.weightKg).toBe(80);
    expect(await nutritionService.getActivePlan(user.id)).not.toBeNull();
    expect(await customFoodService.listByUser(user.id)).toHaveLength(1);
    expect(await savedMealService.listByUser(user.id)).toHaveLength(1);
    expect(await weightService.listEntries(user.id)).toHaveLength(2);
    expect((await habitService.getWaterSuggestion(user.id)).ml).toBe(2800);

    const restoredPrefs = await bundle.repositories.preferences.getPreferences();
    expect(restoredPrefs.favoriteFoodsByUser?.[user.id]).toHaveLength(2);
  });

  it('importação entre contas remapeia IDs, propaga referências dependentes e preserva 100% dos dados da conta de origem', async () => {
    const userA = await authService.register({
      name: 'Conta A',
      email: 'a@cross.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });
    const userB = await authService.register({
      name: 'Conta B',
      email: 'b@cross.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });

    const { customWhey: customFoodA } = await seedFullUserData(userA.id);
    // Conta B possui dados prévios próprios que devem ser substituídos somente para B
    await trackerService.addFoodToMeal(userB.id, '2026-12-01', 'meal-dinner', 'taco-1', 200, 'taco');

    const backupFromA = await backupService.exportUserBackup(userA.id);
    const importResult = await backupService.importUserBackup(userB.id, backupFromA, '2026-12-14');

    expect(importResult.isCrossAccount).toBe(true);
    expect(importResult.streak.currentStreak).toBe(3);

    const remappedCustomId = importResult.remappedCustomFoodIds.get(customFoodA.id);
    expect(remappedCustomId).toBeDefined();
    expect(remappedCustomId).not.toBe(customFoodA.id);

    // 1. Dados da Conta A permanecem 100% intactos no IndexedDB e nas preferências
    const [foodsA, mealsA, plansA, savedA, prefsAfter] = await Promise.all([
      customFoodService.listByUser(userA.id),
      bundle.repositories.mealLogs.listByUser(userA.id),
      bundle.repositories.profilePlans.listPlansByUserId(userA.id),
      savedMealService.listByUser(userA.id),
      bundle.repositories.preferences.getPreferences(),
    ]);
    expect(foodsA).toHaveLength(1);
    expect(foodsA[0].id).toBe(customFoodA.id);
    expect(mealsA).toHaveLength(3);
    expect(plansA).toHaveLength(1);
    expect(savedA).toHaveLength(1);
    expect(prefsAfter.favoriteFoodsByUser?.[userA.id]?.[0].foodId).toBe(customFoodA.id);

    // 2. Conta B recebeu cópias isoladas com referências devidamente atualizadas para remappedCustomId
    const [foodsB, mealsB, plansB, savedB] = await Promise.all([
      customFoodService.listByUser(userB.id),
      bundle.repositories.mealLogs.listByUser(userB.id),
      bundle.repositories.profilePlans.listPlansByUserId(userB.id),
      savedMealService.listByUser(userB.id),
    ]);
    expect(foodsB).toHaveLength(1);
    expect(foodsB[0].id).toBe(remappedCustomId);
    expect(foodsB[0].userId).toBe(userB.id);
    expect(plansB[0].id).not.toBe(plansA[0].id);
    expect(savedB[0].id).not.toBe(savedA[0].id);
    expect(savedB[0].items[0].foodId).toBe(remappedCustomId);

    const snackLogB = mealsB.find((m) => m.date === '2026-12-13')!;
    const snackItemB = snackLogB.meals.find((m) => m.id === 'meal-snack')!.items[0];
    expect(snackItemB.foodId).toBe(remappedCustomId);

    // Favorito personalizado de B também foi remapeado
    expect(prefsAfter.favoriteFoodsByUser?.[userB.id]?.[0].foodId).toBe(remappedCustomId);

    // Registro antigo de B (2026-12-01) foi substituído
    expect(mealsB.some((m) => m.date === '2026-12-01')).toBe(false);

    // Editar gramas do item personalizado remapeado em B recalcula diretamente do catálogo de B
    const afterEditB = await trackerService.updateFoodItemGrams(
      userB.id,
      '2026-12-13',
      'meal-snack',
      snackItemB.id,
      60,
    );
    expect(afterEditB.meals.find((m) => m.id === 'meal-snack')!.items[0].kcal).toBe(240);
  });

  it('aborta atomicamente todas as 7 stores em caso de falha no meio da transação, preservando 100% do estado anterior', async () => {
    const userA = await authService.register({
      name: 'Usuario Atomico',
      email: 'atomic@backup.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });
    const userB = await authService.register({
      name: 'Outro Usuario',
      email: 'other@backup.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });

    await seedFullUserData(userA.id);
    const otherSavedMeal = await savedMealService.create(userB.id, {
      name: 'Refeição da Conta B',
      items: [{ foodId: 'taco-1', foodSource: 'taco', grams: 100 }],
    });

    // Tenta executar substituição atômica onde as primeiras stores (profiles, plans, mealLogs,
    // dailyHabits, weightEntries, customFoods) já foram limpas e gravadas, mas a última store
    // (savedMeals) falha por colisão com registro pertencente a userB -> transação inteira deve sofrer rollback!
    await expect(
      bundle.repositories.userDataBackup.replaceAllForUserAtomically(userA.id, {
        profile: null,
        plans: [],
        mealLogs: [],
        dailyHabits: [],
        weightEntries: [],
        customFoods: [],
        savedMeals: [
          {
            ...otherSavedMeal,
            userId: userA.id, // mesmo ID global de userB -> dispara guarda de colisão na 7ª store!
          },
        ],
      }),
    ).rejects.toThrow(/Conflito de identificador/i);

    // Verifica que TODAS as 7 stores de userA continuam 100% intactas (rollback atômico real!)
    expect((await nutritionService.getProfile(userA.id))?.weightKg).toBe(80);
    expect(await bundle.repositories.profilePlans.listPlansByUserId(userA.id)).toHaveLength(1);
    expect(await bundle.repositories.mealLogs.listByUser(userA.id)).toHaveLength(3);
    expect(await bundle.repositories.dailyHabits.listByUser(userA.id)).toHaveLength(1);
    expect(await weightService.listEntries(userA.id)).toHaveLength(2);
    expect(await customFoodService.listByUser(userA.id)).toHaveLength(1);
    expect(await savedMealService.listByUser(userA.id)).toHaveLength(1);
    expect((await streakService.getSummary(userA.id, '2026-12-14')).currentStreak).toBe(3);

    // Também verifica que BackupService não altera preferências quando a transação atômica falha
    const failingBackupService = new BackupService({
      profilePlans: bundle.repositories.profilePlans,
      mealLogs: bundle.repositories.mealLogs,
      dailyHabits: bundle.repositories.dailyHabits,
      weightEntries: bundle.repositories.weightEntries,
      customFoods: bundle.repositories.customFoods,
      savedMeals: bundle.repositories.savedMeals,
      preferences: bundle.repositories.preferences,
      userDataBackup: {
        replaceAllForUserAtomically: async () => {
          throw new Error('Falha simulada na transação IndexedDB');
        },
      },
    });

    const validBackup = await backupService.exportUserBackup(userA.id);
    validBackup.data.preferences.waterSuggestionMl = 1500;

    await expect(failingBackupService.importUserBackup(userA.id, validBackup)).rejects.toBeInstanceOf(
      BackupError,
    );
    // Preferência original (2800 ml) permanece intacta
    expect((await habitService.getWaterSuggestion(userA.id)).ml).toBe(2800);
  });

  it('preserva a preferência includeStepsInSummary na exportação e restauração do backup', async () => {
    const user = await authService.register({
      name: 'Usuario Passos',
      email: 'passos@backup.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });

    const prefs = await bundle.repositories.preferences.getPreferences();
    await bundle.repositories.preferences.savePreferences({
      ...prefs,
      uiPreferencesByUser: {
        ...(prefs.uiPreferencesByUser ?? {}),
        [user.id]: {
          interfaceMode: 'standard',
          includeStepsInSummary: false,
          simplifiedHouseholdMeasuresEnabled: false,
        },
      },
    });

    const exported = await backupService.exportUserBackup(user.id);
    expect(exported.data.preferences.uiPreferences?.includeStepsInSummary).toBe(false);
    expect(exported.data.preferences.uiPreferences?.simplifiedHouseholdMeasuresEnabled).toBe(false);

    // Altera para true e restaura do backup -> deve voltar para false
    const updatedPrefs = await bundle.repositories.preferences.getPreferences();
    await bundle.repositories.preferences.savePreferences({
      ...updatedPrefs,
      uiPreferencesByUser: {
        ...(updatedPrefs.uiPreferencesByUser ?? {}),
        [user.id]: { includeStepsInSummary: true, simplifiedHouseholdMeasuresEnabled: true },
      },
    });

    await backupService.importUserBackup(user.id, exported);
    const restoredPrefs = await bundle.repositories.preferences.getPreferences();
    expect(restoredPrefs.uiPreferencesByUser?.[user.id]?.includeStepsInSummary).toBe(false);
    expect(restoredPrefs.uiPreferencesByUser?.[user.id]?.simplifiedHouseholdMeasuresEnabled).toBe(false);
  });
});
