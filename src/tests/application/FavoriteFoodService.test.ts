import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '@/application/AuthService';
import { CustomFoodService } from '@/application/CustomFoodService';
import {
  FavoriteFoodError,
  FavoriteFoodService,
  MAX_FAVORITE_FOODS_PER_USER,
} from '@/application/FavoriteFoodService';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('FavoriteFoodService (Etapa 2 — v1.11.0)', () => {
  let bundle: LocalPersistenceBundle;
  let authService: AuthService;
  let customFoodService: CustomFoodService;
  let favoriteService: FavoriteFoodService;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon-fav-test-${crypto.randomUUID()}`);
    authService = new AuthService(bundle.repositories);
    customFoodService = new CustomFoodService(bundle.repositories.customFoods);
    favoriteService = new FavoriteFoodService(
      bundle.repositories.preferences,
      bundle.repositories.foodCatalog,
      bundle.repositories.customFoods,
      bundle.repositories.tbcaCatalog,
    );
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('favorita e desfavorita itens TACO, TBCA, Suplemento e Personalizado preservando ordem e preferências', async () => {
    const user = await authService.register({
      name: 'Marina Fav',
      email: 'marina@fav.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });

    const custom = await customFoodService.create(user.id, {
      name: 'Barra de Proteína Caseira',
      brandOrNotes: 'Receita própria',
      category: 'Industrializados e suplementos',
      mode: 'perServing',
      servingLabel: '1 unidade',
      servingGrams: 50,
      kcal: 210,
      proteinG: 18,
      carbsG: 16,
      fatG: 8,
    });

    const tbcaSamples = await bundle.repositories.tbcaCatalog.search({ query: 'pão francês', limit: 1 });
    expect(tbcaSamples.length).toBeGreaterThan(0);
    const tbcaId = tbcaSamples[0].id;

    // Preserva preferência pré-existente ao salvar favoritos
    await bundle.repositories.preferences.savePreferences({
      rememberSessionDefault: false,
      waterSuggestionByUser: { [user.id]: 2600 },
    });

    const r1 = await favoriteService.toggleFavorite(user.id, 'taco-1', 'taco');
    expect(r1.isFavorite).toBe(true);
    const r2 = await favoriteService.toggleFavorite(user.id, tbcaId, 'tbca');
    expect(r2.isFavorite).toBe(true);
    const r3 = await favoriteService.toggleFavorite(user.id, 'supp-wpc', 'supplement');
    expect(r3.isFavorite).toBe(true);
    const r4 = await favoriteService.toggleFavorite(user.id, custom.id, 'custom');
    expect(r4.isFavorite).toBe(true);

    const foods = await favoriteService.listFavoriteCatalogFoods(user.id);
    expect(foods.map((f) => `${f.source}:${f.id}`)).toEqual([
      `custom:${custom.id}`,
      'ai_estimated:supp-wpc',
      `tbca:${tbcaId}`,
      'taco:taco-1',
    ]);

    const prefsAfter = await bundle.repositories.preferences.getPreferences();
    expect(prefsAfter.rememberSessionDefault).toBe(false);
    expect(prefsAfter.waterSuggestionByUser?.[user.id]).toBe(2600);

    // Desfavoritar remove apenas o item solicitado
    const removed = await favoriteService.toggleFavorite(user.id, 'supp-wpc', 'supplement');
    expect(removed.isFavorite).toBe(false);
    const foodsAfter = await favoriteService.listFavoriteCatalogFoods(user.id);
    expect(foodsAfter.some((f) => f.id === 'supp-wpc')).toBe(false);
    expect(foodsAfter).toHaveLength(3);
  });

  it('isola favoritos por usuário, ignora personalizado excluído órfão e limpa tudo em AuthService.deleteAccount()', async () => {
    const userA = await authService.register({
      name: 'Conta A',
      email: 'a@fav.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });
    const userB = await authService.register({
      name: 'Conta B',
      email: 'b@fav.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });

    const customA = await customFoodService.create(userA.id, {
      name: 'Panqueca da A',
      category: 'Cereais e derivados',
      mode: 'per100g',
      kcal: 190,
      proteinG: 12,
      carbsG: 24,
      fatG: 5,
    });

    await favoriteService.toggleFavorite(userA.id, 'taco-1', 'taco');
    await favoriteService.toggleFavorite(userA.id, customA.id, 'custom');
    await favoriteService.toggleFavorite(userB.id, 'supp-wpi', 'supplement');

    // Conta B não pode favoritar alimento personalizado da Conta A
    await expect(
      favoriteService.toggleFavorite(userB.id, customA.id, 'custom'),
    ).rejects.toBeInstanceOf(FavoriteFoodError);

    expect((await favoriteService.listFavoriteCatalogFoods(userA.id)).map((f) => f.id)).toEqual([
      customA.id,
      'taco-1',
    ]);
    expect((await favoriteService.listFavoriteCatalogFoods(userB.id)).map((f) => f.id)).toEqual([
      'supp-wpi',
    ]);

    // Excluir o alimento personalizado torna a referência órfã, ignorada silenciosamente na resolução
    await customFoodService.delete(userA.id, customA.id);
    expect((await favoriteService.listFavoriteCatalogFoods(userA.id)).map((f) => f.id)).toEqual([
      'taco-1',
    ]);

    // Excluir Conta A remove favoriteFoodsByUser[userA.id] preservando Conta B
    await authService.login({
      email: 'a@fav.app',
      password: 'Password123',
      persistAcrossRestarts: true,
    });
    await authService.deleteAccount({
      userId: userA.id,
      currentPassword: 'Password123',
    });

    const prefsAfterDelete = await bundle.repositories.preferences.getPreferences();
    expect(prefsAfterDelete.favoriteFoodsByUser?.[userA.id]).toBeUndefined();
    expect(prefsAfterDelete.favoriteFoodsByUser?.[userB.id]).toHaveLength(1);
  });

  it('respeita o limite máximo de 100 favoritos por usuário', async () => {
    const user = await authService.register({
      name: 'Limite Fav',
      email: 'limit@fav.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });

    const seededRefs = Array.from({ length: MAX_FAVORITE_FOODS_PER_USER }, (_, idx) => ({
      foodId: `taco-${idx + 1}`,
      foodSource: 'taco' as const,
      addedAt: '2026-12-10T10:00:00.000Z',
    }));

    await bundle.repositories.preferences.savePreferences({
      rememberSessionDefault: true,
      favoriteFoodsByUser: { [user.id]: seededRefs },
    });

    await expect(
      favoriteService.toggleFavorite(user.id, 'supp-wpc', 'supplement'),
    ).rejects.toThrow(/Limite de 100 alimentos favoritos/i);
  });
});
