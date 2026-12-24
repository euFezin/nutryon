import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '@/application/AuthService';
import { CalorieTrackerService } from '@/application/CalorieTrackerService';
import { CustomFoodService } from '@/application/CustomFoodService';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('CalorieTrackerService.listRecentCatalogFoods (Etapa 3 — v1.16.0)', () => {
  let bundle: LocalPersistenceBundle;
  let authService: AuthService;
  let trackerService: CalorieTrackerService;
  let customFoodService: CustomFoodService;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon-recent-foods-${crypto.randomUUID()}`);
    authService = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    trackerService = new CalorieTrackerService(
      bundle.repositories.mealLogs,
      bundle.repositories.foodCatalog,
      bundle.repositories.customFoods,
      bundle.repositories.tbcaCatalog,
    );
    customFoodService = new CustomFoodService(bundle.repositories.customFoods);
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('ordena por recência, deduplica mantendo a última porção, isola por usuário e ignora personalizado excluído', async () => {
    const userA = await authService.register({
      name: 'Alice Recentes',
      email: 'alice@recent.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });
    const userB = await authService.register({
      name: 'Bruno Recentes',
      email: 'bruno@recent.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });

    const customActive = await customFoodService.create(userA.id, {
      name: 'Panqueca de Aveia',
      category: 'Cereais e derivados',
      mode: 'per100g',
      kcal: 220,
      proteinG: 12,
      carbsG: 30,
      fatG: 6,
    });

    const customDeleted = await customFoodService.create(userA.id, {
      name: 'Bolo Temporário',
      category: 'Cereais e derivados',
      mode: 'per100g',
      kcal: 300,
      proteinG: 5,
      carbsG: 50,
      fatG: 9,
    });

    // Dia mais antigo: TACO #53 (Pão francês) 50 g + personalizado excluído 80 g
    await trackerService.addFoodToMeal(userA.id, '2026-12-10', 'meal-breakfast', 'taco-53', 50, 'taco');
    await trackerService.addFoodToMeal(
      userA.id,
      '2026-12-10',
      'meal-snack',
      customDeleted.id,
      80,
      'custom',
    );

    // Dia intermediário: Suplemento WPC 30 g + personalizado ativo 120 g
    await trackerService.addFoodToMeal(userA.id, '2026-12-12', 'meal-snack', 'supp-wpc', 30, 'supplement');
    await trackerService.addFoodToMeal(
      userA.id,
      '2026-12-12',
      'meal-dinner',
      customActive.id,
      120,
      'custom',
    );

    // Dia mais recente: TACO #53 novamente, agora com 75 g (deve ir para o topo com lastGrams = 75)
    await trackerService.addFoodToMeal(userA.id, '2026-12-14', 'meal-breakfast', 'taco-53', 75, 'taco');

    // Usuário B registra outro alimento (não deve vazar para A)
    await trackerService.addFoodToMeal(userB.id, '2026-12-15', 'meal-lunch', 'taco-1', 150, 'taco');

    // Exclui o personalizado temporário antes de listar
    await customFoodService.delete(userA.id, customDeleted.id);

    const recentsA = await trackerService.listRecentCatalogFoods(userA.id, 20);
    expect(recentsA.map((r) => `${r.food.source}:${r.food.id}`)).toEqual([
      'taco:taco-53',
      `custom:${customActive.id}`,
      'ai_estimated:supp-wpc',
    ]);
    expect(recentsA[0].lastGrams).toBe(75);
    expect(recentsA[0].lastUsedDate).toBe('2026-12-14');
    expect(recentsA[1].lastGrams).toBe(120);
    expect(recentsA[2].lastGrams).toBe(30);

    // Respeita limite informado
    const limited = await trackerService.listRecentCatalogFoods(userA.id, 2);
    expect(limited).toHaveLength(2);
    expect(limited[0].food.id).toBe('taco-53');

    // Usuário B vê apenas o próprio histórico
    const recentsB = await trackerService.listRecentCatalogFoods(userB.id, 20);
    expect(recentsB).toHaveLength(1);
    expect(recentsB[0].food.id).toBe('taco-1');
    expect(recentsB[0].lastGrams).toBe(150);
  });
});
