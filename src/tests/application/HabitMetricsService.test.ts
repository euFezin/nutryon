import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '@/application/AuthService';
import { BackupService } from '@/application/BackupService';
import { DailyHabitService } from '@/application/DailyHabitService';
import {
  HabitMetricsError,
  HabitMetricsService,
} from '@/application/HabitMetricsService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { WeightTrackingService } from '@/application/WeightTrackingService';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('HabitMetricsService (Etapa 1 — v1.12.0)', () => {
  let bundle: LocalPersistenceBundle;
  let authService: AuthService;
  let habitService: DailyHabitService;
  let weightService: WeightTrackingService;
  let profileService: ProfileNutritionService;
  let metricsService: HabitMetricsService;
  let backupService: BackupService;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon-habit-metrics-${crypto.randomUUID()}`);
    authService = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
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
    profileService = new ProfileNutritionService(bundle.repositories.profilePlans);
    metricsService = new HabitMetricsService({
      dailyHabits: bundle.repositories.dailyHabits,
      mealLogs: bundle.repositories.mealLogs,
      weightEntries: bundle.repositories.weightEntries,
      profilePlans: bundle.repositories.profilePlans,
      preferences: bundle.repositories.preferences,
    });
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
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('isola métricas por conta, resolve metas padrão/customizadas e preserva preferências não relacionadas', async () => {
    const userA = await authService.register({
      name: 'Ana Métricas',
      email: 'ana@metrics.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });
    const userB = await authService.register({
      name: 'Bruno Métricas',
      email: 'bruno@metrics.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });

    // Metas padrão antes de configurar perfil ou preferências
    const initialGoalsA = await metricsService.getReferenceGoals(userA.id);
    expect(initialGoalsA.water).toEqual({ ml: 2000, source: 'default' });
    expect(initialGoalsA.sleep).toEqual({ hours: 7, source: 'default' });
    expect(initialGoalsA.steps).toEqual({ steps: 8000, source: 'default' });

    // Conta A configura perfil (80 kg -> 2800 ml estimado) + metas personalizadas de sono/passos
    const calcA = await profileService.calculateAndSaveProfile(userA.id, {
      sex: 'male',
      ageYears: 30,
      weightKg: 80,
      heightCm: 180,
      activityLevel: 'moderate',
      goal: 'maintenance',
    });
    await profileService.activateScenario(userA.id, calcA.metrics, calcA.scenarios[0]);

    await habitService.setWaterSuggestion(userA.id, 3000);
    const updatedGoalsA = await metricsService.saveReferenceGoals(userA.id, {
      sleepTargetHours: 8,
      stepsTarget: 10000,
    });
    expect(updatedGoalsA.water).toEqual({ ml: 3000, source: 'custom' });
    expect(updatedGoalsA.sleep).toEqual({ hours: 8, source: 'custom' });
    expect(updatedGoalsA.steps).toEqual({ steps: 10000, source: 'custom' });

    // Garante que outras preferências (água e rememberSessionDefault) foram preservadas
    const prefs = await bundle.repositories.preferences.getPreferences();
    expect(prefs.waterSuggestionByUser?.[userA.id]).toBe(3000);
    expect(prefs.habitGoalsByUser?.[userB.id]).toBeUndefined();

    // Popula registros distintos para Conta A e Conta B
    await habitService.setWaterMl(userA.id, '2026-12-13', 3000);
    await habitService.setSleepHours(userA.id, '2026-12-13', 8);
    await habitService.setSteps(userA.id, '2026-12-13', 10500);
    await weightService.recordWeight(userA.id, { date: '2026-12-10', weightKg: 80.5 });
    await weightService.recordWeight(userA.id, { date: '2026-12-14', weightKg: 79.8 });

    await habitService.setWaterMl(userB.id, '2026-12-13', 1500);
    await habitService.setSleepHours(userB.id, '2026-12-13', 6);
    await habitService.setSteps(userB.id, '2026-12-13', 4000);

    const summaryA = await metricsService.getSummary(userA.id, '7d', '2026-12-14');
    const summaryB = await metricsService.getSummary(userB.id, '7d', '2026-12-14');

    expect(summaryA.hydration.averageMl).toBe(3000);
    expect(summaryA.hydration.goalHitRatePct).toBe(100);
    expect(summaryA.sleep.averageHours).toBe(8);
    expect(summaryA.sleep.goalHitRatePct).toBe(100);
    expect(summaryA.steps.averageSteps).toBe(10500);
    expect(summaryA.steps.goalHitRatePct).toBe(100);
    expect(summaryA.routineCorrelation.weightDeltaKg).toBe(-0.7);
    expect(summaryA.routineCorrelation.calorieTargetKcal).toBe(calcA.scenarios[0].targetCalories);

    // Conta B permanece completamente isolada da Conta A
    expect(summaryB.hydration.averageMl).toBe(1500);
    expect(summaryB.hydration.goalMl).toBe(2000);
    expect(summaryB.hydration.goalHitRatePct).toBe(0);
    expect(summaryB.sleep.averageHours).toBe(6);
    expect(summaryB.steps.averageSteps).toBe(4000);
    expect(summaryB.routineCorrelation.weighInsCount).toBe(0);

    // Validação de limites e data inválida
    await expect(
      metricsService.saveReferenceGoals(userA.id, { sleepTargetHours: 2, stepsTarget: 8000 }),
    ).rejects.toBeInstanceOf(HabitMetricsError);
    await expect(
      metricsService.saveReferenceGoals(userA.id, { sleepTargetHours: 7, stepsTarget: 200 }),
    ).rejects.toBeInstanceOf(HabitMetricsError);
    await expect(metricsService.getSummary(userA.id, '7d', '2026-13-40')).rejects.toBeInstanceOf(
      HabitMetricsError,
    );
  });

  it('preserva metas de sono e passos no BackupService (exportar/importar) e limpa em AuthService.deleteAccount()', async () => {
    const userA = await authService.register({
      name: 'Backup Metas A',
      email: 'backup-a@metrics.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });
    const userB = await authService.register({
      name: 'Backup Metas B',
      email: 'backup-b@metrics.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });

    await metricsService.saveReferenceGoals(userA.id, {
      sleepTargetHours: 7.5,
      stepsTarget: 12000,
    });
    await metricsService.saveReferenceGoals(userB.id, {
      sleepTargetHours: 8,
      stepsTarget: 9000,
    });

    // Exporta backup de A, limpa metas de A, restaura backup e confirma recuperação exata
    const exported = await backupService.exportUserBackup(userA.id);
    expect(exported.data.preferences.habitGoals).toEqual({
      sleepTargetHours: 7.5,
      stepsTarget: 12000,
    });

    await metricsService.saveReferenceGoals(userA.id, {
      sleepTargetHours: null,
      stepsTarget: null,
    });
    expect((await metricsService.getReferenceGoals(userA.id)).sleep.source).toBe('default');

    const rawJson = backupService.serializeBackup(exported);
    const validated = backupService.validateRawBackup(rawJson);
    await backupService.importUserBackup(userA.id, validated, '2026-12-14');

    const restoredGoalsA = await metricsService.getReferenceGoals(userA.id);
    expect(restoredGoalsA.sleep).toEqual({ hours: 7.5, source: 'custom' });
    expect(restoredGoalsA.steps).toEqual({ steps: 12000, source: 'custom' });

    // Compatibilidade retroativa: backup sem chave habitGoals restaura sem erro limpando metas customizadas
    const legacyPayload = structuredClone(validated);
    delete legacyPayload.data.preferences.habitGoals;
    const validatedLegacy = backupService.validateRawBackup(JSON.stringify(legacyPayload));
    await backupService.importUserBackup(userA.id, validatedLegacy, '2026-12-14');
    expect((await metricsService.getReferenceGoals(userA.id)).sleep.source).toBe('default');

    // Regrava meta em A e exclui Conta A -> limpa habitGoalsByUser[userA.id] preservando Conta B
    await metricsService.saveReferenceGoals(userA.id, {
      sleepTargetHours: 8,
      stepsTarget: 11000,
    });
    await authService.login({
      email: 'backup-a@metrics.app',
      password: 'Password123',
      persistAcrossRestarts: true,
    });
    await authService.deleteAccount({
      userId: userA.id,
      currentPassword: 'Password123',
    });

    const prefsAfterDelete = await bundle.repositories.preferences.getPreferences();
    expect(prefsAfterDelete.habitGoalsByUser?.[userA.id]).toBeUndefined();
    expect(prefsAfterDelete.habitGoalsByUser?.[userB.id]).toEqual({
      sleepTargetHours: 8,
      stepsTarget: 9000,
    });
  });
});
