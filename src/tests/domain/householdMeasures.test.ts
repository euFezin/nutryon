import { describe, expect, it } from 'vitest';
import {
  formatHouseholdMeasureSummary,
  isRawFoodItem,
  resolveHouseholdMeasureProfile,
  suggestHouseholdMeasures,
} from '@/domain/food/householdMeasures';
import {
  resolvePortionGuide,
  UNIVERSAL_UTENSIL_REFERENCES,
} from '@/domain/food/portionGuide';

describe('Medidas caseiras calibradas (Pinheiro / TBCA / IBGE-POF)', () => {
  it('retorna lista vazia para suplementos (preservando os atalhos de scoop)', () => {
    expect(
      suggestHouseholdMeasures({
        name: 'Whey Protein Concentrado (WPC)',
        category: 'Suplementos (genéricos)',
        source: 'supplement',
      }),
    ).toEqual([]);

    expect(
      suggestHouseholdMeasures({
        name: 'Albumina em pó',
        source: 'supplement',
      }),
    ).toEqual([]);
  });

  it('retorna medidas em ml diferenciando café/chá de outros líquidos', () => {
    const coffee = suggestHouseholdMeasures({ name: 'Café, infusão 10%', category: 'Bebidas' });
    expect(coffee.every((opt) => opt.unit === 'ml')).toBe(true);
    expect(coffee.map((opt) => opt.amount)).toEqual([50, 190, 250]);

    const juice = suggestHouseholdMeasures({ name: 'Suco de laranja integral', category: 'Bebidas' });
    expect(juice.every((opt) => opt.unit === 'ml')).toBe(true);
    expect(juice.map((opt) => opt.amount)).toEqual([190, 240, 300, 500]);

    const customDrink = suggestHouseholdMeasures({
      name: 'Vitamina da casa',
      source: 'custom',
      unit: 'ml',
    });
    expect(customDrink.every((opt) => opt.unit === 'ml')).toBe(true);
    expect(customDrink.map((opt) => opt.amount)).toEqual([190, 240, 300, 500]);
  });

  it('diferencia densidades em colheres: óleos, pastosos densos, pós leves e açúcares', () => {
    expect(suggestHouseholdMeasures({ name: 'Azeite de oliva extravirgem' }).map((o) => o.amount)).toEqual([
      4, 7, 10,
    ]);
    expect(suggestHouseholdMeasures({ name: 'Pasta de amendoim integral' }).map((o) => o.amount)).toEqual([
      8, 15, 28,
    ]);
    expect(suggestHouseholdMeasures({ name: 'Requeijão cremoso' }).map((o) => o.amount)).toEqual([
      8, 15, 28,
    ]);
    expect(suggestHouseholdMeasures({ name: 'Aveia, flocos, crua' }).map((o) => o.amount)).toEqual([
      6, 10, 20,
    ]);
    expect(suggestHouseholdMeasures({ name: 'Açúcar mascavo' }).map((o) => o.amount)).toEqual([
      5, 12, 20,
    ]);
  });

  it('calibra cereais cozidos, feijão/caldos e massas com utensílios adequados', () => {
    const rice = suggestHouseholdMeasures({ name: 'Arroz, tipo 1, cozido' });
    expect(rice.map((o) => o.amount)).toEqual([25, 45, 110]);

    const beans = suggestHouseholdMeasures({ name: 'Feijão, carioca, cozido' });
    expect(beans.map((o) => o.amount)).toEqual([85, 130, 180]);

    const pasta = suggestHouseholdMeasures({ name: 'Macarrão, trigo, cozido' });
    expect(pasta.map((o) => o.amount)).toEqual([100, 140, 220]);
  });

  it('diferencia carnes desfiadas/moídas de bifes/filés', () => {
    const shredded = suggestHouseholdMeasures({ name: 'Frango, peito, desfiado, cozido' });
    expect(shredded.map((o) => o.amount)).toEqual([25, 75, 120]);

    const steak = suggestHouseholdMeasures({ name: 'Frango, peito, sem pele, grelhado' });
    expect(steak.map((o) => o.amount)).toEqual([90, 120, 170]);
    expect(steak[1].label).toMatch(/palma da mão/i);
  });

  it('calibra ovos, pães, queijos/frios, frutas, folhosos, legumes e fallback genérico', () => {
    expect(suggestHouseholdMeasures({ name: 'Ovo, de galinha, inteiro, cozido' }).map((o) => o.amount)).toEqual([
      45, 50, 60,
    ]);
    const frenchBread = suggestHouseholdMeasures({ name: 'Pão, trigo, francês' });
    expect(frenchBread.map((o) => o.amount)).toEqual([25, 50, 65]);
    expect(frenchBread.some((o) => /forma|queijo/i.test(o.label))).toBe(false);

    const cheeseBread = suggestHouseholdMeasures({ name: 'Pão de queijo assado' });
    expect(cheeseBread.map((o) => o.amount)).toEqual([20, 40, 60]);
    expect(cheeseBread.some((o) => /francês|forma/i.test(o.label))).toBe(false);

    const loafBread = suggestHouseholdMeasures({ name: 'Pão de forma integral' });
    expect(loafBread.map((o) => o.amount)).toEqual([20, 25, 50]);
    expect(loafBread.some((o) => /francês|queijo/i.test(o.label))).toBe(false);

    const cheese = suggestHouseholdMeasures({ name: 'Queijo, minas, frescal' });
    expect(cheese.map((o) => o.amount)).toEqual([15, 20, 30]);
    expect(cheese.some((o) => /frios/i.test(o.label))).toBe(false);

    const coldCut = suggestHouseholdMeasures({ name: 'Peito de peru defumado' });
    expect(coldCut.map((o) => o.amount)).toEqual([15, 25, 40]);
    expect(coldCut.some((o) => /queijo/i.test(o.label))).toBe(false);
    expect(suggestHouseholdMeasures({ name: 'Mamão, Papaia, cru' }).map((o) => o.amount)).toEqual([
      100, 170, 150,
    ]);
    expect(suggestHouseholdMeasures({ name: 'Banana, prata, crua' }).map((o) => o.amount)).toEqual([
      70, 130, 180,
    ]);
    expect(suggestHouseholdMeasures({ name: 'Alface, crespa, crua' }).map((o) => o.amount)).toEqual([
      25, 40, 70,
    ]);
    expect(suggestHouseholdMeasures({ name: 'Batata, inglesa, cozida' }).map((o) => o.amount)).toEqual([
      30, 80, 110,
    ]);
    expect(suggestHouseholdMeasures({ name: 'Preparação mista especial' }).map((o) => o.amount)).toEqual([
      20, 80, 140, 220,
    ]);
  });

  describe('precedência estrita do substantivo principal sobre ingredientes/sabores', () => {
    const amounts = (name: string, extra: Partial<Parameters<typeof suggestHouseholdMeasures>[0]> = {}) =>
      suggestHouseholdMeasures({ name, ...extra }).map((o) => o.amount);
    const labels = (name: string) =>
      suggestHouseholdMeasures({ name }).map((o) => o.label).join(' | ');

    it('pães saborizados recebem porções do tipo de pão, nunca colheres pelo ingrediente', () => {
      for (const name of [
        'Pão de forma de aveia',
        'Pão, aveia, forma',
        'Pão integral com linhaça e chia',
        'Pão de forma de milho',
        'Pão de centeio com granola',
      ]) {
        expect(amounts(name)).toEqual([20, 25, 50]);
        expect(labels(name)).not.toMatch(/colher/i);
      }
      expect(amounts('Pão francês com queijo')).toEqual([25, 50, 65]);
      expect(amounts('Pão de queijo com frango')).toEqual([20, 40, 60]);
      expect(amounts('Pão de batata recheado com frango')).toEqual([30, 50, 70]);
    });

    it('bolos usam fatias, independentemente do sabor', () => {
      for (const name of ['Bolo de chocolate', 'Bolo de banana com aveia', 'Bolo, pronto, milho', 'Bolo de cenoura com cobertura de chocolate']) {
        expect(amounts(name)).toEqual([40, 60, 90]);
      }
    });

    it('biscoitos e bolachas usam unidades, sem cair em pós leves ou açúcares', () => {
      for (const name of ['Biscoito de polvilho', 'Biscoito de aveia e mel', 'Bolacha de chocolate recheada', 'Biscoito, doce, maisena', 'Cookie de aveia com chocolate']) {
        expect(amounts(name)).toEqual([12, 24, 36]);
      }
    });

    it('tortas, quiches e empadas usam fatias de torta, sem cair em carne/queijo', () => {
      for (const name of ['Torta de frango', 'Quiche de queijo', 'Empada de palmito', 'Torta de banana']) {
        expect(amounts(name)).toEqual([80, 120, 160]);
      }
    });

    it('sopas e caldos usam conchas, mesmo com legumes, frango ou macarrão', () => {
      for (const name of ['Sopa de legumes', 'Sopa de frango com macarrão', 'Canja de galinha', 'Creme de abóbora com gengibre']) {
        expect(amounts(name)).toEqual([85, 130, 180]);
      }
    });

    it('iogurtes em gramas usam potes; saborizados não caem em fruta/pó', () => {
      expect(amounts('Iogurte de morango')).toEqual([100, 170, 200]);
      expect(amounts('Iogurte grego com granola')).toEqual([100, 170, 200]);
      expect(amounts('Iogurte natural com aveia e banana')).toEqual([100, 170, 200]);
    });

    it('sucos e vitaminas (ml) continuam em copos', () => {
      expect(amounts('Suco de laranja com cenoura', { category: 'Bebidas' })).toEqual([190, 240, 300, 500]);
      expect(amounts('Vitamina de banana com aveia')).toEqual([190, 240, 300, 500]);
    });

    it('preparações mistas seguem o prato base (macarrão, arroz, feijão)', () => {
      expect(amounts('Macarrão com frango e queijo')).toEqual([100, 140, 220]);
      expect(amounts('Arroz com milho e cenoura')).toEqual([25, 45, 110]);
      expect(amounts('Arroz, integral, com frango')).toEqual([25, 45, 110]);
      expect(amounts('Feijão com linguiça')).toEqual([85, 130, 180]);
    });

    it('não regride itens cujo ingrediente É o alimento principal', () => {
      expect(amounts('Farinha de aveia')).toEqual([6, 10, 20]);
      expect(amounts('Aveia em flocos')).toEqual([6, 10, 20]);
      expect(amounts('Queijo minas com orégano')).toEqual([15, 20, 30]);
      expect(amounts('Frango grelhado com ervas')).toEqual([90, 120, 170]);
      expect(amounts('Banana com aveia')).toEqual([70, 130, 180]);
      expect(suggestHouseholdMeasures({ name: 'Barra de proteína de aveia', source: 'supplement' })).toEqual([]);
    });
  });

  it('identifica corretamente alimentos crus para exibição do aviso discreto', () => {
    expect(isRawFoodItem({ name: 'Arroz, tipo 1, cru' })).toBe(true);
    expect(isRawFoodItem({ name: 'Frango, peito, sem pele, cru' })).toBe(true);
    expect(isRawFoodItem({ name: 'Peito de frango', preparation: 'Crua' })).toBe(true);
    expect(isRawFoodItem({ name: 'Arroz, tipo 1, cozido' })).toBe(false);
    expect(isRawFoodItem({ name: 'Peito de frango grelhado' })).toBe(false);
  });

  it('formata medidas caseiras aproximadas para exibição limpa e preserva fallback para suplementos', () => {
    expect(formatHouseholdMeasureSummary({ name: 'Arroz, tipo 1, cozido' }, 110)).toBe(
      '1 escumadeira média cheia (110 g)',
    );
    expect(formatHouseholdMeasureSummary({ name: 'Arroz, tipo 1, cozido' }, 50)).toBe(
      '2 colheres de sopa cheia (50 g)',
    );
    expect(
      formatHouseholdMeasureSummary({ name: 'Suco de laranja integral', category: 'Bebidas' }, 190),
    ).toBe('1 copo americano (190 ml)');
    expect(
      formatHouseholdMeasureSummary(
        { name: 'Whey Protein Concentrado (WPC)', source: 'supplement' },
        30,
      ),
    ).toBe('30 g');
  });

  describe('auditoria v1.36.0 — eliminação de falsos positivos e novos perfis calibrados', () => {
    it('nunca classifica pratos preparados "c/ óleo", "s/ óleo", "em óleo" ou sabor azeite como óleo/gordura', () => {
      expect(
        resolveHouseholdMeasureProfile({
          name: 'Carne, boi, acém moída, cozida, c/ óleo de soja, cebola e alho, c/ sal',
        }),
      ).toBe('shredded-meat');
      expect(
        resolveHouseholdMeasureProfile({
          name: 'Carne, boi, acém moída, cozida, s/ óleo, s/ sal, Bos taurus',
        }),
      ).toBe('shredded-meat');
      expect(
        resolveHouseholdMeasureProfile({
          name: 'Atum, conserva em óleo',
        }),
      ).toBe('shredded-meat');
      expect(
        resolveHouseholdMeasureProfile({
          name: 'Pipoca, com óleo de soja, sem sal',
        }),
      ).toBe('chips-popcorn');
      expect(
        resolveHouseholdMeasureProfile({
          name: 'Cereale Toast Integral Azeite e Ervas Bauducco',
        }),
      ).toBe('sliced-bread');
    });

    it('oferece scoops para suplementos TNIB/IA, preservando lista vazia nos suplementos legados', () => {
      const wheyTnib = suggestHouseholdMeasures({
        id: 'tnib-whey-piracanjuba',
        name: 'Whey Protein Concentrado Piracanjuba ProForce sabor Baunilha',
        source: 'tnib',
      });
      expect(wheyTnib.map((o) => o.amount)).toEqual([15, 30, 45, 60]);
      expect(wheyTnib[1].label).toMatch(/1 scoop/i);

      const creatineTnib = suggestHouseholdMeasures({
        id: 'tnib-creatina',
        name: 'Creatina Monohidratada 100% Pura',
        source: 'tnib',
      });
      expect(creatineTnib.map((o) => o.amount)).toEqual([3, 5, 6]);

      expect(
        suggestHouseholdMeasures({
          id: 'supp-whey-wpc',
          name: 'Whey Protein Concentrado (WPC)',
          source: 'ai_estimated',
        }),
      ).toEqual([]);
    });

    it('calibra oleaginosas, frutas pequenas, salgados, snacks, carnes processadas, doces e bebidas comerciais', () => {
      expect(
        suggestHouseholdMeasures({ name: 'Amendoim, torrado, salgado' }).map((o) => o.amount),
      ).toEqual([15, 30, 65]);
      expect(
        suggestHouseholdMeasures({ name: 'Castanha-de-caju, torrada, salgada' }).map(
          (o) => o.amount,
        ),
      ).toEqual([15, 30, 65]);
      expect(suggestHouseholdMeasures({ name: 'Morango, cru' }).map((o) => o.amount)).toEqual([
        50, 100, 150,
      ]);
      expect(suggestHouseholdMeasures({ name: 'Kiwi, cru' }).map((o) => o.amount)).toEqual([
        55, 75, 150,
      ]);
      expect(
        suggestHouseholdMeasures({ name: 'Pastel, de carne, frito' }).map((o) => o.amount),
      ).toEqual([50, 95, 140]);
      expect(
        suggestHouseholdMeasures({ name: 'Coxinha de frango, frita' }).map((o) => o.amount),
      ).toEqual([50, 95, 140]);
      expect(
        suggestHouseholdMeasures({ name: 'Salgadinho de milho assado sabor queijo' }).map(
          (o) => o.amount,
        ),
      ).toEqual([25, 45, 75]);
      expect(
        suggestHouseholdMeasures({ name: 'Chocolate, ao leite' }).map((o) => o.amount),
      ).toEqual([25, 45, 90]);
      expect(
        suggestHouseholdMeasures({ name: 'Barrinha Goiabinha Bauducco' }).map((o) => o.amount),
      ).toEqual([22, 45, 60]);
      expect(
        suggestHouseholdMeasures({ name: 'Açaí na tigela (com banana e granola)' }).map(
          (o) => o.amount,
        ),
      ).toEqual([100, 250, 400]);
      expect(
        suggestHouseholdMeasures({ name: 'Hambúrguer, bovino, grelhado' }).map((o) => o.amount),
      ).toEqual([56, 90, 150]);
      expect(
        suggestHouseholdMeasures({ name: 'Lingüiça, frango, grelhada' }).map((o) => o.amount),
      ).toEqual([50, 100, 150]);
      expect(
        suggestHouseholdMeasures({ name: 'Queijo, parmesão, ralado, Teixeira' }).map(
          (o) => o.amount,
        ),
      ).toEqual([20, 40, 60]);

      const soda = suggestHouseholdMeasures({ name: 'Coca-Cola Sabor Original', category: 'Bebidas' });
      expect(soda.every((o) => o.unit === 'ml')).toBe(true);
      expect(soda.map((o) => o.amount)).toEqual([200, 269, 350, 600]);

      const yopro = suggestHouseholdMeasures({
        name: 'YoPRO Iogurte Líquido 15g — Sabor Morango',
        unit: 'ml',
      });
      expect(yopro.every((o) => o.unit === 'ml')).toBe(true);
      expect(yopro.map((o) => o.amount)).toEqual([200, 250, 300]);

      const tea = suggestHouseholdMeasures({ name: 'Chá, erva-doce, infusão 5%' });
      expect(tea.every((o) => o.unit === 'ml')).toBe(true);
      expect(tea.map((o) => o.amount)).toEqual([50, 190, 250]);
    });
  });

  describe('Guia contextual de medição (resolvePortionGuide)', () => {
    it('entrega referências contextuais e nota Cru ↔ Cozido para arroz e carnes', () => {
      const riceGuide = resolvePortionGuide({ name: 'Arroz, tipo 1, cozido' });
      expect(riceGuide.profile).toBe('rice-puree');
      expect(riceGuide.references.length).toBeGreaterThanOrEqual(3);
      expect(riceGuide.references.some((ref) => /Punho fechado/i.test(ref.title))).toBe(true);
      expect(riceGuide.cookingConversion).not.toBeNull();
      expect(riceGuide.cookingConversion?.title).toMatch(/Cru/i);

      const chickenGuide = resolvePortionGuide({ name: 'Frango, peito, sem pele, grelhado' });
      expect(chickenGuide.profile).toBe('meat-fish');
      expect(chickenGuide.references.some((ref) => /Palma da mão/i.test(ref.title))).toBe(true);
      expect(chickenGuide.cookingConversion?.ratioText).toMatch(/100 g/i);
    });

    it('entrega guia específico sem nota de cocção para frutas, oleaginosas e bebidas', () => {
      const nutsGuide = resolvePortionGuide({ name: 'Castanha-de-caju, torrada' });
      expect(nutsGuide.profile).toBe('nuts-seeds');
      expect(nutsGuide.cookingConversion).toBeNull();
      expect(nutsGuide.references.every((ref) => ref.unit === 'g' && ref.amount > 0)).toBe(true);

      const sodaGuide = resolvePortionGuide({ name: 'Coca-Cola Sabor Original', category: 'Bebidas' });
      expect(sodaGuide.profile).toBe('can-bottle-drink');
      expect(sodaGuide.references.every((ref) => ref.unit === 'ml')).toBe(true);
      expect(UNIVERSAL_UTENSIL_REFERENCES.length).toBeGreaterThanOrEqual(8);
    });
  });
});
