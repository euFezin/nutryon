import { describe, expect, it } from 'vitest';
import { resolveFoodUnit } from '@/domain/tracker/foodUnit';

describe('resolveFoodUnit (v1.16.0)', () => {
  it('retorna ml para bebidas e líquidos das bases TACO e TBCA/USP', () => {
    expect(resolveFoodUnit({ name: 'Suco de laranja, integral', category: 'Bebidas' })).toBe('ml');
    expect(resolveFoodUnit({ name: 'Leite integral UHT', category: 'Leite e derivados' })).toBe('ml');
    expect(resolveFoodUnit({ name: 'Leite, de vaca, desnatado', category: 'Leite e derivados' })).toBe('ml');
    expect(resolveFoodUnit({ name: 'Leite fermentado', category: 'Leite e derivados' })).toBe('ml');
    expect(resolveFoodUnit({ name: 'Café, infusão 10%', category: 'Bebidas (alcoólicas e não alcoólicas)' })).toBe('ml');
    expect(resolveFoodUnit({ name: 'Chá, mate, infusão 5%', category: 'Bebidas' })).toBe('ml');
    expect(resolveFoodUnit({ name: 'Refrigerante, tipo cola', category: 'Bebidas' })).toBe('ml');
    expect(resolveFoodUnit({ name: 'Água de coco', category: 'Bebidas' })).toBe('ml');
    expect(resolveFoodUnit({ name: 'Bebida láctea, sabor morango', category: 'Leite e derivados' })).toBe('ml');
    expect(resolveFoodUnit({ name: 'Néctar de pêssego', category: 'Bebidas' })).toBe('ml');
    expect(resolveFoodUnit({ name: 'Caldo de carne, caseiro', category: 'Alimentos preparados' })).toBe('ml');
  });

  it('retorna g para formas sólidas, em pó, pastosas, secas e preparações compostas', () => {
    expect(resolveFoodUnit({ name: 'Leite, de vaca, integral, pó', category: 'Leite e derivados' })).toBe('g');
    expect(resolveFoodUnit({ name: 'Leite em pó desnatado', category: 'Leite e derivados' })).toBe('g');
    expect(resolveFoodUnit({ name: 'Leite, condensado', category: 'Leite e derivados' })).toBe('g');
    expect(resolveFoodUnit({ name: 'Doce, de leite, cremoso', category: 'Produtos açucarados' })).toBe('g');
    expect(resolveFoodUnit({ name: 'Coalhada', category: 'Leite e derivados' })).toBe('g');
    expect(resolveFoodUnit({ name: 'Iogurte grego natural', category: 'Leite e derivados' })).toBe('g');
    expect(resolveFoodUnit({ name: 'Sorvete de creme', category: 'Produtos açucarados' })).toBe('g');
    expect(resolveFoodUnit({ name: 'Gelatina em pó', category: 'Produtos açucarados' })).toBe('g');
    expect(resolveFoodUnit({ name: 'Café, pó, torrado', category: 'Bebidas' })).toBe('g');
    expect(resolveFoodUnit({ name: 'Chá, preto, folha', category: 'Bebidas' })).toBe('g');
    expect(resolveFoodUnit({ name: 'Café em grão torrado e moído', category: 'Bebidas' })).toBe('g');
    expect(resolveFoodUnit({ name: 'Caldo de carne, tablete', category: 'Miscelâneas' })).toBe('g');
    expect(resolveFoodUnit({ name: 'Bombom chocolate ao leite Alpino', category: 'Produtos açucarados' })).toBe('g');
    expect(resolveFoodUnit({ name: 'Pão de leite', category: 'Cereais e derivados' })).toBe('g');
    expect(resolveFoodUnit({ name: 'Arroz, tipo 1, cozido', category: 'Cereais e derivados' })).toBe('g');
    expect(resolveFoodUnit({ name: 'Frango, peito, sem pele, grelhado', category: 'Carnes e derivados' })).toBe('g');
  });

  it('respeita unit explícito em alimentos personalizados e mantém suplementos em pó como g', () => {
    expect(
      resolveFoodUnit({
        name: 'Vitamina verde da casa',
        category: 'Receitas caseiras',
        source: 'custom',
        unit: 'ml',
      }),
    ).toBe('ml');

    expect(
      resolveFoodUnit({
        name: 'Leite de coco em pasta',
        category: 'Bebidas',
        source: 'custom',
        unit: 'g',
      }),
    ).toBe('g');

    expect(
      resolveFoodUnit({
        name: 'Whey Protein Concentrado (WPC)',
        category: 'Suplementos (genéricos)',
        source: 'supplement',
      }),
    ).toBe('g');
  });
});
