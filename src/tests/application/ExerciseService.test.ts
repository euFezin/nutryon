import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '@/application/AuthService';
import { BackupService } from '@/application/BackupService';
import { ExerciseService, ExerciseValidationError } from '@/application/ExerciseService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { StreakService } from '@/application/StreakService';
import { WeightTrackingService } from '@/application/WeightTrackingService';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('ExerciseService, isolamento, BackupService e AuthService (Etapa 1 — v1.13.0)', () => {
  let bundle: LocalPersistenceBundle;
  let authService: AuthService;
  let exerciseService: ExerciseService;
  let weightService: WeightTrackingService;
  let profileService: ProfileNutritionService;
  let backupService: BackupService;
  let streakService: StreakService;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_exercise_test_${crypto.randomUUID()}`);

    authService = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    exerciseService = new ExerciseService({
      exerciseEntries: bundle.repositories.exerciseEntries,
      customExercises: bundle.repositories.customExercises,
      weightEntries: bundle.repositories.weightEntries,
      profilePlans: bundle.repositories.profilePlans,
    });
    weightService = new WeightTrackingService(
      bundle.repositories.weightEntries,
      bundle.repositories.profilePlans,
      bundle.repositories.preferences,
    );
    profileService = new ProfileNutritionService(bundle.repositories.profilePlans);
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
    streakService = new StreakService(
      bundle.repositories.mealLogs,
      bundle.repositories.dailyHabits,
    );
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('registra múltiplos exercícios no mesmo dia, aplica cascata de peso e nunca inventa peso sem cadastro', async () => {
    const userId = 'user-ex-1';

    // 1. Sem peso cadastrado: permite registrar normalmente com estimatedKcal: null
    const noWeightEntry = await exerciseService.logCompendiumExercise({
      userId,
      date: '2026-12-10',
      compendiumCode: '17190', // Caminhada moderada 3.8 MET
      durationMinutes: 40,
      distanceKm: 3.4,
      notes: 'Parque',
    });
    expect(noWeightEntry.weightKgUsed).toBeNull();
    expect(noWeightEntry.weightSource).toBe('missing');
    expect(noWeightEntry.estimatedKcal).toBeNull();
    expect(noWeightEntry.distanceKm).toBe(3.4);

    // 2. Com perfil físico cadastrado (80 kg): usa peso do perfil
    await profileService.calculateAndSaveProfile(userId, {
      sex: 'male',
      ageYears: 30,
      weightKg: 80,
      heightCm: 178,
      activityLevel: 'moderate',
      goal: 'maintenance',
    });

    const profileWeightEntry = await exerciseService.logCompendiumExercise({
      userId,
      date: '2026-12-10',
      compendiumCode: '02050', // Musculação vigorosa 6.0 MET
      durationMinutes: 60,
    });
    expect(profileWeightEntry.weightKgUsed).toBe(80);
    expect(profileWeightEntry.weightSource).toBe('profile');
    expect(profileWeightEntry.estimatedKcal).toBe(480);

    // 3. Com pesagem registrada em 2026-12-10 (75 kg): prioriza WeightRepository sobre perfil
    await weightService.recordWeight(userId, {
      date: '2026-12-10',
      weightKg: 75,
      notes: null,
    });

    const logWeightEntry = await exerciseService.logCompendiumExercise({
      userId,
      date: '2026-12-10',
      compendiumCode: '12030', // Corrida 8.5 MET
      durationMinutes: 30,
      distanceKm: 4.0,
    });
    expect(logWeightEntry.weightKgUsed).toBe(75);
    expect(logWeightEntry.weightSource).toBe('weight_log');
    // 8.5 * 75 * 0.5 = 318.75 -> 319
    expect(logWeightEntry.estimatedKcal).toBe(319);

    const summary = await exerciseService.listByDate(userId, '2026-12-10');
    expect(summary.sessionsCount).toBe(3);
    expect(summary.totalDurationMinutes).toBe(130);
    expect(summary.totalDistanceKm).toBe(7.4);
    expect(summary.totalEstimatedKcal).toBe(480 + 319);
    expect(summary.sessionsWithEstimate).toBe(2);
    expect(summary.sessionsWithoutEstimate).toBe(1);
  });

  it('preserva meta alimentar e critérios do StreakService (v1.10.0) sem interferência', async () => {
    const userId = 'user-rules';
    const { metrics, scenarios } = await profileService.calculateAndSaveProfile(userId, {
      sex: 'female',
      ageYears: 27,
      weightKg: 64,
      heightCm: 165,
      activityLevel: 'light',
      goal: 'cutting',
    });
    const activePlanBefore = await profileService.activateScenario(userId, metrics, scenarios[0]);

    await exerciseService.logCompendiumExercise({
      userId,
      date: '2026-12-14',
      compendiumCode: '15430', // Artes marciais 10.3 MET
      durationMinutes: 60,
    });

    const activePlanAfter = await profileService.getActivePlan(userId);
    expect(activePlanAfter?.targetCalories).toBe(activePlanBefore.targetCalories);
    expect(activePlanAfter?.tdeeKcal).toBe(activePlanBefore.tdeeKcal);

    // Exercício sozinho não altera o streak na v1.13.0
    const streak = await streakService.getSummary(userId, '2026-12-14');
    expect(streak.currentStreak).toBe(0);
    expect(streak.isTodayCompleted).toBe(false);
  });

  it('gerencia atividades personalizadas com snapshot imutável e isolamento estrito entre contas', async () => {
    const userA = 'user-a';
    const userB = 'user-b';

    const customA = await exerciseService.createCustomExercise({
      userId: userA,
      name: 'Futevôlei na praia',
      category: 'sports',
      intensity: 'vigorous',
      useIntensityReferenceMet: true, // 7.5 MET referencial
      supportsDistance: false,
    });
    expect(customA.defaultMet).toBe(7.5);

    const entryA = await exerciseService.logCustomExercise({
      userId: userA,
      date: '2026-12-11',
      customExerciseId: customA.id,
      durationMinutes: 60,
      manualWeightKg: 80,
    });
    expect(entryA.estimatedKcal).toBe(600);
    expect(entryA.weightSource).toBe('manual');

    // userB não consegue acessar, registrar ou excluir exercício personalizado de userA
    expect(await exerciseService.listCustomExercises(userB)).toEqual([]);
    await expect(
      exerciseService.logCustomExercise({
        userId: userB,
        date: '2026-12-11',
        customExerciseId: customA.id,
        durationMinutes: 30,
      }),
    ).rejects.toThrow(ExerciseValidationError);
    await expect(exerciseService.deleteExerciseEntry(userB, entryA.id)).rejects.toThrow(
      ExerciseValidationError,
    );

    // Excluir o exercício personalizado preserva o snapshot histórico já registrado
    await exerciseService.deleteCustomExercise(userA, customA.id);
    const daySummary = await exerciseService.listByDate(userA, '2026-12-11');
    expect(daySummary.entries).toHaveLength(1);
    expect(daySummary.entries[0].name).toBe('Futevôlei na praia');
    expect(daySummary.entries[0].estimatedKcal).toBe(600);
  });

  it('integra exercícios no BackupService com remapeamento entre contas e limpa tudo em AuthService.deleteAccount()', async () => {
    const accountA = await authService.register({
      name: 'Conta A',
      email: 'conta-a@nutryon.test',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      acceptTerms: true,
      persistAcrossRestarts: false,
    });
    const accountB = await authService.register({
      name: 'Conta B',
      email: 'conta-b@nutryon.test',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      acceptTerms: true,
      persistAcrossRestarts: false,
    });

    const customA = await exerciseService.createCustomExercise({
      userId: accountA.id,
      name: 'Treino Funcional Areia',
      category: 'cardio_dance',
      intensity: 'vigorous',
      defaultMet: 8.0,
      supportsDistance: false,
    });
    const entryCustomA = await exerciseService.logCustomExercise({
      userId: accountA.id,
      date: '2026-12-12',
      customExerciseId: customA.id,
      durationMinutes: 45,
      manualWeightKg: 80,
    });
    await exerciseService.logCompendiumExercise({
      userId: accountA.id,
      date: '2026-12-12',
      compendiumCode: '02054',
      durationMinutes: 60,
      manualWeightKg: 80,
    });

    // Exporta backup de A e importa em B (cross-account)
    const exported = await backupService.exportUserBackup(accountA.id);
    expect(exported.data.customExercises).toHaveLength(1);
    expect(exported.data.exerciseEntries).toHaveLength(2);

    const preview = backupService.buildPreview(exported, accountB.id);
    expect(preview.exerciseEntriesCount).toBe(2);
    expect(preview.customExercisesCount).toBe(1);

    const importResult = await backupService.importUserBackup(accountB.id, exported, '2026-12-12');
    expect(importResult.isCrossAccount).toBe(true);
    expect(importResult.remappedCustomExerciseIds.has(customA.id)).toBe(true);

    const remappedCustomId = importResult.remappedCustomExerciseIds.get(customA.id);
    expect(remappedCustomId).toBeDefined();
    expect(remappedCustomId).not.toBe(customA.id);

    const customB = await exerciseService.listCustomExercises(accountB.id);
    expect(customB).toHaveLength(1);
    expect(customB[0].id).toBe(remappedCustomId);

    const entriesB = await exerciseService.listAllByUser(accountB.id);
    expect(entriesB).toHaveLength(2);
    const restoredCustomEntry = entriesB.find((e) => e.source === 'custom');
    expect(restoredCustomEntry?.id).not.toBe(entryCustomA.id);
    expect(restoredCustomEntry?.customExerciseId).toBe(remappedCustomId);

    // Dados originais da conta A permanecem íntegros
    expect(await exerciseService.listAllByUser(accountA.id)).toHaveLength(2);

    // Excluir conta A apaga em cascata exercícios e personalizados de A sem afetar B
    await authService.deleteAccount({
      userId: accountA.id,
      currentPassword: 'Password123!',
    });
    expect(await exerciseService.listAllByUser(accountA.id)).toEqual([]);
    expect(await exerciseService.listCustomExercises(accountA.id)).toEqual([]);
    expect(await exerciseService.listAllByUser(accountB.id)).toHaveLength(2);
    expect(await exerciseService.listCustomExercises(accountB.id)).toHaveLength(1);
  });

  it('mantém retrocompatibilidade ao restaurar backup legado sem exerciseEntries/customExercises', async () => {
    const legacyBackup = {
      app: 'nutryon' as const,
      schemaVersion: 1 as const,
      exportedAt: '2026-12-01T12:00:00.000Z',
      userId: 'legacy-user',
      data: {
        profile: null,
        plans: [],
        mealLogs: [],
        dailyHabits: [],
        weightEntries: [],
        customFoods: [],
        savedMeals: [],
        preferences: {
          waterSuggestionMl: null,
          weightGoals: null,
          favoriteFoods: [],
        },
      },
    };

    const validated = backupService.validateRawBackup(JSON.stringify(legacyBackup));
    expect(validated.data.exerciseEntries).toEqual([]);
    expect(validated.data.customExercises).toEqual([]);

    const result = await backupService.importUserBackup('legacy-user', validated, '2026-12-14');
    expect(result.preview.exerciseEntriesCount).toBe(0);
    expect(result.preview.customExercisesCount).toBe(0);
  });

  it('duplica registro preservando snapshot mesmo após excluir atividade personalizada e valida posse', async () => {
    const userId = 'user-dup-1';
    const otherUserId = 'user-dup-2';

    await profileService.calculateAndSaveProfile(userId, {
      sex: 'male',
      ageYears: 29,
      weightKg: 80,
      heightCm: 180,
      activityLevel: 'moderate',
      goal: 'maintenance',
    });

    const custom = await exerciseService.createCustomExercise({
      userId,
      name: 'Treino Funcional',
      category: 'cardio_dance',
      intensity: 'vigorous',
      defaultMet: 7.5,
      supportsDistance: false,
    });

    const original = await exerciseService.logCustomExercise({
      userId,
      date: '2026-12-10',
      customExerciseId: custom.id,
      durationMinutes: 40,
      notes: 'Circuito completo',
    });

    // Exclui atividade personalizada antes de duplicar para confirmar independência do snapshot
    await exerciseService.deleteCustomExercise(userId, custom.id);

    const duplicated = await exerciseService.duplicateExerciseEntry(userId, original.id);
    expect(duplicated.id).not.toBe(original.id);
    expect(duplicated.date).toBe('2026-12-10');
    expect(duplicated.name).toBe('Treino Funcional');
    expect(duplicated.durationMinutes).toBe(40);
    expect(duplicated.estimatedKcal).toBe(original.estimatedKcal);
    expect(duplicated.notes).toBe('Circuito completo');

    const dayEntries = await exerciseService.listByDate(userId, '2026-12-10');
    expect(dayEntries.entries).toHaveLength(2);

    await expect(
      exerciseService.duplicateExerciseEntry(otherUserId, original.id),
    ).rejects.toThrow(ExerciseValidationError);
  });
});
