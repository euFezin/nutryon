import { describe, expect, it } from 'vitest';
import {
  evaluateUserMedals,
  MEDAL_TIER_REWARD_COINS,
} from '@/domain/medals/medalsCatalog';
import { calculateEarnedNutryCoins } from '@/domain/shop/streakShop';
import {
  DEFAULT_USER_UI_PREFERENCES,
  type DailyHabitRecord,
  type DailyMealLog,
  type ExerciseEntry,
  type NutritionPlan,
  type WeightEntry,
} from '@/domain/types';

function makeMealLog(date: string, overrides?: { kcal?: number; proteinG?: number; foodName?: string; fiberG?: number }): DailyMealLog {
  const kcal = overrides?.kcal ?? 2000;
  const proteinG = overrides?.proteinG ?? 140;
  const foodName = overrides?.foodName ?? 'Peito de frango grelhado';
  const fiberG = overrides?.fiberG ?? 6;
  return {
    id: `log-${date}`,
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
            id: `i1-${date}`,
            foodId: 'taco-frango',
            foodName,
            grams: 200,
            kcal: kcal * 0.5,
            proteinG: proteinG * 0.5,
            carbsG: 40,
            fatG: 8,
            fiberG,
            sodiumMg: 120,
            sugarG: 1,
            addedAt: `${date}T12:00:00.000Z`,
          },
        ],
      },
      {
        id: 'meal-dinner',
        name: 'Jantar',
        slot: 'dinner',
        items: [
          {
            id: `i2-${date}`,
            foodId: 'taco-frango-2',
            foodName,
            grams: 200,
            kcal: kcal * 0.5,
            proteinG: proteinG * 0.5,
            carbsG: 40,
            fatG: 8,
            fiberG,
            sodiumMg: 120,
            sugarG: 1,
            addedAt: `${date}T20:00:00.000Z`,
          },
        ],
      },
    ],
  };
}

function makeExercise(
  idx: number,
  date: string,
  category: ExerciseEntry['category'],
  durationMinutes = 45,
  estimatedKcal = 550,
): ExerciseEntry {
  return {
    id: `ex-${idx}`,
    userId: 'u1',
    date,
    source: 'compendium_2024',
    compendiumCode: '02054',
    customExerciseId: null,
    name: `Treino ${idx}`,
    category,
    intensity: 'moderate',
    met: 5,
    durationMinutes,
    distanceKm: null,
    weightKgUsed: 75,
    weightSource: 'profile',
    estimatedKcal,
    notes: '',
    createdAt: `${date}T18:00:00.000Z`,
    updatedAt: `${date}T18:00:00.000Z`,
  };
}

describe('medalsCatalog v2 (v1.36.0 — 21 medalhas, 5 graus com Diamante e bônus NutryCoins)', () => {
  it('expõe exatamente 21 medalhas distribuídas em 4 categorias e 5 graus progressivos', () => {
    const empty = evaluateUserMedals({
      mealLogs: [],
      dailyHabits: [],
      exerciseEntries: [],
      customFoods: [],
      savedMeals: [],
      weightEntries: [],
      activePlan: null,
      waterGoalMl: 2000,
      sleepGoalHours: 7.5,
      stepsGoal: 8000,
      weeklyDaysGoal: 4,
      weeklyExerciseRoutine: {},
      streakSummary: null,
      uiPreferences: DEFAULT_USER_UI_PREFERENCES,
    });

    expect(empty.totalCount).toBe(21);
    expect(empty.totalTiersCount).toBe(105);
    expect(empty.unlockedCount).toBe(0);
    expect(empty.achievedTiersCount).toBe(0);
    expect(empty.totalMedalCoins).toBe(0);

    const byCategory = empty.medals.reduce<Record<string, number>>((acc, m) => {
      acc[m.category] = (acc[m.category] ?? 0) + 1;
      return acc;
    }, {});
    expect(byCategory).toEqual({
      nutrition: 6,
      exercises: 5,
      habits: 5,
      consistency: 5,
    });

    expect(empty.medals[0].tiers.map((t) => t.tier)).toEqual([
      'bronze',
      'silver',
      'gold',
      'platinum',
      'diamond',
    ]);
    expect(empty.medals[0].tiers.map((t) => t.rewardCoins)).toEqual([
      MEDAL_TIER_REWARD_COINS.bronze,
      MEDAL_TIER_REWARD_COINS.silver,
      MEDAL_TIER_REWARD_COINS.gold,
      MEDAL_TIER_REWARD_COINS.platinum,
      MEDAL_TIER_REWARD_COINS.diamond,
    ]);
  });

  it('avalia novas medalhas (calorias, saúde, jejum, passos, sono, balança, dia perfeito e veterano) e calcula bônus de NutryCoins', () => {
    const activePlan: NutritionPlan = {
      id: 'plan-1',
      userId: 'u1',
      name: 'Manutenção',
      goal: 'maintenance',
      strategyKey: 'maintenance',
      bmrKcal: 1700,
      tdeeKcal: 2100,
      targetCalories: 2000,
      proteinG: 140,
      carbsG: 200,
      fatG: 65,
      explanation: 'Plano equilibrado',
      createdAt: '2026-12-01T00:00:00.000Z',
    };

    // 8 dias completos (2 semanas seg-dom com 4 treinos cada)
    const dates = [
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
    ];
    const mealLogs: DailyMealLog[] = dates.map((d) => makeMealLog(d));
    const dailyHabits: DailyHabitRecord[] = dates.map((d) => ({
      id: `h-${d}`,
      userId: 'u1',
      date: d,
      waterMl: 2200,
      sleepHours: 8,
      steps: 4000,
      updatedAt: `${d}T21:00:00.000Z`,
    }));
    const exerciseEntries: ExerciseEntry[] = [
      makeExercise(1, '2026-12-07', 'strength', 50, 600),
      makeExercise(2, '2026-12-08', 'running', 45, 700),
      makeExercise(3, '2026-12-09', 'cycling', 50, 650),
      makeExercise(4, '2026-12-10', 'walking', 45, 450),
      makeExercise(5, '2026-12-14', 'strength', 50, 600),
      makeExercise(6, '2026-12-15', 'running', 45, 700),
      makeExercise(7, '2026-12-16', 'cycling', 50, 650),
      makeExercise(8, '2026-12-17', 'walking', 45, 450),
    ];
    const weightEntries: WeightEntry[] = dates.slice(0, 5).map((d, i) => ({
      id: `w-${i}`,
      userId: 'u1',
      date: d,
      weightKg: 80 - i * 0.2,
      notes: '',
      createdAt: `${d}T07:00:00.000Z`,
      updatedAt: `${d}T07:00:00.000Z`,
    }));

    const result = evaluateUserMedals({
      mealLogs,
      dailyHabits,
      exerciseEntries,
      customFoods: [],
      savedMeals: [],
      weightEntries,
      activePlan,
      waterGoalMl: 2000,
      sleepGoalHours: 7.5,
      stepsGoal: 8000,
      weeklyDaysGoal: 4,
      weeklyExerciseRoutine: {},
      streakSummary: {
        currentStreak: 21,
        bestStreak: 21,
        isTodayCompleted: true,
        todayCriteria: {
          meal: true,
          secondaryCategories: ['water'],
          secondaryMet: true,
          isValidDay: true,
        },
        lastCompletedDate: '2026-12-17',
        evaluatedDate: '2026-12-17',
      },
      uiPreferences: {
        ...DEFAULT_USER_UI_PREFERENCES,
        purchasedShopItems: ['flame_egg', 'vix_sombrio'],
        fastingState: {
          selectedProtocolId: '16:8',
          customTargetHours: 16,
          onboardingCompleted: true,
          activeSession: null,
          history: [
            {
              id: 'f1',
              protocolId: '16:8',
              targetHours: 16,
              startedAtIso: '2026-12-01T20:00:00.000Z',
              endedAtIso: '2026-12-02T12:00:00.000Z',
              durationMinutes: 960,
              completedTarget: true,
            },
            {
              id: 'f2',
              protocolId: '16:8',
              targetHours: 16,
              startedAtIso: '2026-12-03T20:00:00.000Z',
              endedAtIso: '2026-12-04T12:00:00.000Z',
              durationMinutes: 960,
              completedTarget: true,
            },
            {
              id: 'f3',
              protocolId: '16:8',
              targetHours: 16,
              startedAtIso: '2026-12-05T20:00:00.000Z',
              endedAtIso: '2026-12-06T12:00:00.000Z',
              durationMinutes: 960,
              completedTarget: true,
            },
          ],
        },
      },
    });

    const byId = new Map(result.medals.map((m) => [m.id, m]));
    expect(byId.get('medal_meal_diary')?.currentTier).toBe('bronze'); // 8 >= 3
    expect(byId.get('medal_protein_master')?.currentTier).toBe('bronze'); // 8 >= 5
    expect(byId.get('medal_calorie_bullseye')?.currentTier).toBe('bronze'); // 8 >= 5
    expect(byId.get('medal_clean_palate')?.currentTier).toBe('bronze'); // 8 >= 5
    expect(byId.get('medal_meal_vault')?.currentTier).toBe('bronze'); // 16 >= 15
    expect(byId.get('medal_strength_movement')?.currentTier).toBe('bronze'); // 8 >= 5
    expect(byId.get('medal_endurance_minutes')?.currentTier).toBe('bronze'); // 380 >= 180
    expect(byId.get('medal_multimodal')?.currentTier).toBe('silver'); // 4 >= 3
    expect(byId.get('medal_metabolic_furnace')?.currentTier).toBe('bronze'); // 4800 >= 2500
    expect(byId.get('medal_shielded_week')?.currentTier).toBe('bronze'); // 2 >= 2
    expect(byId.get('medal_aqua_crown')?.currentTier).toBe('bronze'); // 8 >= 5
    expect(byId.get('medal_tireless_walker')?.currentTier).toBe('bronze'); // 32000 >= 25000
    expect(byId.get('medal_sleep_guardian')?.currentTier).toBe('bronze'); // 8 >= 7
    expect(byId.get('medal_fasting_master')?.currentTier).toBe('bronze'); // 3 >= 3
    expect(byId.get('medal_fasting_hours')?.currentTier).toBe('bronze'); // 48 >= 48
    expect(byId.get('medal_flame_guardian')?.currentTier).toBe('silver'); // 21 >= 21
    expect(byId.get('medal_vix_collector')?.currentTier).toBe('bronze'); // 2 >= 2
    expect(byId.get('medal_scale_focus')?.currentTier).toBe('bronze'); // 5 >= 5
    expect(byId.get('medal_perfect_day')?.currentTier).toBe('bronze'); // 8 >= 3
    expect(byId.get('medal_nutryon_veteran')?.currentTier).toBe('silver'); // >= 15 graus nas outras 20

    expect(result.achievedTiersCount).toBeGreaterThanOrEqual(20);
    expect(result.totalMedalCoins).toBeGreaterThan(200);

    // Verifica soma determinística com NutryCoins na loja
    const coins = calculateEarnedNutryCoins({
      mealLogs,
      dailyHabits,
      exerciseEntries,
      waterGoalMl: 2000,
      medalBonusCoins: result.totalMedalCoins,
    });
    expect(coins.medalCoins).toBe(result.totalMedalCoins);
    expect(coins.totalCoins).toBe(coins.mealCoins + coins.goalCoins + result.totalMedalCoins);
  });

  it('atinge grau Diamante (385 NutryCoins) quando supera o 5º patamar', () => {
    const result = evaluateUserMedals({
      mealLogs: [],
      dailyHabits: [],
      exerciseEntries: [],
      customFoods: [],
      savedMeals: [],
      weightEntries: [],
      activePlan: null,
      waterGoalMl: 2000,
      weeklyDaysGoal: 4,
      weeklyExerciseRoutine: {},
      streakSummary: {
        currentStreak: 365,
        bestStreak: 365,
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
      uiPreferences: DEFAULT_USER_UI_PREFERENCES,
    });

    const flame = result.medals.find((m) => m.id === 'medal_flame_guardian');
    expect(flame?.currentTier).toBe('diamond');
    expect(flame?.achievedTiersCount).toBe(5);
    expect(flame?.earnedCoins).toBe(385);
    expect(flame?.progressToNextPct).toBe(100);
    expect(flame?.nextTierRewardCoins).toBe(0);
  });
});
