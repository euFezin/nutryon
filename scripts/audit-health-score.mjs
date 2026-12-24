import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { build } from 'esbuild';

function parseArgs(argv) {
  let saveBaseline = null;
  let comparePath = null;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--save-baseline' && argv[i + 1]) {
      saveBaseline = argv[i + 1];
      i += 1;
    } else if (argv[i] === '--compare' && argv[i + 1]) {
      comparePath = argv[i + 1];
      i += 1;
    }
  }
  return { saveBaseline, comparePath };
}

async function loadDomainHelpers() {
  const root = process.cwd();
  const res = await build({
    stdin: {
      contents: `
        export { calculateFoodHealthScore } from '@/domain/food/foodHealthScore';
        export {
          tacoFoodToCatalogFood,
          tbcaFoodToCatalogFood,
          aiFoodToCatalogFood,
          tnibFoodToCatalogFood,
        } from '@/domain/tracker/customFoodValidators';
      `,
      resolveDir: root,
      loader: 'ts',
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    alias: {
      '@': resolve(root, 'src'),
    },
  });

  const code = res.outputFiles[0].text;
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;
  return import(dataUrl);
}

function loadUnifiedCatalog(helpers) {
  const root = process.cwd();
  const tacoRaw = JSON.parse(readFileSync(resolve(root, 'src/data/taco/taco-foods.json'), 'utf8'));
  const tbcaRaw = JSON.parse(readFileSync(resolve(root, 'src/data/tbca/tbca-foods.json'), 'utf8'));
  const aiRaw = JSON.parse(readFileSync(resolve(root, 'src/data/ai/ai-foods.json'), 'utf8'));
  const tnibRaw = JSON.parse(readFileSync(resolve(root, 'src/data/tnib/tnib-foods.json'), 'utf8'));

  const foods = [];

  for (const item of tacoRaw) {
    foods.push(helpers.tacoFoodToCatalogFood(item));
  }

  for (const row of tbcaRaw.rows) {
    const [
      tbcaCode,
      name,
      categoryIndex,
      preparation,
      kcal,
      proteinG,
      carbsG,
      fatG,
      fiberG,
      sodiumMg,
      calciumMg,
      ironMg,
      cholesterolMg,
      saturatedFatG,
    ] = row;
    foods.push(
      helpers.tbcaFoodToCatalogFood({
        id: `tbca-${tbcaCode}`,
        tbcaCode,
        name,
        category: tbcaRaw.categories[categoryIndex] ?? 'Outros',
        preparation,
        per100g: {
          kcal,
          proteinG,
          carbsG,
          fatG,
          fiberG,
          sodiumMg,
          calciumMg,
          ironMg,
          cholesterolMg,
          saturatedFatG,
        },
      }),
    );
  }

  for (const item of aiRaw) {
    foods.push(helpers.aiFoodToCatalogFood(item));
  }

  for (const item of tnibRaw) {
    foods.push(helpers.tnibFoodToCatalogFood(item));
  }

  return foods;
}

const BENCHMARK_CASES = [
  { label: 'Biscoito recheado (IA/TACO)', match: /biscoito.*rechead|bolacha.*rechead/i },
  { label: 'Biscoito maisena (TACO)', match: /biscoito.*maizena|biscoito.*maisena/i },
  { label: 'Salgadinho de milho / chips', match: /salgadinho.*milho|batata\s+chips/i },
  { label: 'Refrigerante cola/guaraná', match: /refrigerante.*cola|refrigerante.*guaran/i },
  { label: 'Salsicha', match: /\bsalsicha\b/i },
  { label: 'Mortadela', match: /\bmortadela\b/i },
  { label: 'Doce de banana em barra', match: /banana,\s*doce em barra/i },
  { label: 'Banana in natura', match: /banana,\s*(nanica|prata),\s*crua/i },
  { label: 'Maçã in natura', match: /maçã.*crua/i },
  { label: 'Brócolis / couve / espinafre', match: /^(brócolis|couve|espinafre).*(cru|cozid)/i },
  { label: 'Peito de frango grelhado', match: /frango,\s*peito.*grelhad|peito de frango grelhado/i },
  { label: 'Arroz cozido', match: /^arroz,\s*(integral|tipo 1),\s*cozido/i },
  { label: 'Feijão carioca cozido', match: /^feijão,\s*carioca,\s*cozido/i },
  { label: 'Pão francês', match: /^pão,\s*(trigo,\s*)?francês$/i },
  { label: 'Whey Protein Concentrado (WPC)', match: /whey protein concentrado/i },
  { label: 'Whey Protein Isolado (WPI)', match: /whey protein isolado/i },
];

function summarizeRow(entry) {
  return {
    id: entry.food.id,
    source: entry.food.source,
    name: entry.food.name,
    category: entry.food.category,
    score: entry.res.score,
    tier: entry.res.tier,
    label: entry.res.label,
    tags: entry.res.tags,
  };
}

async function main() {
  const { saveBaseline, comparePath } = parseArgs(process.argv.slice(2));
  const helpers = await loadDomainHelpers();
  const foods = loadUnifiedCatalog(helpers);

  const scored = [];
  const byId = new Map();
  let unavailableCount = 0;

  for (const food of foods) {
    const res = helpers.calculateFoodHealthScore(food);
    const entry = { food, res };
    byId.set(`${food.source}:${food.id}`, entry);
    if (res.score === null) {
      unavailableCount += 1;
    } else {
      scored.push(entry);
    }
  }

  if (saveBaseline) {
    const snapshot = {};
    for (const [key, entry] of byId.entries()) {
      snapshot[key] = {
        score: entry.res.score,
        label: entry.res.label,
        tags: entry.res.tags,
      };
    }
    writeFileSync(resolve(saveBaseline), JSON.stringify(snapshot, null, 2), 'utf8');
  }

  const baseline = comparePath ? JSON.parse(readFileSync(resolve(comparePath), 'utf8')) : null;

  const sortedDesc = [...scored].sort((a, b) => b.res.score - a.res.score || a.food.name.localeCompare(b.food.name, 'pt-BR'));
  const sortedAsc = [...scored].sort((a, b) => a.res.score - b.res.score || a.food.name.localeCompare(b.food.name, 'pt-BR'));

  const comparisons = [];
  for (const bench of BENCHMARK_CASES) {
    const matches = scored
      .filter((e) => bench.match.test(e.food.name))
      .slice(0, 3)
      .map((e) => {
        const key = `${e.food.source}:${e.food.id}`;
        const prev = baseline?.[key];
        return {
          id: e.food.id,
          source: e.food.source,
          name: e.food.name,
          category: e.food.category,
          beforeScore: prev ? prev.score : null,
          afterScore: e.res.score,
          afterLabel: e.res.label,
          tags: e.res.tags,
        };
      });
    comparisons.push({ benchmark: bench.label, matches });
  }

  // Flag any sweets/cookies/chips/soda/cold-cuts scoring >= 50
  const suspiciousRe =
    /\b(biscoito|bolacha|wafer|refrigerante|salgadinho|chips|doritos|cheetos|salsicha|mortadela|lingui[çc]a|salame|nuggets|achocolatad|brigadeiro|pudim|sorvete|chocolat|bombom|balas?|pirulito|docinho|doce em barra|milkshake|nutella)\b/i;
  const suspiciousHigh = sortedDesc
    .filter((e) => e.res.score >= 50 && suspiciousRe.test(e.food.name))
    .slice(0, 20)
    .map(summarizeRow);

  console.log(
    JSON.stringify(
      {
        totalCatalog: foods.length,
        scoredCount: scored.length,
        unavailableCount,
        top15Highest: sortedDesc.slice(0, 15).map(summarizeRow),
        top15Lowest: sortedAsc.slice(0, 15).map(summarizeRow),
        benchmarkComparisons: comparisons,
        suspiciousProcessedOver50Count: sortedDesc.filter((e) => e.res.score >= 50 && suspiciousRe.test(e.food.name)).length,
        suspiciousProcessedOver50Sample: suspiciousHigh,
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
