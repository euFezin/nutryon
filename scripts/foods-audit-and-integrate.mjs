import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const DEFAULT_INPUT =
  'C:/Users/nando/.gemini/antigravity/brain/ea7b4231-3e43-4102-9e54-4aec92a25d2c/.user_uploaded/media_1798056569337_242ab027.json';
const OUTPUT_PATH = resolve(process.cwd(), 'src/data/ai/ai-foods.json');

const CATEGORY_MAP = new Map([
  ['Bebidas', 'Bebidas'],
  ['Pescados e frutos do mar', 'Pescados e frutos do mar'],
  ['Miscelâneas', 'Miscelâneas'],
  ['Leguminosas e derivados', 'Leguminosas e derivados'],
  ['Leite e derivados', 'Leite e derivados'],
  ['Laticínios', 'Leite e derivados'],
  ['Cereais e derivados', 'Cereais e derivados'],
  ['Cereais e Massas', 'Alimentos preparados'],
  ['Produtos açucarados', 'Produtos açucarados'],
  ['Doces e Sobremesas', 'Produtos açucarados'],
  ['Padaria e Confeitaria', 'Produtos açucarados'],
  ['Alimentos preparados', 'Alimentos preparados'],
  ['Pratos Prontos', 'Alimentos preparados'],
  ['Acompanhamentos', 'Alimentos preparados'],
  ['Salgados e Lanches', 'Alimentos preparados'],
  ['Ovos e derivados', 'Ovos e derivados'],
  ['Carnes e Ovos', 'Carnes e derivados'],
  ['Frutas', 'Frutas e derivados'],
  ['Industrializados e suplementos', 'Industrializados e suplementos'],
]);

const ALCOHOL_IDS = new Set([
  'ai-vinho-tinto-seco',
  'ai-vinho-branco-seco',
  'ai-espumante-champagne',
  'ai-batida-frutas-leite-condensado',
]);

// Os 5 suplementos antes isolados passam a integrar a base ai_estimated com seus IDs originais
// preservando retrocompatibilidade com registros históricos e favoritos.
const MIGRATED_SUPPLEMENTS = [
  {
    id: 'supp-wpc',
    source: 'ai_estimated',
    name: 'Whey Protein Concentrado (WPC)',
    category: 'Industrializados e suplementos',
    unit: 'g',
    preparation: null,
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
      calciumMg: null,
      ironMg: null,
      cholesterolMg: null,
      saturatedFatG: null,
    },
  },
  {
    id: 'supp-wpi',
    source: 'ai_estimated',
    name: 'Whey Protein Isolado (WPI)',
    category: 'Industrializados e suplementos',
    unit: 'g',
    preparation: null,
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
      calciumMg: null,
      ironMg: null,
      cholesterolMg: null,
      saturatedFatG: null,
    },
  },
  {
    id: 'supp-wph',
    source: 'ai_estimated',
    name: 'Whey Protein Hidrolisado (WPH)',
    category: 'Industrializados e suplementos',
    unit: 'g',
    preparation: null,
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
      calciumMg: null,
      ironMg: null,
      cholesterolMg: null,
      saturatedFatG: null,
    },
  },
  {
    id: 'supp-albumina',
    source: 'ai_estimated',
    name: 'Albumina (clara de ovo em pó)',
    category: 'Industrializados e suplementos',
    unit: 'g',
    preparation: null,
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
      calciumMg: null,
      ironMg: null,
      cholesterolMg: null,
      saturatedFatG: null,
    },
  },
  {
    id: 'supp-hipercalorico',
    source: 'ai_estimated',
    name: 'Hipercalórico (em pó, sem leite)',
    category: 'Industrializados e suplementos',
    unit: 'g',
    preparation: null,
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
      calciumMg: null,
      ironMg: null,
      cholesterolMg: null,
      saturatedFatG: null,
    },
  },
];

function round2(n) {
  return Math.round(n * 100) / 100;
}

function toNutrient(value) {
  if (value === null || value === undefined) return null;
  if (value === 'Tr') return 'Tr';
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    return round2(value);
  }
  return null;
}

function inferUnit(item) {
  if (item.unit === 'ml' || item.unit === 'g') return item.unit;
  if (item.category === 'Bebidas') return 'ml';
  return 'g';
}

function resolveCategory(item) {
  if (item.id === 'ai-bacalhoada' || item.id === 'ai-bacalhau-gomes-de-sa') {
    return 'Pescados e frutos do mar';
  }
  return CATEGORY_MAP.get(item.category) ?? item.category;
}

function normalizeAiItem(raw) {
  const isNested = raw.per100g && typeof raw.per100g === 'object';
  const nutrients = isNested
    ? {
        kcal: toNutrient(raw.per100g.kcal),
        proteinG: toNutrient(raw.per100g.proteinG),
        carbsG: toNutrient(raw.per100g.carbsG),
        fatG: toNutrient(raw.per100g.fatG),
        fiberG: toNutrient(raw.per100g.fiberG),
        sodiumMg: toNutrient(raw.per100g.sodiumMg),
        ...(raw.per100g.sugarG !== undefined ? { sugarG: toNutrient(raw.per100g.sugarG) } : {}),
        calciumMg: toNutrient(raw.per100g.calciumMg),
        ironMg: toNutrient(raw.per100g.ironMg),
        cholesterolMg: toNutrient(raw.per100g.cholesterolMg),
        saturatedFatG: toNutrient(raw.per100g.saturatedFatG),
      }
    : {
        kcal: toNutrient(raw.kcal),
        proteinG: toNutrient(raw.protein),
        carbsG: toNutrient(raw.carbs),
        fatG: toNutrient(raw.fat),
        fiberG: toNutrient(raw.fiber),
        sodiumMg: toNutrient(raw.sodium),
        ...(raw.sugar !== undefined ? { sugarG: toNutrient(raw.sugar) } : {}),
        calciumMg: toNutrient(raw.calcium),
        ironMg: toNutrient(raw.iron),
        cholesterolMg: toNutrient(raw.cholesterol),
        saturatedFatG: toNutrient(raw.saturatedFat),
      };

  return {
    id: String(raw.id).trim(),
    source: 'ai_estimated',
    name: String(raw.name).trim(),
    category: resolveCategory(raw),
    unit: inferUnit(raw),
    preparation: typeof raw.preparation === 'string' && raw.preparation.trim() ? raw.preparation.trim() : null,
    servingLabel: typeof raw.servingLabel === 'string' ? raw.servingLabel : null,
    servingGrams: typeof raw.servingGrams === 'number' ? raw.servingGrams : null,
    ...(Array.isArray(raw.aliases) && raw.aliases.length > 0 ? { aliases: raw.aliases } : {}),
    per100g: nutrients,
  };
}

function main() {
  const inputPath = process.argv[2] || DEFAULT_INPUT;
  const rawList = JSON.parse(readFileSync(inputPath, 'utf8'));

  const byId = new Map();
  const mergedDuplicates = [];
  const rejected = [];

  for (const raw of rawList) {
    if (!raw || typeof raw.id !== 'string' || typeof raw.name !== 'string') {
      rejected.push({ reason: 'schema_invalido', raw });
      continue;
    }

    const normalized = normalizeAiItem(raw);
    const { kcal, proteinG, carbsG, fatG } = normalized.per100g;
    if (
      typeof kcal !== 'number' ||
      typeof proteinG !== 'number' ||
      typeof carbsG !== 'number' ||
      typeof fatG !== 'number'
    ) {
      rejected.push({ id: normalized.id, reason: 'macros_ausentes' });
      continue;
    }

    const existing = byId.get(normalized.id);
    if (existing) {
      // Preserva a entrada principal e enriquece sugarG/unit caso a segunda variação possua o dado.
      if (existing.per100g.sugarG === undefined && normalized.per100g.sugarG !== undefined) {
        existing.per100g.sugarG = normalized.per100g.sugarG;
      }
      mergedDuplicates.push(normalized.id);
      continue;
    }

    byId.set(normalized.id, normalized);
  }

  for (const supp of MIGRATED_SUPPLEMENTS) {
    byId.set(supp.id, supp);
  }

  const finalItems = Array.from(byId.values());

  // Validação de Atwater (prot*4 + carb*4 + fat*9 vs kcal, tolerância ~15% e >20 kcal)
  const atwaterOutliers = [];
  const alcoholVerified = [];
  for (const item of finalItems) {
    const { kcal, proteinG, carbsG, fatG } = item.per100g;
    const est = proteinG * 4 + carbsG * 4 + fatG * 9;
    const diff = Math.abs(kcal - est);
    const ratio = kcal > 0 ? diff / kcal : 0;
    if (diff > 20 && ratio > 0.15) {
      const entry = {
        id: item.id,
        name: item.name,
        kcal,
        atwaterKcal: round2(est),
        diffPct: Math.round(ratio * 100),
      };
      if (ALCOHOL_IDS.has(item.id)) {
        alcoholVerified.push(entry);
      } else {
        atwaterOutliers.push(entry);
      }
    }
  }

  const categoriesCount = {};
  for (const item of finalItems) {
    categoriesCount[item.category] = (categoriesCount[item.category] || 0) + 1;
  }

  mkdirSync(dirname(OUTPUT_PATH), { recursive: true });
  writeFileSync(OUTPUT_PATH, JSON.stringify(finalItems, null, 2) + '\n', 'utf8');

  console.log(
    JSON.stringify(
      {
        inputCount: rawList.length,
        migratedSupplementsCount: MIGRATED_SUPPLEMENTS.length,
        mergedDuplicateIds: mergedDuplicates,
        rejectedCount: rejected.length,
        rejected,
        finalCatalogCount: finalItems.length,
        alcoholAtwaterExceptions: alcoholVerified,
        unexpectedAtwaterOutliers: atwaterOutliers,
        categoriesCount,
        outputPath: OUTPUT_PATH,
      },
      null,
      2,
    ),
  );
}

main();
