import { describe, expect, it } from 'vitest';
import {
  buildHabitMetricsSummary,
  formatSleepDuration,
} from '@/domain/habits/habitMetricsCalculator';
import type {
  DailyHabitRecord,
  DailyMealLog,
  ResolvedHabitGoals,
  WeightEntry,
} from '@/domain/types';

const DEFAULT_GOALS: ResolvedHabitGoals = {
  water: { ml: 2000, source: 'default' },
  sleep: { hours: 7, source: 'default' },
  steps: { steps: 8000, source: 'default' },
};

function makeHabit(
  date: string,
  partial: Partial<Pick<DailyHabitRecord, 'waterMl' | 'sleepHours' | 'steps'>> = {},
): DailyHabitRecord {
  return {
    id: `user-1:${date}`,
    userId: 'user-1',
    date,
    waterMl: partial.waterMl ?? 0,
    sleepHours: partial.sleepHours ?? null,
    steps: partial.steps ?? 0,
    updatedAt: `${date}T18:00:00.000Z`,
  };
}

function makeMealLog(date: string, kcal: number): DailyMealLog {
  return {
    id: `user-1:${date}`,
    userId: 'user-1',
    date,
    meals: [
      {
        id: 'meal-lunch',
        name: 'Almoço',
        slot: 'lunch',
        items:
          kcal > 0
            ? [
                {
                  id: `item-${date}`,
                  foodId: 'taco-1',
                  foodSource: 'taco',
                  foodName: 'Alimento teste',
                  grams: 100,
                  kcal,
                  proteinG: 20,
                  carbsG: 40,
                  fatG: 10,
                  addedAt: `${date}T12:00:00.000Z`,
                },
              ]
            : [],
      },
    ],
    updatedAt: `${date}T12:00:00.000Z`,
  };
}

function makeWeight(date: string, weightKg: number): WeightEntry {
  return {
    id: `user-1:${date}`,
    userId: 'user-1',
    date,
    weightKg,
    notes: null,
    createdAt: `${date}T08:00:00.000Z`,
    updatedAt: `${date}T08:00:00.000Z`,
  };
}

describe('habitMetricsCalculator (Etapa 1 — v1.12.0)', () => {
  it('trata período completamente vazio sem NaN ou divisão por zero', () => {
    const summary = buildHabitMetricsSummary({
      habitRecords: [],
      mealLogs: [],
      weightEntries: [],
      goals: DEFAULT_GOALS,
      calorieTargetKcal: null,
      period: '7d',
      endDate: '2026-12-14',
    });

    expect(summary.startDate).toBe('2026-12-08');
    expect(summary.endDate).toBe('2026-12-14');
    expect(summary.totalDays).toBe(7);
    expect(summary.hasAnyHabitData).toBe(false);

    expect(summary.hydration.averageMl).toBeNull();
    expect(summary.hydration.totalMl).toBe(0);
    expect(summary.hydration.loggedDays).toBe(0);
    expect(summary.hydration.goalHitRatePct).toBeNull();
    expect(summary.hydration.consistencyRatePct).toBe(0);

    expect(summary.sleep.averageHours).toBeNull();
    expect(summary.sleep.goalHitRatePct).toBeNull();
    expect(summary.steps.averageSteps).toBeNull();
    expect(summary.steps.goalHitRatePct).toBeNull();

    expect(summary.routineCorrelation.averageDailyKcal).toBeNull();
    expect(summary.routineCorrelation.weightDeltaKg).toBeNull();
    expect(summary.routineCorrelation.overallGoalHitRatePct).toBeNull();
    expect(summary.weeklyBuckets).toHaveLength(1);
    expect(formatSleepDuration(null)).toBe('—');
    expect(formatSleepDuration(7)).toBe('7h');
    expect(formatSleepDuration(7.5)).toBe('7h 30min');
  });

  it('lida corretamente com viradas de ano, ano bissexto, registros futuros e dias vazios/zerados sem distorcer médias', () => {
    // Janela de 7 dias terminando em 2026-01-03 -> 2025-12-28 a 2026-01-03
    const habits: DailyHabitRecord[] = [
      makeHabit('2025-12-27', { waterMl: 5000, sleepHours: 10, steps: 20000 }), // fora da janela (anterior)
      makeHabit('2025-12-30', { waterMl: 2400, sleepHours: 7.5, steps: 9000 }), // dentro (ano anterior)
      makeHabit('2026-01-01', { waterMl: 1600, sleepHours: 0, steps: 0 }), // sono 0 e passos 0 NÃO contam como registrados
      makeHabit('2026-01-02', { waterMl: 0, sleepHours: 6.5, steps: 7000 }), // água 0 NÃO distorce média de água
      makeHabit('2026-01-04', { waterMl: 9000, sleepHours: 9, steps: 30000 }), // futuro -> ignorado
    ];

    const meals: DailyMealLog[] = [
      makeMealLog('2025-12-31', 2100),
      makeMealLog('2026-01-01', 0), // refeição vazia -> ignorada
      makeMealLog('2026-01-02', 1900),
      makeMealLog('2026-01-05', 4000), // futuro -> ignorado
    ];

    const weights: WeightEntry[] = [
      makeWeight('2025-12-28', 81.2),
      makeWeight('2026-01-03', 80.5),
      makeWeight('2026-01-04', 79.0), // futuro -> ignorado
    ];

    const summary = buildHabitMetricsSummary({
      habitRecords: habits,
      mealLogs: meals,
      weightEntries: weights,
      goals: DEFAULT_GOALS,
      calorieTargetKcal: 2000,
      period: '7d',
      endDate: '2026-01-03',
    });

    expect(summary.startDate).toBe('2025-12-28');
    expect(summary.endDate).toBe('2026-01-03');
    expect(summary.hasAnyHabitData).toBe(true);

    // Água: apenas 2 dias válidos (2400 e 1600) -> média 2000, total 4000, meta atingida em 1/2 (50%)
    expect(summary.hydration.loggedDays).toBe(2);
    expect(summary.hydration.averageMl).toBe(2000);
    expect(summary.hydration.totalMl).toBe(4000);
    expect(summary.hydration.daysMeetingGoal).toBe(1);
    expect(summary.hydration.goalHitRatePct).toBe(50);

    // Sono: apenas 2 dias válidos (7.5 e 6.5; 0 ignorado) -> média 7h, meta >= 7h atingida em 1/2 (50%)
    expect(summary.sleep.loggedDays).toBe(2);
    expect(summary.sleep.averageHours).toBe(7);
    expect(summary.sleep.daysMeetingGoal).toBe(1);
    expect(summary.sleep.goalHitRatePct).toBe(50);

    // Passos: apenas 2 dias válidos (9000 e 7000; 0 ignorado) -> média 8000, total 16000, meta >= 8000 em 1/2 (50%)
    expect(summary.steps.loggedDays).toBe(2);
    expect(summary.steps.averageSteps).toBe(8000);
    expect(summary.steps.totalSteps).toBe(16000);
    expect(summary.steps.daysMeetingGoal).toBe(1);
    expect(summary.steps.goalHitRatePct).toBe(50);

    // Cruzamento de rotina: calorias (2100 + 1900)/2 = 2000 (delta 0); peso 80.5 - 81.2 = -0.7 kg
    expect(summary.routineCorrelation.loggedMealDays).toBe(2);
    expect(summary.routineCorrelation.averageDailyKcal).toBe(2000);
    expect(summary.routineCorrelation.calorieDeltaVsTarget).toBe(0);
    expect(summary.routineCorrelation.weighInsCount).toBe(2);
    expect(summary.routineCorrelation.weightStartKg).toBe(81.2);
    expect(summary.routineCorrelation.weightEndKg).toBe(80.5);
    expect(summary.routineCorrelation.weightDeltaKg).toBe(-0.7);
    expect(summary.routineCorrelation.habitActiveDays).toBe(3);
    expect(summary.routineCorrelation.overallGoalHitRatePct).toBe(50);

    // Verifica janela atravessando 29/02 em ano bissexto (2024)
    const leap = buildHabitMetricsSummary({
      habitRecords: [makeHabit('2024-02-29', { waterMl: 2500 })],
      mealLogs: [],
      weightEntries: [makeWeight('2024-02-29', 70)],
      goals: DEFAULT_GOALS,
      calorieTargetKcal: null,
      period: '7d',
      endDate: '2024-03-01',
    });
    expect(leap.startDate).toBe('2024-02-24');
    expect(leap.hydration.loggedDays).toBe(1);
    // Apenas 1 pesagem -> weightDeltaKg permanece null
    expect(leap.routineCorrelation.weighInsCount).toBe(1);
    expect(leap.routineCorrelation.weightDeltaKg).toBeNull();
  });

  it('calcula janelas de 30 e 90 dias com blocos semanais ordenados', () => {
    const habits: DailyHabitRecord[] = [
      makeHabit('2026-10-01', { waterMl: 3000, sleepHours: 8, steps: 10000 }), // dentro de 90d, fora de 30d
      makeHabit('2026-11-25', { waterMl: 2000, sleepHours: 7, steps: 8000 }), // dentro de 30d e 90d
      makeHabit('2026-12-14', { waterMl: 2500, sleepHours: 7.5, steps: 12000 }), // dentro de 7d, 30d e 90d
    ];

    const summary30 = buildHabitMetricsSummary({
      habitRecords: habits,
      mealLogs: [],
      weightEntries: [],
      goals: DEFAULT_GOALS,
      calorieTargetKcal: null,
      period: '30d',
      endDate: '2026-12-14',
    });
    expect(summary30.startDate).toBe('2026-11-15');
    expect(summary30.totalDays).toBe(30);
    expect(summary30.hydration.loggedDays).toBe(2);
    expect(summary30.hydration.totalMl).toBe(4500);
    expect(summary30.weeklyBuckets).toHaveLength(5); // 4x7 + 2 = 30 dias
    expect(summary30.weeklyBuckets[0].startDate).toBe('2026-11-15');
    expect(summary30.weeklyBuckets[4].endDate).toBe('2026-12-14');

    const summary90 = buildHabitMetricsSummary({
      habitRecords: habits,
      mealLogs: [],
      weightEntries: [],
      goals: DEFAULT_GOALS,
      calorieTargetKcal: null,
      period: '90d',
      endDate: '2026-12-14',
    });
    expect(summary90.startDate).toBe('2026-09-16');
    expect(summary90.totalDays).toBe(90);
    expect(summary90.hydration.loggedDays).toBe(3);
    expect(summary90.hydration.totalMl).toBe(7500);
    expect(summary90.hydration.averageMl).toBe(2500);
    expect(summary90.weeklyBuckets).toHaveLength(13); // 12x7 + 6 = 90 dias
  });
});
