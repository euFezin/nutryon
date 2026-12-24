import { describe, expect, it } from 'vitest';
import {
  REINFORCED_SHIELD_COST_COINS,
  SHOP_CATALOG,
  SHOP_TABS,
  STANDARD_SHIELD_COST_COINS,
  calculateEarnedNutryCoins,
  getAvailableCoins,
} from '@/domain/shop/streakShop';
import type { DailyHabitRecord, DailyMealLog, ExerciseEntry } from '@/domain/types';

function makeMealLog(date: string, slotsWithItems: number, itemsPerSlot = 1): DailyMealLog {
  const slots = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
  return {
    id: `u1:${date}`,
    userId: 'u1',
    date,
    meals: slots.map((slot, idx) => ({
      id: `meal-${slot}`,
      slot,
      name: slot,
      items:
        idx < slotsWithItems
          ? Array.from({ length: itemsPerSlot }, (_, itemIdx) => ({
              id: `it-${idx}-${itemIdx}`,
              foodId: 'taco-1',
              foodSource: 'taco',
              foodName: 'Arroz',
              grams: 100,
              kcal: 128,
              proteinG: 2.5,
              carbsG: 28,
              fatG: 0.2,
              addedAt: `${date}T12:00:00Z`,
            }))
          : [],
    })),
    updatedAt: `${date}T12:00:00Z`,
  };
}

describe('streakShop (regras-loja v1.25.0)', () => {
  it('calcula +10 por refeição concluída (sem farm por alimento avulso) e +5 por meta diária', () => {
    const mealLogs: DailyMealLog[] = [
      // 2 refeições no dia (uma com 4 itens, outra com 1) -> conta 2 slots = 20 NutryCoins
      makeMealLog('2026-12-20', 2, 4),
    ];

    const dailyHabits: DailyHabitRecord[] = [
      {
        id: 'u1:2026-12-20',
        userId: 'u1',
        date: '2026-12-20',
        waterMl: 2000, // meta água (+5)
        sleepHours: 8, // meta sono (+5)
        steps: 8500, // meta passos (+5)
        updatedAt: '2026-12-20T22:00:00Z',
      },
    ];

    const exerciseEntries: ExerciseEntry[] = [
      {
        id: 'ex-1',
        userId: 'u1',
        date: '2026-12-20',
        source: 'compendium_2024',
        compendiumCode: '12030',
        customExerciseId: null,
        name: 'Corrida',
        category: 'running',
        durationMinutes: 30,
        intensity: 'moderate',
        met: 7,
        estimatedKcal: 250,
        weightKgUsed: 75,
        weightSource: 'profile',
        distanceKm: 4,
        muscleGroups: [],
        notes: '',
        createdAt: '2026-12-20T18:00:00Z',
        updatedAt: '2026-12-20T18:00:00Z',
      },
      // Segundo treino no mesmo dia não deve duplicar o bônus diário de meta de exercício
      {
        id: 'ex-2',
        userId: 'u1',
        date: '2026-12-20',
        source: 'compendium_2024',
        compendiumCode: '17190',
        customExerciseId: null,
        name: 'Caminhada',
        category: 'walking',
        durationMinutes: 20,
        intensity: 'light',
        met: 3.5,
        estimatedKcal: 80,
        weightKgUsed: 75,
        weightSource: 'profile',
        distanceKm: 1.5,
        muscleGroups: [],
        notes: '',
        createdAt: '2026-12-20T19:00:00Z',
        updatedAt: '2026-12-20T19:00:00Z',
      },
    ];

    const breakdown = calculateEarnedNutryCoins({
      mealLogs,
      dailyHabits,
      exerciseEntries,
      waterGoalMl: 2000,
    });

    expect(breakdown.mealSlotsCompleted).toBe(2);
    expect(breakdown.waterGoalDays).toBe(1);
    expect(breakdown.sleepGoalDays).toBe(1);
    expect(breakdown.stepsGoalDays).toBe(1);
    expect(breakdown.exerciseActiveDays).toBe(1);
    // 2*10 + 4*5 = 40 NutryCoins
    expect(breakdown.totalCoins).toBe(40);
  });

  it('mantém catálogo conforme regras-loja.txt (sem Temas, preços oficiais e raridade decrescente)', () => {
    expect(SHOP_TABS.map((t) => t.id)).toEqual(['all', 'shields', 'flames', 'vix']);
    expect(STANDARD_SHIELD_COST_COINS).toBe(150);
    expect(REINFORCED_SHIELD_COST_COINS).toBe(380);

    const flameItems = SHOP_CATALOG.filter((item) => item.category === 'flames');
    expect(flameItems.map((f) => [f.id, f.costCoins])).toEqual([
      ['flame_cosmic', 950],
      ['flame_obsidian', 700],
      ['flame_silver', 450],
      ['flame_egg', 250],
    ]);

    const vixItems = SHOP_CATALOG.filter((item) => item.category === 'vix');
    expect(vixItems.map((v) => [v.id, v.costCoins])).toEqual([
      ['vix_sombrio', 600],
      ['vix_natalino', 500],
    ]);

    expect(getAvailableCoins(500, STANDARD_SHIELD_COST_COINS)).toBe(350);
    expect(getAvailableCoins(100, 380)).toBe(0);
    expect(flameItems.map((f) => f.title)).toEqual([
      'Chama Cósmica',
      'Chama Obsidiana',
      'Chama Prateada',
      'Chama Ovo',
    ]);
  });

  it('aplica multiplicadores passivos das raridades de fogos no cálculo de NutryCoins', () => {
    const mealLogs: DailyMealLog[] = [makeMealLog('2026-12-20', 2, 1)]; // 2 refeições = 20 base
    const dailyHabits: DailyHabitRecord[] = [
      {
        id: 'u1:2026-12-20',
        userId: 'u1',
        date: '2026-12-20',
        waterMl: 2000, // +5 base
        sleepHours: null,
        steps: 0,
        updatedAt: '2026-12-20T22:00:00Z',
      },
    ]; // 1 meta = 5 base

    // Comum (Chama Ovo): sem multiplicador -> 20 + 5 = 25
    const common = calculateEarnedNutryCoins({
      mealLogs,
      dailyHabits,
      exerciseEntries: [],
      waterGoalMl: 2000,
      equippedFlameTier: 'flame_egg',
    });
    expect(common.mealMultiplier).toBe(1);
    expect(common.goalMultiplier).toBe(1);
    expect(common.totalCoins).toBe(25);

    // Rara (Chama Prateada): 1.5x metas -> 20 + Math.round(5 * 1.5) = 28
    const rare = calculateEarnedNutryCoins({
      mealLogs,
      dailyHabits,
      exerciseEntries: [],
      waterGoalMl: 2000,
      equippedFlameTier: 'flame_silver',
    });
    expect(rare.goalMultiplier).toBe(1.5);
    expect(rare.goalCoins).toBe(8);
    expect(rare.totalCoins).toBe(28);

    // Épica (Chama Obsidiana): 2x metas -> 20 + (5 * 2) = 30
    const epic = calculateEarnedNutryCoins({
      mealLogs,
      dailyHabits,
      exerciseEntries: [],
      waterGoalMl: 2000,
      equippedFlameTier: 'flame_obsidian',
    });
    expect(epic.goalMultiplier).toBe(2);
    expect(epic.goalCoins).toBe(10);
    expect(epic.totalCoins).toBe(30);

    // Lendária (Chama Cósmica): 2x refeições -> (20 * 2) + 5 = 45
    const legendary = calculateEarnedNutryCoins({
      mealLogs,
      dailyHabits,
      exerciseEntries: [],
      waterGoalMl: 2000,
      equippedFlameTier: 'flame_cosmic',
    });
    expect(legendary.mealMultiplier).toBe(2);
    expect(legendary.mealCoins).toBe(40);
    expect(legendary.totalCoins).toBe(45);
  });
});
