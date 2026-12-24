import { describe, expect, it } from 'vitest';
import {
  SELECTABLE_STREAK_FLAMES,
  isStreakFlameUnlocked,
  resolveStreakFlame,
} from '@/domain/streak/streakFlame';
import { evaluateVixCatalog } from '@/domain/vix/vixCatalog';
import type { DailyHabitRecord, DailyMealLog, DailyStreakSummary, ExerciseEntry } from '@/domain/types';

function makeStreak(overrides: Partial<DailyStreakSummary> = {}): DailyStreakSummary {
  return {
    currentStreak: 0,
    bestStreak: 0,
    isTodayCompleted: false,
    todayCriteria: { meal: false, secondaryCategories: [], secondaryMet: false, isValidDay: false },
    lastCompletedDate: null,
    evaluatedDate: '2026-12-21',
    ...overrides,
  };
}

describe('Regras VIX e Chamas do Streak (v1.22.0)', () => {
  it('mapeia corretamente todas as 7 faixas das chamas do Streak incluindo dia anterior perdido', () => {
    expect(resolveStreakFlame(makeStreak({ currentStreak: 0 })).imagePath).toBe(
      '/assets/streaks/Fogo_Apagado.png',
    );
    expect(
      resolveStreakFlame(
        makeStreak({
          currentStreak: 5,
          isTodayCompleted: false,
          lastCompletedDate: '2026-12-20', // ontem concluído, hoje ainda não ativado
          evaluatedDate: '2026-12-21',
        }),
      ).imagePath,
    ).toBe('/assets/streaks/Fogo_Apagado.png');
    expect(
      resolveStreakFlame(
        makeStreak({
          currentStreak: 5,
          isTodayCompleted: false,
          lastCompletedDate: '2026-12-19', // perdeu 20/12
          evaluatedDate: '2026-12-21',
        }),
      ).imagePath,
    ).toBe('/assets/streaks/Fogo_Apagado.png');

    expect(
      resolveStreakFlame(makeStreak({ currentStreak: 1, isTodayCompleted: true })).imagePath,
    ).toBe('/assets/streaks/Fogo_Normal.png');
    expect(
      resolveStreakFlame(makeStreak({ currentStreak: 7, isTodayCompleted: true })).imagePath,
    ).toBe('/assets/streaks/Fogo_Azul.png');
    expect(
      resolveStreakFlame(makeStreak({ currentStreak: 14, isTodayCompleted: true })).imagePath,
    ).toBe('/assets/streaks/Fogo_Verde.png');
    expect(
      resolveStreakFlame(makeStreak({ currentStreak: 30, isTodayCompleted: true })).imagePath,
    ).toBe('/assets/streaks/Fogo_Roxo.png');
    expect(
      resolveStreakFlame(makeStreak({ currentStreak: 60, isTodayCompleted: true })).imagePath,
    ).toBe('/assets/streaks/Fogo_Vermelho.png');
    expect(
      resolveStreakFlame(makeStreak({ currentStreak: 100, isTodayCompleted: true })).imagePath,
    ).toBe('/assets/streaks/Fogo_Rosa.png');

    // v1.24.0: seleção manual de cor desbloqueada vs bloqueada vs chama apagada
    expect(SELECTABLE_STREAK_FLAMES).toHaveLength(6);
    expect(isStreakFlameUnlocked('purple', 30)).toBe(true);
    expect(isStreakFlameUnlocked('pink', 30)).toBe(false);
    expect(
      resolveStreakFlame(
        makeStreak({ currentStreak: 30, bestStreak: 30, isTodayCompleted: true }),
        'normal',
      ).tier,
    ).toBe('normal');
    expect(
      resolveStreakFlame(
        makeStreak({ currentStreak: 30, bestStreak: 30, isTodayCompleted: true }),
        'pink',
      ).tier,
    ).toBe('purple');
    expect(
      resolveStreakFlame(
        makeStreak({ currentStreak: 0, bestStreak: 30, isTodayCompleted: false }),
        'normal',
      ).tier,
    ).toBe('extinguished');
  });

  it('libera os 6 avatares Comuns por padrão e avalia corretamente os desbloqueios Hábitos e Lendários', () => {
    const initial = evaluateVixCatalog({
      mealLogs: [],
      dailyHabits: [],
      exerciseEntries: [],
      streakSummary: makeStreak(),
    });
    expect(initial.items).toHaveLength(16);
    expect(initial.items.filter((i) => i.category === 'common').every((i) => i.unlocked)).toBe(true);
    expect(initial.items.filter((i) => i.category !== 'common').every((i) => !i.unlocked)).toBe(
      true,
    );

    const habits: DailyHabitRecord[] = Array.from({ length: 15 }, (_, idx) => {
      const day = String(idx + 1).padStart(2, '0');
      return {
        id: `h-${day}`,
        userId: 'u1',
        date: `2026-12-${day}`,
        waterMl: 2500,
        sleepHours: idx < 7 ? 8 : null,
        steps: 9000,
        updatedAt: '2026-12-21T10:00:00Z',
      };
    });

    const mealLogs: DailyMealLog[] = habits.map((h) => ({
      id: `m-${h.date}`,
      userId: 'u1',
      date: h.date,
      meals: [
        {
          id: 'lunch',
          slot: 'lunch',
          name: 'Almoço',
          items: [
            {
              id: `item-${h.date}`,
              foodId: 'taco-1',
              foodSource: 'taco',
              foodName: 'Arroz',
              grams: 500,
              kcal: 2000,
              proteinG: 120,
              carbsG: 200,
              fatG: 50,
              addedAt: '2026-12-21T10:00:00Z',
            },
          ],
        },
      ],
      updatedAt: '2026-12-21T10:00:00Z',
    }));

    const exercises: ExerciseEntry[] = Array.from({ length: 14 }, (_, idx) => ({
      id: `ex-${idx}`,
      userId: 'u1',
      date: '2026-12-10',
      source: 'compendium_2024',
      compendiumCode: '12050',
      customExerciseId: null,
      name: 'Corrida',
      category: 'running',
      intensity: 'vigorous',
      met: 9.3,
      durationMinutes: 30,
      distanceKm: 5,
      weightKgUsed: 75,
      weightSource: 'profile',
      estimatedKcal: 349,
      notes: '',
      createdAt: '2026-12-10T10:00:00Z',
      updatedAt: '2026-12-10T10:00:00Z',
    }));

    const unlockedRes = evaluateVixCatalog({
      mealLogs,
      dailyHabits: habits,
      exerciseEntries: exercises,
      streakSummary: makeStreak({ currentStreak: 30, bestStreak: 30, isTodayCompleted: true }),
      waterGoalMl: 2000,
      habitGoals: { sleepTargetHours: 7, stepsTarget: 8000 },
      activePlan: {
        id: 'p1',
        userId: 'u1',
        name: 'Manutenção',
        goal: 'maintenance',
        strategyKey: 'balanced',
        bmrKcal: 1700,
        tdeeKcal: 2000,
        targetCalories: 2000,
        proteinG: 140,
        carbsG: 210,
        fatG: 65,
        explanation: 'Plano teste',
        createdAt: '2026-12-01T00:00:00Z',
      },
    });

    const isOn = (id: string) => unlockedRes.items.find((x) => x.id === id)?.unlocked;
    expect(isOn('vix_aqua')).toBe(true);
    expect(isOn('vix_terrestre')).toBe(true);
    expect(isOn('vix_sonolento')).toBe(true);
    expect(isOn('vix_exercicios')).toBe(true);
    expect(isOn('vix_ligeirinho')).toBe(true);
    expect(isOn('vix_lutador')).toBe(false);
    expect(isOn('vix_fogo')).toBe(true);
    expect(isOn('lendario_super_vix')).toBe(false);
    expect(isOn('vix_freaky')).toBe(true);
    expect(isOn('vix_divino')).toBe(false);
  });
});
