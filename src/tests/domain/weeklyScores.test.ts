import { describe, expect, it } from 'vitest';
import { buildWeeklyScoresSummary } from '@/domain/scores/weeklyScores';
import type {
  DailyHabitRecord,
  DailyMealLog,
  ExerciseEntry,
  NutritionPlan,
} from '@/domain/types';

function makePlan(): NutritionPlan {
  return {
    id: 'plan-1',
    userId: 'u1',
    name: 'Cut',
    goal: 'cutting',
    strategyKey: 'moderate_deficit',
    bmrKcal: 1750,
    tdeeKcal: 2450,
    targetCalories: 2000,
    proteinG: 150,
    carbsG: 200,
    fatG: 65,
    explanation: '',
    createdAt: '2026-12-01T10:00:00.000Z',
  };
}

function makeMealLog(date: string, kcal: number, proteinG: number): DailyMealLog {
  return {
    id: `u1:${date}`,
    userId: 'u1',
    date,
    updatedAt: `${date}T12:00:00.000Z`,
    meals: [
      {
        id: 'meal-lunch',
        name: 'Almoço',
        slot: 'lunch',
        items: [
          {
            id: 'item-1',
            foodId: 'taco-1',
            foodSource: 'taco',
            foodName: 'Frango com arroz',
            grams: 200,
            kcal,
            proteinG,
            carbsG: 180,
            fatG: 50,
            addedAt: `${date}T12:00:00.000Z`,
          },
        ],
      },
    ],
  };
}

describe('buildWeeklyScoresSummary (v1.33.0)', () => {
  it('retorna estado vazio quando não há refeições nem treinos nos últimos 7 dias', () => {
    const res = buildWeeklyScoresSummary({
      todayIso: '2026-12-25',
      mealLogs: [],
      activePlan: makePlan(),
      dailyHabits: [],
      waterGoalMl: 2000,
      exerciseEntries: [],
      weeklyDaysGoal: 4,
      weeklyExerciseRoutine: {},
    });

    expect(res.nutrition.score).toBeNull();
    expect(res.nutrition.tier).toBe('empty');
    expect(res.exercises.score).toBeNull();
    expect(res.exercises.tier).toBe('empty');
  });

  it('calcula Score de Nutrição respeitando dias flexíveis e qualidade média dos alimentos', () => {
    const logs: DailyMealLog[] = [
      makeMealLog('2026-12-25', 2380, 150), // sexta-feira (5) com +400 flex => meta efetiva 2400!
      makeMealLog('2026-12-24', 2000, 145),
    ];
    const habits: DailyHabitRecord[] = [
      { id: 'h1', userId: 'u1', date: '2026-12-25', waterMl: 2000, sleepHours: 8, steps: 6000, updatedAt: '' },
      { id: 'h2', userId: 'u1', date: '2026-12-24', waterMl: 2000, sleepHours: 7, steps: 7000, updatedAt: '' },
    ];
    const foodScores = new Map<string, number | null>([['taco:taco-1', 88]]);

    const res = buildWeeklyScoresSummary({
      todayIso: '2026-12-25',
      mealLogs: logs,
      activePlan: makePlan(),
      dailyHabits: habits,
      waterGoalMl: 2000,
      exerciseEntries: [],
      weeklyDaysGoal: 4,
      weeklyExerciseRoutine: {},
      weeklyFlexDays: [5],
      weeklyFlexBonusKcal: 400,
      foodScoresByKey: foodScores,
    });

    expect(res.nutrition.score).toBeGreaterThanOrEqual(80);
    expect(res.nutrition.meanQualityScore).toBe(88);
    expect(res.nutrition.pillars).toHaveLength(4);
    expect(res.nutrition.pillars[0].score).toBe(100);
  });

  it('calcula Score de Exercícios com frequência, consistência, duração e variedade sem séries/reps', () => {
    const entries: ExerciseEntry[] = [
      {
        id: 'e1',
        userId: 'u1',
        date: '2026-12-25',
        source: 'compendium_2024',
        compendiumCode: '02054',
        customExerciseId: null,
        name: 'Musculação',
        category: 'strength',
        intensity: 'moderate',
        met: 3.5,
        durationMinutes: 50,
        distanceKm: null,
        weightKgUsed: 75,
        weightSource: 'profile',
        estimatedKcal: 260,
        muscleGroups: ['chest', 'triceps'],
        notes: '',
        createdAt: '',
        updatedAt: '',
      },
      {
        id: 'e2',
        userId: 'u1',
        date: '2026-12-23',
        source: 'compendium_2024',
        compendiumCode: '12030',
        customExerciseId: null,
        name: 'Corrida',
        category: 'running',
        intensity: 'vigorous',
        met: 8.5,
        durationMinutes: 40,
        distanceKm: 5,
        weightKgUsed: 75,
        weightSource: 'profile',
        estimatedKcal: 425,
        notes: '',
        createdAt: '',
        updatedAt: '',
      },
      {
        id: 'e3',
        userId: 'u1',
        date: '2026-12-21',
        source: 'compendium_2024',
        compendiumCode: '01020',
        customExerciseId: null,
        name: 'Ciclismo',
        category: 'cycling',
        intensity: 'moderate',
        met: 6.8,
        durationMinutes: 45,
        distanceKm: 15,
        weightKgUsed: 75,
        weightSource: 'profile',
        estimatedKcal: 382,
        notes: '',
        createdAt: '',
        updatedAt: '',
      },
    ];

    const res = buildWeeklyScoresSummary({
      todayIso: '2026-12-25',
      mealLogs: [],
      activePlan: null,
      dailyHabits: [],
      waterGoalMl: 2000,
      exerciseEntries: entries,
      weeklyDaysGoal: 3,
      weeklyExerciseRoutine: {},
    });

    expect(res.exercises.score).toBeGreaterThanOrEqual(88);
    expect(res.exercises.activeDaysCount).toBe(3);
    expect(res.exercises.pillars).toHaveLength(4);
    expect(res.exercises.pillars[0].score).toBe(100);
    expect(res.exercises.pillars[3].score).toBe(100);
  });
});
