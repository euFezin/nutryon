import { describe, expect, it } from 'vitest';
import {
  buildFoodFavoriteKey,
  buildFoodSearchIndexEntry,
  compareScoredFoodEntries,
  matchesFoodSearchEntry,
  normalizeSearchPhrase,
  parseFoodSearchQuery,
  scoreFoodSearchEntry,
  singularizePtBr,
} from '@/domain/tracker/foodSearch';

function rankCandidates(
  rawQuery: string,
  candidates: Array<{
    id: string;
    source: 'taco' | 'tbca' | 'custom';
    name: string;
    category?: string;
    brandOrNotes?: string | null;
    isLoggable?: boolean;
  }>,
  favoriteKeys?: ReadonlySet<string>,
) {
  const query = parseFoodSearchQuery(rawQuery);
  const scored = candidates
    .map((c) => {
      const entry = buildFoodSearchIndexEntry({
        id: c.id,
        source: c.source,
        name: c.name,
        category: c.category ?? 'Outros',
        brandOrNotes: c.brandOrNotes ?? null,
        isLoggable: c.isLoggable ?? true,
      });
      return { entry, score: scoreFoodSearchEntry(entry, query, favoriteKeys) };
    })
    .filter(({ entry }) => matchesFoodSearchEntry(entry, query))
    .sort((a, b) => compareScoredFoodEntries(a, b, query.meaningfulTokens.length > 0));

  return scored.map(({ entry, score }) => ({
    id: entry.id,
    primaryName: entry.display.primaryName,
    score,
  }));
}

describe('foodSearch (normalização, singular/plural e ranqueamento em 6 níveis)', () => {
  it('normaliza acentos, pontuação, abreviações e correções ortográficas evidentes sem equivalências semânticas', () => {
    expect(normalizeSearchPhrase('Pão, francês, c/ manteiga')).toBe('pao frances com manteiga');
    expect(normalizeSearchPhrase('Queijo mussarela')).toBe('queijo mucarela');
    expect(normalizeSearchPhrase('Filé mingnon')).toBe('file mignon');
    expect(normalizeSearchPhrase('Yogurte natural')).toBe('iogurte natural');
    // Não faz equivalência semântica como "arroz branco" -> "arroz polido"
    expect(normalizeSearchPhrase('arroz branco')).toBe('arroz branco');
  });

  it('singulariza plurais comuns em PT-BR preservando palavras invariantes', () => {
    expect(singularizePtBr('ovos')).toBe('ovo');
    expect(singularizePtBr('bananas')).toBe('banana');
    expect(singularizePtBr('paes')).toBe('pao');
    expect(singularizePtBr('feijoes')).toBe('feijao');
    expect(singularizePtBr('tomates')).toBe('tomate');
    expect(singularizePtBr('pasteis')).toBe('pastel');
    expect(singularizePtBr('cereais')).toBe('cereal');
    expect(singularizePtBr('atuns')).toBe('atum');
    expect(singularizePtBr('nozes')).toBe('noz');

    // Invariantes preservados
    expect(singularizePtBr('frances')).toBe('frances');
    expect(singularizePtBr('ingles')).toBe('ingles');
    expect(singularizePtBr('minas')).toBe('minas');
    expect(singularizePtBr('simples')).toBe('simples');
    expect(singularizePtBr('arroz')).toBe('arroz');
    expect(singularizePtBr('cuscuz')).toBe('cuscuz');
  });

  it('prioriza Pão francês exato acima de variações diretas, preparações com cobertura e sanduíches', () => {
    const items = [
      { id: 'sand', source: 'tbca' as const, name: 'Sanduíche, pão francês, c/ manteiga' },
      { id: 'torr', source: 'taco' as const, name: 'Torrada, pão francês' },
      { id: 'gel', source: 'tbca' as const, name: 'Pão francês, c/ geleia' },
      { id: 'req', source: 'tbca' as const, name: 'Pão francês, c/ requeijão' },
      { id: 'int', source: 'custom' as const, name: 'Pão francês integral' },
      {
        id: 'tbca-pao',
        source: 'tbca' as const,
        name: 'Pão francês, trigo, branco, de padaria (médias de diferentes amostras)',
      },
      { id: 'taco-pao', source: 'taco' as const, name: 'Pão, trigo, francês' },
      {
        id: 'cat-only',
        source: 'custom' as const,
        name: 'Baguete artesanal',
        category: 'Pão francês',
      },
    ];

    const withAccents = rankCandidates('pão francês', items);
    const withoutAccents = rankCandidates('pao frances', items);

    expect(withAccents.map((r) => r.id)).toEqual(withoutAccents.map((r) => r.id));

    // 1-2: Pão francês exato (TACO e TBCA)
    expect(new Set([withAccents[0].id, withAccents[1].id])).toEqual(
      new Set(['taco-pao', 'tbca-pao']),
    );
    // 3: Variação direta simples ("Pão francês integral") antes de preparações com cobertura
    expect(withAccents[2].id).toBe('int');
    // 4-5: Preparações que começam com "Pão francês" ("com geleia", "com requeijão")
    expect(new Set([withAccents[3].id, withAccents[4].id])).toEqual(new Set(['gel', 'req']));
    // 6-7: Pratos compostos que contêm "pão francês" (Torrada, Sanduíche)
    expect(new Set([withAccents[5].id, withAccents[6].id])).toEqual(new Set(['torr', 'sand']));
    // 8: Correspondência apenas em categoria/complemento
    expect(withAccents[7].id).toBe('cat-only');
  });

  it('prioriza alimentos simples sobre pratos compostos em buscas com preposição e plural ("peito de frango", "ovos")', () => {
    const chickenRanked = rankCandidates('peito de frango', [
      { id: 'tapioca', source: 'tbca', name: 'Tapioca, c/ peito de frango refogado e requeijão' },
      { id: 'croissant', source: 'tbca', name: 'Croissant, assado, c/ recheio, de peito de frango' },
      { id: 'taco-peito', source: 'taco', name: 'Frango, peito, sem pele, grelhado' },
      {
        id: 'tbca-peito',
        source: 'tbca',
        name: 'Carne, frango, peito, s/ pele, grelhada, s/ óleo, s/ sal, Gallus gallus',
      },
    ]);

    expect(new Set([chickenRanked[0].id, chickenRanked[1].id])).toEqual(
      new Set(['taco-peito', 'tbca-peito']),
    );
    expect(new Set([chickenRanked[2].id, chickenRanked[3].id])).toEqual(
      new Set(['tapioca', 'croissant']),
    );

    const eggsRanked = rankCandidates('ovos', [
      { id: 'macarrao', source: 'taco', name: 'Macarrão, trigo, cru, com ovos' },
      { id: 'ovo-cozido', source: 'tbca', name: 'Ovo, galinha, inteiro, cozido, s/ sal' },
    ]);
    expect(eggsRanked[0].id).toBe('ovo-cozido');
    expect(eggsRanked[1].id).toBe('macarrao');
  });

  it('mantém penalidade para alimentos indisponíveis na fonte abaixo de alternativas registráveis', () => {
    const ranked = rankCandidates('leite integral', [
      { id: 'taco-458', source: 'taco', name: 'Leite, de vaca, integral', isLoggable: false },
      {
        id: 'tbca-uht',
        source: 'tbca',
        name: 'Leite, vaca, integral, UHT (média de diferentes amostras)',
        isLoggable: true,
      },
    ]);

    expect(ranked[0].id).toBe('tbca-uht');
    expect(ranked[1].id).toBe('taco-458');
  });

  it('elimina ruído de substring ("mel" não casa com "vermelho") e prioriza palavra completa ("maçã" acima de "macarrão")', () => {
    const melRanked = rankCandidates('mel', [
      { id: 'pimentao', source: 'taco', name: 'Pimentão, vermelho, cru', category: 'Verduras, hortaliças e derivados' },
      { id: 'goiaba', source: 'taco', name: 'Goiaba, vermelha, com casca, crua', category: 'Frutas e derivados' },
      { id: 'mel', source: 'taco', name: 'Mel, de abelha', category: 'Produtos açucarados' },
      { id: 'melancia', source: 'taco', name: 'Melancia, crua', category: 'Frutas e derivados' },
    ]);

    expect(melRanked.map((r) => r.id)).toEqual(['mel', 'melancia']);

    const macaRanked = rankCandidates('maca', [
      { id: 'macarrao', source: 'taco', name: 'Macarrão, trigo, cozido', category: 'Cereais e derivados' },
      { id: 'maca-fuji', source: 'taco', name: 'Maçã, Fuji, com casca, crua', category: 'Frutas e derivados' },
    ]);

    expect(macaRanked[0].id).toBe('maca-fuji');
  });

  it('prioriza alimentos preparados sobre crus em grupos de cocção habitual, inverte quando busca "cru" e preserva frutas cruas', () => {
    const riceItems = [
      { id: 'arroz-cru', source: 'taco' as const, name: 'Arroz, integral, cru', category: 'Cereais e derivados' },
      { id: 'arroz-cozido', source: 'taco' as const, name: 'Arroz, integral, cozido', category: 'Cereais e derivados' },
    ];
    expect(rankCandidates('arroz integral', riceItems)[0].id).toBe('arroz-cozido');
    expect(rankCandidates('arroz integral cru', riceItems)[0].id).toBe('arroz-cru');

    const chickenItems = [
      { id: 'frango-cru', source: 'taco' as const, name: 'Frango, peito, sem pele, cru', category: 'Carnes e derivados' },
      { id: 'frango-grelhado', source: 'taco' as const, name: 'Frango, peito, sem pele, grelhado', category: 'Carnes e derivados' },
    ];
    expect(rankCandidates('peito de frango', chickenItems)[0].id).toBe('frango-grelhado');
    expect(rankCandidates('peito de frango cru', chickenItems)[0].id).toBe('frango-cru');

    const bananaItems = [
      { id: 'banana-prata', source: 'taco' as const, name: 'Banana, prata, crua', category: 'Frutas e derivados' },
      { id: 'banana-doce', source: 'taco' as const, name: 'Banana, doce em barra', category: 'Frutas e derivados' },
    ];
    expect(rankCandidates('bananas', bananaItems)[0].id).toBe('banana-prata');
  });

  it('reconhece gênero de preparo, typo oficial TBCA ("Madioca") e sinônimos culinários curados ("arroz branco", "aipim", "café preto")', () => {
    const whiteRice = rankCandidates('arroz branco', [
      { id: 'arroz-t1-cru', source: 'taco', name: 'Arroz, tipo 1, cru', category: 'Cereais e derivados' },
      { id: 'arroz-t1-coz', source: 'taco', name: 'Arroz, tipo 1, cozido', category: 'Cereais e derivados' },
      { id: 'arroz-polido-coz', source: 'tbca', name: 'Arroz, polido, cozido, s/ sal, s/ óleo', category: 'Cereais e derivados' },
    ]);
    expect(new Set([whiteRice[0].id, whiteRice[1].id])).toEqual(
      new Set(['arroz-t1-coz', 'arroz-polido-coz']),
    );
    expect(whiteRice[2].id).toBe('arroz-t1-cru');

    const moida = rankCandidates('carne moida', [
      { id: 'acem-moido', source: 'taco', name: 'Carne, bovina, acém, moído, cozido', category: 'Carnes e derivados' },
    ]);
    expect(moida[0]?.id).toBe('acem-moido');

    const aipim = rankCandidates('aipim', [
      { id: 'mandioca-taco', source: 'taco', name: 'Mandioca, cozida', category: 'Verduras, hortaliças e derivados' },
      { id: 'madioca-tbca', source: 'tbca', name: 'Madioca (aipim, macaxeira), s/ casca, cozida', category: 'Vegetais e derivados' },
    ]);
    expect(aipim).toHaveLength(2);

    const cafe = rankCandidates('café preto', [
      { id: 'cafe-inf', source: 'taco', name: 'Café, infusão 10%', category: 'Bebidas (alcoólicas e não alcoólicas)' },
      { id: 'cafe-po', source: 'taco', name: 'Café, pó, torrado', category: 'Miscelâneas' },
    ]);
    expect(cafe[0]?.id).toBe('cafe-inf');
  });

  it('aplica bônus fino para favoritos no mesmo nível sem jamais inverter correspondência exata vs. preparação composta', () => {
    const items = [
      { id: 'taco-pao', source: 'taco' as const, name: 'Pão, trigo, francês' },
      {
        id: 'tbca-pao',
        source: 'tbca' as const,
        name: 'Pão francês, trigo, branco, de padaria (médias de diferentes amostras)',
      },
      { id: 'gel', source: 'tbca' as const, name: 'Pão francês, c/ geleia' },
      { id: 'sand', source: 'tbca' as const, name: 'Sanduíche, pão francês, c/ manteiga' },
    ];

    // Mesmo que a preparação composta seja favorita, "Pão francês" exato continua no topo
    const withCompositeFavorite = rankCandidates(
      'pão francês',
      items,
      new Set([buildFoodFavoriteKey('tbca', 'gel'), buildFoodFavoriteKey('tbca', 'sand')]),
    );
    expect(new Set([withCompositeFavorite[0].id, withCompositeFavorite[1].id])).toEqual(
      new Set(['taco-pao', 'tbca-pao']),
    );
    expect(withCompositeFavorite[2].id).toBe('gel');
    expect(withCompositeFavorite[3].id).toBe('sand');

    // Entre dois itens igualmente exatos no mesmo nível, o favorito desempata no topo
    const withTbcaExactFavorite = rankCandidates(
      'pão francês',
      items,
      new Set([buildFoodFavoriteKey('tbca', 'tbca-pao')]),
    );
    expect(withTbcaExactFavorite[0].id).toBe('tbca-pao');
    expect(withTbcaExactFavorite[1].id).toBe('taco-pao');
  });
});
