import { beforeEach, afterEach, describe, expect, it } from 'vitest';
import { CalorieTrackerService } from '@/application/CalorieTrackerService';
import { parseAndValidateBackup } from '@/domain/backup/backupValidators';
import { formatFoodDisplay } from '@/domain/tracker/foodPresentation';
import { tnibFoodToCatalogFood } from '@/domain/tracker/customFoodValidators';
import {
  NUTRYON_BACKUP_APP_ID,
  NUTRYON_BACKUP_SCHEMA_VERSION,
  type NutryonBackupPayload,
} from '@/domain/types';
import { createLocalPersistence, type LocalPersistenceBundle } from '@/persistence/local/createLocalPersistence';
import { TnibFoodRepository } from '@/persistence/local/TnibFoodRepository';

describe('Catálogo TNIB integrado (v1.32.0)', () => {
  let bundle: LocalPersistenceBundle;

  beforeEach(() => {
    bundle = createLocalPersistence(`nutryon_tnib_repo_${crypto.randomUUID()}`);
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('expõe 1.328 itens válidos, unidades ml/g corretas e preserva o nome sem peso ou marca acoplada fora do original', async () => {
    const repo = new TnibFoodRepository();
    const { items, totalMatches } = await repo.searchWithCount({ limit: 2000 });

    expect(totalMatches).toBe(1328);
    expect(items).toHaveLength(1328);

    // Combos zerados 0/0/0/0 e duplicatas de loja/tamanho excluídos
    expect(await repo.getById('mcd-mequi-box-classico-para-3')).toBeNull();
    expect(await repo.getById('mcd-mequi-box-classico-para-4')).toBeNull();
    expect(await repo.getById('bauducco-wafer-morango-78g')).toBeNull();
    expect(await repo.getById('mcd-coca-cola-300ml')).toBeNull();
    expect(await repo.getById('sadia-nuggets-crocante-300g-2')).toBeNull();

    const biffinho = await repo.getById('giraffas-biffinho-de-quadril-85g');
    expect(biffinho).not.toBeNull();
    expect(biffinho!.per100g.saturatedFatG).toBeNull();
    expect(biffinho!.name).toBe('Biffinho de Quadril');
    expect(biffinho!.brandOrNotes).toBe('Giraffas');

    const milkshake = await repo.getById('giraffas-chocolate-400ml');
    expect(milkshake).not.toBeNull();
    expect(milkshake!.unit).toBe('ml');
    expect(milkshake!.per100g.fiberG).toBeNull();

    const pepperoni = await repo.getById('pizzahut-breadstick-pepperoni');
    expect(pepperoni).not.toBeNull();
    expect(pepperoni!.name).toBe('Breadstick Pepperoni');
    expect(pepperoni!.brandOrNotes).toBe('Pizza Hut');

    const display = formatFoodDisplay(tnibFoodToCatalogFood(pepperoni!));
    expect(display.primaryName).toBe('Breadstick Pepperoni');
    expect(display.secondaryDetails).toBe('Pizza Hut');

    const macCheese = await repo.getById('seara-mac-amp-cheese-tradicional-300g');
    expect(macCheese?.name).toBe('Mac&Cheese Tradicional Seara');

    const duxBanoffee = await repo.getById('dux-whey-protein-concentrado-banoffee-900g');
    expect(duxBanoffee?.name).toBe('Whey Protein Concentrado — Sabor Banoffee');
    expect(duxBanoffee?.brandOrNotes).toBe('Dux Nutrition');
  });

  it('busca unificada encontra por marca ou nome e registra refeição com foodSource tnib', async () => {
    const tracker = new CalorieTrackerService(
      bundle.repositories.mealLogs,
      bundle.repositories.foodCatalog,
      bundle.repositories.customFoods,
      bundle.repositories.tbcaCatalog,
      bundle.repositories.aiCatalog,
      bundle.repositories.tnibCatalog,
    );

    const byBrand = await tracker.searchCatalogWithMeta('user-tnib', {
      query: 'pizza hut pepperoni',
      limit: 10,
    });
    expect(byBrand.items.some((f) => f.source === 'tnib' && f.brandOrNotes === 'Pizza Hut')).toBe(
      true,
    );

    const firstTnib = byBrand.items.find((f) => f.source === 'tnib')!;
    const updated = await tracker.addFoodToMeal(
      'user-tnib',
      '2026-12-24',
      'meal-dinner',
      firstTnib.id,
      120,
      'tnib',
    );
    const dinner = updated.meals.find((m) => m.id === 'meal-dinner')!;
    expect(dinner.items[0].foodSource).toBe('tnib');
    expect(dinner.items[0].foodId).toBe(firstTnib.id);
  });

  it('aceita foodSource tnib na validação de backup JSON', () => {
    const payload: NutryonBackupPayload = {
      app: NUTRYON_BACKUP_APP_ID,
      schemaVersion: NUTRYON_BACKUP_SCHEMA_VERSION,
      exportedAt: '2026-12-24T18:00:00.000Z',
      userId: 'u1',
      data: {
        profile: null,
        plans: [],
        mealLogs: [
          {
            id: 'u1:2026-12-24',
            userId: 'u1',
            date: '2026-12-24',
            updatedAt: '2026-12-24T18:00:00.000Z',
            meals: [
              {
                id: 'meal-lunch',
                slot: 'lunch',
                name: 'Almoço',
                items: [
                  {
                    id: 'item-1',
                    foodId: 'pizzahut-breadstick-pepperoni',
                    foodSource: 'tnib',
                    foodName: 'Breadstick Pepperoni',
                    unit: 'g',
                    grams: 100,
                    kcal: 370,
                    proteinG: 14,
                    carbsG: 42,
                    fatG: 15,
                    addedAt: '2026-12-24T18:00:00.000Z',
                  },
                ],
              },
            ],
          },
        ],
        dailyHabits: [],
        weightEntries: [],
        customFoods: [],
        savedMeals: [],
        exerciseEntries: [],
        customExercises: [],
        preferences: {
          waterSuggestionMl: null,
          weightGoals: null,
          favoriteFoods: [
            {
              foodId: 'pizzahut-breadstick-pepperoni',
              foodSource: 'tnib',
              addedAt: '2026-12-24T18:00:00.000Z',
            },
          ],
        },
      },
    };

    const parsed = parseAndValidateBackup(JSON.stringify(payload));
    expect(parsed.error).toBeNull();
    expect(parsed.payload?.data.mealLogs[0].meals[0].items[0].foodSource).toBe('tnib');
    expect(parsed.payload?.data.preferences.favoriteFoods[0].foodSource).toBe('tnib');
  });
});
