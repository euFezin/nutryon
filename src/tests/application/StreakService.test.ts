import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '@/application/AuthService';
import { CalorieTrackerService } from '@/application/CalorieTrackerService';
import { DailyHabitService } from '@/application/DailyHabitService';
import { StreakError, StreakService } from '@/application/StreakService';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('StreakService (Etapa 2 — v1.10.0)', () => {
  let dbName: string;
  let bundle: LocalPersistenceBundle;
  let trackerService: CalorieTrackerService;
  let habitService: DailyHabitService;
  let streakService: StreakService;
  let authService: AuthService;

  function initServices(targetBundle: LocalPersistenceBundle) {
    trackerService = new CalorieTrackerService(
      targetBundle.repositories.mealLogs,
      targetBundle.repositories.foodCatalog,
      targetBundle.repositories.customFoods,
      targetBundle.repositories.tbcaCatalog,
    );
    habitService = new DailyHabitService(
      targetBundle.repositories.dailyHabits,
      targetBundle.repositories.profilePlans,
      targetBundle.repositories.preferences,
    );
    streakService = new StreakService(
      targetBundle.repositories.mealLogs,
      targetBundle.repositories.dailyHabits,
    );
    authService = new AuthService(targetBundle.repositories, { pbkdf2Iterations: 1_000 });
  }

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    dbName = `nutryon_streak_test_${crypto.randomUUID()}`;
    bundle = createLocalPersistence(dbName);
    initServices(bundle);
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('integra CalorieTrackerService e DailyHabitService respeitando Critério 1, Critério 2, OU, interrupção estrita e exclusão de datas futuras', async () => {
    // 08/12: Critério 1 (refeição personalizada com alimento)
    const customDay = await trackerService.addCustomMeal('user-1', '2026-12-08', 'Pré-treino');
    const customMealId = customDay.meals.find((m) => m.name === 'Pré-treino')!.id;
    await trackerService.addFoodToMeal('user-1', '2026-12-08', customMealId, 'taco-1', 120);

    // 09/12: Critério 2 (água + sono > 0)
    await habitService.addWaterMl('user-1', '2026-12-09', 250);
    await habitService.addWaterMl('user-1', '2026-12-09', 500);
    await habitService.setSleepHours('user-1', '2026-12-09', 7);

    // 10/12: ambos os critérios cumpridos -> ainda conta como apenas 1 dia
    await trackerService.addFoodToMeal('user-1', '2026-12-10', 'meal-lunch', 'taco-1', 150);
    await habitService.addWaterMl('user-1', '2026-12-10', 1000);
    await habitService.addSteps('user-1', '2026-12-10', 4000);

    // Registro em data futura (12/12 e 13/12 quando hoje é 11/12) -> deve ser ignorado
    await trackerService.addFoodToMeal('user-1', '2026-12-12', 'meal-breakfast', 'taco-1', 100);
    await trackerService.addFoodToMeal('user-1', '2026-12-13', 'meal-breakfast', 'taco-1', 100);

    // Em 11/12 antes de registrar hoje: mantém 3 dias ativos sem perder antes da meia-noite
    const pending = await streakService.getSummary('user-1', '2026-12-11');
    expect(pending.currentStreak).toBe(3);
    expect(pending.bestStreak).toBe(3);
    expect(pending.isTodayCompleted).toBe(false);
    expect(pending.lastCompletedDate).toBe('2026-12-10');

    // Em 11/12 com apenas água repetida 2x + sono 0h -> ainda NÃO ativa o dia
    await habitService.addWaterMl('user-1', '2026-12-11', 250);
    await habitService.addWaterMl('user-1', '2026-12-11', 250);
    await habitService.setSleepHours('user-1', '2026-12-11', 0);

    const stillPending = await streakService.getSummary('user-1', '2026-12-11');
    expect(stillPending.currentStreak).toBe(3);
    expect(stillPending.isTodayCompleted).toBe(false);
    expect(stillPending.todayCriteria.secondaryCategories).toEqual(['water']);

    // Se virar para 12/12 sem ter completado 11/12 -> sequência de 3 dias é interrompida (12/12 já tem alimento -> recomeça em 1, recorde preservado em 3)
    const nextDay = await streakService.getSummary('user-1', '2026-12-12');
    expect(nextDay.currentStreak).toBe(1);
    expect(nextDay.bestStreak).toBe(3);
    expect(nextDay.isTodayCompleted).toBe(true);

    // Em 15/12 (sem registros em 14/12 nem 15/12) -> currentStreak = 0, bestStreak = 3
    const broken = await streakService.getSummary('user-1', '2026-12-15');
    expect(broken.currentStreak).toBe(0);
    expect(broken.bestStreak).toBe(3);
    expect(broken.isTodayCompleted).toBe(false);

    await expect(streakService.getSummary('user-1', '11/12/2026')).rejects.toBeInstanceOf(
      StreakError,
    );
  });

  it('preserva sequência atual e recorde histórico após fechamento e reabertura do IndexedDB', async () => {
    await trackerService.addFoodToMeal('user-1', '2026-12-07', 'meal-breakfast', 'taco-1', 100);
    await trackerService.addFoodToMeal('user-1', '2026-12-08', 'meal-lunch', 'taco-1', 100);
    await trackerService.addFoodToMeal('user-1', '2026-12-09', 'meal-dinner', 'taco-1', 100);
    // lacuna em 10/12 -> recorde histórico = 3
    await habitService.setWaterMl('user-1', '2026-12-11', 500);
    await habitService.setSteps('user-1', '2026-12-11', 2500);

    const beforeRestart = await streakService.getSummary('user-1', '2026-12-11');
    expect(beforeRestart.currentStreak).toBe(1);
    expect(beforeRestart.bestStreak).toBe(3);

    // Simula fechamento do navegador e reabertura da aplicação sobre o mesmo banco IndexedDB
    await bundle.dbClient.close();
    bundle = createLocalPersistence(dbName);
    initServices(bundle);

    const afterRestart = await streakService.getSummary('user-1', '2026-12-11');
    expect(afterRestart).toEqual(beforeRestart);
  });

  it('mantém consistência imediata após edições, remoções e Desfazer (incluindo recomposição O(1) via baseline)', async () => {
    await trackerService.addFoodToMeal('user-1', '2026-12-10', 'meal-lunch', 'taco-1', 100);
    await habitService.setSleepHours('user-1', '2026-12-11', 7.5);

    const { baseline, summary: initial } = await streakService.getSummaryWithBaseline(
      'user-1',
      '2026-12-11',
    );
    expect(initial.currentStreak).toBe(1);
    expect(initial.isTodayCompleted).toBe(false);

    // Adiciona água hoje (sono + água -> ativa hoje para 2 dias)
    const afterWater = await habitService.addWaterMl('user-1', '2026-12-11', 250);
    const todayLogEmpty = await trackerService.getDailyLog('user-1', '2026-12-11');
    const recomposedAdd = streakService.recomposeForToday(baseline, todayLogEmpty, afterWater);
    const freshAdd = await streakService.getSummary('user-1', '2026-12-11');
    expect(recomposedAdd).toEqual(freshAdd);
    expect(recomposedAdd.currentStreak).toBe(2);
    expect(recomposedAdd.bestStreak).toBe(2);

    // Desfaz água (volta para 0 ml) -> retorna imediatamente para 1 dia
    const afterUndoWater = await habitService.setWaterMl('user-1', '2026-12-11', 0);
    const recomposedUndo = streakService.recomposeForToday(
      baseline,
      todayLogEmpty,
      afterUndoWater,
    );
    const freshUndo = await streakService.getSummary('user-1', '2026-12-11');
    expect(recomposedUndo).toEqual(freshUndo);
    expect(recomposedUndo.currentStreak).toBe(1);
    expect(recomposedUndo.bestStreak).toBe(1);

    // Adiciona alimento hoje e depois remove o único alimento -> ativa e depois desativa corretamente
    const withFood = await trackerService.addFoodToMeal(
      'user-1',
      '2026-12-11',
      'meal-snack',
      'taco-1',
      100,
    );
    expect(
      streakService.recomposeForToday(baseline, withFood, afterUndoWater).currentStreak,
    ).toBe(2);

    const snackItemId = withFood.meals.find((m) => m.id === 'meal-snack')!.items[0].id;
    const withoutFood = await trackerService.removeFoodItem(
      'user-1',
      '2026-12-11',
      'meal-snack',
      snackItemId,
    );
    expect(
      streakService.recomposeForToday(baseline, withoutFood, afterUndoWater).currentStreak,
    ).toBe(1);
    expect((await streakService.getSummary('user-1', '2026-12-11')).currentStreak).toBe(1);
  });

  it('isola completamente dados entre usuários e limpa tudo após exclusão da conta', async () => {
    const userA = await authService.register({
      name: 'Usuario A',
      email: 'a@streak.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });
    const userB = await authService.register({
      name: 'Usuario B',
      email: 'b@streak.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });

    await trackerService.addFoodToMeal(userA.id, '2026-12-10', 'meal-lunch', 'taco-1', 100);
    await trackerService.addFoodToMeal(userA.id, '2026-12-11', 'meal-lunch', 'taco-1', 100);
    await habitService.setWaterMl(userB.id, '2026-12-11', 500);
    await habitService.setSleepHours(userB.id, '2026-12-11', 8);

    const summaryA = await streakService.getSummary(userA.id, '2026-12-11');
    const summaryB = await streakService.getSummary(userB.id, '2026-12-11');
    expect(summaryA.currentStreak).toBe(2);
    expect(summaryB.currentStreak).toBe(1);

    // Exclui conta A -> streak de A zera e dados de B permanecem intactos
    await authService.deleteAccount({ userId: userA.id, currentPassword: 'Password123' });
    const afterDeleteA = await streakService.getSummary(userA.id, '2026-12-11');
    const afterDeleteB = await streakService.getSummary(userB.id, '2026-12-11');
    expect(afterDeleteA.currentStreak).toBe(0);
    expect(afterDeleteA.bestStreak).toBe(0);
    expect(afterDeleteB.currentStreak).toBe(1);
    expect(afterDeleteB.bestStreak).toBe(1);
  });
});
