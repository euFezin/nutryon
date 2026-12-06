import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DailyHabitService, HabitValidationError } from '@/application/DailyHabitService';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('DailyHabitService', () => {
  let bundle: LocalPersistenceBundle;
  let service: DailyHabitService;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_habits_test_${crypto.randomUUID()}`);
    service = new DailyHabitService(
      bundle.repositories.dailyHabits,
      bundle.repositories.profilePlans,
      bundle.repositories.preferences,
    );
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('registra água, sono e passos por data e mantém isolamento entre datas e usuários', async () => {
    await service.addWaterMl('user-1', '2026-12-06', 500);
    await service.addWaterMl('user-1', '2026-12-06', 250);
    await service.setSleepHours('user-1', '2026-12-06', 7.5);
    await service.addSteps('user-1', '2026-12-06', 4500);

    const day6 = await service.getByDate('user-1', '2026-12-06');
    expect(day6.waterMl).toBe(750);
    expect(day6.sleepHours).toBe(7.5);
    expect(day6.steps).toBe(4500);

    // Outra data do mesmo usuário e mesma data de outro usuário permanecem zeradas
    const day5 = await service.getByDate('user-1', '2026-12-05');
    expect(day5.waterMl).toBe(0);
    expect(day5.sleepHours).toBeNull();
    expect(day5.steps).toBe(0);

    const user2Day6 = await service.getByDate('user-2', '2026-12-06');
    expect(user2Day6.waterMl).toBe(0);
    expect(user2Day6.steps).toBe(0);

    await service.setWaterMl('user-1', '2026-12-05', 1800);
    const history = await service.listHistory('user-1');
    expect(history.map((h) => h.date)).toEqual(['2026-12-06', '2026-12-05']);
  });

  it('permite configurar sugestão de hidratação por usuário e rejeita valores inválidos', async () => {
    const initial = await service.getWaterSuggestion('user-1');
    expect(initial.ml).toBe(2000);
    expect(initial.source).toBe('default');

    const updated = await service.setWaterSuggestion('user-1', 2750);
    expect(updated).toEqual({ ml: 2750, source: 'custom' });

    const reloaded = await service.getWaterSuggestion('user-1');
    expect(reloaded.ml).toBe(2750);
    expect((await service.getWaterSuggestion('user-2')).ml).toBe(2000);

    await expect(service.setSleepHours('user-1', '2026-12-06', 30)).rejects.toBeInstanceOf(
      HabitValidationError,
    );
    await expect(service.setWaterSuggestion('user-1', 100)).rejects.toBeInstanceOf(
      HabitValidationError,
    );
  });
});
