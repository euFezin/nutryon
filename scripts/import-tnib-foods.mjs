import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const DEFAULT_SOURCE_PATH =
  'C:/Users/nando/.gemini/antigravity/brain/ea7b4231-3e43-4102-9e54-4aec92a25d2c/.user_uploaded/media_1798147010007_de4c3725.json';
const TARGET_PATH = path.join(ROOT, 'src', 'data', 'tnib', 'tnib-foods.json');

const EXCLUDED_ZERO_IDS = new Set([
  'mcd-mequi-box-classico-para-3',
  'mcd-mequi-box-classico-para-4',
]);

// Duplicatas exatas (-2) ou variações apenas de gramatura/loja (mantendo sempre 1 referência canônica)
const EXCLUDED_DUPLICATE_IDS = new Set([
  // Bauducco Wafer Morango (manter 140g)
  'bauducco-wafer-morango-78g',
  // Refrigerantes e sucos repetidos por loja/tamanho (manter versão canônica 500ml/400ml)
  'fanta-guarana',
  'fanta-laranja',
  'fanta-uva',
  'guarana-jesus',
  'giraffas-coca-cola-400ml',
  'giraffas-coca-cola-zero-400ml',
  'giraffas-fanta-laranja-400ml',
  'giraffas-fanta-guarana-400ml',
  'giraffas-sprite-400ml',
  'mcd-coca-cola-300ml',
  'mcd-coca-cola-400ml',
  'mcd-coca-cola-zero-acucar-300ml',
  'mcd-fanta-guarana-300ml',
  'mcd-fanta-guarana-400ml',
  'mcd-fanta-laranja-300ml',
  'mcd-fanta-laranja-400ml',
  'mcd-del-valle-laranja-300ml',
  'mcd-del-valle-laranja-400ml',
  'mcd-del-valle-uva-300ml',
  'mcd-del-valle-uva-400ml',
  'mcd-del-valle-limonada-pink-300ml',
  'mcd-del-valle-limonada-pink-400ml',
  'mcd-m-fruit-sabor-laranja-300ml',
  'mcd-m-fruit-sabor-laranja-400ml',
  'mcd-m-fruit-sabor-uva-300ml',
  'mcd-m-fruit-sabor-uva-400ml',
  'mcd-sprite-sem-acucar-300ml',
  'mcd-sprite-sem-acucar-400ml',
  // McCafé / Café da Manhã tamanhos menores (manter -300ml)
  'mcd-cafe-premium-100ml',
  'mcd-cafe-premium-200ml',
  'mcd-capuccino-200ml',
  'mcd-cafe-com-leite-200ml',
  'mcd-chocolate-quente-200ml',
  // Giraffas acompanhamentos tamanhos menores (manter maiores: Batata Frita 270g, Polenta 180g)
  'giraffas-batata-frita-60g',
  'giraffas-batata-frita-120g',
  'giraffas-batata-frita-180g',
  'giraffas-polenta-60g',
  'giraffas-polenta-120g',
  // Sadia tamanhos menores (manter versões maiores)
  'sadia-linguica-tipo-calabresa-400g',
  'sadia-linguica-tipo-calabresa-1kg',
  'sadia-linguica-tipo-calabresa-2.5kg',
  'sadia-linguica-toscana-700g',
  'sadia-linguica-de-frango-700g',
  'sadia-linguica-para-churrasco-700g',
  'sadia-linguica-fininha-215g',
  'sadia-mortadela-frango-400g',
  'sadia-mortadela-suina-1kg',
  'sadia-pop-nuggets-275g',
  'sadia-batata-palito-pre-frita-400g',
  'sadia-batata-palito-pre-frita-1.05kg',
  'sadia-coxinha-da-asa-empanada-tradicional-700g',
  'sadia-banha-refinada-suina-500g',
  // Seara tamanhos menores (manter 600g / 1kg)
  'seara-lasanha-a-bolonhesa-congelada-350g',
  'seara-margarina-doriana-com-sal-250g-cremosa-e-saborosa',
  'seara-margarina-doriana-com-sal-500g',
  // Duplicatas exatas com sufixo -2
  'sadia-empanadissimo-coxinha-da-asa-picante-2',
  'sadia-mac-n-cheese-sabor-cheddar-300g-2',
  'sadia-nuggets-crocante-300g-2',
  'sadia-on-empanadissimo-apimentado-2',
  'sadia-pizza-4-queijos-460g-2',
  'sadia-salamitos-36g-2',
  'sadia-salsicha-hot-dog-500g-2',
  'seara-mortadela-de-frango-400g-2',
  'seara-salame-com-alho-negro-da-gourmet-defumado-2',
  'seara-fettuccine-a-bolonhesa-350g-2',
]);

const BRAND_RULES = [
  [/^seara-/, 'Seara'],
  [/^sadia-/, 'Sadia'],
  [/^pizzahut-/, 'Pizza Hut'],
  [/^habibs-/, "Habib's"],
  [/^mcd-/, "McDonald's"],
  [/^giraffas-/, 'Giraffas'],
  [/^yoki-/, 'Yoki'],
  [/^bauducco-/, 'Bauducco'],
  [/^darkness-/, 'Darkness'],
  [/^dark-/, 'Dark Lab'],
  [/^integralmedica-/, 'Integralmédica'],
  [/^bold-/, 'Bold'],
  [/^dux-/, 'Dux Nutrition'],
  [/^kelloggs-/, "Kellogg's"],
  [/^piracanjuba-/, 'Piracanjuba'],
  [/^(?:nectar-)?del-valle-/, 'Del Valle'],
  [/^ades-/, 'AdeS'],
  [/^gatorade-/, 'Gatorade'],
  [/^(?:edicao-limitada-)?powerade-/, 'Powerade'],
  [/^crystal-/, 'Crystal'],
  [/^matte-/, 'Matte Leão'],
  [/^growth-/, 'Growth Supplements'],
  [/^yopro-/, 'YoPRO'],
  [/^fanta-/, 'Fanta'],
  [/^(?:nova-)?coca-cola-/, 'Coca-Cola'],
  [/^sprite-/, 'Sprite'],
  [/^kuat$/, 'Kuat'],
  [/^kuat-/, 'Kuat'],
  [/^guarana-jesus/, 'Guaraná Jesus'],
  [/^tuchaua-/, 'Tuchaua'],
  [/^guarapan$/, 'Guarapan'],
  [/^charrua$/, 'Charrua'],
];

const DRINK_RAW_CATEGORIES = new Set([
  'bebidas',
  'bebidas-frias',
  'refrigerantes',
  'refrigerantes de guaraná',
  'refrigerante de chá com gás',
  'isotonicos',
  'bebida esportiva',
  'bebidas de soja e sementes',
  'bebidas de soja com suco',
  'suco',
  'suco infantil',
  'nectar',
  'aguas saborizadas',
  'ice tea',
  'maté',
  'cafe',
  'outros sabores',
]);

const DESSERT_RAW_CATEGORIES = new Set(['sobremesas', 'sorvetes']);
const SANDWICH_OR_PIZZA_RAW_CATEGORIES = new Set([
  'pizzas',
  'sanduiches',
  'sanduiches-de-carne-bovina',
  'sanduiches-de-frango',
  'familia-tasty',
]);
const SNACK_RAW_CATEGORIES = new Set(['salgados', 'salgadinhos e snacks', 'pipocas']);

const FLAVOR_SLUG_LABELS = [
  ['chocolate-branco-com-morango', 'Chocolate Branco com Morango'],
  ['chocolate-com-morango', 'Chocolate com Morango'],
  ['chocolate-com-amendoim', 'Chocolate com Amendoim'],
  ['churros-doce-leite', 'Churros e Doce de Leite'],
  ['leite-creme-avela', 'Leite e Creme de Avelã'],
  ['brownie-chocolate', 'Brownie de Chocolate'],
  ['cookies-and-cream', 'Cookies & Cream'],
  ['cookies-e-cream', 'Cookies & Cream'],
  ['cookies-e-creme', 'Cookies e Creme'],
  ['caramelo-salgado', 'Caramelo Salgado'],
  ['chocolate-branco', 'Chocolate Branco'],
  ['creme-de-avela', 'Creme de Avelã'],
  ['frutas-vermelhas', 'Frutas Vermelhas'],
  ['gelato-di-latte', 'Gelato di Latte'],
  ['butter-cookies', 'Butter Cookies'],
  ['dark-chocolate', 'Dark Chocolate'],
  ['torta-de-limao', 'Torta de Limão'],
  ['cookies-cream', 'Cookies & Cream'],
  ['doce-de-leite', 'Doce de Leite'],
  ['peanut-butter', 'Peanut Butter'],
  ['trufa-avela', 'Trufa de Avelã'],
  ['doce-coco', 'Doce de Coco'],
  ['duo-crunch', 'Duo Crunch'],
  ['pao-de-mel', 'Pão de Mel'],
  ['cappuccino', 'Cappuccino'],
  ['banoffee', 'Banoffee'],
  ['baunilha', 'Baunilha'],
  ['bannofe', 'Banoffee'],
  ['chocolate', 'Chocolate'],
  ['tropical', 'Tropical'],
  ['morango', 'Morango'],
  ['brownie', 'Brownie'],
  ['cookies', 'Cookies'],
  ['natural', 'Natural'],
  ['banana', 'Banana'],
  ['neutro', 'Neutro'],
  ['pacoca', 'Paçoca'],
  ['cacau', 'Cacau'],
  ['leite', 'Leite'],
  ['coco', 'Coco'],
];

const NO_WEIGHT_SUFFIX_STRIP = /-(?:45|250|360|450|540|900|1000|3000)(?:g|ml)|-(?:160|250)g$/;

function appendMissingFlavorFromId(id, name, rawCategory) {
  const idLower = String(id ?? '').toLowerCase();
  const asciiName = normalizeAscii(name);

  if (
    rawCategory === 'suplemento alimentar' ||
    rawCategory === 'alimento proteico' ||
    rawCategory === 'alimento proteico pronto para consumo'
  ) {
    // Remove prefixo conhecido e peso final para isolar o trecho do produto + sabor
    const withoutWeight = idLower.replace(/(?:-\d+(?:g|ml|kg))+$/i, '');
    for (const [slug, label] of FLAVOR_SLUG_LABELS) {
      const slugPattern = new RegExp(`(?:^|-)${slug}(?:-|$)`);
      if (!slugPattern.test(withoutWeight)) continue;
      // Verifica se todos os tokens principais do sabor já aparecem no nome
      const flavorTokens = normalizeAscii(label)
        .split(/\s+/)
        .filter((t) => t.length > 2 && t !== 'com');
      const alreadyHasFlavor = flavorTokens.every((t) => asciiName.includes(t));
      if (!alreadyHasFlavor) {
        return `${name} — Sabor ${label}`;
      }
      break;
    }
  }

  if (idLower.startsWith('nectar-') && !/\bnectar\b/i.test(asciiName)) {
    return `${name} (Néctar)`;
  }

  return name;
}

function stripPackageWeightFromName(name) {
  // Preserva teores proteicos ("15g", "21g") no meio da descrição comercial
  const protectedTokens = [];
  let text = String(name ?? '').replace(
    /\b(UHT\s+15\s*g|L[ií]quido\s+15\s*g|BOLD\s+21\s*g)\b/gi,
    (match) => {
      const placeholder = `__PROT_TOKEN_${protectedTokens.length}__`;
      protectedTokens.push(match);
      return placeholder;
    },
  );

  text = text
    // Remove peso/volume entre parênteses ex.: "(70 g)", "(1 kg)", "(5kg)"
    .replace(/\(\s*\d+(?:[.,]\d+)?\s*(?:g|gr|kg|ml|l)\s*\)/gi, ' ')
    // Remove pesos de embalagem ex.: "900 g", "1,05kg", "250ml", "1L", "1 kg"
    .replace(/\b\d+(?:[.,]\d+)?\s*(?:g|gr|kg|ml|l)\b/gi, ' ')
    .replace(/\s*[-–]\s*(?=—|$)/g, ' ')
    .replace(/\(\s*\)/g, ' ')
    .replace(/\s+,/g, ',')
    .replace(/\s+/g, ' ')
    .replace(/[\s,\u2013-]+$/, '')
    .trim();

  for (let i = 0; i < protectedTokens.length; i += 1) {
    text = text.replace(`__PROT_TOKEN_${i}__`, protectedTokens[i]);
  }

  return text;
}

function cleanItemName(rawName, id, rawCategory) {
  let name = String(rawName ?? '')
    .replace(/&#038;|&amp;/gi, '&')
    .replace(/\(\s*\)/g, ' ')
    .replace(/^\*+\s*/, '')
    .replace(/\s*\*+$/, '')
    .replace(/\bDoce D5E Leite\b/gi, 'Doce de Leite')
    .replace(/\s+-\s+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
  name = stripPackageWeightFromName(name);
  return appendMissingFlavorFromId(id, name, rawCategory);
}

function inferBrand(id) {
  for (const [pattern, brand] of BRAND_RULES) {
    if (pattern.test(id)) return brand;
  }
  return null;
}

function normalizeAscii(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function normalizeCategory(rawCategory, id, cleanedName) {
  const cat = String(rawCategory ?? '').trim();
  const lowerCat = cat.toLowerCase();
  const asciiName = normalizeAscii(cleanedName);

  // Casos específicos mistos em categorias genéricas de restaurante
  if (lowerCat === 'saladas' && /\bx-salada\b/i.test(asciiName)) {
    return 'Lanches e pizzas';
  }
  if (lowerCat === 'bebidas' && /\bsorvete\b/i.test(asciiName)) {
    return 'Sobremesas e sorvetes';
  }
  if (lowerCat === 'mccafe') {
    if (/\b(cookie|cookies|croissant|folhado|pao de queijo|panini)\b/i.test(asciiName)) {
      return /\b(cookie|cookies|croissant)\b/i.test(asciiName)
        ? 'Produtos açucarados'
        : 'Lanches e pizzas';
    }
    return 'Bebidas';
  }
  if (lowerCat === 'cafe-da-manha') {
    if (/\b(cafe|capuccino|cappuccino|chocolate quente)\b/i.test(asciiName)) {
      return 'Bebidas';
    }
    return 'Lanches e pizzas';
  }
  if (lowerCat === 'mequi-1000') {
    if (/\bcaldo&freddo\b/i.test(asciiName)) return 'Sobremesas e sorvetes';
    if (/\bside salad\b/i.test(asciiName)) return 'Verduras, hortaliças e derivados';
    if (/\bmcfloat\b/i.test(asciiName)) return 'Bebidas';
    return 'Lanches e pizzas';
  }
  if (lowerCat === 'lancamentos') {
    if (/\bmaionese\b/i.test(asciiName)) return 'Molhos e acompanhamentos';
    return 'Bebidas';
  }
  if (lowerCat === 'sobremesas' && /\btabule\b/i.test(asciiName)) {
    return 'Alimentos preparados';
  }

  if (DRINK_RAW_CATEGORIES.has(lowerCat)) return 'Bebidas';
  if (DESSERT_RAW_CATEGORIES.has(lowerCat)) return 'Sobremesas e sorvetes';
  if (SANDWICH_OR_PIZZA_RAW_CATEGORIES.has(lowerCat)) return 'Lanches e pizzas';
  if (SNACK_RAW_CATEGORIES.has(lowerCat)) return 'Snacks e salgados';

  switch (lowerCat) {
    case 'suplemento alimentar':
      return 'Suplementos alimentares';
    case 'alimento industrializado':
      return 'Alimentos industrializados';
    case 'alimento proteico':
    case 'alimento proteico pronto para consumo':
      return 'Alimentos proteicos';
    case 'pratos':
    case 'pratos arabes':
    case 'massas':
      return 'Alimentos preparados';
    case 'acompanhamentos':
    case 'molhos':
    case 'entradas':
      return 'Molhos e acompanhamentos';
    case 'saladas':
      return 'Verduras, hortaliças e derivados';
    case 'amendoim':
      return 'Nozes e sementes';
    case 'grãos e cereais':
      return 'Leguminosas e derivados';
    default:
      return cat;
  }
}

function resolveUnit(category, id, cleanedName) {
  const lowerName = cleanedName.toLowerCase();
  if (/\b\d+\s*ml\b/i.test(id) || /\b\d+\s*ml\b/i.test(lowerName)) {
    return 'ml';
  }
  if (/\b(iogurte liquido|iogurte líquido|bebida lactea|bebida láctea)\b/i.test(lowerName)) {
    return 'ml';
  }
  if (category === 'Bebidas') {
    return 'ml';
  }
  return 'g';
}

function run() {
  const srcPath = process.argv[2] || DEFAULT_SOURCE_PATH;
  const raw = JSON.parse(fs.readFileSync(srcPath, 'utf8'));
  const items = Array.isArray(raw) ? raw : (raw.foods || raw.items || []);

  const output = [];
  const excluded = [];
  const sanitizedNutrients = [];
  const cleanedNameLog = [];
  const categoryCounts = {};
  const unitCounts = { g: 0, ml: 0 };

  for (const row of items) {
    if (EXCLUDED_ZERO_IDS.has(row.id) || EXCLUDED_DUPLICATE_IDS.has(row.id)) {
      excluded.push(row.id);
      continue;
    }

    const cleanedName = cleanItemName(row.name, row.id, row.category);
    if (cleanedName !== row.name) {
      cleanedNameLog.push({ id: row.id, before: row.name, after: cleanedName });
    }

    const p = { ...(row.per100g || {}) };
    if (
      typeof p.saturatedFatG === 'number' &&
      typeof p.fatG === 'number' &&
      p.saturatedFatG > p.fatG + 0.5
    ) {
      sanitizedNutrients.push({ id: row.id, field: 'saturatedFatG', was: p.saturatedFatG, fatG: p.fatG });
      p.saturatedFatG = null;
    }
    if (typeof p.fiberG === 'number' && p.fiberG > 100) {
      sanitizedNutrients.push({ id: row.id, field: 'fiberG', was: p.fiberG });
      p.fiberG = null;
    }

    const category = normalizeCategory(row.category, row.id, cleanedName);
    const unit = resolveUnit(category, row.id, cleanedName);
    const brand = inferBrand(row.id);

    categoryCounts[category] = (categoryCounts[category] || 0) + 1;
    unitCounts[unit] += 1;

    output.push({
      id: row.id,
      source: 'tnib',
      tnibSource: row.source === 'estimado' ? 'estimado' : 'label',
      name: cleanedName,
      category,
      unit,
      preparation: row.preparation ?? null,
      brandOrNotes: brand,
      servingLabel: null,
      servingGrams: null,
      per100g: {
        kcal: p.kcal ?? null,
        proteinG: p.proteinG ?? null,
        carbsG: p.carbsG ?? null,
        fatG: p.fatG ?? null,
        fiberG: p.fiberG ?? null,
        sodiumMg: p.sodiumMg ?? null,
        sugarG: p.sugarG ?? null,
        calciumMg: p.calciumMg ?? null,
        ironMg: p.ironMg ?? null,
        cholesterolMg: p.cholesterolMg ?? null,
        saturatedFatG: p.saturatedFatG ?? null,
      },
    });
  }

  fs.mkdirSync(path.dirname(TARGET_PATH), { recursive: true });
  fs.writeFileSync(TARGET_PATH, `${JSON.stringify(output, null, 2)}\n`, 'utf8');

  console.log(JSON.stringify({
    inputCount: items.length,
    outputCount: output.length,
    excluded,
    sanitizedNutrientsCount: sanitizedNutrients.length,
    sanitizedNutrients,
    cleanedNamesCount: cleanedNameLog.length,
    unitCounts,
    categoryCounts,
  }, null, 2));
}

run();
