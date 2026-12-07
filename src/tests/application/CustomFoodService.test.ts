import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '@/application/AuthService';
import { CalorieTrackerService } from '@/application/CalorieTrackerService';
import { CustomFoodError, CustomFoodService } from '@/application/CustomFoodService';
import { calculateDailyTotals } from '@/domain/tracker/mealAggregator';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('CustomFoodService + integração com CalorieTrackerService', () => {
  let bundle: LocalPersistenceBundle;
  let customFoodService: CustomFoodService;
  let trackerService: CalorieTrackerService;
  let authService: AuthService;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_custom_food_test_${crypto.randomUUID()}`);
    customFoodService = new CustomFoodService(bundle.repositories.customFoods);
    trackerService = new CalorieTrackerService(
      bundle.repositories.mealLogs,
      bundle.repositories.foodCatalog,
      bundle.repositories.customFoods,
    );
    authService = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('cadastra, busca, integra no rastreador e preserva snapshot se alimento for excluído', async () => {
    const created = await customFoodService.create('user-1', {
      name: 'Iogurte Proteico Caseiro',
      brandOrNotes: 'Sem açúcar',
      category: 'Laticínios',
      mode: 'perServing',
      servingLabel: '1 pote',
      servingGrams: 150,
      kcal: 150,
      proteinG: 18,
      carbsG: 12,
      fatG: 3,
    });

    expect(created.per100g.kcal).toBe(100);
    expect(created.per100g.proteinG).toBe(12);

    // Busca unificada encontra o alimento personalizado marcado com source = 'custom'
    const catalogResults = await trackerService.searchCatalog('user-1', {
      query: 'iogurte proteico',
    });
    expect(catalogResults[0]?.source).toBe('custom');
    expect(catalogResults[0]?.id).toBe(created.id);

    // Outro usuário não enxerga o alimento personalizado de user-1
    const otherUserResults = await trackerService.searchCatalog('user-2', {
      query: 'iogurte proteico',
      source: 'custom',
    });
    expect(otherUserResults).toEqual([]);

    // Adiciona no diário alimentar (150 g -> 150 kcal)
    const logAfterAdd = await trackerService.addFoodToMeal(
      'user-1',
      '2026-12-07',
      'meal-snack',
      created.id,
      150,
      'custom',
    );
    const snack = logAfterAdd.meals.find((m) => m.id === 'meal-snack')!;
    expect(snack.items[0].foodSource).toBe('custom');
    expect(snack.items[0].kcal).toBe(150);

    // Exclui o alimento personalizado -> histórico existente continua editável via snapshot
    await customFoodService.delete('user-1', created.id);
    const logAfterEdit = await trackerService.updateFoodItemGrams(
      'user-1',
      '2026-12-07',
      'meal-snack',
      snack.items[0].id,
      300,
    );
    expect(calculateDailyTotals(logAfterEdit.meals).kcal).toBe(300);

    // Garante que TACO oficial permanece intacta (597 itens)
    expect((await bundle.repositories.foodCatalog.search({ limit: 1000 })).length).toBe(597);
  });

  it('impede edição/exclusão por outro usuário e apaga alimentos personalizados ao excluir conta', async () => {
    const userA = await authService.register({
      name: 'User A',
      email: 'a@nutryon.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });
    const userB = await authService.register({
      name: 'User B',
      email: 'b@nutryon.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });

    const foodA = await customFoodService.create(userA.id, {
      name: 'Panqueca de Aveia',
      category: 'Receitas caseiras',
      mode: 'per100g',
      kcal: 220,
      proteinG: 12,
      carbsG: 30,
      fatG: 5,
    });

    await expect(customFoodService.delete(userB.id, foodA.id)).rejects.toBeInstanceOf(
      CustomFoodError,
    );

    await authService.deleteAccount({ userId: userA.id, currentPassword: 'Password123' });
    expect(await customFoodService.listByUser(userA.id)).toEqual([]);
  });
});
