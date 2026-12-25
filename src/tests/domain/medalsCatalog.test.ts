import { describe, expect, it } from 'vitest';
import { evaluateUserMedals } from '@/domain/medals/medalsCatalog';
import { DEFAULT_USER_UI_PREFERENCES } from '@/domain/types';

describe('medalsCatalog (v1.33.0)', () => {
  it('avalia medalhas progressivas (bronze, prata, ouro, platina) deterministicamente', () => {
    const empty = evaluateUserMedals({
      mealLogs: [],
      dailyHabits: [],
      exerciseEntries: [],
      customFoods: [],
      savedMeals: [],
      activePlan: null,
      waterGoalMl: 2000,
      weeklyDaysGoal: 4,
      weeklyExerciseRoutine: {},
      streakSummary: null,
      uiPreferences: DEFAULT_USER_UI_PREFERENCES,
    });
    expect(empty.totalCount).toBe(9);
    expect(empty.unlockedCount).toBe(0);
    expect(empty.medals[0].currentTier).toBe('locked');
    expect(empty.medals[0].tiers.map((t) => t.tier)).toEqual([
      'bronze',
      'silver',
      'gold',
      'platinum',
    ]);

    const active = evaluateUserMedals({
      mealLogs: [
        {
          id: 'l1',
          userId: 'u1',
          date: '2026-12-25',
          updatedAt: '2026-12-25T10:00:00.000Z',
          meals: [
            {
              id: 'm1',
              name: 'Almoço',
              slot: 'lunch',
              items: [
                {
                  id: 'i1',
                  foodId: 'taco-1',
                  foodName: 'Frango',
                  grams: 150,
                  kcal: 250,
                  proteinG: 45,
                  carbsG: 0,
                  fatG: 5,
                  addedAt: '2026-12-25T10:00:00.000Z',
                },
              ],
            },
          ],
        },
      ],
      dailyHabits: [],
      exerciseEntries: [
        {
          id: 'ex1',
          userId: 'u1',
          date: '2026-12-25',
          source: 'compendium_2024',
          compendiumCode: '02054',
          customExerciseId: null,
          name: 'Musculação',
          category: 'strength',
          intensity: 'moderate',
          met: 3.5,
          durationMinutes: 65,
          distanceKm: null,
          weightKgUsed: 75,
          weightSource: 'profile',
          estimatedKcal: 284,
          notes: '',
          createdAt: '',
          updatedAt: '',
        },
      ],
      customFoods: [],
      savedMeals: [],
      activePlan: null,
      waterGoalMl: 2000,
      weeklyDaysGoal: 4,
      weeklyExerciseRoutine: { 1: { kind: 'workout', muscles: ['chest'] } },
      streakSummary: {
        currentStreak: 7,
        bestStreak: 7,
        isTodayCompleted: true,
        todayCriteria: {
          meal: true,
          secondaryCategories: [],
          secondaryMet: false,
          isValidDay: true,
        },
        lastCompletedDate: '2026-12-25',
        evaluatedDate: '2026-12-25',
      },
      uiPreferences: {
        ...DEFAULT_USER_UI_PREFERENCES,
        purchasedShopItems: ['flame_egg', 'vix_sombrio'],
      },
    });

    const byId = new Map(active.medals.map((m) => [m.id, m]));
    expect(byId.get('medal_meal_diary')?.currentTier).toBe('bronze');
    expect(byId.get('medal_strength_movement')?.currentTier).toBe('bronze');
    expect(byId.get('medal_endurance_minutes')?.currentTier).toBe('bronze');
    expect(byId.get('medal_flame_guardian')?.currentTier).toBe('silver');
    expect(byId.get('medal_vix_collector')?.currentTier).toBe('silver');
  });
});
