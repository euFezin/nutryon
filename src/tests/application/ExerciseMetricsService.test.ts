import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ExerciseMetricsService } from '@/application/ExerciseMetricsService';
import { ExerciseService } from '@/application/ExerciseService';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('ExerciseMetricsService (Etapa 2 — v1.13.0)', () => {
  let bundle: LocalPersistenceBundle;
  let exerciseService: ExerciseService;
  let metricsService: ExerciseMetricsService;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_exercise_metrics_test_${crypto.randomUUID()}`);

    exerciseService = new ExerciseService({
      exerciseEntries: bundle.repositories.exerciseEntries,
      customExercises: bundle.repositories.customExercises,
      weightEntries: bundle.repositories.weightEntries,
      profilePlans: bundle.repositories.profilePlans,
    });
    metricsService = new ExerciseMetricsService(bundle.repositories.exerciseEntries);
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('agrega atividades do Compendium 2024 e personalizadas por janela (7d/30d/90d) mantendo isolamento por usuário', async () => {
    const userA = 'user-metrics-a';
    const userB = 'user-metrics-b';

    // Registros de userA em janelas distintas (referência: 2026-12-14)
    await exerciseService.logCompendiumExercise({
      userId: userA,
      date: '2026-12-14', // dentro de 7d
      compendiumCode: '02050', // 6.0 MET
      durationMinutes: 60,
      manualWeightKg: 80, // 480 kcal
    });

    const customA = await exerciseService.createCustomExercise({
      userId: userA,
      name: 'Treino Funcional Parque',
      category: 'cardio_dance',
      intensity: 'vigorous',
      defaultMet: 7.5,
      supportsDistance: false,
    });
    await exerciseService.logCustomExercise({
      userId: userA,
      date: '2026-12-12', // dentro de 7d
      customExerciseId: customA.id,
      durationMinutes: 40,
      manualWeightKg: 80, // 400 kcal
    });

    await exerciseService.logCompendiumExercise({
      userId: userA,
      date: '2026-11-25', // fora de 7d, dentro de 30d
      compendiumCode: '12050', // 9.3 MET
      durationMinutes: 30,
      distanceKm: 5.0,
      manualWeightKg: 80, // 372 kcal
    });

    await exerciseService.logCompendiumExercise({
      userId: userA,
      date: '2026-10-05', // fora de 30d, dentro de 90d
      compendiumCode: '17190', // 3.8 MET
      durationMinutes: 45,
      distanceKm: 3.5,
      manualWeightKg: 80, // 228 kcal
    });

    // Registro de outra conta (userB) nunca pode vazar nas métricas de userA
    await exerciseService.logCompendiumExercise({
      userId: userB,
      date: '2026-12-14',
      compendiumCode: '15430',
      durationMinutes: 90,
      manualWeightKg: 90,
    });

    const summary7d = await metricsService.getSummary(userA, '7d', '2026-12-14');
    expect(summary7d.sessionsCount).toBe(2);
    expect(summary7d.activeDays).toBe(2);
    expect(summary7d.totalDurationMinutes).toBe(100);
    expect(summary7d.totalEstimatedKcal).toBe(880);
    expect(summary7d.categoryDistribution.map((c) => c.category)).toEqual([
      'strength',
      'cardio_dance',
    ]);

    const summary30d = await metricsService.getSummary(userA, '30d', '2026-12-14');
    expect(summary30d.sessionsCount).toBe(3);
    expect(summary30d.totalDurationMinutes).toBe(130);
    expect(summary30d.totalDistanceKm).toBe(5);
    expect(summary30d.totalEstimatedKcal).toBe(880 + 372);

    const summary90d = await metricsService.getSummary(userA, '90d', '2026-12-14');
    expect(summary90d.sessionsCount).toBe(4);
    expect(summary90d.totalDurationMinutes).toBe(175);
    expect(summary90d.totalDistanceKm).toBe(8.5);
    expect(summary90d.totalEstimatedKcal).toBe(880 + 372 + 228);

    // Métricas de userB mostram apenas os registros dele
    const summaryB = await metricsService.getSummary(userB, '7d', '2026-12-14');
    expect(summaryB.sessionsCount).toBe(1);
    expect(summaryB.totalDurationMinutes).toBe(90);
  });
});
