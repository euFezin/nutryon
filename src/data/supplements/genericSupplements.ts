import type { GenericSupplementFood } from '@/domain/types';

export const GENERIC_SUPPLEMENT_CATEGORY = 'Suplementos (genéricos)';

/**
 * Biblioteca isolada de suplementos genéricos representativos (Nutryon 1.9.0).
 *
 * - Completamente separada das bases oficiais TACO (4ª ed.) e TBCA/USP 7.2.
 * - Cada registro representa a média aritmética por 100 g de 4 rótulos comerciais reais
 *   de fabricantes distintos comercializados no Brasil, com pureza de categoria auditada:
 *   - WPH: exclusivamente produtos 100% proteína hidrolisada do soro do leite (sem blends WPI/WPC).
 *   - Albumina: exclusivamente clara de ovo desidratada pura (sem maltodextrina adicionada).
 *   - Hipercalórico: exclusivamente pó puro (sem leite).
 * - Calorias e macronutrientes preservam a média direta dos valores declarados nos rótulos,
 *   sem forçar igualdade artificial ao fator de Atwater (divergências naturais < 1% decorrem
 *   de arredondamentos regulamentares ANVISA RDC 429/2020 e FDA).
 */
export const GENERIC_SUPPLEMENTS: readonly GenericSupplementFood[] = [
  {
    id: 'supp-wpc',
    code: 'WPC',
    name: 'Whey Protein Concentrado (WPC)',
    shortDescription: 'Referência genérica · média de 4 rótulos comerciais (WPC)',
    category: GENERIC_SUPPLEMENT_CATEGORY,
    servingLabel: '1 scoop',
    servingGrams: 30,
    aliases: ['whey', 'whey protein', 'whey concentrado', 'wpc', 'suplemento'],
    per100g: {
      kcal: 404,
      proteinG: 69.2,
      carbsG: 16.2,
      fatG: 7.2,
      fiberG: null,
      sodiumMg: null,
    },
    observedRangeNote:
      'Faixa observada nos rótulos (/100 g): 400–407 kcal · 66,7–70,0 g P · 13,3–19,0 g C · 6,3–8,7 g G.',
    referenceNote:
      'Estimativa genérica baseada na média de 4 rótulos de Whey Concentrado (Growth, Max Titanium, Integralmédica e DUX). Valores variam por marca e sabor; para maior precisão, cadastre seu produto pelo rótulo.',
    sources: [
      {
        manufacturer: 'Growth Supplements',
        product: '100% Whey Protein Concentrado',
        flavor: 'Baunilha',
        servingGrams: 30,
        kcalPerServing: 120,
        proteinPerServingG: 21.0,
        carbsPerServingG: 4.6,
        fatPerServingG: 2.0,
        referenceUrl: 'https://www.gsuplementos.com.br',
      },
      {
        manufacturer: 'Max Titanium',
        product: '100% Whey',
        flavor: 'Chocolate',
        servingGrams: 30,
        kcalPerServing: 121,
        proteinPerServingG: 21.0,
        carbsPerServingG: 4.0,
        fatPerServingG: 2.6,
        referenceUrl: 'https://www.maxtitanium.com.br',
      },
      {
        manufacturer: 'Integralmédica',
        product: 'Whey 100% Pure',
        flavor: 'Baunilha',
        servingGrams: 30,
        kcalPerServing: 122,
        proteinPerServingG: 21.0,
        carbsPerServingG: 5.1,
        fatPerServingG: 1.9,
        referenceUrl: 'https://www.integralmedica.com.br',
      },
      {
        manufacturer: 'DUX Nutrition',
        product: 'Whey Protein Concentrado',
        flavor: 'Baunilha',
        servingGrams: 30,
        kcalPerServing: 122,
        proteinPerServingG: 20.0,
        carbsPerServingG: 5.7,
        fatPerServingG: 2.1,
        referenceUrl: 'https://www.duxhumanhealth.com',
      },
    ],
  },
  {
    id: 'supp-wpi',
    code: 'WPI',
    name: 'Whey Protein Isolado (WPI)',
    shortDescription: 'Referência genérica · média de 4 rótulos comerciais (WPI)',
    category: GENERIC_SUPPLEMENT_CATEGORY,
    servingLabel: '1 scoop',
    servingGrams: 30,
    aliases: ['whey', 'whey protein', 'whey isolado', 'wpi', 'iso whey', 'suplemento'],
    per100g: {
      kcal: 383,
      proteinG: 88.1,
      carbsG: 6.4,
      fatG: 0.4,
      fiberG: null,
      sodiumMg: null,
    },
    observedRangeNote:
      'Faixa observada nos rótulos (/100 g): 370–393 kcal · 86,7–90,0 g P · 5,6–7,7 g C · 0,0–1,7 g G.',
    referenceNote:
      'Estimativa genérica baseada na média de 4 rótulos de Whey Isolado (Growth, Max Titanium, Integralmédica e DUX). Valores variam por marca e sabor; para maior precisão, cadastre seu produto pelo rótulo.',
    sources: [
      {
        manufacturer: 'Growth Supplements',
        product: 'Whey Protein Isolado',
        flavor: 'Natural',
        servingGrams: 30,
        kcalPerServing: 116,
        proteinPerServingG: 27.0,
        carbsPerServingG: 2.0,
        fatPerServingG: 0.0,
        referenceUrl: 'https://www.gsuplementos.com.br',
      },
      {
        manufacturer: 'Max Titanium',
        product: 'Iso Whey',
        flavor: 'Baunilha',
        servingGrams: 30,
        kcalPerServing: 118,
        proteinPerServingG: 26.0,
        carbsPerServingG: 2.3,
        fatPerServingG: 0.5,
        referenceUrl: 'https://www.maxtitanium.com.br',
      },
      {
        manufacturer: 'Integralmédica',
        product: 'Iso Triple Zero',
        flavor: 'Baunilha',
        servingGrams: 30,
        kcalPerServing: 111,
        proteinPerServingG: 26.0,
        carbsPerServingG: 1.7,
        fatPerServingG: 0.0,
        referenceUrl: 'https://www.integralmedica.com.br',
      },
      {
        manufacturer: 'DUX Nutrition',
        product: 'Whey Protein Isolado',
        flavor: 'Baunilha',
        servingGrams: 27,
        kcalPerServing: 103,
        proteinPerServingG: 24.0,
        carbsPerServingG: 1.5,
        fatPerServingG: 0.0,
        referenceUrl: 'https://www.duxhumanhealth.com',
      },
    ],
  },
  {
    id: 'supp-wph',
    code: 'WPH',
    name: 'Whey Protein Hidrolisado (WPH)',
    shortDescription: 'Referência genérica · média de 4 rótulos 100% hidrolisados (WPH)',
    category: GENERIC_SUPPLEMENT_CATEGORY,
    servingLabel: '1 scoop',
    servingGrams: 30,
    aliases: [
      'whey',
      'whey protein',
      'whey hidrolisado',
      'wph',
      'hydro whey',
      'hydrowhey',
      'suplemento',
    ],
    per100g: {
      kcal: 370,
      proteinG: 79.6,
      carbsG: 7.5,
      fatG: 2.7,
      fiberG: null,
      sodiumMg: null,
    },
    observedRangeNote:
      'Faixa observada em rótulos 100% WPH (/100 g): 350–383 kcal · 70,0–90,0 g P · 2,0–15,3 g C · 1,7–4,7 g G.',
    referenceNote:
      'Estimativa genérica baseada na média de 4 rótulos 100% hidrolisados (Optimum Nutrition, DUX, Growth e 3VS). O teor proteico de WPH varia bastante entre marcas (70% a 90%); confira o rótulo do seu produto.',
    sources: [
      {
        manufacturer: 'Optimum Nutrition',
        product: 'Platinum Hydrowhey',
        flavor: 'Velocity Vanilla',
        servingGrams: 40,
        kcalPerServing: 140,
        proteinPerServingG: 30.0,
        carbsPerServingG: 3.0,
        fatPerServingG: 1.0,
        referenceUrl: 'https://www.optimumnutrition.com',
      },
      {
        manufacturer: 'DUX Nutrition',
        product: 'Whey Protein Hydro',
        flavor: 'Baunilha',
        servingGrams: 30,
        kcalPerServing: 111,
        proteinPerServingG: 25.0,
        carbsPerServingG: 1.5,
        fatPerServingG: 0.6,
        referenceUrl: 'https://www.duxhumanhealth.com',
      },
      {
        manufacturer: 'Growth Supplements',
        product: 'Whey Protein Hidrolisado',
        flavor: 'Natural',
        servingGrams: 30,
        kcalPerServing: 115,
        proteinPerServingG: 27.0,
        carbsPerServingG: 0.6,
        fatPerServingG: 0.5,
        referenceUrl: 'https://www.gsuplementos.com.br',
      },
      {
        manufacturer: '3VS Nutrition',
        product: 'Whey Protein 100% Hidrolisado',
        flavor: 'Baunilha',
        servingGrams: 30,
        kcalPerServing: 113,
        proteinPerServingG: 21.0,
        carbsPerServingG: 4.6,
        fatPerServingG: 1.4,
        referenceUrl: 'https://www.3vsnutrition.com.br',
      },
    ],
  },
  {
    id: 'supp-albumina',
    code: 'ALB',
    name: 'Albumina (clara de ovo em pó)',
    shortDescription: 'Referência genérica · média de 4 rótulos puros sem adição de carboidratos',
    category: GENERIC_SUPPLEMENT_CATEGORY,
    servingLabel: '2 col. sopa',
    servingGrams: 30,
    aliases: ['albumina', 'albumina pura', 'suplemento'],
    per100g: {
      kcal: 350,
      proteinG: 80.7,
      carbsG: 6.4,
      fatG: 0.0,
      fiberG: null,
      sodiumMg: null,
    },
    observedRangeNote:
      'Faixa observada em albuminas puras (/100 g): 343–364 kcal · 78,6–84,3 g P · 5,0–7,9 g C · 0,0 g G.',
    referenceNote:
      'Estimativa genérica baseada na média de 4 rótulos de albumina pura (Naturovos, Salto’s, Growth e CP Ovos). Albuminas saborizadas ou com maltodextrina têm composição distinta; cadastre pelo rótulo se for o seu caso.',
    sources: [
      {
        manufacturer: 'Naturovos',
        product: 'Albumina',
        flavor: 'Natural',
        servingGrams: 28,
        kcalPerServing: 97,
        proteinPerServingG: 22.0,
        carbsPerServingG: 2.2,
        fatPerServingG: 0.0,
        referenceUrl: 'https://www.naturovos.com.br',
      },
      {
        manufacturer: "Salto's",
        product: 'Albumina',
        flavor: 'Natural',
        servingGrams: 14,
        kcalPerServing: 51,
        proteinPerServingG: 11.8,
        carbsPerServingG: 0.7,
        fatPerServingG: 0.0,
        referenceUrl: 'https://www.hipertrofia.org',
      },
      {
        manufacturer: 'Growth Supplements',
        product: 'Albumina',
        flavor: 'Natural',
        servingGrams: 30,
        kcalPerServing: 104,
        proteinPerServingG: 24.0,
        carbsPerServingG: 2.0,
        fatPerServingG: 0.0,
        referenceUrl: 'https://www.gsuplementos.com.br',
      },
      {
        manufacturer: 'CP Ovos',
        product: 'Albumina Pura',
        flavor: 'Natural',
        servingGrams: 30,
        kcalPerServing: 103,
        proteinPerServingG: 24.0,
        carbsPerServingG: 1.8,
        fatPerServingG: 0.0,
        referenceUrl: 'https://world.openfoodfacts.org',
      },
    ],
  },
  {
    id: 'supp-hipercalorico',
    code: 'HIPER',
    name: 'Hipercalórico (em pó, sem leite)',
    shortDescription: 'Referência genérica · média de 4 rótulos tradicionais (pó puro)',
    category: GENERIC_SUPPLEMENT_CATEGORY,
    servingLabel: '1 porção',
    servingGrams: 160,
    aliases: ['hipercalorico', 'mass gainer', 'hiper mass', 'sinister mass', 'suplemento'],
    per100g: {
      kcal: 372,
      proteinG: 16.1,
      carbsG: 74.4,
      fatG: 1.1,
      fiberG: null,
      sodiumMg: null,
    },
    observedRangeNote:
      'Faixa observada no pó puro (/100 g): 362–378 kcal · 9,4–22,5 g P · 63,5–82,5 g C · 0,6–2,2 g G.',
    referenceNote:
      'Estimativa genérica baseada na média de 4 rótulos de hipercalórico em pó sem leite (Max Titanium, Integralmédica, Probiótica e Growth). A proporção de proteína varia bastante entre marcas (9% a 23%); cadastre seu produto pelo rótulo para precisão.',
    sources: [
      {
        manufacturer: 'Max Titanium',
        product: 'Mass Titanium 17500',
        flavor: 'Baunilha',
        servingGrams: 160,
        kcalPerServing: 604,
        proteinPerServingG: 17.0,
        carbsPerServingG: 132.0,
        fatPerServingG: 0.9,
        referenceUrl: 'https://www.maxtitanium.com.br',
      },
      {
        manufacturer: 'Integralmédica',
        product: 'Sinister Mass',
        flavor: 'Baunilha',
        servingGrams: 160,
        kcalPerServing: 598,
        proteinPerServingG: 15.0,
        carbsPerServingG: 131.0,
        fatPerServingG: 1.6,
        referenceUrl: 'https://www.integralmedica.com.br',
      },
      {
        manufacturer: 'Probiótica',
        product: 'Massa 3200 Anticatabolic',
        flavor: 'Baunilha',
        servingGrams: 129,
        kcalPerServing: 485,
        proteinPerServingG: 29.0,
        carbsPerServingG: 90.0,
        fatPerServingG: 1.0,
        referenceUrl: 'https://www.probiotica.com.br',
      },
      {
        manufacturer: 'Growth Supplements',
        product: 'Hiper Mass',
        flavor: 'Chocolate',
        servingGrams: 170,
        kcalPerServing: 615,
        proteinPerServingG: 37.0,
        carbsPerServingG: 108.0,
        fatPerServingG: 3.7,
        referenceUrl: 'https://www.gsuplementos.com.br',
      },
    ],
  },
];

const GENERIC_SUPPLEMENT_MAP = new Map<string, GenericSupplementFood>(
  GENERIC_SUPPLEMENTS.map((item) => [item.id, item]),
);

export function listGenericSupplements(): readonly GenericSupplementFood[] {
  return GENERIC_SUPPLEMENTS;
}

export function getGenericSupplementById(id: string): GenericSupplementFood | null {
  return GENERIC_SUPPLEMENT_MAP.get(id) ?? null;
}
