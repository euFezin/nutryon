import { describe, expect, it } from 'vitest';
import {
  buildDailyHighlightSummary,
  buildWeeklyHighlightSummary,
} from '@/domain/summary/dailyWeeklySummary';
import type {
  DailyHabitRecord,
  DailyMealLog,
  DailyStreakSummary,
  ExerciseEntry,
  WeightEntry,
} from '@/domain/types';

function makeStreak(overrides: Partial<DailyStreakSummary> = {}): DailyStreakSummary {
  return {
    currentStreak: 5,
    bestStreak: 8,
    totalActiveDays: 12,
    isTodayCompleted: true,
    todayCriteria: {
      meal: true,
      secondaryCategories: ['water', 'steps'],
      secondaryMet: true,
      isValidDay: true,
    },
    lastCompletedDate: '2026-12-21',
    evaluatedDate: '2026-12-21',
    ...overrides,
  };
}

function makeMealLog(date: string, kcal: number, proteinG = 35): DailyMealLog {
  return {
    id: `log-${date}`,
    userId: 'u1',
    date,
    meals: [
      {
        id: 'meal-lunch',
        name: 'Almoço',
        slot: 'lunch',
        items: [
          {
            id: `item-${date}`,
            foodId: 'taco-1',
            foodName: 'Frango com arroz',
            foodSource: 'taco',
            grams: 200,
            kcal,
            proteinG,
            carbsG: 40,
            fatG: 10,
            addedAt: `${date}T12:00:00.000Z`,
          },
        ],
      },
    ],
    updatedAt: `${date}T12:00:00.000Z`,
  };
}

function makeHabit(date: string, partial: Partial<DailyHabitRecord> = {}): DailyHabitRecord {
  return {
    id: `hab-${date}`,
    userId: 'u1',
    date,
    waterMl: 0,
    sleepHours: 0,
    steps: 0,
    updatedAt: `${date}T10:00:00.000Z`,
    ...partial,
  };
}

function makeExercise(date: string, durationMinutes: number, estimatedKcal = 250): ExerciseEntry {
  return {
    id: `ex-${date}-${durationMinutes}`,
    userId: 'u1',
    date,
    source: 'compendium_2024',
    compendiumCode: '02050',
    customExerciseId: null,
    name: 'Musculação',
    category: 'strength',
    intensity: 'moderate',
    met: 5,
    durationMinutes,
    distanceKm: null,
    weightKgUsed: 75,
    weightSource: 'profile',
    estimatedKcal,
    muscleGroups: ['chest'],
    notes: '',
    createdAt: `${date}T18:00:00.000Z`,
    updatedAt: `${date}T18:00:00.000Z`,
  };
}

describe('dailyWeeklySummary (v1.24.0)', () => {
  it('gera destaques e metas batidas no resumo diário', () => {
    const summary = buildDailyHighlightSummary({
      date: '2026-12-21',
      mealLog: makeMealLog('2026-12-21', 1650, 130),
      activePlan: { targetCalories: 2000, proteinG: 150, carbsG: 200, fatG: 65 },
      habitRecord: makeHabit('2026-12-21', {
        waterMl: 2500,
        steps: 9000,
        sleepHours: 7.5,
      }),
      waterGoalMl: 2000,
      stepsGoal: 8000,
      sleepGoalHours: 7,
      exercises: [makeExercise('2026-12-21', 45, 300)],
      streakSummary: makeStreak(),
    });

    expect(summary.consumedKcal).toBe(1650);
    expect(summary.remainingKcal).toBe(350);
    expect(summary.waterMet).toBe(true);
    expect(summary.stepsMet).toBe(true);
    expect(summary.sleepMet).toBe(true);
    expect(summary.exerciseMinutes).toBe(45);
    expect(summary.highlights).toContain('Sequência mantida em 5 dias');
    expect(summary.highlights).toContain('Meta diária de água concluída');
    expect(summary.highlights).toContain('45 min de exercício hoje');
  });

  it('agrega janela semanal de 7 dias incluindo variação de peso e médias', () => {
    const weights: WeightEntry[] = [
      {
        id: 'w1',
        userId: 'u1',
        date: '2026-12-16',
        weightKg: 80.5,
        notes: null,
        createdAt: '2026-12-16T08:00:00.000Z',
        updatedAt: '2026-12-16T08:00:00.000Z',
      },
      {
        id: 'w2',
        userId: 'u1',
        date: '2026-12-21',
        weightKg: 79.8,
        notes: null,
        createdAt: '2026-12-21T08:00:00.000Z',
        updatedAt: '2026-12-21T08:00:00.000Z',
      },
    ];

    const weekly = buildWeeklyHighlightSummary({
      endDate: '2026-12-21',
      mealLogs: [
        makeMealLog('2026-12-14', 3000), // fora da janela [15..21]
        makeMealLog('2026-12-19', 1800),
        makeMealLog('2026-12-21', 2000),
      ],
      habitRecords: [
        makeHabit('2026-12-18', { waterMl: 2100, sleepHours: 7, steps: 6000 }),
        makeHabit('2026-12-21', { waterMl: 2200, sleepHours: 8, steps: 8000 }),
      ],
      exercises: [
        makeExercise('2026-12-17', 40),
        makeExercise('2026-12-21', 50),
      ],
      weightEntries: weights,
      activePlan: { targetCalories: 2100 },
      waterGoalMl: 2000,
      exerciseWeeklyDaysGoal: 4,
      streakSummary: makeStreak({ currentStreak: 4, bestStreak: 10 }),
    });

    expect(weekly.startDate).toBe('2026-12-15');
    expect(weekly.loggedMealDaysCount).toBe(2);
    expect(weekly.averageDailyKcal).toBe(1900);
    expect(weekly.waterGoalHitDays).toBe(2);
    expect(weekly.exerciseDaysCount).toBe(2);
    expect(weekly.exerciseTotalMinutes).toBe(90);
    expect(weekly.averageSleepHours).toBe(7.5);
    expect(weekly.averageSteps).toBe(7000);
    expect(weekly.weightDeltaKg).toBe(-0.7);
    expect(weekly.activeDaysCount).toBe(4);
  });
});
