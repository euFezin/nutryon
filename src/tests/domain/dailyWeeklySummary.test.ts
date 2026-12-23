import { describe, expect, it } from 'vitest';
import { buildDailyHighlightSummary } from '@/domain/summary/dailyWeeklySummary';
import type {
  DailyHabitRecord,
  DailyMealLog,
  DailyStreakSummary,
  ExerciseEntry,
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

describe('dailySummary (Resumo Diário em 2 passos)', () => {
  it('gera exatamente 2 destaques positivos reais ("Onde você mandou bem") e reforço positivo quando metas estão em dia', () => {
    const summary = buildDailyHighlightSummary({
      date: '2026-12-21',
      mealLog: makeMealLog('2026-12-21', 1950, 152),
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

    expect(summary.consumedKcal).toBe(1950);
    expect(summary.waterMet).toBe(true);
    expect(summary.wins).toHaveLength(4);
    expect(summary.wins[0].title).toMatch(/Meta de proteína batida/i);
    expect(summary.wins[1].title).toMatch(/Treino em dia/i);
    expect(summary.improvements).toHaveLength(0);
    expect(summary.focusItems).toHaveLength(4);
    expect(summary.focusItems[0].title).toMatch(/Manter a mesma base/i);
  });

  it('gera 4 focos práticos e humanos ("No que focar agora") quando há metas pendentes', () => {
    const lowDay = buildDailyHighlightSummary({
      date: '2026-12-21',
      mealLog: makeMealLog('2026-12-21', 900, 40),
      activePlan: { targetCalories: 2000, proteinG: 140, carbsG: 200, fatG: 65 },
      habitRecord: makeHabit('2026-12-21', {
        waterMl: 500,
        steps: 2000,
        sleepHours: 0,
      }),
      waterGoalMl: 2000,
      stepsGoal: 8000,
      sleepGoalHours: 7,
      exerciseWeeklyDaysGoal: 4,
      exercises: [],
      streakSummary: makeStreak({ isTodayCompleted: false }),
    });

    expect(lowDay.wins).toHaveLength(4);
    expect(lowDay.focusItems).toHaveLength(4);
    expect(lowDay.focusItems.slice(0, 2).map((i) => i.title)).toEqual([
      'Reforçar proteína',
      'Completar hidratação',
    ]);
    expect(lowDay.focusItems[1].description).toContain('1.500 ml');
  });
});
