import { describe, expect, it } from 'vitest';
import {
  calculateFoodHealthScore,
  resolveMicronutrientDailyValues,
} from '@/domain/food/foodHealthScore';
import type { CatalogFood } from '@/domain/types';

function makeFood(
  overrides: Partial<CatalogFood['per100g']> = {},
  extra: Partial<CatalogFood> = {},
): CatalogFood {
  return {
    id: 'test-food',
    source: 'taco',
    tacoCode: 1,
    tbcaCode: null,
    name: 'Alimento Teste',
    category: 'Carnes e derivados',
    preparation: 'Grelhado',
    brandOrNotes: null,
    servingLabel: null,
    servingGrams: null,
    per100g: {
      kcal: 159,
      proteinG: 31,
      carbsG: 0,
      fatG: 3.6,
      fiberG: 0,
      sodiumMg: 48,
      calciumMg: 12,
      ironMg: 0.7,
      cholesterolMg: 75,
      saturatedFatG: 1.1,
      ...overrides,
    },
    ...extra,
  };
}

describe('calculateFoodHealthScore & resolveMicronutrientDailyValues', () => {
  it('classifica alimento rico em proteína e baixo em sódio como Muito saudável (80–98)', () => {
    const result = calculateFoodHealthScore(makeFood());
    expect(result.score).toBeGreaterThanOrEqual(80);
    expect(result.score).toBeLessThanOrEqual(98);
    expect(result.tier).toBe('very_healthy');
    expect(result.label).toBe('Muito saudável');
    expect(result.tags).toContain('Rico em proteína');
  });

  it('classifica alimento com sódio elevado e gordura saturada alta como Não saudável sem colapsar para 0', () => {
    const ultra = calculateFoodHealthScore(
      makeFood({
        kcal: 490,
        proteinG: 4,
        carbsG: 52,
        fatG: 29,
        fiberG: 1,
        sodiumMg: 920,
        saturatedFatG: 12,
        sugarG: 26,
      }),
    );
    expect(ultra.score).not.toBeNull();
    expect(ultra.score!).toBeGreaterThanOrEqual(15);
    expect(ultra.score!).toBeLessThan(40);
    expect(ultra.tier).toBe('unhealthy');
    expect(ultra.label).toBe('Não saudável');
  });

  it('trata campos null e "Tr" de forma neutra sem inflar nota por ausência de açúcar/sódio/gordura sat.', () => {
    const neutralNulls = calculateFoodHealthScore(
      makeFood({
        kcal: 130,
        proteinG: 10,
        carbsG: 18,
        fatG: 2,
        fiberG: 3.5,
        sodiumMg: 'Tr',
        saturatedFatG: null,
        sugarG: null,
        calciumMg: null,
        ironMg: null,
      }),
    );
    expect(neutralNulls.score).toBeGreaterThanOrEqual(80);
    expect(neutralNulls.tags).not.toContain('Baixa gordura sat.');

    // Sódio null não pode gerar bônus/tag "Baixo em sódio"
    const missingSodium = calculateFoodHealthScore(
      makeFood({
        kcal: 120,
        proteinG: 6,
        carbsG: 20,
        fatG: 1,
        fiberG: 2,
        sodiumMg: null,
        saturatedFatG: null,
      }),
    );
    expect(missingSodium.tags).not.toContain('Baixo em sódio');
  });

  it('mantém biscoito recheado em 20–39, refrigerante em 5–19 (abaixo do biscoito) e frutas em 75–98', () => {
    const banana = calculateFoodHealthScore(
      makeFood(
        {
          kcal: 98,
          proteinG: 1.3,
          carbsG: 26,
          fatG: 0.1,
          fiberG: 2,
          sodiumMg: 'Tr',
          saturatedFatG: null,
          sugarG: null,
        },
        { name: 'Banana, prata, crua', category: 'Frutas e derivados', preparation: 'Crua' },
      ),
    );
    const apple = calculateFoodHealthScore(
      makeFood(
        {
          kcal: 56,
          proteinG: 0.3,
          carbsG: 15.2,
          fatG: 0,
          fiberG: 1.3,
          sodiumMg: 'Tr',
          saturatedFatG: null,
          sugarG: null,
        },
        { name: 'Maçã, Fuji, com casca, crua', category: 'Frutas e derivados', preparation: 'Crua' },
      ),
    );
    const stuffedCookie = calculateFoodHealthScore(
      makeFood(
        {
          kcal: 472,
          proteinG: 6.4,
          carbsG: 70.5,
          fatG: 19.6,
          fiberG: 3,
          sodiumMg: 215,
          saturatedFatG: 5.5,
          sugarG: null,
        },
        {
          name: 'Biscoito, doce, recheado com chocolate',
          category: 'Cereais e derivados',
          preparation: null,
        },
      ),
    );
    const soda = calculateFoodHealthScore(
      makeFood(
        {
          kcal: 42,
          proteinG: 0,
          carbsG: 10.6,
          fatG: 0,
          fiberG: 0,
          sodiumMg: 6,
          saturatedFatG: 0,
          sugarG: null,
        },
        {
          name: 'Refrigerante, tipo cola, regular, c/ açúcar',
          category: 'Bebidas',
          preparation: null,
        },
      ),
    );

    expect(banana.score!).toBeGreaterThanOrEqual(75);
    expect(banana.score!).toBeLessThanOrEqual(98);
    expect(apple.score!).toBeGreaterThanOrEqual(75);
    expect(apple.score!).toBeLessThanOrEqual(98);

    expect(stuffedCookie.score!).toBeGreaterThanOrEqual(20);
    expect(stuffedCookie.score!).toBeLessThanOrEqual(39);

    expect(soda.score!).toBeGreaterThanOrEqual(5);
    expect(soda.score!).toBeLessThanOrEqual(19);
    expect(soda.score!).toBeLessThan(stuffedCookie.score!);
    expect(stuffedCookie.score!).toBeLessThan(apple.score!);
  });

  it('mantém embutidos em 20–39 (abaixo de peito de frango grelhado) e preserva whey protein >= 75', () => {
    const chicken = calculateFoodHealthScore(
      makeFood(
        {
          kcal: 159,
          proteinG: 32,
          carbsG: 0,
          fatG: 2.5,
          fiberG: 0,
          sodiumMg: 50,
          saturatedFatG: 0.7,
        },
        { name: 'Frango, peito, sem pele, grelhado', category: 'Carnes e derivados', preparation: 'Grelhado' },
      ),
    );
    const sausage = calculateFoodHealthScore(
      makeFood(
        {
          kcal: 240,
          proteinG: 13.5,
          carbsG: 2.4,
          fatG: 19.8,
          fiberG: 0,
          sodiumMg: 780,
          saturatedFatG: 6.4,
        },
        { name: 'Salsicha, frango, não aquecida', category: 'Carnes e derivados', preparation: null },
      ),
    );
    const whey = calculateFoodHealthScore(
      makeFood(
        {
          kcal: 373,
          proteinG: 85,
          carbsG: 3.3,
          fatG: 1.7,
          fiberG: 0,
          sodiumMg: 140,
          saturatedFatG: null,
          sugarG: 2.3,
        },
        {
          id: 'supp-wpi',
          source: 'ai_estimated',
          name: 'Whey Protein Isolado (WPI)',
          category: 'Industrializados e suplementos',
          preparation: null,
        },
      ),
    );

    expect(sausage.score!).toBeGreaterThanOrEqual(20);
    expect(sausage.score!).toBeLessThanOrEqual(39);
    expect(sausage.score!).toBeLessThan(chicken.score!);
    expect(chicken.score!).toBeGreaterThanOrEqual(80);
    expect(whey.score!).toBeGreaterThanOrEqual(75);
  });

  it('retorna score null para itens indisponíveis na fonte (*)', () => {
    const result = calculateFoodHealthScore(
      makeFood({
        kcal: null,
        proteinG: null,
        carbsG: null,
        fatG: null,
      }),
    );
    expect(result.score).toBeNull();
    expect(result.tier).toBe('unavailable');
  });

  it('retorna % VD apenas para micronutrientes realmente preenchidos no alimento', () => {
    const onlyCalcium = resolveMicronutrientDailyValues(
      makeFood({ calciumMg: 250, ironMg: null }).per100g,
    );
    expect(onlyCalcium).toEqual([
      {
        id: 'calcium',
        label: 'Cálcio',
        valueFormatted: '250 mg',
        dailyPercent: 25,
      },
    ]);
  });

  it('diferencia versões fit/zero de doces, mantém milkshakes e tortilhas consistentes e não confunde passas ao rum com álcool', () => {
    const rumIceCream = calculateFoodHealthScore(
      makeFood(
        {
          kcal: 212,
          proteinG: 3.2,
          carbsG: 28.4,
          fatG: 9.6,
          fiberG: 0.5,
          sodiumMg: 70,
          saturatedFatG: 5.8,
        },
        {
          source: 'ai_estimated',
          name: 'Sorvete de pote sabor passas ao rum',
          category: 'Produtos açucarados',
          preparation: 'pronto para consumo',
        },
      ),
    );
    expect(rumIceCream.tags).not.toContain('Bebida alcoólica');
    expect(rumIceCream.score!).toBeGreaterThanOrEqual(25);
    expect(rumIceCream.score!).toBeLessThanOrEqual(36);

    const vanillaShake = calculateFoodHealthScore(
      makeFood(
        {
          kcal: 142,
          proteinG: 3.4,
          carbsG: 22.4,
          fatG: 4.3,
          fiberG: 0,
          sodiumMg: 66,
          saturatedFatG: 2.7,
        },
        {
          source: 'ai_estimated',
          name: 'Milkshake de baunilha',
          category: 'Bebidas',
          unit: 'ml',
        },
      ),
    );
    expect(vanillaShake.score!).toBeGreaterThanOrEqual(30);
    expect(vanillaShake.score!).toBeLessThanOrEqual(39);

    const acaiFit = calculateFoodHealthScore(
      makeFood(
        {
          kcal: 62,
          proteinG: 1.4,
          carbsG: 5.4,
          fatG: 3.8,
          fiberG: 2.6,
          sodiumMg: 16,
          saturatedFatG: 1.0,
        },
        {
          source: 'ai_estimated',
          name: 'Açaí zero açúcar (fit)',
          category: 'Produtos açucarados',
        },
      ),
    );
    const acaiCondensed = calculateFoodHealthScore(
      makeFood(
        {
          kcal: 176,
          proteinG: 3.4,
          carbsG: 29.8,
          fatG: 4.8,
          fiberG: 1.8,
          sodiumMg: 56,
          saturatedFatG: 2.2,
        },
        {
          source: 'ai_estimated',
          name: 'Açaí com leite em pó e leite condensado',
          category: 'Produtos açucarados',
        },
      ),
    );
    expect(acaiFit.score!).toBeGreaterThanOrEqual(65);
    expect(acaiFit.score!).toBeGreaterThan(acaiCondensed.score!);
    expect(acaiCondensed.score!).toBeLessThanOrEqual(39);

    const nachoChips = calculateFoodHealthScore(
      makeFood(
        {
          kcal: 502,
          proteinG: 7.0,
          carbsG: 60.4,
          fatG: 25.8,
          fiberG: 4.2,
          sodiumMg: 680,
          saturatedFatG: 5.6,
        },
        {
          source: 'ai_estimated',
          name: 'Tortilha de milho crocante sabor queijo nacho',
          category: 'Alimentos preparados',
        },
      ),
    );
    expect(nachoChips.score!).toBeGreaterThanOrEqual(20);
    expect(nachoChips.score!).toBeLessThanOrEqual(39);
  });

  it('calibra corretamente sobremesas, lanches e rosquinhas integrais da base TNIB sem inflar nota', () => {
    const casquinhaTnib = calculateFoodHealthScore(
      makeFood(
        {
          kcal: 162,
          proteinG: 3.1,
          carbsG: 26,
          fatG: 5,
          fiberG: 0.4,
          sodiumMg: 60,
          saturatedFatG: 3.1,
        },
        {
          id: 'habibs-casquinha',
          source: 'tnib',
          name: 'Casquinha',
          category: 'Sobremesas e sorvetes',
        },
      ),
    );
    expect(casquinhaTnib.score!).toBeLessThanOrEqual(39);

    const burgerTnib = calculateFoodHealthScore(
      makeFood(
        {
          kcal: 248,
          proteinG: 14,
          carbsG: 22,
          fatG: 11,
          fiberG: 1.4,
          sodiumMg: 510,
          saturatedFatG: 3.2,
        },
        {
          id: 'mcd-mccrispy-chicken-deluxe',
          source: 'tnib',
          name: 'McCrispy Chicken Deluxe',
          category: 'Lanches e pizzas',
        },
      ),
    );
    expect(burgerTnib.score!).toBeLessThanOrEqual(54);

    const rosquinhaAveiaTnib = calculateFoodHealthScore(
      makeFood(
        {
          kcal: 412,
          proteinG: 7.4,
          carbsG: 67,
          fatG: 12,
          fiberG: 5.5,
          sodiumMg: 195,
          saturatedFatG: 2.1,
        },
        {
          id: 'kelloggs-rosquinha-integral-banana-aveia-e-canela',
          source: 'tnib',
          name: 'Rosquinha Integral Banana, Aveia e Canela',
          category: 'Alimentos industrializados',
        },
      ),
    );
    expect(rosquinhaAveiaTnib.score!).toBeLessThanOrEqual(39);
  });
});
