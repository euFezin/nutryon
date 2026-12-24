import { resolveFoodUnit } from '@/domain/tracker/foodUnit';
import type { FoodSource, FoodUnit } from '@/domain/types';

export interface HouseholdMeasureOption {
  id: string;
  label: string;
  amount: number;
  unit: FoodUnit;
}

export interface HouseholdMeasureInput {
  id?: string;
  name: string;
  category?: string | null;
  source?: FoodSource;
  unit?: FoodUnit | null;
  preparation?: string | null;
}

function isSupplementFood(food: HouseholdMeasureInput): boolean {
  return food.source === 'supplement' || Boolean(food.id && food.id.startsWith('supp-'));
}

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const RAW_REGEX = /\bcru[ao]?s?\b/;

/**
 * Identifica se o alimento está em estado cru (útil para avisar que o peso após preparo varia).
 */
export function isRawFoodItem(food: HouseholdMeasureInput): boolean {
  if (food.preparation && RAW_REGEX.test(normalize(food.preparation))) {
    return true;
  }
  return RAW_REGEX.test(normalize(food.name));
}

function buildOptions(
  unit: FoodUnit,
  entries: ReadonlyArray<[string, string, number]>,
): HouseholdMeasureOption[] {
  return entries.map(([id, label, amount]) => ({ id, label, amount, unit }));
}

const COFFEE_TEA_REGEX = /\b(cafe|cha|mate|infusao|expresso|espresso|cappuccino)\b/;
const OIL_FAT_REGEX = /\b(azeite|oleo)\b/;
const DENSE_SPREAD_REGEX =
  /\b(requeijao|pasta de amendoim|manteiga de amendoim|maionese|doce de leite|manteiga|margarina|creme de ricota|cream cheese|mel|geleia|tahine|nutella|creme de avela|pat[eê]|catupiry|leite condensado|creme de leite|nata)\b/;
const LIGHT_POWDER_REGEX =
  /\b(aveia|farinha|linhaca|chia|farelo|granola|gergelim|cacau em po|cacau, po|leite.*po|cafe.*po|cha.*folha|amendoim.*po|psyllium|levedura|amido|fuba|polvilho|tapioca)\b/;
const SUGAR_COCOA_REGEX =
  /\b(acucar|achocolatado|nescau|toddy|ovomatine|ovomaltine|mascavo|demerara|cristal|xilitol|eritritol|adocante em po)\b/;
const RICE_PUREE_REGEX =
  /\b(arroz|pure|cuscuz|quinoa|polenta|risoto|mingau|canjica|bulgur|trigo para kibe|painco)\b/;
const BEANS_BROTH_REGEX =
  /\b(feijao|lentilha|grao-de-bico|grao de bico|ervilha|soja cozida|sopa|caldo|feijoada|canja|creme de abobora|creme de ervilha|creme de legumes)\b/;
const PASTA_REGEX =
  /\b(macarrao|espaguete|penne|talharim|fusilli|lasanha|nhoque|massa|ravioli|capeletti|canelone|yakisoba|lamen|miojo)\b/;
const SHREDDED_MEAT_REGEX =
  /\b(desfiad[oa]|moid[oa]|cubos|picad[oa]|picadinho|iscas?|strogonoff|estrogonofe|carne seca|carne de panela|bolonhesa|atum.*lata|atum.*agua|atum.*oleo|sardinha.*lata|frango.*desfiado)\b/;
const MEAT_FISH_REGEX =
  /\b(frango|peito|coxa|sobrecoxa|file|bife|posta|alcatra|patinho|mignon|picanha|contrafile|acem|coxao|musculo|maminha|fraldinha|costela|lombo|pernil|bisteca|suino|porco|carne|bovina|bovino|peixe|salmao|tilapia|merluza|bacalhau|atum|sardinha|pescada|camarao|hamburguer|almondega|linguica|salsicha|figado|coracao)\b/;
const EGG_REGEX = /\b(ovo|ovos|omelete|clara de ovo|gema)\b/;
const CHEESE_BREAD_REGEX = /\bpao\s+de\s+queijo\b/;
const FRENCH_BREAD_REGEX = /\b(pao(?:,\s*trigo,)?\s+frances|pao\s+de\s+sal|cacetinho)\b/;
const SLICED_LOAF_BREAD_REGEX =
  /\b(pao\s+de\s+forma|pao(?:,\s*trigo,)?\s+integral|pao\s+de\s+centeio|pao\s+de\s+aveia|fatiad[oa]|torrada)\b/;
const BREAD_REGEX =
  /\b(pao|paes|bisnaguinha|baguete|brioche|ciabatta|croissant|wrap|pita|sirio)\b/;
const COLD_CUTS_REGEX =
  /\b(presunto|peito de peru|blanquet|salame|mortadela|copa|lombo canadense|apresuntado|frios)\b/;
const CHEESE_REGEX =
  /\b(queijo|mussarela|mucarela|prato|minas|ricota|cottage|cheddar|parmesao|provolone|gorgonzola|gouda|brie)\b/;
const LARGE_SLICED_FRUIT_REGEX = /\b(mamao|melancia|melao|abacaxi|jaca)\b/;
const COMMON_FRUIT_REGEX =
  /\b(banana|maca|pera|laranja|manga|uva|morango|kiwi|goiaba|pessego|abacate|mexerica|tangerina|bergamota|ameixa|caqui|acerola|caju|figo|maracuja|limao|coco|cereja|framboesa|mirtilo|amora|carambola|jabuticaba|pitaya|rom[aã]|graviola)\b/;
const LEAFY_GREENS_REGEX =
  /\b(alface|rucula|agriao|espinafre|couve|repolho|acelga|chicoria|escarola|radicchio|salada|folha|mostarda.*folha|broto)\b/;
const VEGETABLE_TUBER_REGEX =
  /\b(batata|mandioca|aipim|macaxeira|inhame|cara|cenoura|beterraba|brocolis|couve-flor|couve flor|abobora|jerimum|abobrinha|chuchu|tomate|pepino|vagem|milho|berinjela|quiabo|jilo|pimentao|cebola|palmito|aspargo|rabanete|nabo|maxixe|legume|legumes)\b/;

type MeasureProfileId =
  | 'oil'
  | 'dense-spread'
  | 'sugar-cocoa'
  | 'light-powder'
  | 'egg'
  | 'cheese-bread'
  | 'french-bread'
  | 'sliced-bread'
  | 'bread'
  | 'cake'
  | 'biscuit'
  | 'pie'
  | 'yogurt'
  | 'cold-cuts'
  | 'cheese'
  | 'pasta'
  | 'rice-puree'
  | 'beans-broth'
  | 'shredded-meat'
  | 'meat-fish'
  | 'large-fruit'
  | 'common-fruit'
  | 'leafy-greens'
  | 'vegetable-tuber'
  | 'generic';

const MEASURE_PROFILES: Readonly<Record<MeasureProfileId, ReadonlyArray<[string, string, number]>>> = {
  oil: [
    ['teaspoon', '1 colher de chá', 4],
    ['dessert-spoon', '1 colher de sobremesa', 7],
    ['tablespoon', '1 colher de sopa', 10],
  ],
  'dense-spread': [
    ['teaspoon-full', '1 colher de chá cheia', 8],
    ['dessert-spoon', '1 colher de sobremesa', 15],
    ['tablespoon-full', '1 colher de sopa cheia', 28],
  ],
  'sugar-cocoa': [
    ['teaspoon', '1 colher de chá', 5],
    ['tablespoon-level', '1 colher de sopa rasa', 12],
    ['tablespoon-full', '1 colher de sopa cheia', 20],
  ],
  'light-powder': [
    ['dessert-spoon', '1 colher de sobremesa', 6],
    ['tablespoon-full', '1 colher de sopa cheia', 10],
    ['two-tablespoons', '2 colheres de sopa', 20],
  ],
  egg: [
    ['egg-sm', '1 unidade pequena', 45],
    ['egg-md', '1 unidade média', 50],
    ['egg-lg', '1 unidade grande', 60],
  ],
  'cheese-bread': [
    ['cheese-bread-sm', '1 unidade pequena', 20],
    ['cheese-bread-md', '1 unidade média', 40],
    ['cheese-bread-lg', '1 unidade grande', 60],
  ],
  'french-bread': [
    ['french-roll-half', '1/2 pão francês', 25],
    ['french-roll', '1 pão francês', 50],
    ['french-roll-lg', '1 unidade grande', 65],
  ],
  'sliced-bread': [
    ['slice-thin', '1 fatia fina', 20],
    ['slice-loaf', '1 fatia padrão', 25],
    ['two-slices', '2 fatias', 50],
  ],
  bread: [
    ['bread-sm', '1 unidade pequena', 30],
    ['bread-md', '1 unidade média', 50],
    ['bread-lg', '1 unidade grande', 70],
  ],
  cake: [
    ['cake-slice-thin', '1 fatia fina', 40],
    ['cake-slice-md', '1 fatia média', 60],
    ['cake-slice-lg', '1 fatia grande', 90],
  ],
  biscuit: [
    ['biscuit-2', '2 unidades', 12],
    ['biscuit-4', '4 unidades', 24],
    ['biscuit-6', '6 unidades', 36],
  ],
  pie: [
    ['pie-slice-sm', '1 fatia pequena', 80],
    ['pie-slice-md', '1 fatia média', 120],
    ['pie-slice-lg', '1 fatia grande', 160],
  ],
  yogurt: [
    ['yogurt-pot-sm', '1 pote pequeno', 100],
    ['yogurt-pot', '1 pote', 170],
    ['yogurt-cup', '1 copo', 200],
  ],
  'cold-cuts': [
    ['coldcut-thin', '1 fatia fina', 15],
    ['coldcut-md', '1 fatia média', 25],
    ['coldcut-two', '2 fatias', 40],
  ],
  cheese: [
    ['cheese-thin', '1 fatia fina', 15],
    ['cheese-std', '1 fatia padrão', 20],
    ['cheese-med', '1 fatia média', 30],
  ],
  pasta: [
    ['tongs', '1 pegador médio', 100],
    ['skimmer', '1 escumadeira cheia', 140],
    ['plate', '1 prato raso', 220],
  ],
  'rice-puree': [
    ['tablespoon-full', '1 colher de sopa cheia', 25],
    ['serving-spoon', '1 colher de servir', 45],
    ['skimmer-full', '1 escumadeira média cheia', 110],
  ],
  'beans-broth': [
    ['ladle-shallow', '1 concha rasa', 85],
    ['ladle-medium', '1 concha média cheia', 130],
    ['ladle-large', '1 concha grande', 180],
  ],
  'shredded-meat': [
    ['tablespoon-full', '1 colher de sopa cheia', 25],
    ['three-tablespoons', '3 colheres de sopa', 75],
    ['ladle-medium', '1 concha média', 120],
  ],
  'meat-fish': [
    ['fillet-sm', '1 filé pequeno', 90],
    ['steak-md', '1 bife médio / palma da mão', 120],
    ['steak-lg', '1 bife grande', 170],
  ],
  'large-fruit': [
    ['slice-thin', '1 fatia fina', 100],
    ['slice-medium', '1 fatia média', 170],
    ['bowl-cubes', '1 tigela em cubos', 150],
  ],
  'common-fruit': [
    ['fruit-sm', '1 unidade pequena', 70],
    ['fruit-md', '1 unidade média', 130],
    ['fruit-lg', '1 unidade grande', 180],
  ],
  'leafy-greens': [
    ['leaves-3', '3 folhas médias', 25],
    ['saucer-full', '1 pires cheio', 40],
    ['dessert-plate', '1 prato de sobremesa', 70],
  ],
  'vegetable-tuber': [
    ['tablespoon-full', '1 colher de sopa cheia', 30],
    ['skimmer-medium', '1 escumadeira média', 80],
    ['unit-medium', '1 unidade / pedaço médio', 110],
  ],
  generic: [
    ['tablespoon', '1 colher de sopa', 20],
    ['portion-sm', '1 porção pequena', 80],
    ['portion-md', '1 porção média', 140],
    ['portion-lg', '1 porção grande', 220],
  ],
};

const BREAD_FRENCH_SUBTYPE_REGEX = /\b(frances|de sal|cacetinho)\b/;
const BREAD_SLICED_SUBTYPE_REGEX =
  /\b(forma|integral|centeio|aveia|graos|multigraos|australiano|fatiad[oa]|torrad[oa])\b/;

function resolveBreadProfile(name: string): MeasureProfileId {
  if (BREAD_FRENCH_SUBTYPE_REGEX.test(name)) return 'french-bread';
  if (BREAD_SLICED_SUBTYPE_REGEX.test(name)) return 'sliced-bread';
  return 'bread';
}

/**
 * Regras de precedência estrita pelo substantivo principal (cabeça) do nome do alimento.
 * São ancoradas no início do nome normalizado e avaliadas ANTES da cascata por ingrediente,
 * de modo que sabores/ingredientes secundários (aveia, queijo, frango, banana, chocolate, milho…)
 * nunca sobreponham o tipo real de preparação (ex.: "Pão de forma de aveia" → fatias).
 * Funciona tanto com nomes naturais ("Bolo de chocolate") quanto no formato de catálogo
 * com vírgulas ("Pão, aveia, forma").
 */
const HEAD_NOUN_RULES: ReadonlyArray<[RegExp, MeasureProfileId | ((name: string) => MeasureProfileId)]> = [
  [/^pao\s+de\s+queijo\b/, 'cheese-bread'],
  [/^(pao|paes)\b/, resolveBreadProfile],
  [/^(torradas?|torrada)\b/, 'sliced-bread'],
  [/^(bisnaguinhas?|baguete|brioche|ciabatta|croissant|wrap|pita)\b/, 'bread'],
  [/^bolos?\b/, 'cake'],
  [/^(biscoitos?|bolachas?|cookies?|crackers?)\b/, 'biscuit'],
  [/^(tortas?|quiche|empadas?|empadao)\b/, 'pie'],
  [/^(sopas?|caldo|canja|creme\s+de\s+(abobora|ervilha|legumes|mandioquinha))\b/, 'beans-broth'],
  [/^(iogurtes?|coalhada)\b/, 'yogurt'],
  [
    /^(macarrao|espaguete|penne|talharim|fusilli|lasanha|nhoque|massa|ravioli|capeletti|canelone|yakisoba|lamen|miojo)\b/,
    'pasta',
  ],
  [/^(arroz|risoto|cuscuz|pure|polenta|mingau|quinoa)\b/, 'rice-puree'],
  [/^(feijao|lentilha|grao\s*-?\s*de\s*-?\s*bico|ervilha|feijoada)\b/, 'beans-broth'],
];

function resolveHeadNounProfile(name: string): MeasureProfileId | null {
  for (const [pattern, target] of HEAD_NOUN_RULES) {
    if (pattern.test(name)) {
      return typeof target === 'function' ? target(name) : target;
    }
  }
  return null;
}

/** Cascata legada por ingrediente/utensílio, usada apenas quando não há substantivo principal reconhecido. */
function resolveIngredientProfile(name: string, category: string): MeasureProfileId {
  if (OIL_FAT_REGEX.test(name) || category.includes('gorduras e oleos')) {
    if (!/\b(manteiga|margarina|banha|creme)\b/.test(name)) {
      return 'oil';
    }
  }
  if (DENSE_SPREAD_REGEX.test(name)) return 'dense-spread';
  if (SUGAR_COCOA_REGEX.test(name)) return 'sugar-cocoa';
  if (LIGHT_POWDER_REGEX.test(name)) return 'light-powder';
  if (EGG_REGEX.test(name) || category === 'ovos e derivados') return 'egg';
  if (CHEESE_BREAD_REGEX.test(name)) return 'cheese-bread';
  if (FRENCH_BREAD_REGEX.test(name) || (/\bpao\b/.test(name) && /\bfrances\b/.test(name))) {
    return 'french-bread';
  }
  if (SLICED_LOAF_BREAD_REGEX.test(name)) return 'sliced-bread';
  if (BREAD_REGEX.test(name)) return 'bread';
  if (COLD_CUTS_REGEX.test(name)) return 'cold-cuts';
  if (CHEESE_REGEX.test(name)) return 'cheese';
  if (PASTA_REGEX.test(name)) return 'pasta';
  if (RICE_PUREE_REGEX.test(name)) return 'rice-puree';
  if (BEANS_BROTH_REGEX.test(name) || category.includes('leguminosas')) return 'beans-broth';

  const isMeatCategory =
    category.includes('carnes') || category.includes('pescados') || category.includes('aves');
  if (SHREDDED_MEAT_REGEX.test(name)) return 'shredded-meat';
  if (MEAT_FISH_REGEX.test(name) || isMeatCategory) return 'meat-fish';
  if (LARGE_SLICED_FRUIT_REGEX.test(name)) return 'large-fruit';
  if (COMMON_FRUIT_REGEX.test(name) || category.includes('frutas')) return 'common-fruit';
  if (LEAFY_GREENS_REGEX.test(name)) return 'leafy-greens';
  if (
    VEGETABLE_TUBER_REGEX.test(name) ||
    category.includes('verduras') ||
    category.includes('hortalicas')
  ) {
    return 'vegetable-tuber';
  }
  return 'generic';
}

/**
 * Sugere 3 a 4 medidas caseiras calibradas (base Pinheiro / TBCA / IBGE-POF)
 * de acordo com nome, categoria e unidade do alimento.
 *
 * Precedência: (1) líquidos em `ml`; (2) substantivo principal do nome (`HEAD_NOUN_RULES`);
 * (3) cascata por ingrediente/utensílio.
 *
 * Regra explícita: suplementos (`source === 'supplement'`) retornam `[]` para preservar
 * intactos os atalhos de scoop atuais.
 */
export function suggestHouseholdMeasures(food: HouseholdMeasureInput): HouseholdMeasureOption[] {
  if (isSupplementFood(food)) {
    return [];
  }

  const unit = resolveFoodUnit(food);
  const name = normalize(food.name);
  const category = food.category ? normalize(food.category) : '';

  if (unit === 'ml') {
    if (COFFEE_TEA_REGEX.test(name)) {
      return buildOptions('ml', [
        ['coffee-cup', '1 xícara de café', 50],
        ['american-glass', '1 copo americano', 190],
        ['mug', '1 caneca', 250],
      ]);
    }
    return buildOptions('ml', [
      ['american-glass', '1 copo americano', 190],
      ['tea-cup', '1 xícara de chá', 240],
      ['mug', '1 caneca', 300],
      ['bottle', '1 garrafinha', 500],
    ]);
  }

  const profile = resolveHeadNounProfile(name) ?? resolveLeadingSegmentProfile(name, category);
  return buildOptions('g', MEASURE_PROFILES[profile]);
}

const SECONDARY_INGREDIENT_SPLIT_REGEX = /\s+(?:com|recheado|recheada|coberto|coberta)\s+/;

/**
 * Para nomes compostos ("Banana com aveia", "Frango grelhado com ervas"), avalia primeiro
 * o segmento principal (antes de "com"/"recheado"/"coberto") e só recorre ao nome completo
 * quando o segmento principal não é reconhecido.
 */
function resolveLeadingSegmentProfile(name: string, category: string): MeasureProfileId {
  const [leading] = name.split(SECONDARY_INGREDIENT_SPLIT_REGEX);
  if (leading && leading !== name) {
    const leadingProfile = resolveIngredientProfile(leading, category);
    if (leadingProfile !== 'generic') {
      return leadingProfile;
    }
  }
  return resolveIngredientProfile(name, category);
}

const SUMMARY_MULTIPLIERS = [1, 2, 3, 0.5, 1.5, 4, 2.5, 5, 6, 8, 10] as const;

const PLURAL_HEAD_MAP: ReadonlyArray<[RegExp, string]> = [
  [/^colher\b/i, 'colheres'],
  [/^xícara\b/i, 'xícaras'],
  [/^copo\b/i, 'copos'],
  [/^caneca\b/i, 'canecas'],
  [/^concha\b/i, 'conchas'],
  [/^fatia\b/i, 'fatias'],
  [/^unidade\b/i, 'unidades'],
  [/^filé\b/i, 'filés'],
  [/^bife\b/i, 'bifes'],
  [/^escumadeira\b/i, 'escumadeiras'],
  [/^pegador\b/i, 'pegadores'],
  [/^pão\b/i, 'pães'],
  [/^prato\b/i, 'pratos'],
  [/^garrafinha\b/i, 'garrafinhas'],
  [/^tigela\b/i, 'tigelas'],
  [/^porção\b/i, 'porções'],
];

function formatMultiplierLabel(label: string, multiplier: number): string {
  const clean = label.replace(/^1\s+/, '').trim();
  if (multiplier === 1) {
    return label;
  }
  if (multiplier === 0.5) {
    return `1/2 ${clean}`;
  }

  let pluralized = clean;
  for (const [pattern, replacement] of PLURAL_HEAD_MAP) {
    if (pattern.test(pluralized)) {
      pluralized = pluralized.replace(pattern, replacement);
      break;
    }
  }
  const formattedMult = Number.isInteger(multiplier)
    ? String(multiplier)
    : multiplier.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  return `${formattedMult} ${pluralized}`;
}

/**
 * Converte uma quantidade em g/ml já registrada em uma legenda amigável de medida caseira
 * (ex.: "1 escumadeira média cheia (110 g)" ou "2 colheres de sopa cheia (50 g)").
 * Para suplementos (`source === 'supplement'`), retorna apenas "{grams} {unit}".
 */
export function formatHouseholdMeasureSummary(
  food: HouseholdMeasureInput,
  grams: number,
): string {
  const unit = resolveFoodUnit(food);
  const roundedGrams = Math.round(grams * 10) / 10;
  const gramsLabel = `${roundedGrams.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${unit}`;

  if (isSupplementFood(food) || !Number.isFinite(grams) || grams <= 0) {
    return gramsLabel;
  }

  const options = suggestHouseholdMeasures(food);
  if (options.length === 0) {
    return gramsLabel;
  }

  let best: { label: string; errorRatio: number; penalty: number } | null = null;

  for (const option of options) {
    for (const mult of SUMMARY_MULTIPLIERS) {
      const target = option.amount * mult;
      const errorRatio = Math.abs(target - grams) / grams;
      if (errorRatio > 0.14) continue;
      // Prefere correspondência exata, depois multiplicador 1x, depois inteiros pequenos
      const penalty =
        errorRatio * 100 +
        (mult === 1 ? 0 : Number.isInteger(mult) ? 2 + mult * 0.2 : 5 + mult * 0.3);

      if (!best || penalty < best.penalty) {
        best = {
          label: formatMultiplierLabel(option.label, mult),
          errorRatio,
          penalty,
        };
      }
    }
  }

  if (!best) {
    return gramsLabel;
  }

  return `${best.label} (${gramsLabel})`;
}
