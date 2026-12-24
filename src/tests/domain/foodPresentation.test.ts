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
    expect(arrozColombo.primaryName).toBe('Farinha de arroz');
    expect(arrozColombo.secondaryDetails).toBe('Colombo');
    expect(arrozColombo.scientificName).toBe('Orysa sativa L.');
    expect(arrozColombo.isPreparedComposite).toBe(false);

    const frangoSeara = formatFoodDisplay({
      source: 'tbca',
      name: 'Carne, frango, peito, filé, crua, Gallus gallus,Seara',
    });
    expect(frangoSeara.primaryName).toBe('Filé de peito de frango cru');
    expect(frangoSeara.secondaryDetails).toBe('Seara');
    expect(frangoSeara.scientificName).toBe('Gallus gallus');
    expect(frangoSeara.isPreparedComposite).toBe(false);

    const feijaoCaldo = formatFoodDisplay({
      source: 'tbca',
      name: 'Feijão, carioca, cozido (50% grão e 50% caldo), s/ óleo, s/ sal, Phaseolus vulgaris L.',
    });
    expect(feijaoCaldo.primaryName).toBe('Feijão carioca cozido (50% grão e 50% caldo)');
    expect(feijaoCaldo.secondaryDetails).toBe('sem óleo · sem sal');
    expect(feijaoCaldo.scientificName).toBe('Phaseolus vulgaris L.');

    const chokito = formatFoodDisplay({
      source: 'tbca',
      name: 'Bombom, chocolate ao leite, recheado c/ leite condensado caramelizado e flocos, Chokito, Nestlê',
    });
    expect(chokito.primaryName).not.toContain(',');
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
    expect(aboboraJaponesa.primaryName).not.toContain(',');
    expect(aboboraJaponesa.secondaryDetails).toBe('sem casca · sem sementes');
    expect(aboboraJaponesa.scientificName).toBe('Cucurbita maxima x Cucurbita moschata');
    expect(aboboraJaponesa.preparationState).toBe('raw');
    expect(aboboraJaponesa.preparationLabel).toBe('Cru');

    // Etapa 2 (1.9.0): ruídos laboratoriais residuais e tempos de cocção acoplados por barra
    const alcatraAmostras = formatFoodDisplay({
      source: 'tbca',
      name: 'Carne, boi, alcatra, crua (média de amostras frescas, resfriada, congelada), Bos taurus',
    });
    expect(alcatraAmostras.primaryName).toBe('Alcatra bovina crua');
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
    expect(ovoCozido.primaryName).toBe('Ovo de galinha cozido');
    expect(ovoCozido.secondaryDetails).toBe('10 min · inteiro');
    expect(ovoCozido.originalName).toBe('Ovo, de galinha, inteiro, cozido/10minutos');
    expect(ovoCozido.preparationState).toBe('prepared');
    expect(ovoCozido.preparationLabel).toBe('Cozido');

    // Etapa 2 (1.11.0): leitura natural em português sem padrão catalográfico com vírgulas
    const patinho = formatFoodDisplay({
      source: 'taco',
      name: 'Carne, bovina, patinho, sem gordura, grelhado',
    });
    expect(patinho.primaryName).toBe('Patinho bovino grelhado');
    expect(patinho.secondaryDetails).toBe('sem gordura');

    const peitoFrango = formatFoodDisplay({
      source: 'taco',
      name: 'Frango, peito, sem pele, grelhado',
    });
    expect(peitoFrango.primaryName).toBe('Peito de frango grelhado');
    expect(peitoFrango.secondaryDetails).toBe('sem pele');

    const arrozTipo1 = formatFoodDisplay({
      source: 'taco',
      name: 'Arroz, tipo 1, cozido',
    });
    expect(arrozTipo1.primaryName).toBe('Arroz cozido');
    expect(arrozTipo1.secondaryDetails).toBe('tipo 1');

    const leiteIntegral = formatFoodDisplay({
      source: 'taco',
      name: 'Leite, de vaca, integral',
    });
    expect(leiteIntegral.primaryName).toBe('Leite integral');
    expect(leiteIntegral.secondaryDetails).toBe('de vaca');

    const cidreira = formatFoodDisplay({
      source: 'tbca',
      name: 'Bebida, chá, infusão, cidreira, planta, folha, s/ açúcar, Lippia alba (Mill.) N.E. Brown',
    });
    expect(cidreira.primaryName).toBe('Chá de cidreira');
    expect(cidreira.secondaryDetails).toBe('planta · folha · sem açúcar · infusão');
    expect(cidreira.scientificName).toBe('Lippia alba (Mill.) N.E. Brown');

    const eparema = formatFoodDisplay({
      source: 'tbca',
      name: 'Bebida, chá, infusão, eparema, planta, folha, s/ açúcar, Costus aff. Discolor Roscoe',
    });
    expect(eparema.primaryName).toBe('Chá de eparema');
    expect(eparema.scientificName).toBe('Costus aff. Discolor Roscoe');
    expect(eparema.secondaryDetails).toBe('planta · folha · sem açúcar · infusão');

    const taioba = formatFoodDisplay({
      source: 'tbca',
      name: 'Taioba, folha, cozida, drenada, s/ óleo, c/ sal, Xanthosoma sagittifolium Schott',
    });
    expect(taioba.primaryName).toBe('Taioba cozida');
    expect(taioba.secondaryDetails).toBe('folha · drenada · sem óleo · com sal');
    expect(taioba.scientificName).toBe('Xanthosoma sagittifolium Schott');

    const pinhao = formatFoodDisplay({
      source: 'tbca',
      name: 'Pinhão, cozido, s/ sal, Araucaria angustifolia (Bertol.) Kuntze',
    });
    expect(pinhao.primaryName).toBe('Pinhão cozido');
    expect(pinhao.secondaryDetails).toBe('sem sal');
    expect(pinhao.scientificName).toBe('Araucaria angustifolia (Bertol.) Kuntze');

    const avestruz = formatFoodDisplay({
      source: 'tbca',
      name: 'Carne, avestruz, coxa interna, crua, Struthio camelus African Black',
    });
    expect(avestruz.primaryName).toBe('Coxa interna de avestruz crua');
    expect(avestruz.scientificName).toBe('Struthio camelus African Black');

    const peruCongelado = formatFoodDisplay({
      source: 'tbca',
      name: 'Peru, congelado, assado, s/ óleo, s/ sal',
    });
    expect(peruCongelado.primaryName).toBe('Peru assado');
    expect(peruCongelado.secondaryDetails).toBe('congelado · sem óleo · sem sal');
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

  it('aplica allowlist estrita em preparationLabel e bloqueia tags sem sentido como "francês"', () => {
    const paoFrances = formatFoodDisplay({
      source: 'taco',
      name: 'Pão, trigo, francês',
      preparation: 'francês',
    });
    expect(paoFrances.primaryName).toBe('Pão francês');
    expect(paoFrances.preparationLabel).toBeNull();

    expect(
      formatFoodDisplay({ source: 'taco', name: 'Arroz, tipo 1, cozido' }).preparationLabel,
    ).toBe('Cozido');
    expect(
      formatFoodDisplay({ source: 'taco', name: 'Frango, peito, grelhado' }).preparationLabel,
    ).toBe('Grelhado');
    expect(
      formatFoodDisplay({ source: 'taco', name: 'Leite, de vaca, em pó, desnatado' }).preparationLabel,
    ).toBe('Pó');
    expect(
      formatFoodDisplay({ source: 'tbca', name: 'Leite fermentado tradicional' }).preparationLabel,
    ).toBe('Fermentado');
    expect(
      formatFoodDisplay({ source: 'taco', name: 'Couve, manteiga, refogada' }).preparationLabel,
    ).toBeNull();
  });

  it('audita invariantes conservadores sobre todos os 2.646 alimentos curados (TACO + TBCA)', () => {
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

    expect(allInputs.length).toBe(2646);

    for (const item of allInputs) {
      const display = formatFoodDisplay(item);
      expect(display.originalName).toBe(item.name);
      expect(display.primaryName.trim().length).toBeGreaterThan(0);
      // Zero vírgulas catalográficas remanescentes no título principal
      expect(display.primaryName).not.toContain(',');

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
