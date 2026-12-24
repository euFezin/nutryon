import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  CalorieTrackerError,
  CalorieTrackerService,
} from '@/application/CalorieTrackerService';
import { StreakService } from '@/application/StreakService';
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
    expect(meta.totalMatches).toBe(
      meta.tacoMatches + meta.tbcaMatches + meta.aiMatches + meta.customMatches,
    );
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
    // "Arroz cozido" (taco-3, correspondência exata após limpeza natural) lidera acima de variações
    expect(withPreload.items[0]?.id).toBe('taco-3');
    // E a busca específica pelo alimento personalizado o coloca exatamente em 1º lugar
    const exactCustom = await service.searchCatalogWithMeta('user-1', {
      query: 'arroz cozido da casa',
      source: 'all',
      limit: 10,
      preloadedCustomFoods: preloaded,
    });
    expect(exactCustom.items[0]?.id).toBe('custom-arroz-especial');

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

    // Etapa 2 (1.9.0): "arroz branco" retorna arroz tipo 1 / polido cozido no topo (acima do cru)
    const arrozBrancoRes = await service.searchCatalogWithMeta('user-1', {
      query: 'arroz branco',
      source: 'all',
      limit: 10,
    });
    expect(arrozBrancoRes.totalMatches).toBeGreaterThan(0);
    expect(arrozBrancoRes.items[0]?.name.toLowerCase()).toContain('cozid');
    expect(arrozBrancoRes.items[0]?.name.toLowerCase()).not.toContain('cru');

    // Preparo contextual após remoção de crus não comestíveis: cozido/grelhado e itens crus válidos (ex.: aveia crua)
    const [arrozInt, feijao, peito, patinho, batataDoce, ovo, aveiaCrua] = await Promise.all([
      service.searchCatalogWithMeta('user-1', { query: 'arroz integral', source: 'all', limit: 5 }),
      service.searchCatalogWithMeta('user-1', { query: 'feijão carioca', source: 'all', limit: 5 }),
      service.searchCatalogWithMeta('user-1', { query: 'peito de frango', source: 'all', limit: 5 }),
      service.searchCatalogWithMeta('user-1', { query: 'patinho', source: 'all', limit: 5 }),
      service.searchCatalogWithMeta('user-1', { query: 'batata doce', source: 'all', limit: 5 }),
      service.searchCatalogWithMeta('user-1', { query: 'ovo', source: 'all', limit: 5 }),
      service.searchCatalogWithMeta('user-1', { query: 'aveia crua', source: 'all', limit: 5 }),
    ]);

    expect(arrozInt.items[0]?.name.toLowerCase()).toContain('cozid');
    expect(feijao.items[0]?.name.toLowerCase()).not.toMatch(/\bcru[ao]?\b/);
    const feijaoCozidoIdx = feijao.items.findIndex((i) => i.name.toLowerCase().includes('cozid'));
    const feijaoCruIdx = feijao.items.findIndex((i) => /\bcru[ao]?\b/i.test(i.name));
    expect(feijaoCozidoIdx).toBeGreaterThanOrEqual(0);
    if (feijaoCruIdx >= 0) {
      expect(feijaoCozidoIdx).toBeLessThan(feijaoCruIdx);
    }
    expect(peito.items[0]?.name.toLowerCase()).not.toMatch(/\bcru[ao]?\b/);
    expect(patinho.items[0]?.name.toLowerCase()).not.toMatch(/\bcru[ao]?\b/);
    expect(batataDoce.items[0]?.name.toLowerCase()).not.toMatch(/\bcru[ao]?\b/);
    expect(ovo.items[0]?.name.toLowerCase()).not.toMatch(/\bcru[ao]?\b/);
    expect(aveiaCrua.items[0]?.name.toLowerCase()).toMatch(/\bcru[ao]?\b/);
    expect(await bundle.repositories.foodCatalog.getById('taco-2')).toBeNull();

    // Eliminação de ruído por substring ("mel" sem "vermelho"; "maçã" acima de "macarrão")
    const melRes = await service.searchCatalogWithMeta('user-1', {
      query: 'mel',
      source: 'all',
      limit: 20,
    });
    expect(melRes.items.some((i) => i.name.toLowerCase().includes('vermelh'))).toBe(false);
    expect(melRes.items[0]?.name.toLowerCase().startsWith('mel')).toBe(true);

    const macaRes = await service.searchCatalogWithMeta('user-1', {
      query: 'maçã',
      source: 'all',
      limit: 5,
    });
    expect(macaRes.items[0]?.name.toLowerCase().startsWith('maçã')).toBe(true);

    // Gênero e sinônimos regionais ("carne moída" -> acém moído cozido acima de cru; "aipim" -> mandioca)
    const carneMoidaRes = await service.searchCatalogWithMeta('user-1', {
      query: 'carne moída',
      source: 'all',
      limit: 15,
    });
    const acemCozidoIdx = carneMoidaRes.items.findIndex((i) => i.id === 'taco-326');
    const acemCruIdx = carneMoidaRes.items.findIndex((i) => i.id === 'taco-327');
    expect(acemCozidoIdx).toBeGreaterThanOrEqual(0);
    if (acemCruIdx >= 0) {
      expect(acemCozidoIdx).toBeLessThan(acemCruIdx);
    }

    const aipimRes = await service.searchCatalogWithMeta('user-1', {
      query: 'aipim',
      source: 'all',
      limit: 10,
    });
    expect(aipimRes.totalMatches).toBeGreaterThan(0);
    expect(aipimRes.items[0]?.name.toLowerCase()).not.toMatch(/\bcru[ao]?\b/);
  });

  it('serializa mutações simultâneas na mesma data sem perder itens ou travar a fila após erro', async () => {
    await Promise.all([
      service.addFoodToMeal('user-1', '2026-12-10', 'meal-lunch', 'taco-1', 150, 'taco'),
      service.addFoodToMeal('user-1', '2026-12-10', 'meal-lunch', 'taco-3', 100, 'taco'),
      service.addCustomMeal('user-1', '2026-12-10', 'Pré-treino'),
    ]);

    const afterConcurrent = await service.getDailyLog('user-1', '2026-12-10');
    const lunch = afterConcurrent.meals.find((m) => m.id === 'meal-lunch')!;
    expect(lunch.items).toHaveLength(2);
    expect(new Set(lunch.items.map((item) => item.foodId))).toEqual(new Set(['taco-1', 'taco-3']));
    expect(afterConcurrent.meals.some((m) => m.name === 'Pré-treino')).toBe(true);

    // Um erro em uma mutação enfileirada não pode bloquear mutações subsequentes na mesma data
    await expect(
      service.addFoodToMeal('user-1', '2026-12-10', 'meal-inexistente', 'taco-1', 100, 'taco'),
    ).rejects.toBeInstanceOf(CalorieTrackerError);

    const afterRecovery = await service.addFoodToMeal(
      'user-1',
      '2026-12-10',
      'meal-dinner',
      'taco-1',
      120,
      'taco',
    );
    expect(afterRecovery.meals.find((m) => m.id === 'meal-dinner')?.items).toHaveLength(1);
    expect(afterRecovery.meals.find((m) => m.id === 'meal-lunch')?.items).toHaveLength(2);
  });

  it('integra os suplementos migrados para ai_estimated na busca, coexistindo com personalizados e registrando/editando no diário', async () => {
    // Filtro exclusivo de estimativas IA (source === 'ai_estimated' e compatibilidade source === 'supplement')
    const onlyAi = await service.searchCatalogWithMeta('user-1', {
      source: 'ai_estimated',
      limit: 500,
    });
    expect(onlyAi.aiMatches).toBe(433);
    expect(onlyAi.totalMatches).toBe(433);
    expect(onlyAi.items.every((item) => item.source === 'ai_estimated')).toBe(true);

    const legacySuppFilter = await service.searchCatalogWithMeta('user-1', {
      source: 'supplement',
      limit: 300,
    });
    expect(legacySuppFilter.supplementMatches).toBe(5);

    // Busca unificada por "whey" retorna WPC, WPI e WPH; produto personalizado do usuário coexiste com prioridade
    const now = new Date().toISOString();
    await bundle.repositories.customFoods.save({
      id: 'custom-whey-meu',
      userId: 'user-1',
      name: 'Whey Concentrado Growth Morango',
      category: 'Industrializados e suplementos',
      brandOrNotes: 'Growth · rótulo real',
      servingLabel: '1 scoop',
      servingGrams: 30,
      per100g: { kcal: 400, proteinG: 70, carbsG: 15.3, fatG: 6.7, fiberG: null, sodiumMg: null },
      createdAt: now,
      updatedAt: now,
    });

    const wheySearch = await service.searchCatalogWithMeta('user-1', {
      query: 'whey',
      source: 'all',
      limit: 10,
    });
    expect(wheySearch.customMatches).toBe(1);
    expect(wheySearch.aiMatches).toBeGreaterThanOrEqual(3);
    expect(wheySearch.totalMatches).toBe(
      wheySearch.tacoMatches +
        wheySearch.tbcaMatches +
        wheySearch.aiMatches +
        (wheySearch.tnibMatches ?? 0) +
        wheySearch.customMatches,
    );
    // Personalizado do usuário aparece no topo sem ocultar os estimados por IA
    expect(wheySearch.items[0]?.id).toBe('custom-whey-meu');
    expect(wheySearch.items.some((item) => item.id === 'supp-wpc')).toBe(true);
    expect(wheySearch.items.some((item) => item.id === 'supp-wpi')).toBe(true);
    expect(wheySearch.items.some((item) => item.id === 'supp-wph')).toBe(true);

    // Aliases específicos: "wpc", "wpi", "wph", "albumina", "hipercalorico", "mass gainer"
    const [wpcRes, albuminaRes, hiperRes] = await Promise.all([
      service.searchCatalogWithMeta('user-1', { query: 'wpc', source: 'all', limit: 5 }),
      service.searchCatalogWithMeta('user-1', { query: 'albumina', source: 'all', limit: 5 }),
      service.searchCatalogWithMeta('user-1', { query: 'mass gainer', source: 'all', limit: 5 }),
    ]);
    expect(wpcRes.items[0]?.id).toBe('supp-wpc');
    expect(albuminaRes.items[0]?.id).toBe('supp-albumina');
    expect(hiperRes.items[0]?.id).toBe('supp-hipercalorico');

    // Categorias de estimativas IA incluem "Industrializados e suplementos"
    const aiCats = await service.listCategoriesBySource('user-1', 'ai_estimated');
    expect(aiCats).toContain('Industrializados e suplementos');

    // Registro no diário alimentar + edição de gramas com foodSource === 'ai_estimated'
    const afterAdd = await service.addFoodToMeal(
      'user-1',
      '2026-12-10',
      'meal-snack',
      'supp-wpc',
      30,
    );
    const snack = afterAdd.meals.find((m) => m.id === 'meal-snack')!;
    expect(snack.items).toHaveLength(1);
    expect(snack.items[0].foodSource).toBe('ai_estimated');
    expect(snack.items[0].grams).toBe(30);
    expect(snack.items[0].kcal).toBe(121.2);
    expect(snack.items[0].proteinG).toBe(20.8);

    const afterEdit = await service.updateFoodItemGrams(
      'user-1',
      '2026-12-10',
      'meal-snack',
      snack.items[0].id,
      45,
    );
    const editedItem = afterEdit.meals.find((m) => m.id === 'meal-snack')!.items[0];
    expect(editedItem.foodSource).toBe('ai_estimated');
    expect(editedItem.grams).toBe(45);
    expect(editedItem.kcal).toBe(181.8);
    expect(editedItem.proteinG).toBe(31.1);
  });

  it('lista refeições anteriores com atalho de Ontem/equivalente, copia anexando novos IDs, preserva fallback e ativa Streak (Etapa 3 — v1.11.0)', async () => {
    const now = new Date().toISOString();
    // Cria um alimento personalizado que será excluído antes da cópia (valida fallback de snapshot)
    await bundle.repositories.customFoods.save({
      id: 'custom-temp-copy',
      userId: 'user-1',
      name: 'Bolo de Aveia Caseiro',
      brandOrNotes: null,
      category: 'Cereais e derivados',
      servingLabel: '1 fatia',
      servingGrams: 60,
      per100g: { kcal: 250, proteinG: 10, carbsG: 35, fatG: 8, fiberG: 4, sodiumMg: 80 },
      createdAt: now,
      updatedAt: now,
    });

    // Ontem (2026-12-13): Café da manhã com TACO + Suplemento + Personalizado; Ceia personalizada
    await service.addFoodToMeal('user-1', '2026-12-13', 'meal-breakfast', 'taco-1', 100, 'taco');
    await service.addFoodToMeal('user-1', '2026-12-13', 'meal-breakfast', 'supp-wpc', 30, 'supplement');
    await service.addFoodToMeal('user-1', '2026-12-13', 'meal-breakfast', 'custom-temp-copy', 60, 'custom');

    const withCeiaYesterday = await service.addCustomMeal('user-1', '2026-12-13', 'Ceia');
    const ceiaYesterday = withCeiaYesterday.meals.find((m) => m.name === 'Ceia')!;
    await service.addFoodToMeal('user-1', '2026-12-13', ceiaYesterday.id, 'supp-wpc', 30, 'supplement');

    // Exclui o alimento personalizado antes da cópia para testar fallback proporcional seguro
    await bundle.repositories.customFoods.deleteById('custom-temp-copy');

    // Registro de outro usuário não pode aparecer em listCopyableMeals
    await service.addFoodToMeal('user-2', '2026-12-13', 'meal-breakfast', 'taco-1', 200, 'taco');

    // Lista dias copiáveis para hoje (2026-12-14) no Café da manhã
    const copyableBreakfast = await service.listCopyableMeals(
      'user-1',
      '2026-12-14',
      'breakfast',
      'Café da manhã',
    );
    expect(copyableBreakfast).toHaveLength(1);
    expect(copyableBreakfast[0].date).toBe('2026-12-13');
    expect(copyableBreakfast[0].isYesterday).toBe(true);
    expect(copyableBreakfast[0].equivalentMealId).toBe('meal-breakfast');
    expect(copyableBreakfast[0].meals).toHaveLength(2);

    // Hoje já tem 1 item no Café da manhã -> cópia deve ANEXAR sem perder o existente
    await service.addFoodToMeal('user-1', '2026-12-14', 'meal-breakfast', 'taco-3', 50, 'taco');
    const yesterdayBreakfast = copyableBreakfast[0].meals.find((m) => m.id === 'meal-breakfast')!;

    const copyResult = await service.copyMealFromDate('user-1', {
      sourceDate: '2026-12-13',
      sourceMealId: 'meal-breakfast',
      targetDate: '2026-12-14',
      targetMealId: 'meal-breakfast',
    });

    expect(copyResult.copiedCount).toBe(3);
    const todayBreakfast = copyResult.updatedLog.meals.find((m) => m.id === 'meal-breakfast')!;
    expect(todayBreakfast.items).toHaveLength(4);
    // Item pré-existente mantido na posição 0
    expect(todayBreakfast.items[0].foodId).toBe('taco-3');
    // Novos IDs gerados (nenhum ID repetido do log de ontem)
    const yesterdayIds = new Set(yesterdayBreakfast.items.map((i) => i.id));
    for (const copied of todayBreakfast.items.slice(1)) {
      expect(yesterdayIds.has(copied.id)).toBe(false);
    }
    // Suplemento migrado para ai_estimated e fallback de personalizado excluído preservados
    expect(todayBreakfast.items.some((i) => i.foodId === 'supp-wpc' && i.grams === 30)).toBe(true);
    expect(
      todayBreakfast.items.some(
        (i) => i.foodId === 'custom-temp-copy' && i.grams === 60 && i.kcal === 150,
      ),
    ).toBe(true);

    // Refeição personalizada equivalente ("Ceia" -> "Ceia")
    const withCeiaToday = await service.addCustomMeal('user-1', '2026-12-14', 'Ceia');
    const ceiaToday = withCeiaToday.meals.find((m) => m.name === 'Ceia')!;
    const copyableCeia = await service.listCopyableMeals('user-1', '2026-12-14', 'custom', 'Ceia');
    expect(copyableCeia[0].equivalentMealId).toBe(ceiaYesterday.id);

    const copiedCeia = await service.copyMealFromDate('user-1', {
      sourceDate: '2026-12-13',
      sourceMealId: ceiaYesterday.id,
      targetDate: '2026-12-14',
      targetMealId: ceiaToday.id,
    });
    expect(copiedCeia.copiedCount).toBe(1);

    // Streak da 1.10.0 reconhece os 2 dias consecutivos (2026-12-13 e 2026-12-14)
    const streakService = new StreakService(
      bundle.repositories.mealLogs,
      bundle.repositories.dailyHabits,
    );
    const streak = await streakService.getSummary('user-1', '2026-12-14');
    expect(streak.currentStreak).toBe(2);

    // Rejeições: mesma data+refeição e refeição de origem vazia
    await expect(
      service.copyMealFromDate('user-1', {
        sourceDate: '2026-12-14',
        sourceMealId: 'meal-breakfast',
        targetDate: '2026-12-14',
        targetMealId: 'meal-breakfast',
      }),
    ).rejects.toBeInstanceOf(CalorieTrackerError);

    await expect(
      service.copyMealFromDate('user-1', {
        sourceDate: '2026-12-13',
        sourceMealId: 'meal-dinner',
        targetDate: '2026-12-14',
        targetMealId: 'meal-dinner',
      }),
    ).rejects.toBeInstanceOf(CalorieTrackerError);
  });
});
