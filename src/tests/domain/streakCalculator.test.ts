import { describe, expect, it } from 'vitest';
import {
  calculateDailyStreak,
  calculateDailyStreakWithBaseline,
  collectActiveStreakDates,
  composeDailyStreakSummary,
  evaluateDayStreakCriteria,
  getValidSecondaryCategories,
  hasValidMealActivity,
} from '@/domain/streak/streakCalculator';
import { diffISODays } from '@/domain/tracker/dateUtils';
import type {
  DailyHabitRecord,
  DailyMealLog,
  DefaultMealSlot,
  ISODateString,
  MealFoodItem,
} from '@/domain/types';

function makeFoodItem(id: string = 'item-1'): MealFoodItem {
  return {
    id,
    foodId: 'taco-1',
    foodSource: 'taco',
    foodName: 'Arroz, integral, cozido',
    grams: 100,
    kcal: 123.5,
    proteinG: 2.6,
    carbsG: 25.8,
    fatG: 1.0,
    addedAt: '2026-12-10T12:00:00.000Z',
  };
}

function makeMealLog(
  date: ISODateString,
  slotWithFood?: DefaultMealSlot | 'custom' | null,
): DailyMealLog {
  const meals: DailyMealLog['meals'] = [
    {
      id: 'meal-breakfast',
      name: 'Café da manhã',
      slot: 'breakfast',
      items: slotWithFood === 'breakfast' ? [makeFoodItem()] : [],
    },
    {
      id: 'meal-lunch',
      name: 'Almoço',
      slot: 'lunch',
      items: slotWithFood === 'lunch' ? [makeFoodItem()] : [],
    },
    {
      id: 'meal-snack',
      name: 'Lanche',
      slot: 'snack',
      items: slotWithFood === 'snack' ? [makeFoodItem()] : [],
    },
    {
      id: 'meal-dinner',
      name: 'Jantar',
      slot: 'dinner',
      items: slotWithFood === 'dinner' ? [makeFoodItem()] : [],
    },
  ];

  if (slotWithFood === 'custom') {
    meals.push({
      id: 'meal-custom-1',
      name: 'Ceia',
      slot: 'custom',
      items: [makeFoodItem()],
    });
  }

  return {
    id: `user-1:${date}`,
    userId: 'user-1',
    date,
    meals,
    updatedAt: `${date}T12:00:00.000Z`,
  };
}

function makeHabit(
  date: ISODateString,
  overrides: Partial<Pick<DailyHabitRecord, 'waterMl' | 'sleepHours' | 'steps'>> = {},
): DailyHabitRecord {
  return {
    id: `user-1:${date}`,
    userId: 'user-1',
    date,
    waterMl: overrides.waterMl ?? 0,
    sleepHours: overrides.sleepHours === undefined ? null : overrides.sleepHours,
    steps: overrides.steps ?? 0,
    updatedAt: `${date}T12:00:00.000Z`,
  };
}

describe('streakCalculator (Etapa 1 — v1.10.0)', () => {
  it('calcula diffISODays com precisão em viradas de mês, ano e ano bissexto', () => {
    expect(diffISODays('2026-12-10', '2026-12-11')).toBe(1);
    expect(diffISODays('2026-01-31', '2026-02-01')).toBe(1);
    expect(diffISODays('2025-12-31', '2026-01-01')).toBe(1);
    expect(diffISODays('2024-02-28', '2024-02-29')).toBe(1);
    expect(diffISODays('2024-02-29', '2024-03-01')).toBe(1);
    expect(diffISODays('2026-12-12', '2026-12-10')).toBe(-2);
  });

  it('Critério 1: reconhece alimento registrado em qualquer refeição (padrão ou personalizada) e ignora refeições vazias', () => {
    const slots: Array<DefaultMealSlot | 'custom'> = [
      'breakfast',
      'lunch',
      'snack',
      'dinner',
      'custom',
    ];
    for (const slot of slots) {
      const log = makeMealLog('2026-12-11', slot);
      expect(hasValidMealActivity(log)).toBe(true);
      expect(evaluateDayStreakCriteria({ mealLog: log }).isValidDay).toBe(true);
    }

    // Refeições padrão vazias não ativam o streak
    const emptyLog = makeMealLog('2026-12-11', null);
    expect(hasValidMealActivity(emptyLog)).toBe(false);

    // Refeição personalizada criada sem alimentos também não ativa o streak
    const customEmptyLog: DailyMealLog = {
      ...emptyLog,
      meals: [
        ...emptyLog.meals,
        { id: 'meal-custom-empty', name: 'Pré-treino', slot: 'custom', items: [] },
      ],
    };
    expect(hasValidMealActivity(customEmptyLog)).toBe(false);
    expect(evaluateDayStreakCriteria({ mealLog: customEmptyLog }).isValidDay).toBe(false);
  });

  it('Critério 2: exige pelo menos 2 categorias secundárias distintas válidas, tratando sleepHours = 0 e null como inválidos', () => {
    // 1 categoria apenas (mesmo com valores altos) -> insuficiente
    expect(
      evaluateDayStreakCriteria({ habitRecord: makeHabit('2026-12-11', { waterMl: 3500 }) }),
    ).toEqual({
      meal: false,
      secondaryCategories: ['water'],
      secondaryMet: false,
      isValidDay: false,
    });

    expect(
      evaluateDayStreakCriteria({ habitRecord: makeHabit('2026-12-11', { sleepHours: 8 }) }),
    ).toMatchObject({ secondaryCategories: ['sleep'], secondaryMet: false, isValidDay: false });

    expect(
      evaluateDayStreakCriteria({ habitRecord: makeHabit('2026-12-11', { steps: 12000 }) }),
    ).toMatchObject({ secondaryCategories: ['steps'], secondaryMet: false, isValidDay: false });

    // Sono com 0 h ou null NÃO conta como categoria válida
    expect(
      getValidSecondaryCategories(makeHabit('2026-12-11', { waterMl: 500, sleepHours: 0 })),
    ).toEqual(['water']);
    expect(
      evaluateDayStreakCriteria({
        habitRecord: makeHabit('2026-12-11', { waterMl: 500, sleepHours: 0 }),
      }).isValidDay,
    ).toBe(false);

    expect(
      evaluateDayStreakCriteria({
        habitRecord: makeHabit('2026-12-11', { waterMl: 0, sleepHours: null, steps: 0 }),
      }).isValidDay,
    ).toBe(false);

    // Combinações de 2 categorias distintas -> válido
    expect(
      evaluateDayStreakCriteria({
        habitRecord: makeHabit('2026-12-11', { waterMl: 250, sleepHours: 7 }),
      }),
    ).toEqual({
      meal: false,
      secondaryCategories: ['water', 'sleep'],
      secondaryMet: true,
      isValidDay: true,
    });

    expect(
      evaluateDayStreakCriteria({
        habitRecord: makeHabit('2026-12-11', { waterMl: 250, steps: 1000 }),
      }).isValidDay,
    ).toBe(true);

    expect(
      evaluateDayStreakCriteria({
        habitRecord: makeHabit('2026-12-11', { sleepHours: 6.5, steps: 500 }),
      }).isValidDay,
    ).toBe(true);
  });

  it('Regra principal (OU): cumprir ambos os critérios no mesmo dia conta como apenas 1 dia válido', () => {
    const summary = calculateDailyStreak({
      mealLogs: [makeMealLog('2026-12-11', 'lunch')],
      habitRecords: [makeHabit('2026-12-11', { waterMl: 2000, sleepHours: 8, steps: 8000 })],
      today: '2026-12-11',
    });

    expect(summary.currentStreak).toBe(1);
    expect(summary.bestStreak).toBe(1);
    expect(summary.isTodayCompleted).toBe(true);
    expect(summary.todayCriteria).toEqual({
      meal: true,
      secondaryCategories: ['water', 'sleep', 'steps'],
      secondaryMet: true,
      isValidDay: true,
    });
  });

  it('preserva a sequência ativa durante o dia atual antes da meia-noite e interrompe imediatamente sem tolerância ao faltar 1 dia', () => {
    const mealLogs = [
      makeMealLog('2026-12-08', 'breakfast'),
      makeMealLog('2026-12-09', 'lunch'),
    ];
    const habitRecords = [
      // 10/12 cumprido apenas pelo Critério 2 (água + sono)
      makeHabit('2026-12-10', { waterMl: 1500, sleepHours: 7 }),
    ];

    // Em 11/12, usuário ainda não registrou hoje -> sequência de 3 dias preservada até o fim do dia
    const pendingToday = calculateDailyStreak({
      mealLogs,
      habitRecords,
      today: '2026-12-11',
    });
    expect(pendingToday.currentStreak).toBe(3);
    expect(pendingToday.bestStreak).toBe(3);
    expect(pendingToday.isTodayCompleted).toBe(false);
    expect(pendingToday.lastCompletedDate).toBe('2026-12-10');

    // Ao registrar hoje (11/12), sobe para 4 dias
    const completedToday = calculateDailyStreak({
      mealLogs: [...mealLogs, makeMealLog('2026-12-11', 'dinner')],
      habitRecords,
      today: '2026-12-11',
    });
    expect(completedToday.currentStreak).toBe(4);
    expect(completedToday.bestStreak).toBe(4);
    expect(completedToday.isTodayCompleted).toBe(true);
    expect(completedToday.lastCompletedDate).toBe('2026-12-11');

    // Se 11/12 encerrar sem atividade e virar para 12/12 -> sequência interrompida (0), recorde preservado (3)
    const brokenNextDay = calculateDailyStreak({
      mealLogs,
      habitRecords,
      today: '2026-12-12',
    });
    expect(brokenNextDay.currentStreak).toBe(0);
    expect(brokenNextDay.bestStreak).toBe(3);
    expect(brokenNextDay.isTodayCompleted).toBe(false);
    expect(brokenNextDay.lastCompletedDate).toBe('2026-12-10');

    // Novo registro em 12/12 recomeça em 1 mantendo o recorde histórico de 3
    const restarted = calculateDailyStreak({
      mealLogs: [...mealLogs, makeMealLog('2026-12-12', 'snack')],
      habitRecords,
      today: '2026-12-12',
    });
    expect(restarted.currentStreak).toBe(1);
    expect(restarted.bestStreak).toBe(3);
    expect(restarted.isTodayCompleted).toBe(true);
  });

  it('atravessa viradas de mês, ano e ano bissexto e ignora estritamente datas futuras ou inválidas', () => {
    // Ano bissexto: 28/02, 29/02, 01/03/2024
    const leapYear = calculateDailyStreak({
      mealLogs: [
        makeMealLog('2024-02-28', 'lunch'),
        makeMealLog('2024-02-29', 'lunch'),
        makeMealLog('2024-03-01', 'lunch'),
      ],
      habitRecords: [],
      today: '2024-03-01',
    });
    expect(leapYear.currentStreak).toBe(3);
    expect(leapYear.bestStreak).toBe(3);

    // Virada de ano + registros em datas futuras que NÃO podem inflar streak nem recorde
    const yearBoundaryWithFuture = calculateDailyStreak({
      mealLogs: [
        makeMealLog('2025-12-30', 'breakfast'),
        makeMealLog('2025-12-31', 'breakfast'),
        makeMealLog('2026-01-01', 'breakfast'),
        // Datas futuras formando um bloco de 5 dias no futuro -> devem ser ignoradas
        makeMealLog('2026-01-02', 'breakfast'),
        makeMealLog('2026-01-03', 'breakfast'),
        makeMealLog('2026-01-04', 'breakfast'),
        makeMealLog('2026-01-05', 'breakfast'),
        makeMealLog('2026-01-06', 'breakfast'),
        // Data inválida -> ignorada silenciosamente
        makeMealLog('2026-02-30', 'breakfast'),
      ],
      habitRecords: [makeHabit('2026-01-05', { waterMl: 2000, sleepHours: 8 })],
      today: '2026-01-01',
    });

    expect(yearBoundaryWithFuture.currentStreak).toBe(3);
    expect(yearBoundaryWithFuture.bestStreak).toBe(3);
    expect(yearBoundaryWithFuture.lastCompletedDate).toBe('2026-01-01');

    expect(() =>
      calculateDailyStreak({ mealLogs: [], habitRecords: [], today: 'data-invalida' }),
    ).toThrow(/Data de referência inválida/i);
  });

  it('suporta a futura categoria exercise sem duplicar registros da mesma categoria', () => {
    // Apenas exercise (mesmo duplicado no mesmo dia) = 1 categoria -> não ativa
    const onlyExercise = calculateDailyStreak({
      mealLogs: [],
      habitRecords: [],
      extraSecondaryActivities: [
        { date: '2026-12-11', category: 'exercise' },
        { date: '2026-12-11', category: 'exercise' },
      ],
      today: '2026-12-11',
    });
    expect(onlyExercise.currentStreak).toBe(0);
    expect(onlyExercise.todayCriteria.secondaryCategories).toEqual(['exercise']);
    expect(onlyExercise.todayCriteria.secondaryMet).toBe(false);

    // exercise + water = 2 categorias distintas -> ativa
    const exerciseAndWater = calculateDailyStreak({
      mealLogs: [],
      habitRecords: [makeHabit('2026-12-11', { waterMl: 500 })],
      extraSecondaryActivities: [{ date: '2026-12-11', category: 'exercise' }],
      today: '2026-12-11',
    });
    expect(exerciseAndWater.currentStreak).toBe(1);
    expect(exerciseAndWater.todayCriteria.secondaryCategories).toEqual(['water', 'exercise']);
    expect(exerciseAndWater.todayCriteria.secondaryMet).toBe(true);
  });

  it('compõe atualizações do dia atual em O(1) via baseline histórico de forma idêntica ao recálculo completo', () => {
    const pastMeals = [
      makeMealLog('2026-12-01', 'lunch'),
      makeMealLog('2026-12-02', 'lunch'),
      makeMealLog('2026-12-03', 'lunch'),
      makeMealLog('2026-12-04', 'lunch'),
      // lacuna em 05/12 -> recorde anterior = 4
      makeMealLog('2026-12-09', 'lunch'),
      makeMealLog('2026-12-10', 'lunch'),
    ];
    const today = '2026-12-11';
    const initialHabitToday = makeHabit(today, { sleepHours: 7 });

    const { baseline, summary: initialSummary } = calculateDailyStreakWithBaseline({
      mealLogs: pastMeals,
      habitRecords: [initialHabitToday],
      today,
    });

    expect(baseline).toEqual({
      evaluatedDate: today,
      streakEndingYesterday: 2,
      bestBeforeToday: 4,
      lastCompletedBeforeToday: '2026-12-10',
      totalActiveDaysBeforeToday: 6,
      recent6DaysActiveMask: 3,
    });
    expect(initialSummary.currentStreak).toBe(2);
    expect(initialSummary.bestStreak).toBe(4);
    expect(initialSummary.totalActiveDays).toBe(6);
    expect(initialSummary.recent7Days).toHaveLength(7);
    expect(initialSummary.recent7Days?.map((d) => d.active)).toEqual([
      false,
      false,
      false,
      false,
      true,
      true,
      false,
    ]);

    // Usuário adiciona água hoje -> sono + água satisfaz Critério 2 em O(1)
    const updatedHabitToday = makeHabit(today, { waterMl: 250, sleepHours: 7 });
    const recomposedAfterAdd = composeDailyStreakSummary(
      baseline,
      evaluateDayStreakCriteria({ habitRecord: updatedHabitToday }),
    );
    const fullAfterAdd = calculateDailyStreak({
      mealLogs: pastMeals,
      habitRecords: [updatedHabitToday],
      today,
    });
    expect(recomposedAfterAdd).toEqual(fullAfterAdd);
    expect(recomposedAfterAdd.currentStreak).toBe(3);
    expect(recomposedAfterAdd.bestStreak).toBe(4);

    // Usuário clica em Desfazer (água volta para 0) -> volta exatamente para 2 dias
    const recomposedAfterUndo = composeDailyStreakSummary(
      baseline,
      evaluateDayStreakCriteria({ habitRecord: initialHabitToday }),
    );
    expect(recomposedAfterUndo).toEqual(initialSummary);
    expect(recomposedAfterUndo.currentStreak).toBe(2);
  });

  it('preserva a sequência quando uma data passada perdida está protegida por escudo', () => {
    const protectedResult = calculateDailyStreak({
      mealLogs: [makeMealLog('2026-12-09', 'lunch'), makeMealLog('2026-12-10', 'dinner')],
      habitRecords: [],
      protectedDates: ['2026-12-11'],
      today: '2026-12-12',
    });

    expect(protectedResult.currentStreak).toBe(3);
    expect(protectedResult.bestStreak).toBe(3);
    expect(protectedResult.lastCompletedDate).toBe('2026-12-11');
  });

  it('lista todas as datas ativas para o calendário mensal incluindo escudo e hoje completo', () => {
    const active = collectActiveStreakDates({
      mealLogs: [makeMealLog('2026-12-09', 'lunch'), makeMealLog('2026-12-12', 'dinner')],
      habitRecords: [makeHabit('2026-12-10', { waterMl: 500, sleepHours: 7 })],
      protectedDates: ['2026-12-11'],
      today: '2026-12-12',
    });

    expect(active).toEqual(['2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12']);
  });
});
