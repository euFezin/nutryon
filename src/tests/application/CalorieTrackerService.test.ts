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
      bundle.repositories.customFoods,
      bundle.repositories.tbcaCatalog,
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

  it('integra TBCA/USP na busca unificada e bloqueia registro silencioso com 0 kcal para itens TACO indisponíveis', async () => {
    // TACO #458 (Leite, de vaca, integral) possui '*' na fonte oficial -> não deve registrar 0 kcal
    await expect(
      service.addFoodToMeal('user-1', '2026-12-07', 'meal-breakfast', 'taco-458', 200, 'taco'),
    ).rejects.toBeInstanceOf(CalorieTrackerError);

    // TBCA BRC0044G (Leite, vaca, integral, UHT = 65 kcal/100g) registra corretamente
    const withTbcaMilk = await service.addFoodToMeal(
      'user-1',
      '2026-12-07',
      'meal-breakfast',
      'tbca-BRC0044G',
      200,
      'tbca',
    );
    const breakfast = withTbcaMilk.meals.find((m) => m.id === 'meal-breakfast')!;
    expect(breakfast.items).toHaveLength(1);
    expect(breakfast.items[0].foodSource).toBe('tbca');
    expect(breakfast.items[0].kcal).toBe(130);

    // Busca unificada informa contagem real por fonte e sinaliza hasMore sem truncar silenciosamente
    const meta = await service.searchCatalogWithMeta('user-1', {
      query: 'arroz cozido',
      source: 'all',
      limit: 5,
    });
    expect(meta.items).toHaveLength(5);
    expect(meta.tacoMatches).toBeGreaterThan(0);
    expect(meta.tbcaMatches).toBeGreaterThan(0);
    expect(meta.totalMatches).toBe(meta.tacoMatches + meta.tbcaMatches + meta.customMatches);
    expect(meta.hasMore).toBe(meta.totalMatches > 5);
  });

  it('preserva ordenação por relevância e consistência entre busca normal e com preloadedCustomFoods', async () => {
    const now = new Date().toISOString();
    await bundle.repositories.customFoods.save({
      id: 'custom-arroz-especial',
      userId: 'user-1',
      name: 'Arroz cozido da casa',
      category: 'Cereais e derivados',
      brandOrNotes: 'Receita caseira',
      servingLabel: null,
      servingGrams: null,
      per100g: { kcal: 130, proteinG: 2.5, carbsG: 28, fatG: 0.4, fiberG: 0.4, sodiumMg: 1 },
      createdAt: now,
      updatedAt: now,
    });

    const preloaded = await service.listUserCustomFoods('user-1');
    const [withoutPreload, withPreload] = await Promise.all([
      service.searchCatalogWithMeta('user-1', {
        query: 'arroz cozido',
        source: 'all',
        limit: Number.MAX_SAFE_INTEGER,
      }),
      service.searchCatalogWithMeta('user-1', {
        query: 'arroz cozido',
        source: 'all',
        limit: Number.MAX_SAFE_INTEGER,
        preloadedCustomFoods: preloaded,
      }),
    ]);

    expect(withPreload.totalMatches).toBe(withoutPreload.totalMatches);
    expect(withPreload.items.map((item) => item.id)).toEqual(
      withoutPreload.items.map((item) => item.id),
    );
    // Alimento personalizado que inicia exatamente com o termo buscado mantém prioridade no topo
    expect(withPreload.items[0]?.id).toBe('custom-arroz-especial');

    // Itens indisponíveis (TACO #458) continuam penalizados abaixo de equivalentes registráveis
    // e "leite integral" prioriza Leites acima de derivados como "Coalhada leite integral"
    const leiteRes = await service.searchCatalogWithMeta('user-1', {
      query: 'leite integral',
      source: 'all',
      limit: 50,
    });
    expect(leiteRes.items[0]?.name.toLowerCase().startsWith('leite')).toBe(true);
    const tbcaIdx = leiteRes.items.findIndex((i) => i.id === 'tbca-BRC0044G');
    const tacoUnavailableIdx = leiteRes.items.findIndex((i) => i.id === 'taco-458');
    expect(tbcaIdx).toBeGreaterThanOrEqual(0);
    if (tacoUnavailableIdx >= 0) {
      expect(tbcaIdx).toBeLessThan(tacoUnavailableIdx);
    }
  });

  it('prioriza Pão francês real (com e sem acento), peito de frango, plurais e variações ortográficas na busca unificada', async () => {
    const [paoComAcento, paoSemAcento] = await Promise.all([
      service.searchCatalogWithMeta('user-1', { query: 'pão francês', source: 'all', limit: 10 }),
      service.searchCatalogWithMeta('user-1', { query: 'pao frances', source: 'all', limit: 10 }),
    ]);

    expect(paoComAcento.items.map((i) => i.id)).toEqual(paoSemAcento.items.map((i) => i.id));
    // Os 2 primeiros resultados devem ser os pães franceses simples (TBCA BRC0002A e TACO #53)
    expect(new Set([paoComAcento.items[0]?.id, paoComAcento.items[1]?.id])).toEqual(
      new Set(['tbca-BRC0002A', 'taco-53']),
    );
    // Preparações como pão francês com geleia / requeijão vêm depois do alimento simples
    const geleiaIdx = paoComAcento.items.findIndex((i) => i.id === 'tbca-BRC1158A');
    expect(geleiaIdx).toBeGreaterThanOrEqual(2);

    // "peito de frango" prioriza cortes simples antes de Tapioca/Croissant/Sanduíche
    const peitoRes = await service.searchCatalogWithMeta('user-1', {
      query: 'peito de frango',
      source: 'all',
      limit: 10,
    });
    expect(peitoRes.tacoMatches).toBeGreaterThan(0);
    expect(peitoRes.items[0]?.name.toLowerCase()).not.toContain('tapioca');
    expect(peitoRes.items[0]?.name.toLowerCase()).not.toContain('croissant');
    expect(peitoRes.items[0]?.name.toLowerCase()).not.toContain('sandu');

    // Plurais ("ovos" e "bananas") priorizam os alimentos puros no topo
    const ovosRes = await service.searchCatalogWithMeta('user-1', {
      query: 'ovos',
      source: 'all',
      limit: 5,
    });
    expect(ovosRes.items[0]?.name.toLowerCase().startsWith('ovo')).toBe(true);

    const bananasRes = await service.searchCatalogWithMeta('user-1', {
      query: 'bananas',
      source: 'all',
      limit: 5,
    });
    expect(bananasRes.totalMatches).toBeGreaterThan(0);
    expect(bananasRes.items[0]?.name.toLowerCase().startsWith('banana')).toBe(true);

    // Ortografia evidente ("mussarela" -> "muçarela", "file mignon" -> TACO "filé mingnon")
    const mussarelaRes = await service.searchCatalogWithMeta('user-1', {
      query: 'mussarela',
      source: 'all',
      limit: 10,
    });
    expect(mussarelaRes.totalMatches).toBeGreaterThan(0);

    const mignonTacoRes = await service.searchCatalogWithMeta('user-1', {
      query: 'file mignon',
      source: 'taco',
      limit: 10,
    });
    expect(mignonTacoRes.items.some((item) => item.id === 'taco-358')).toBe(true);

    // Sem equivalências semânticas indevidas: "arroz branco" não expande para "arroz polido"
    const arrozBrancoRes = await service.searchCatalogWithMeta('user-1', {
      query: 'arroz branco',
      source: 'all',
      limit: 10,
    });
    expect(arrozBrancoRes.totalMatches).toBe(0);
  });
});
