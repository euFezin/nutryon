import { describe, expect, it } from 'vitest';
import tacoRaw from '@/data/taco/taco-foods.json';
import tbcaRaw from '@/data/tbca/tbca-foods.json';
import { formatFoodDisplay } from '@/domain/tracker/foodPresentation';
import type { TacoFood } from '@/domain/types';

describe('foodPresentation (formatação conservadora e não destrutiva)', () => {
  it('limpa TACO e TBCA para Pão francês separando simples de preparações compostas', () => {
    const tacoPao = formatFoodDisplay({
      source: 'taco',
      name: 'Pão, trigo, francês',
    });
    expect(tacoPao.primaryName).toBe('Pão francês');
    expect(tacoPao.secondaryDetails).toBe('trigo');
    expect(tacoPao.originalName).toBe('Pão, trigo, francês');
    expect(tacoPao.isPreparedComposite).toBe(false);

    const tbcaPao = formatFoodDisplay({
      source: 'tbca',
      name: 'Pão francês, trigo, branco, de padaria (médias de diferentes amostras)',
    });
    expect(tbcaPao.primaryName).toBe('Pão francês');
    expect(tbcaPao.secondaryDetails).toBe('trigo · branco · de padaria');
    expect(tbcaPao.originalName).toBe(
      'Pão francês, trigo, branco, de padaria (médias de diferentes amostras)',
    );
    expect(tbcaPao.isPreparedComposite).toBe(false);

    const paoGeleia = formatFoodDisplay({
      source: 'tbca',
      name: 'Pão francês, c/ geleia',
    });
    expect(paoGeleia.primaryName).toBe('Pão francês com geleia');
    expect(paoGeleia.secondaryDetails).toBeNull();
    expect(paoGeleia.isPreparedComposite).toBe(true);

    const paoComplexo = formatFoodDisplay({
      source: 'tbca',
      name: 'Pão francês, c/ banana pacovã frita, c/ queijo coalho, c/ tucumã, c/ manteiga, s/ sal',
    });
    expect(paoComplexo.primaryName).toBe('Pão francês com banana pacovã frita');
    expect(paoComplexo.secondaryDetails).toBe(
      'com queijo coalho · com tucumã · com manteiga · sem sal',
    );
    expect(paoComplexo.isPreparedComposite).toBe(true);
  });

  it('extrai nomes científicos TBCA preservando marcas coladas e parênteses informativos', () => {
    const arrozColombo = formatFoodDisplay({
      source: 'tbca',
      name: 'Arroz, farinha, Orysa sativa L.,Colombo',
    });
    expect(arrozColombo.primaryName).toBe('Arroz, farinha');
    expect(arrozColombo.secondaryDetails).toBe('Colombo');
    expect(arrozColombo.scientificName).toBe('Orysa sativa L.');
    expect(arrozColombo.isPreparedComposite).toBe(false);

    const frangoSeara = formatFoodDisplay({
      source: 'tbca',
      name: 'Carne, frango, peito, filé, crua, Gallus gallus,Seara',
    });
    expect(frangoSeara.primaryName).toBe('Carne, frango, peito, filé');
    expect(frangoSeara.secondaryDetails).toBe('crua · Seara');
    expect(frangoSeara.scientificName).toBe('Gallus gallus');
    expect(frangoSeara.isPreparedComposite).toBe(false);

    const feijaoCaldo = formatFoodDisplay({
      source: 'tbca',
      name: 'Feijão, carioca, cozido (50% grão e 50% caldo), s/ óleo, s/ sal, Phaseolus vulgaris L.',
    });
    expect(feijaoCaldo.primaryName).toBe('Feijão, carioca, cozido (50% grão e 50% caldo)');
    expect(feijaoCaldo.secondaryDetails).toBe('sem óleo · sem sal');
    expect(feijaoCaldo.scientificName).toBe('Phaseolus vulgaris L.');

    const chokito = formatFoodDisplay({
      source: 'tbca',
      name: 'Bombom, chocolate ao leite, recheado c/ leite condensado caramelizado e flocos, Chokito, Nestlê',
    });
    expect(chokito.scientificName).toBeNull();
    expect(chokito.secondaryDetails).toBe('Chokito · Nestlê');
    expect(chokito.isPreparedComposite).toBe(true);
  });

  it('remove parênteses estatísticos de laboratório mas preserva informações diferenciadoras', () => {
    const bananaMedia = formatFoodDisplay({
      source: 'tbca',
      name: 'Banana, in natura (média de 5 tipos - Nanica (caturra ou dágua), da Terra, Maçã, Ouro e Prata)',
    });
    expect(bananaMedia.primaryName).toBe('Banana in natura');
    expect(bananaMedia.secondaryDetails).toBeNull();

    const empadaDiversos = formatFoodDisplay({
      source: 'tbca',
      name: 'Empada, caseira, assada (média de diversos sabores - camarão, carne, frango e queijo minas)',
    });
    expect(empadaDiversos.primaryName).toBe('Empada caseira assada');
    expect(empadaDiversos.isPreparedComposite).toBe(true);

    const aboboraJaponesa = formatFoodDisplay({
      source: 'tbca',
      name: 'Abóbora, cabotian (japonesa), s/ casca, s/sementes, crua, Cucurbita maxima x Cucurbita moschata',
    });
    expect(aboboraJaponesa.primaryName).toContain('(japonesa)');
    expect(aboboraJaponesa.secondaryDetails).toBe('sem casca · sem sementes');
    expect(aboboraJaponesa.scientificName).toBe('Cucurbita maxima x Cucurbita moschata');
    expect(aboboraJaponesa.preparationState).toBe('raw');
    expect(aboboraJaponesa.preparationLabel).toBe('Cru');

    // Etapa 2 (1.9.0): ruídos laboratoriais residuais e tempos de cocção acoplados por barra
    const alcatraAmostras = formatFoodDisplay({
      source: 'tbca',
      name: 'Carne, boi, alcatra, crua (média de amostras frescas, resfriada, congelada), Bos taurus',
    });
    expect(alcatraAmostras.primaryName).toBe('Carne, boi, alcatra, crua');
    expect(alcatraAmostras.scientificName).toBe('Bos taurus');
    expect(alcatraAmostras.preparationState).toBe('raw');
    expect(alcatraAmostras.preparationLabel).toBe('Cru');

    const croqueteEspacado = formatFoodDisplay({
      source: 'tbca',
      name: 'Croquete, carne, boi, industrializada, frita, c / sal, Bos taurus',
    });
    expect(`${croqueteEspacado.primaryName} ${croqueteEspacado.secondaryDetails ?? ''}`).not.toMatch(
      /\bc\s*\//i,
    );
    expect(croqueteEspacado.secondaryDetails).toContain('com sal');
    expect(croqueteEspacado.preparationState).toBe('prepared');
    expect(croqueteEspacado.preparationLabel).toBe('Frito');

    const ovoCozido = formatFoodDisplay({
      source: 'taco',
      name: 'Ovo, de galinha, inteiro, cozido/10minutos',
    });
    expect(ovoCozido.primaryName).toBe('Ovo, de galinha, inteiro, cozido');
    expect(ovoCozido.secondaryDetails).toBe('10 min');
    expect(ovoCozido.originalName).toBe('Ovo, de galinha, inteiro, cozido/10minutos');
    expect(ovoCozido.preparationState).toBe('prepared');
    expect(ovoCozido.preparationLabel).toBe('Cozido');
  });

  it('preserva integralmente nomes de alimentos personalizados sem aplicar limpeza destrutiva', () => {
    const custom = formatFoodDisplay({
      source: 'custom',
      name: 'Whey Concentrado, c/ Cacau (1 scoop)',
      brandOrNotes: 'Marca Própria',
    });
    expect(custom.primaryName).toBe('Whey Concentrado, c/ Cacau (1 scoop)');
    expect(custom.secondaryDetails).toBe('Marca Própria');
    expect(custom.scientificName).toBeNull();
    expect(custom.originalName).toBe('Whey Concentrado, c/ Cacau (1 scoop)');
    expect(custom.isPreparedComposite).toBe(false);
  });

  it('audita invariantes conservadores sobre todos os 2.986 alimentos reais (TACO + TBCA)', () => {
    const tacoItems = tacoRaw as TacoFood[];
    const tbcaPayload = tbcaRaw as unknown as {
      rows: Array<[string, string, number, string | null]>;
    };

    const allInputs = [
      ...tacoItems.map((food) => ({
        source: 'taco' as const,
        name: food.name,
        preparation: food.preparation,
      })),
      ...tbcaPayload.rows.map((row) => ({
        source: 'tbca' as const,
        name: row[1],
        preparation: row[3],
      })),
    ];

    expect(allInputs.length).toBe(2986);

    for (const item of allInputs) {
      const display = formatFoodDisplay(item);
      expect(display.originalName).toBe(item.name);
      expect(display.primaryName.trim().length).toBeGreaterThan(0);

      // Parênteses sempre balanceados no nome principal
      const openCount = (display.primaryName.match(/\(/g) ?? []).length;
      const closeCount = (display.primaryName.match(/\)/g) ?? []).length;
      expect(openCount).toBe(closeCount);

      // Zero abreviações telegráficas "c/" ou "s/" (mesmo espaçadas como "c /") remanescentes na exibição
      const rendered = `${display.primaryName} ${display.secondaryDetails ?? ''}`;
      expect(rendered).not.toMatch(/(^|[\s,(])[cs]\s*\//i);

      // Zero boilerplate estatístico de amostras remanescente na exibição
      expect(rendered).not.toMatch(
        /m[eé]dias?\s+(?:de\s+)?(?:diferentes|v[aá]ri[ao]s|divers[ao]s|amostras|\d+)/i,
      );
    }
  });
});
