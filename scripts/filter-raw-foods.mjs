import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const TACO_PATH = resolve(process.cwd(), 'src/data/taco/taco-foods.json');
const TBCA_PATH = resolve(process.cwd(), 'src/data/tbca/tbca-foods.json');
const AI_PATH = resolve(process.cwd(), 'src/data/ai/ai-foods.json');

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

const RAW_WORD_RE = /\bcru[ao]?s?\b/i;

// Preparos tradicionais consumidos crus (nunca remover)
const SAFE_RAW_PREPARATIONS_RE =
  /\b(sashimi|carpaccio|ceviche|tartar|tartare|poke|temaki|uramaki|sushi|presunto\s+cru|parma|bresaola|salmao\s+defumad[oa]|vinagrete|sunomono)\b/i;

// Itens que permanecem crus/in natura mesmo em categorias de cereais/vegetais
const SAFE_GRAINS_AND_FLOURS_RE =
  /\b(aveia|farinha|farelo|amido|polvilho|fuba|tapioca|gergelim|linhaca|chia|granola|muesli|germe|germen|broto|brotos|alfafa)\b/i;

// Raízes e tubérculos que exigem cocção (não consumidos crus)
const RAW_TUBERS_RE =
  /\b(batata(?!\s+palha)|batata-doce|batata,\s*doce|mandioca|aipim|macaxeira|inhame|cara|mandioquinha|batata-baroa|taioba|pinhao|araruta)\b/i;

// Leguminosas, grãos e massas que exigem cocção quando crus
const RAW_COOKING_GRAINS_RE =
  /\b(arroz|feijao|lentilha|grao-de-bico|grao\s+de\s+bico|ervilha|macarrao|lasanha|massa(?!\s+de\s+tomate)|pastel|canjica|soja,\s*grao|fava|tremoco|guandu|milho,\s*(verde|em\s+grao|pipoca|canjica)|trigo,\s*((em\s+)?grao|para\s+quibe)|trigo\s+para\s+quibe|cevada|quinoa|quinua|centeio|painco|sorgo|amaranto)\b/i;

const ALWAYS_RAW_CATEGORIES = new Set([
  'Frutas e derivados',
  'Gorduras e óleos',
  'Nozes e sementes',
  'Sementes e Oleaginosas',
  'Leite e derivados',
  'Bebidas',
  'Bebidas (alcoólicas e não alcoólicas)',
  'Produtos açucarados',
  'Miscelâneas',
  'Industrializados e suplementos',
  'Alimentos industrializados',
  'Outros alimentos industrializados',
  'Fast food',
]);

const MEAT_SEAFOOD_CATEGORIES = new Set([
  'Carnes e derivados',
  'Pescados e frutos do mar',
]);

const VEGETABLE_CATEGORIES = new Set([
  'Verduras, hortaliças e derivados',
  'Vegetais e derivados',
]);

const GRAIN_LEGUME_CATEGORIES = new Set([
  'Cereais e derivados',
  'Leguminosas e derivados',
]);

function isRawFoodRecord(name, preparation) {
  return RAW_WORD_RE.test(normalizeText(name)) || RAW_WORD_RE.test(normalizeText(preparation));
}

function shouldRemoveRawFood({ name, category, preparation }) {
  if (!isRawFoodRecord(name, preparation)) {
    return { remove: false, reason: null };
  }

  const normName = normalizeText(name);

  if (SAFE_RAW_PREPARATIONS_RE.test(normName)) {
    return { remove: false, reason: 'safe_raw_dish' };
  }

  if (ALWAYS_RAW_CATEGORIES.has(category)) {
    return { remove: false, reason: 'always_raw_category' };
  }

  if (MEAT_SEAFOOD_CATEGORIES.has(category)) {
    return { remove: true, reason: 'raw_meat_or_seafood' };
  }

  if (GRAIN_LEGUME_CATEGORIES.has(category)) {
    if (SAFE_GRAINS_AND_FLOURS_RE.test(normName)) {
      return { remove: false, reason: 'safe_grain_or_flour' };
    }
    if (RAW_COOKING_GRAINS_RE.test(normName)) {
      return { remove: true, reason: 'raw_grain_or_legume' };
    }
    // Na dúvida dentro de Leguminosas, grãos crus sem ser broto exigem cocção
    if (category === 'Leguminosas e derivados') {
      return { remove: true, reason: 'raw_legume' };
    }
    return { remove: false, reason: 'other_cereal_kept' };
  }

  if (VEGETABLE_CATEGORIES.has(category)) {
    if (SAFE_GRAINS_AND_FLOURS_RE.test(normName)) {
      return { remove: false, reason: 'safe_grain_or_flour' };
    }
    if (RAW_TUBERS_RE.test(normName)) {
      return { remove: true, reason: 'raw_tuber_or_root' };
    }
    if (RAW_COOKING_GRAINS_RE.test(normName)) {
      return { remove: true, reason: 'raw_legume_or_corn_in_veg' };
    }
    return { remove: false, reason: 'salad_or_edible_raw_veg' };
  }

  // Categorias restantes (Ovos e derivados, Alimentos preparados):
  // mantém ovos crus e preparos japoneses/vinagretes crus, remove apenas se houver carne/peixe cru explícito fora de exceções
  return { remove: false, reason: 'other_category_kept' };
}

function summarizeBase(label, records) {
  const byCategoryBefore = {};
  const byCategoryRemoved = {};
  const byCategoryAfter = {};
  const removedSamples = [];
  const keptRawSamples = [];
  const keptRecords = [];

  for (const rec of records) {
    byCategoryBefore[rec.category] = (byCategoryBefore[rec.category] || 0) + 1;
    const verdict = shouldRemoveRawFood(rec);
    if (verdict.remove) {
      byCategoryRemoved[rec.category] = (byCategoryRemoved[rec.category] || 0) + 1;
      if (removedSamples.length < 25) {
        removedSamples.push({ id: rec.id, name: rec.name, category: rec.category, reason: verdict.reason });
      }
    } else {
      byCategoryAfter[rec.category] = (byCategoryAfter[rec.category] || 0) + 1;
      keptRecords.push(rec);
      if (isRawFoodRecord(rec.name, rec.preparation) && keptRawSamples.length < 25) {
        keptRawSamples.push({ id: rec.id, name: rec.name, category: rec.category, reason: verdict.reason });
      }
    }
  }

  const categoryBreakdown = Object.keys(byCategoryBefore)
    .sort()
    .map((cat) => ({
      category: cat,
      before: byCategoryBefore[cat] || 0,
      removed: byCategoryRemoved[cat] || 0,
      after: byCategoryAfter[cat] || 0,
    }))
    .filter((row) => row.removed > 0 || row.before > 0);

  return {
    label,
    totalBefore: records.length,
    totalRemoved: records.length - keptRecords.length,
    totalAfter: keptRecords.length,
    categoryBreakdown,
    removedSamples,
    keptRawSamples,
    keptRecords,
  };
}

function main() {
  const apply = process.argv.includes('--apply');
  const taco = JSON.parse(readFileSync(TACO_PATH, 'utf8'));
  const tbca = JSON.parse(readFileSync(TBCA_PATH, 'utf8'));
  const ai = JSON.parse(readFileSync(AI_PATH, 'utf8'));

  const tacoSummary = summarizeBase('TACO', taco);

  const tbcaMapped = tbca.rows.map((row, idx) => ({
    idx,
    rawRow: row,
    id: `tbca-${row[0]}`,
    name: row[1],
    category: tbca.categories[row[2]] ?? 'Outros',
    preparation: row[3],
  }));
  const tbcaSummary = summarizeBase('TBCA', tbcaMapped);

  const aiSummary = summarizeBase('AI', ai);

  if (apply) {
    writeFileSync(TACO_PATH, JSON.stringify(tacoSummary.keptRecords, null, 2) + '\n', 'utf8');
    const keptTbcaRows = tbcaSummary.keptRecords.map((rec) => rec.rawRow);
    writeFileSync(
      TBCA_PATH,
      JSON.stringify({ categories: tbca.categories, rows: keptTbcaRows }, null, 2) + '\n',
      'utf8',
    );
  }

  console.log(
    JSON.stringify(
      {
        mode: apply ? 'APPLY' : 'DRY_RUN',
        taco: {
          totalBefore: tacoSummary.totalBefore,
          totalRemoved: tacoSummary.totalRemoved,
          totalAfter: tacoSummary.totalAfter,
          categoryBreakdown: tacoSummary.categoryBreakdown.filter((r) => r.removed > 0),
          removedSamples: tacoSummary.removedSamples,
          keptRawSamples: tacoSummary.keptRawSamples,
        },
        tbca: {
          totalBefore: tbcaSummary.totalBefore,
          totalRemoved: tbcaSummary.totalRemoved,
          totalAfter: tbcaSummary.totalAfter,
          categoryBreakdown: tbcaSummary.categoryBreakdown.filter((r) => r.removed > 0),
          removedSamples: tbcaSummary.removedSamples,
          keptRawSamples: tbcaSummary.keptRawSamples,
        },
        ai: {
          totalBefore: aiSummary.totalBefore,
          totalRemoved: aiSummary.totalRemoved,
          totalAfter: aiSummary.totalAfter,
          keptRawSamples: aiSummary.keptRawSamples,
        },
      },
      null,
      2,
    ),
  );
}

main();
