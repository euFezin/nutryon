import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  CalorieTrackerError,
  CalorieTrackerService,
} from '@/application/CalorieTrackerService';
import { calculateDailyTotals } from '@/domain/tracker/mealAggregator';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('CalorieTrackerService', () => {
  let bundle: LocalPersistenceBundle;
  let service: CalorieTrackerService;

  beforeEach(() => {
    bundle = createLocalPersistence(`nutryon_tracker_test_${crypto.randomUUID()}`);
    service = new CalorieTrackerService(
      bundle.repositories.mealLogs,
      bundle.repositories.foodCatalog,
    );
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('adiciona alimento TACO, recalcula ao editar gramagem e remove atualizando totais', async () => {
    const initial = await service.getDailyLog('user-1', '2026-12-06');
    expect(initial.meals).toHaveLength(4);

    // taco-1 = Arroz, integral, cozido (123.53 kcal / 100g)
    const afterAdd = await service.addFoodToMeal(
      'user-1',
      '2026-12-06',
      'meal-lunch',
      'taco-1',
      200,
    );

    const lunch = afterAdd.meals.find((m) => m.id === 'meal-lunch')!;
    expect(lunch.items).toHaveLength(1);
    expect(lunch.items[0].kcal).toBe(247.1);
    expect(calculateDailyTotals(afterAdd.meals).kcal).toBe(247.1);

    // Edita para 100 g -> recalcula direto da TACO sem erro acumulado
    const afterEdit = await service.updateFoodItemGrams(
      'user-1',
      '2026-12-06',
      'meal-lunch',
      lunch.items[0].id,
      100,
    );
    expect(calculateDailyTotals(afterEdit.meals).kcal).toBe(123.5);

    const afterRemove = await service.removeFoodItem(
      'user-1',
      '2026-12-06',
      'meal-lunch',
      lunch.items[0].id,
    );
    expect(calculateDailyTotals(afterRemove.meals).kcal).toBe(0);
  });

  it('suporta refeições personalizadas, protege refeições padrão e isola por data e usuário', async () => {
    const withCustom = await service.addCustomMeal('user-1', '2026-12-06', 'Ceia');
    const customMeal = withCustom.meals.find((m) => m.name === 'Ceia');
    expect(customMeal?.slot).toBe('custom');

    await expect(
      service.removeCustomMeal('user-1', '2026-12-06', 'meal-breakfast'),
    ).rejects.toBeInstanceOf(CalorieTrackerError);

    await service.addFoodToMeal('user-1', '2026-12-06', customMeal!.id, 'taco-1', 150);

    // Outro dia do mesmo usuário e mesmo dia de outro usuário permanecem limpos
    const otherDay = await service.getDailyLog('user-1', '2026-12-05');
    expect(otherDay.meals).toHaveLength(4);
    expect(calculateDailyTotals(otherDay.meals).kcal).toBe(0);

    const otherUser = await service.getDailyLog('user-2', '2026-12-06');
    expect(otherUser.meals).toHaveLength(4);
    expect(calculateDailyTotals(otherUser.meals).kcal).toBe(0);

    const afterDeleteCustom = await service.removeCustomMeal(
      'user-1',
      '2026-12-06',
      customMeal!.id,
    );
    expect(afterDeleteCustom.meals.some((m) => m.name === 'Ceia')).toBe(false);
  });
});
