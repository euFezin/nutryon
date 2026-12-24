import type { CatalogFood, FoodSource } from '@/domain/types';

export type FoodPreparationState = 'prepared' | 'raw' | 'neutral';

export interface FoodDisplayInfo {
  /** Nome principal limpo, legível em português natural e sem vírgulas catalográficas. */
  primaryName: string;
  /** Informações complementares preservadas (classificações técnicas, preparo auxiliar, tempero, marca, etc.), separadas por " · ". */
  secondaryDetails: string | null;
  /** Nome científico/taxonômico extraído da TBCA (para exibição discreta no detalhe, nunca na lista). */
  scientificName: string | null;
  /** Nome original bruto da fonte oficial (preservado integralmente). */
  originalName: string;
  /** Indica se o registro representa uma preparação composta (prato pronto, sanduíche, recheado ou com cobertura). */
  isPreparedComposite: boolean;
  /** Estado de preparo inferido de forma conservadora (usado no ranqueamento contextual e em badges discretos). */
  preparationState: FoodPreparationState;
  /** Rótulo curto e legível do estado de preparo para exibição na UI (ex.: "Cozido", "Grelhado", "Cru"). */
  preparationLabel: string | null;
}

export interface FoodPresentationInput {
  name: string;
  source: FoodSource;
  brandOrNotes?: string | null;
  preparation?: string | null;
}

/**
 * Gêneros botânicos e zoológicos confirmados presentes nos nomes científicos da TBCA/USP 7.2
 * (incluindo grafias exatas da fonte como "Orysa", "Merlucius", "Curcubita", "Ipomea", "Prunua").
 * Lista fechada e auditada para garantir zero falsos positivos em marcas ou termos em português.
 */
const VERIFIED_TAXON_GENERA = new Set<string>([
  'acrocomia',
  'actinidia',
  'agaricus',
  'ageratum',
  'allium',
  'alpinia',
  'amaranthus',
  'anacardium',
  'ananas',
  'anethum',
  'annona',
  'anomalocardia',
  'anser',
  'apis',
  'apium',
  'arachis',
  'arapaima',
  'araucaria',
  'artocarpus',
  'asparagus',
  'astrocaryum',
  'astyanax',
  'attalea',
  'avena',
  'averrhoa',
  'bactris',
  'balistes',
  'bertholletia',
  'beta',
  'bixa',
  'bos',
  'brachyplatistoma',
  'brachyplatystoma',
  'brassica',
  'bubalis',
  'bubalus',
  'byrsonima',
  'cajanus',
  'callinectes',
  'capparis',
  'capra',
  'capsicum',
  'carcharhinus',
  'carica',
  'carya',
  'caryocar',
  'chenopodium',
  'cicer',
  'cichla',
  'cichorium',
  'cinnamomum',
  'citrullus',
  'citrus',
  'cocos',
  'colocasia',
  'colossoma',
  'coriandrum',
  'corylus',
  'costus',
  'coturnix',
  'couepia',
  'couma',
  'crassostrea',
  'crocodilus',
  'crocodylus',
  'crocus',
  'cucumis',
  'cucurbita',
  'cuminum',
  'curcubita',
  'curcuma',
  'cynara',
  'cynoscion',
  'daucus',
  'dioscorea',
  'diospyros',
  'elaeis',
  'engraulis',
  'eriobotrya',
  'eruca',
  'eryngium',
  'eugenia',
  'euterpe',
  'fagopyrum',
  'ficus',
  'foeniculum',
  'fragaria',
  'gadus',
  'gallus',
  'genipa',
  'genypterus',
  'glycine',
  'gossypium',
  'hancornia',
  'helianthus',
  'hibiscus',
  'hordeum',
  'hylocereus',
  'illicium',
  'ipomea',
  'ipomoea',
  'isopisthus',
  'justicia',
  'lablab',
  'lactuca',
  'laurus',
  'lens',
  'lentinula',
  'lepus',
  'linum',
  'lippia',
  'loligo',
  'lucuma',
  'lupinus',
  'lycopersicon',
  'macadamia',
  'macrobrachium',
  'macrodon',
  'malpighia',
  'malus',
  'mammea',
  'mangifera',
  'manihot',
  'mauritia',
  'mazama',
  'meleagris',
  'mentha',
  'merluccius',
  'merlucius',
  'micropogon',
  'micropogonias',
  'mugil',
  'musa',
  'myrciaria',
  'myristica',
  'mytella',
  'nasturtium',
  'numida',
  'ocimum',
  'octopus',
  'olea',
  'orbignia',
  'oreochromis',
  'origanum',
  'orysa',
  'oryza',
  'ovis',
  'panulirus',
  'passiflora',
  'penaeus',
  'pereskia',
  'perna',
  'persea',
  'petroselium',
  'phaseolus',
  'pimpinela',
  'pimpinella',
  'piper',
  'pistacia',
  'pisum',
  'plagioscion',
  'plagioscions',
  'platonia',
  'plectraanthus',
  'plectranthus',
  'pleuronectoidei',
  'pleurotus',
  'podocnemis',
  'pomatomus',
  'pomatus',
  'porphyra',
  'prionace',
  'prochilodus',
  'prunua',
  'prunus',
  'pseudoplatystoma',
  'psidium',
  'punica',
  'pyrus',
  'rana',
  'raphanus',
  'rosmarinus',
  'rubus',
  'saccharum',
  'salmo',
  'salvia',
  'sardinella',
  'sciuridae',
  'secale',
  'sechium',
  'sesamum',
  'solanum',
  'sonchus',
  'spilanthes',
  'spomdias',
  'spondias',
  'struthio',
  'sus',
  'syzygium',
  'tagelus',
  'talisia',
  'talinum',
  'tamarindus',
  'tetragonia',
  'theobroma',
  'thunnus',
  'thymus',
  'triticum',
  'ucides',
  'vaccinium',
  'vicia',
  'vigna',
  'vitis',
  'xanthosoma',
  'zea',
  'zingiber',
  'zizania',
]);

/**
 * Prefixos explícitos de pratos prontos / preparações compostas.
 */
const COMPOSITE_DISH_PREFIX_RE =
  /^(?:sanduiche|torrada|salada|tapioca|croissant|empada|empad[ao]|coxinha|pastel|pizza|lasanha|hamburguer|bolo|torta|sopa|caldo|molho|vitamina|macarrao|pudim|mousse|brigadeiro|beijinho|panqueca|esfiha|esfirra|kibe|quibe|risoto|estrogonofe|strogonoff|escondidinho|farofa|omelete|crepioca|baiao de dois|feijoada|moqueca|vatapa|acaraje|cachorro[- ]quente|hot dog|bombom|sorvete|picole|milk[- ]?shake|mingau|canjica|pamonha|curau|cuzcuz paulista|cuscuz paulista|biscoito|bolacha|salgadinho|nuggets|almondega|nhoque|ravioli|capeletti|canelone|yakissoba|temaki|sushi|sashimi|wrap|beirute|bauru|misto quente|queijo quente|x-)\b/i;

/**
 * Modificadores básicos de preparo/estado que NÃO transformam um alimento simples
 * em preparação composta.
 */
const BASIC_COM_MODIFIER_RE =
  /^com\s+(?:sal|oleo(?:\s+de\s+soja|\s+vegetal|\s*,\s*cebola\s+e\s+alho)?|azeite(?:\s+de\s+oliva)?|alho(?:\s+e\s+oleo)?|cebola(?:\s+e\s+alho)?|temperos?|casca|pele|gordura|osso|espinha|acucar|caldo|agua|semente|sementes|fibras?|farinha\s+de\s+trigo\s+integral|margarina\s+e\s+salsa|pimenta[- ]do[- ]reino|salsa|cheiro[- ]verde|ervas?)\b/i;

/**
 * Segmentos secundários técnicos, de cocção auxiliar, tempero ou conservação que
 * vão para `secondaryDetails` deixando `primaryName` direto e natural.
 */
const SECONDARY_MODIFIER_PATTERNS: RegExp[] = [
  /^(?:sem|com)\s+(?:oleo|sal|temperos?|casca|sementes?|pele|gordura|osso|cabeca|espinha|acucar)\b/i,
  /^sem\s+adicao\s+de\s+(?:sal|acucar|gordura|oleo)\b/i,
  /^com\s+azeite(?:\s+de\s+oliva)?$/i,
  /^tipo\s+[12]$/i,
  /^drenad[oa]s?$/i,
  /^desossad[oa]s?$/i,
  /^resfriad[oa]s?$/i,
  /^congelad[oa]s?$/i,
  /^planta$/i,
  /^folhas?$/i,
  /^de\s+padaria$/i,
  /^enlatad[oa]s?$/i,
  /^pasteurizad[oa]s?$/i,
  /^reconstituid[oa]s?$/i,
  /^fluid[oa]s?$/i,
  /^salsa$/i,
  /^cebola\s+e\s+alho$/i,
  /^alho\s+e\s+pimenta/i,
  /^com\s+pimenta[- ]do[- ]reino$/i,
  /^m[eé]dias?\s+de\b/i,
  /^industrializad[oa]s?$/i,
  /^pront[oa]s?$/i,
  /^agua\s+(?:doce|salgada)$/i,
];

/**
 * Marcas conhecidas presentes no catálogo TBCA (preservadas em `secondaryDetails`,
 * nunca confundidas com nomes científicos).
 */
const KNOWN_BRAND_SEGMENTS = new Set<string>([
  'sadia',
  'oetker',
  'seara',
  'bauducco',
  'ducoco',
  'marilan',
  'kenko',
  'nestle',
  'nestle classic',
  'maggi',
  'ritter',
  'sakura',
  'mcdonalds',
  "mcdonald's",
  'mcdonald´s',
  'garoto',
  'neston',
  'hikari',
  'neugebauer',
  'tonyu',
  'vigor',
  'vigor mix',
  'coqueiro',
  'moca',
  'tostines',
  'jurema',
  'teixeira',
  'danubio',
  'chantineve',
  'float',
  'gran´dia',
  "gran'dia",
  'lanchucco',
  'toddynho',
  'ninho',
  'chokito',
  'dupy',
  'lacta',
  'lacta amaro',
  'danete',
  'lipton',
  'wilson',
  'colombo',
  'danone',
  'break-up',
  'burguer king',
  'burger king',
  'dan up',
  'mac bits',
  'snow flakes',
  'froot loops',
  'grao sabor',
  'taco bell',
  'energia',
  'quadradinho',
]);

/**
 * Parênteses puramente de cocção/tempero que ficam mais legíveis em `secondaryDetails`.
 */
const COOKING_PAREN_RE =
  /^\((?:com\s+oleo[^)]*|com\s+margarina[^)]*|sem\s+oleo[^)]*|com\s+azeite[^)]*|com\s+sal[^)]*)\)$/i;

/**
 * Cortes bovinos femininos (ex.: "Alcatra bovina grelhada", "Picanha bovina assada").
 */
const FEMININE_BEEF_CUTS = new Set<string>([
  'alcatra',
  'costela',
  'fraldinha',
  'maminha',
  'picanha',
  'paleta',
  'capa de contra-file',
  'capa de contrafile',
  'capa de file',
  'lingua',
  'tripa',
  'almondegas',
  'almondega',
  'carne moida',
  'ponta de agulha',
  'chã de dentro',
  'cha de dentro',
  'chã de fora',
  'cha de fora',
  'agulha',
  'bisteca',
  'costelinha',
  'maçã de peito',
  'maca de peito',
]);

/**
 * Cortes femininos gerais (frango, porco, outras carnes).
 */
const FEMININE_GENERAL_CUTS = new Set<string>([
  'asa',
  'coxa',
  'sobrecoxa',
  'coxa e sobrecoxa',
  'coxa interna',
  'coxa externa',
  'moela',
  'carcaca',
  'bisteca',
  'costela',
  'costelinha',
  'orelha',
  'paleta',
  'barriga',
  'panceta',
  'pata',
  'lingua',
  'tripa',
  'almondegas',
  'almondega',
  'carne',
  'clara',
  'gema',
]);

const FEMININE_TO_MASCULINE_PREP: Record<string, string> = {
  crua: 'cru',
  cruas: 'crus',
  cozida: 'cozido',
  cozidas: 'cozidos',
  grelhada: 'grelhado',
  grelhadas: 'grelhados',
  assada: 'assado',
  assadas: 'assados',
  frita: 'frito',
  fritas: 'fritos',
  refogada: 'refogado',
  refogadas: 'refogados',
  ensopada: 'ensopado',
  ensopadas: 'ensopados',
  moida: 'moído',
  moída: 'moído',
  desfiada: 'desfiado',
  empanada: 'empanado',
  salgada: 'salgado',
  defumada: 'defumado',
  seca: 'seco',
  fresca: 'fresco',
  inteira: 'inteiro',
  preparada: 'preparado',
  tostada: 'tostado',
};

const MASCULINE_TO_FEMININE_PREP: Record<string, string> = {
  cru: 'crua',
  crus: 'cruas',
  cozido: 'cozida',
  cozidos: 'cozidas',
  grelhado: 'grelhada',
  grelhados: 'grelhadas',
  assado: 'assada',
  assados: 'assadas',
  frito: 'frita',
  fritos: 'fritas',
  refogado: 'refogada',
  refogados: 'refogadas',
  ensopado: 'ensopada',
  ensopados: 'ensopadas',
  moido: 'moída',
  moído: 'moída',
  desfiado: 'desfiada',
  empanado: 'empanada',
  salgado: 'salgada',
  defumado: 'defumada',
  seco: 'seca',
  fresco: 'fresca',
  inteiro: 'inteira',
  preparado: 'preparada',
  tostado: 'tostada',
};

/**
 * Derivados nominais que invertem naturalmente com "de" em português
 * (ex.: "Arroz, farinha" -> "Farinha de arroz", "Abacaxi, polpa" -> "Polpa de abacaxi").
 */
const INVERTIBLE_DERIVATIVES = new Set<string>([
  'farinha',
  'farelo',
  'polpa',
  'broto',
  'suco',
  'calda',
  'creme',
  'extrato',
  'oleo',
  'leite',
  'fibras',
  'fibra',
  'folha',
  'folhas',
  'semente',
  'sementes',
  'casca',
  'raiz',
  'amido',
  'germe',
]);

const FEMININE_DERIVATIVES = new Set<string>([
  'farinha',
  'polpa',
  'calda',
  'fibra',
  'fibras',
  'folha',
  'folhas',
  'semente',
  'sementes',
  'casca',
  'raiz',
]);

const MASCULINE_DERIVATIVES = new Set<string>([
  'farelo',
  'broto',
  'suco',
  'creme',
  'extrato',
  'oleo',
  'leite',
  'amido',
  'germe',
]);

const displayCache = new Map<string, FoodDisplayInfo>();

function stripDiacriticsLower(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function capitalizeFirst(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

function lowerFirstPreservingAcronym(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  // Preserva siglas em caixa alta (ex.: UHT, Light, Diet se maiúsculo total)
  if (/^[A-Z0-9]{2,}\b/.test(trimmed)) {
    return trimmed;
  }
  return trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
}

function agreePrepWord(segment: string, gender: 'm' | 'f'): string {
  const map = gender === 'm' ? FEMININE_TO_MASCULINE_PREP : MASCULINE_TO_FEMININE_PREP;
  // Trata segmentos compostos como "grelhada/assada" ou "acém moída"
  return segment
    .split(/(\s+|\/)/)
    .map((part) => {
      const key = stripDiacriticsLower(part);
      return map[key] ?? part;
    })
    .join('');
}

function normalizeDisplayTypos(segment: string): string {
  return segment
    .replace(/\bfilet\s+mingn?on\b/gi, 'filé mignon')
    .replace(/\bfil[eé]\s+mingn?on\b/gi, 'filé mignon')
    .replace(/\bmadioca\b/gi, (m) => (m[0] === 'M' ? 'Mandioca' : 'mandioca'))
    .replace(/\bceboha\b/gi, 'cebola');
}

/**
 * Remove exclusivamente parênteses de metodologia amostral/estatística da TBCA
 * (ex.: "(médias de diferentes amostras)", "(média de 5 tipos - ...)"),
 * preservando parênteses informativos como "(50% grão e 50% caldo)" ou "(japonesa)".
 */
function stripStatisticalParentheticals(input: string): string {
  let result = '';
  let i = 0;

  while (i < input.length) {
    if (input[i] === '(') {
      let depth = 1;
      let j = i + 1;
      while (j < input.length && depth > 0) {
        if (input[j] === '(') depth += 1;
        else if (input[j] === ')') depth -= 1;
        j += 1;
      }

      const parenBlock = input.slice(i, j);
      const innerNormalized = stripDiacriticsLower(
        parenBlock.slice(1, depth === 0 ? -1 : undefined),
      );
      const isStatisticalBoilerplate =
        /^medias?\s+(?:de\s+)?(?:diferentes|vari[ao]s|divers[ao]s|amostras|\d+)\b/.test(
          innerNormalized,
        );

      if (isStatisticalBoilerplate) {
        result = result.trimEnd();
        i = j;
        continue;
      }

      result += parenBlock;
      i = j;
      continue;
    }

    result += input[i];
    i += 1;
  }

  return result.replace(/\s+,/g, ',').replace(/\s{2,}/g, ' ').trim();
}

/**
 * Limpeza conservadora de espaçamento e abreviações telegráficas ("c/" e "s/").
 */
function cleanTelegraphicNotation(raw: string): string {
  return raw
    .replace(/([A-Za-zÀ-ÿ0-9.)]),([A-Za-zÀ-ÿ])/g, '$1, $2')
    .replace(/\s+,/g, ',')
    .replace(/(^|[\s,(])c\s*\/\s*/gi, '$1com ')
    .replace(/(^|[\s,(])s\s*\/\s*/gi, '$1sem ')
    .replace(/\)([A-Za-zÀ-ÿ])/g, ') $1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Divide por vírgulas de nível superior (nunca quebra dentro de parênteses).
 */
function splitTopLevelCommas(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '(') depth += 1;
    else if (ch === ')') depth = Math.max(0, depth - 1);

    if (ch === ',' && depth === 0) {
      const trimmed = current.trim();
      if (trimmed) parts.push(trimmed);
      current = '';
    } else {
      current += ch;
    }
  }

  const tail = current.trim();
  if (tail) parts.push(tail);
  return parts;
}

/**
 * Detecta se um segmento corresponde de forma confiável a um nome científico/taxonômico
 * da TBCA, garantindo 0% de falsos positivos em marcas e termos em português.
 */
function isScientificTaxonSegment(segment: string): boolean {
  const trimmed = segment.trim();
  if (!trimmed) return false;

  const normalized = stripDiacriticsLower(trimmed);
  if (KNOWN_BRAND_SEGMENTS.has(normalized)) return false;

  if (/^Order\s+[A-Z][a-z]+$/.test(trimmed)) return true;
  if (trimmed === 'Sciuridae') return true;

  if (!/^[A-Z][a-z]+/.test(trimmed)) return false;

  const firstWord = trimmed.split(/[\s/]+/)[0]?.toLowerCase() ?? '';
  if (!VERIFIED_TAXON_GENERA.has(firstWord)) {
    return false;
  }

  return (
    /^[A-Z][a-z]+\s+(?:[a-zÀ-ÿ]+\.?|Mays|Patens|x\s+[a-z]+|aff\.\s*[A-Za-z]+|cf\.\s*[A-Za-z]+|sp\.?|spp\.?|ssp\.?)/.test(
      trimmed,
    ) || /\b(?:L\.|\(L\)|sp\.?|spp\.?|ssp\.?|var\.?)\b/.test(trimmed)
  );
}

function isSecondaryModifierSegment(segment: string): boolean {
  const normalized = stripDiacriticsLower(segment);
  if (!normalized) return false;
  if (KNOWN_BRAND_SEGMENTS.has(normalized)) return true;
  return SECONDARY_MODIFIER_PATTERNS.some((pattern) => pattern.test(normalized));
}

function isCookingAdditionModifier(segment: string): boolean {
  const normalized = stripDiacriticsLower(segment);
  return BASIC_COM_MODIFIER_RE.test(normalized);
}

/**
 * Extrai parênteses puramente de cocção no final de um segmento.
 */
function extractInlineCookingParen(segment: string): { base: string; extracted: string | null } {
  const match = segment.match(/^(.*?)\s*(\([^()]+\))$/);
  if (!match) return { base: segment, extracted: null };

  const [, rawBase, paren] = match;
  const normalizedParen = stripDiacriticsLower(paren);
  if (COOKING_PAREN_RE.test(normalizedParen)) {
    const cleanedBase = rawBase.trim();
    const cleanedInner = paren.slice(1, -1).trim();
    if (cleanedBase) {
      return { base: cleanedBase, extracted: cleanedInner };
    }
  }
  return { base: segment, extracted: null };
}

/**
 * Separa tempos de cocção acoplados por barra (ex.: "cozido/10minutos" -> "cozido" + "10 min").
 */
function extractCookingTimeSlash(segment: string): { base: string; extracted: string | null } {
  const match = segment.match(
    /^(cozid[oa]s?|assad[oa]s?|grelhad[oa]s?|frit[oa]s?)\s*\/\s*(\d+\s*min(?:utos?)?)$/i,
  );
  if (!match) return { base: segment, extracted: null };
  const [, stateWord, rawDuration] = match;
  const normalizedDuration = rawDuration.replace(/minutos?/i, ' min').replace(/\s+/g, ' ').trim();
  return { base: stateWord, extracted: normalizedDuration };
}

/**
 * Detecta de forma conservadora se o alimento é uma preparação composta.
 */
function detectPreparedComposite(segments: string[]): boolean {
  if (segments.length === 0) return false;

  const firstNormalized = stripDiacriticsLower(segments[0]);
  if (COMPOSITE_DISH_PREFIX_RE.test(firstNormalized)) {
    return true;
  }

  if (
    /\b(?:com|rechead[oa]|ao\s+molho|a\s+parmegiana|a\s+bolonhesa|a\s+milanesa)\b/.test(
      firstNormalized,
    )
  ) {
    const comPart = firstNormalized.slice(firstNormalized.indexOf('com '));
    if (!firstNormalized.includes('com ') || !BASIC_COM_MODIFIER_RE.test(comPart)) {
      return true;
    }
  }

  for (let i = 1; i < segments.length; i += 1) {
    const segNorm = stripDiacriticsLower(segments[i]);
    if (
      /\b(?:rechead[oa]|ao\s+molho|a\s+parmegiana|a\s+bolonhesa|a\s+milanesa|cobertura)\b/.test(
        segNorm,
      )
    ) {
      return true;
    }

    if (segNorm.startsWith('com ') && !isCookingAdditionModifier(segNorm)) {
      return true;
    }
  }

  return false;
}

/**
 * Infere de forma conservadora o estado de preparo do alimento a partir do nome
 * original e do campo opcional `preparation`.
 */
export const ALLOWED_PREPARATION_LABELS = new Set<string>([
  'Cozido',
  'Cru',
  'Grelhado',
  'Assado',
  'Frito',
  'Pó',
  'Fermentado',
]);

function detectPreparationInfo(
  rawName: string,
  explicitPreparation?: string | null,
): { state: FoodPreparationState; label: string | null } {
  const normalizedName = stripDiacriticsLower(rawName);
  const normalizedPrep = explicitPreparation ? stripDiacriticsLower(explicitPreparation) : '';
  const combined = normalizedPrep ? `${normalizedName} ${normalizedPrep}` : normalizedName;

  if (/\bgrelhad[oa]s?\b/.test(combined)) {
    return { state: 'prepared', label: 'Grelhado' };
  }
  if (/\bassad[oa]s?\b/.test(combined)) {
    return { state: 'prepared', label: 'Assado' };
  }
  if (/\bcozid[oa]s?\b/.test(combined)) {
    return { state: 'prepared', label: 'Cozido' };
  }
  if (/\bfrit[oa]s?\b/.test(combined)) {
    return { state: 'prepared', label: 'Frito' };
  }
  if (/\bfermentad[oa]s?\b/.test(combined)) {
    return { state: 'prepared', label: 'Fermentado' };
  }
  if (/\b(?:em\s+po|po)\b/.test(combined)) {
    return { state: 'neutral', label: 'Pó' };
  }
  if (/\b(?:refogad[oa]s?|ensopad[oa]s?|mexid[oa]s?|ao\s+vapor|na\s+brasa|empanad[oa]s?|milanesa|poch[eê]|grelha)\b/.test(combined)) {
    return { state: 'prepared', label: null };
  }
  if (!normalizedName.startsWith('torrada') && /\btorrad[oa]s?\b/.test(combined)) {
    return { state: 'prepared', label: null };
  }
  if (/\bcru[ao]?s?\b|\bin\s+natura\b/.test(combined)) {
    return { state: 'raw', label: 'Cru' };
  }

  return { state: 'neutral', label: null };
}

function isPrepOrStateSegment(segment: string): boolean {
  const norm = stripDiacriticsLower(segment);
  return /^(?:cru[ao]?s?|cozid[oa]s?|grelhad[oa]s?|assad[oa]s?|frit[oa]s?|refogad[oa]s?|ensopad[oa]s?|empanad[oa]s?|desfiad[oa]s?|moid[oa]s?|salgad[oa]s?|defumad[oa]s?|sec[oa]s?|fresc[oa]s?|inteir[oa]s?|tostad[oa]s?|preparad[oa]s?|em\s+po|po|in\s+natura|grelhad[oa]\/assad[oa]|assad[oa]\/grelhad[oa]|micro-ondas.*)$/.test(
    norm,
  );
}

function joinWithDe(head: string, tail: string): string {
  const tailClean = tail.trim();
  if (!tailClean) return head.trim();
  const tailNorm = stripDiacriticsLower(tailClean);
  if (/^(?:de|da|do|das|dos|com|sem|em|ao|a|na|no|para)\b/.test(tailNorm)) {
    return `${head.trim()} ${tailClean}`;
  }
  return `${head.trim()} de ${lowerFirstPreservingAcronym(tailClean)}`;
}

/**
 * Converte a sequência catalográfica (já sem nomes científicos nem modificadores secundários)
 * para leitura natural em português brasileiro, eliminando vírgulas do título principal.
 */
function naturalizeCoreSegments(
  rawCore: string[],
  secondarySegments: string[],
): string {
  const core = rawCore.map((s) => normalizeDisplayTypos(s).trim()).filter(Boolean);
  if (core.length === 0) return '';

  const s0 = stripDiacriticsLower(core[0]);
  const s1 = core[1] ? stripDiacriticsLower(core[1]) : '';

  // 1. CARNES BOVINAS: "Carne, bovina/boi, patinho, grelhado" -> "Patinho bovino grelhado"
  if (s0 === 'carne' && (s1 === 'bovina' || s1 === 'boi' || s1 === 'bovino')) {
    const rest = core.slice(2);
    if (rest.length === 0) {
      return 'Carne bovina';
    }
    const firstRestNorm = stripDiacriticsLower(rest[0]);
    if (isPrepOrStateSegment(rest[0]) || firstRestNorm.startsWith('com ')) {
      return `Carne bovina ${rest.map((r) => agreePrepWord(r, 'f')).join(' ')}`;
    }

    // Separa corte (ex.: "patinho", "acém moída", "alcatra") dos preparos/adjetivos
    const rawCut = rest[0];
    const cutNorm = stripDiacriticsLower(rawCut);
    const isFem =
      FEMININE_BEEF_CUTS.has(cutNorm) ||
      Array.from(FEMININE_BEEF_CUTS).some((fc) => cutNorm.startsWith(`${fc} `));
    const gender: 'm' | 'f' = isFem ? 'f' : 'm';
    const qualifier = gender === 'f' ? 'bovina' : 'bovino';

    // Se o corte traz adjetivo com gênero da palavra "Carne" (ex.: "acém moída" -> "acém moído")
    const cutParts = rawCut.split(/\s+/);
    let cutDisplay = rawCut;
    let inlineModifier = '';
    if (cutParts.length === 2 && /^(?:moid[oa]|picad[oa]|desfiad[oa])$/i.test(stripDiacriticsLower(cutParts[1]))) {
      cutDisplay = cutParts[0];
      inlineModifier = agreePrepWord(cutParts[1], gender);
    }

    const tailParts = rest.slice(1).map((seg) => agreePrepWord(seg, gender));
    const allTail = [inlineModifier, ...tailParts].filter(Boolean);
    return [capitalizeFirst(cutDisplay), qualifier, ...allTail].join(' ');
  }

  // 2. FRANGO: "Frango, peito, grelhado" / "Carne, frango, peito, filé, crua" -> "Peito de frango grelhado" / "Filé de peito de frango cru"
  if (s0 === 'frango' || (s0 === 'carne' && s1 === 'frango')) {
    const rest = s0 === 'carne' ? core.slice(2) : core.slice(1);
    if (rest.length === 0) return 'Frango';

    const firstNorm = stripDiacriticsLower(rest[0]);
    if (
      firstNorm === 'inteiro' ||
      firstNorm === 'caipira' ||
      firstNorm === 'empanado' ||
      isPrepOrStateSegment(rest[0]) ||
      firstNorm.startsWith('com ')
    ) {
      return `Frango ${rest.map((r) => agreePrepWord(r, 'm')).join(' ')}`;
    }

    // "peito, filé, crua" -> "Filé de peito de frango cru"
    const cut = rest[0];
    const cutNorm = stripDiacriticsLower(cut);
    let head: string;
    let tailStart = 1;
    let gender: 'm' | 'f' = FEMININE_GENERAL_CUTS.has(cutNorm) ? 'f' : 'm';

    if (rest[1] && /^fil[eé]$/i.test(stripDiacriticsLower(rest[1]))) {
      head = `Filé de ${lowerFirstPreservingAcronym(cut)} de frango`;
      tailStart = 2;
      gender = 'm';
    } else if (/^fil[eé]\b/i.test(cutNorm)) {
      head = `${capitalizeFirst(cut)} de frango`;
      gender = 'm';
    } else {
      head = `${capitalizeFirst(cut)} de frango`;
    }

    const tail = rest.slice(tailStart).map((seg) => agreePrepWord(seg, gender));
    return [head, ...tail].join(' ');
  }

  // 3. PORCO / SUÍNO: "Porco, bisteca, grelhada" / "Carne, porco, lombo, assado" -> "Bisteca de porco grelhada"
  if (s0 === 'porco' || (s0 === 'carne' && s1 === 'porco')) {
    const rest = s0 === 'carne' ? core.slice(2) : core.slice(1);
    if (rest.length === 0) return 'Carne de porco';

    if (isPrepOrStateSegment(rest[0]) || stripDiacriticsLower(rest[0]).startsWith('com ')) {
      return `Carne de porco ${rest.map((r) => agreePrepWord(r, 'f')).join(' ')}`;
    }

    const cut = rest[0];
    const cutNorm = stripDiacriticsLower(cut);
    const gender: 'm' | 'f' = FEMININE_GENERAL_CUTS.has(cutNorm) ? 'f' : 'm';
    const tail = rest.slice(1).map((seg) => agreePrepWord(seg, gender));
    return [`${capitalizeFirst(cut)} de porco`, ...tail].join(' ');
  }

  // 4. OUTRAS CARNES: "Carne, avestruz, coxa interna, crua" -> "Coxa interna de avestruz crua"
  if (s0 === 'carne' && core.length >= 2) {
    const animal = core[1];
    const animalNorm = stripDiacriticsLower(animal);
    if (animalNorm === 'seca' || animalNorm === 'de sol' || animalNorm === 'moida') {
      return `Carne ${core.slice(1).join(' ')}`;
    }
    const rest = core.slice(2);
    if (rest.length === 0) {
      return joinWithDe('Carne', animal);
    }
    if (isPrepOrStateSegment(rest[0]) || stripDiacriticsLower(rest[0]).startsWith('com ')) {
      return `${joinWithDe('Carne', animal)} ${rest.map((r) => agreePrepWord(r, 'f')).join(' ')}`;
    }
    const cut = rest[0];
    const cutNorm = stripDiacriticsLower(cut);
    const gender: 'm' | 'f' = FEMININE_GENERAL_CUTS.has(cutNorm) ? 'f' : 'm';
    const tail = rest.slice(1).map((seg) => agreePrepWord(seg, gender));
    return [`${capitalizeFirst(cut)} de ${lowerFirstPreservingAcronym(animal)}`, ...tail].join(' ');
  }

  // 5. PEIXES, CRUSTÁCEOS E MOLUSCOS
  if (s0 === 'peixe' || s0 === 'crustaceo' || s0 === 'molusco') {
    const rest = core.slice(1);
    if (rest.length === 0) return capitalizeFirst(core[0]);
    if (stripDiacriticsLower(rest[0]) === 'sticks') {
      return `Peixe sticks ${rest.slice(1).join(' ')}`.trim();
    }
    const species = rest[0];
    const afterSpecies = rest.slice(1);
    if (afterSpecies.length > 0 && /^fil[eé]$/i.test(stripDiacriticsLower(afterSpecies[0]))) {
      const tail = afterSpecies.slice(1).map((seg) => agreePrepWord(seg, 'm'));
      return [`Filé de ${lowerFirstPreservingAcronym(species)}`, ...tail].join(' ');
    }
    return [capitalizeFirst(species), ...afterSpecies].join(' ');
  }

  // Peixe da TACO sem prefixo "Peixe": "Abadejo, filé, grelhado" / "Salmão, filé, grelhado"
  if (core.length >= 2 && /^fil[eé]$/i.test(s1)) {
    const tail = core.slice(2).map((seg) => agreePrepWord(seg, 'm'));
    return [`Filé de ${lowerFirstPreservingAcronym(core[0])}`, ...tail].join(' ');
  }

  // 6. PÃES: "Pão, trigo, francês" -> "Pão francês", "Pão, trigo, forma, integral" -> "Pão de forma integral"
  if (s0 === 'pao' && core.length >= 2) {
    const rest = core.slice(1);
    const filtered: string[] = [];
    for (const seg of rest) {
      const norm = stripDiacriticsLower(seg);
      if (norm === 'trigo' || norm === 'branco') {
        secondarySegments.push(seg);
      } else {
        filtered.push(seg);
      }
    }

    const hasFormaIdx = filtered.findIndex((seg) => stripDiacriticsLower(seg) === 'forma');
    if (hasFormaIdx >= 0) {
      const others = filtered.filter((_, idx) => idx !== hasFormaIdx);
      if (others.length === 0) return 'Pão de forma';
      // Ex.: ["aveia"] -> "Pão de forma de aveia"; ["integral"] -> "Pão de forma integral"
      const built = others.map((seg) => {
        const norm = stripDiacriticsLower(seg);
        if (/^(?:aveia|milho|centeio|gluten|soja|batata|abobora|linha[cç]a)$/.test(norm)) {
          return `de ${lowerFirstPreservingAcronym(seg)}`;
        }
        return seg;
      });
      return `Pão de forma ${built.join(' ')}`;
    }

    if (filtered.length === 0) return 'Pão';
    return `Pão ${filtered.join(' ')}`;
  }

  // 7. LEITE: "Leite, de vaca, integral" -> "Leite integral" (detalhe: "de vaca"), "Leite, de vaca, integral, pó" -> "Leite em pó integral"
  if (s0 === 'leite' && core.length >= 2) {
    const rest = core.slice(1);
    const filtered: string[] = [];
    let isPowder = false;

    for (const seg of rest) {
      const norm = stripDiacriticsLower(seg);
      if (norm === 'de vaca' || norm === 'vaca') {
        secondarySegments.push(norm === 'vaca' ? 'de vaca' : seg);
      } else if (norm === 'po' || norm === 'em po') {
        isPowder = true;
      } else {
        filtered.push(seg);
      }
    }

    if (isPowder) {
      return ['Leite em pó', ...filtered].join(' ');
    }
    if (filtered.length === 0) return 'Leite';
    return ['Leite', ...filtered].join(' ');
  }

  // 8. QUEIJO: "Queijo, requeijão, cremoso" -> "Requeijão cremoso"; "Queijo, minas, frescal" -> "Queijo minas frescal"
  if (s0 === 'queijo' && core.length >= 2) {
    if (s1 === 'requeijao' || s1 === 'ricota' || s1 === 'cottage' || s1 === 'petit suisse') {
      return [capitalizeFirst(core[1]), ...core.slice(2)].join(' ');
    }
    return core.join(' ');
  }

  // 9. OVO: "Ovo, de galinha, inteiro, cozido" -> "Ovo de galinha cozido" · "inteiro"
  if (s0 === 'ovo' && core.length >= 2) {
    const rest = core.slice(1);
    let origin = '';
    let part: string | null = null;
    const others: string[] = [];

    for (const seg of rest) {
      const norm = stripDiacriticsLower(seg);
      if (norm === 'de galinha' || norm === 'galinha') {
        origin = 'de galinha';
      } else if (norm === 'de codorna' || norm === 'codorna') {
        origin = 'de codorna';
      } else if (norm === 'inteiro') {
        secondarySegments.push('inteiro');
      } else if (norm === 'clara' || norm === 'gema') {
        part = capitalizeFirst(seg);
      } else {
        others.push(seg);
      }
    }

    if (part) {
      const tail = others.map((seg) => agreePrepWord(seg, 'f'));
      return [part, 'de ovo', origin, ...tail].filter(Boolean).join(' ');
    }
    const tail = others.map((seg) => agreePrepWord(seg, 'm'));
    return ['Ovo', origin, ...tail].filter(Boolean).join(' ');
  }

  // 10. ARROZ: "Arroz, polido, cozido" -> "Arroz cozido" · "polido"
  if (s0 === 'arroz' && core.length >= 2) {
    if (INVERTIBLE_DERIVATIVES.has(s1)) {
      const derivGender: 'm' | 'f' = FEMININE_DERIVATIVES.has(s1) ? 'f' : 'm';
      const tail = core.slice(2).map((seg) => agreePrepWord(seg, derivGender));
      return [`${capitalizeFirst(core[1])} de arroz`, ...tail].join(' ');
    }
    const rest = core.slice(1);
    const filtered: string[] = [];
    for (const seg of rest) {
      const norm = stripDiacriticsLower(seg);
      if (norm === 'polido') {
        secondarySegments.push('polido');
      } else {
        filtered.push(seg);
      }
    }
    return ['Arroz', ...filtered].join(' ');
  }

  // 11. AVEIA: "Aveia, flocos, crua" -> "Aveia em flocos crua"
  if (s0 === 'aveia' && core.length >= 2) {
    if (s1 === 'flocos') {
      return ['Aveia em flocos', ...core.slice(2)].join(' ');
    }
    if (INVERTIBLE_DERIVATIVES.has(s1)) {
      const derivGender: 'm' | 'f' = FEMININE_DERIVATIVES.has(s1) ? 'f' : 'm';
      const tail = core.slice(2).map((seg) => agreePrepWord(seg, derivGender));
      return [`${capitalizeFirst(core[1])} de aveia`, ...tail].join(' ');
    }
  }

  // 12. BEBIDAS / CHÁS / CAFÉS / SUCOS
  if (s0 === 'bebida' || s0 === 'bebida alcoolica') {
    const rest = core.slice(1);
    if (rest.length === 0) return capitalizeFirst(core[0]);
    const r0 = stripDiacriticsLower(rest[0]);
    if (r0 === 'cha' || r0 === 'infusao') {
      const afterTea = rest.slice(1);
      const nonInfusion: string[] = [];
      for (const seg of afterTea) {
        if (stripDiacriticsLower(seg) === 'infusao') {
          secondarySegments.push('infusão');
        } else {
          nonInfusion.push(seg);
        }
      }
      if (nonInfusion.length === 0) return r0 === 'cha' ? 'Chá' : 'Infusão';
      return joinWithDe(r0 === 'cha' ? 'Chá' : 'Infusão', nonInfusion[0]) +
        (nonInfusion.length > 1 ? ` ${nonInfusion.slice(1).join(' ')}` : '');
    }
    return [capitalizeFirst(rest[0]), ...rest.slice(1)].join(' ');
  }

  if (s0 === 'suco natural' && core.length >= 2) {
    return [joinWithDe('Suco natural', core[1]), ...core.slice(2)].join(' ');
  }

  if (s0 === 'suco' && core.length >= 2) {
    const rest = core.slice(1);
    const aux: string[] = [];
    const main: string[] = [];
    for (const seg of rest) {
      const norm = stripDiacriticsLower(seg);
      if (norm === 'concentrado' || norm === 'preparado' || norm === 'polpa') {
        aux.push(seg);
      } else {
        main.push(seg);
      }
    }
    if (main.length > 0) {
      for (const a of aux) secondarySegments.push(a);
      if (stripDiacriticsLower(main[0]) === 'integral' && main.length >= 2) {
        return [joinWithDe('Suco integral', main[1]), ...main.slice(2)].join(' ');
      }
      return [joinWithDe('Suco', main[0]), ...main.slice(1)].join(' ');
    }
  }

  // 13. SANDUÍCHES, SALADAS, TORRADAS, BOLOS, BISCOITOS, SOPAS
  if ((s0 === 'sanduiche' || s0 === 'salada' || s0 === 'torrada') && core.length >= 2) {
    const firstPart = joinWithDe(capitalizeFirst(core[0]), core[1]);
    return [firstPart, ...core.slice(2)].join(' ');
  }

  if (s0 === 'bolo' && core.length >= 2) {
    if (stripDiacriticsLower(core[1]) === 'mistura para') {
      return ['Mistura para bolo', ...core.slice(2)].join(' ');
    }
    const head = joinWithDe('Bolo', core[1]);
    const tail = core.slice(2).map((seg) => {
      const norm = stripDiacriticsLower(seg);
      if (norm.startsWith('recheio ')) return `com ${seg}`;
      return seg;
    });
    return [head, ...tail].join(' ');
  }

  if (s0 === 'biscoito' && core.length >= 2) {
    const rest = core.slice(1);
    const filtered: string[] = [];
    for (const seg of rest) {
      const norm = stripDiacriticsLower(seg);
      if ((norm === 'doce' || norm === 'salgado') && rest.length > 1) {
        secondarySegments.push(seg);
      } else {
        filtered.push(seg);
      }
    }
    if (filtered.length === 1 && /^(?:arroz|polvilho|aveia|milho|agua e sal)/.test(stripDiacriticsLower(filtered[0]))) {
      return joinWithDe('Biscoito', filtered[0]);
    }
    return ['Biscoito', ...filtered].join(' ');
  }

  // 14. DERIVADOS NOMINAIS GENÉRICOS ("Abacaxi, polpa" -> "Polpa de abacaxi", "Feijão, broto, cru" -> "Broto de feijão cru")
  if (core.length >= 2 && INVERTIBLE_DERIVATIVES.has(s1)) {
    const derivGender: 'm' | 'f' | null = FEMININE_DERIVATIVES.has(s1)
      ? 'f'
      : MASCULINE_DERIVATIVES.has(s1)
        ? 'm'
        : null;
    const tail = derivGender
      ? core.slice(2).map((seg) => agreePrepWord(seg, derivGender))
      : core.slice(2);
    return [
      `${capitalizeFirst(core[1])} de ${lowerFirstPreservingAcronym(core[0])}`,
      ...tail,
    ].join(' ');
  }

  // 15. MACARRÃO: "Macarrão, trigo, cozido" -> "Macarrão cozido" · "trigo"; "Macarrão, arroz, cozido" -> "Macarrão de arroz cozido"
  if (s0 === 'macarrao' && core.length >= 2) {
    if (s1 === 'trigo') {
      secondarySegments.push('trigo');
      return ['Macarrão', ...core.slice(2)].join(' ');
    }
    if (s1 === 'arroz' || s1 === 'milho') {
      return [joinWithDe('Macarrão', core[1]), ...core.slice(2)].join(' ');
    }
  }

  // 16. FALLBACK NATURAL SEM VÍRGULAS CATALOGRÁFICAS
  return core.join(' ');
}

/**
 * Remove eventuais vírgulas residuais dentro de um único segmento do `primaryName`
 * (ex.: "(aipim, macaxeira)" -> "(aipim / macaxeira)" ou listas longas separadas por vírgula),
 * garantindo 0 vírgulas catalográficas no título principal sem perder significado.
 */
function sanitizePrimaryCommas(primary: string): string {
  if (!primary.includes(',')) {
    return primary.replace(/\s{2,}/g, ' ').trim();
  }
  return primary
    .replace(/\(([^()]+)\)/g, (_, inner: string) => `(${inner.replace(/,\s*/g, ' / ')})`)
    .replace(/,\s*/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function isRedundantAsciiEchoSegment(segment: string, previousSegments: string[]): boolean {
  const segNorm = stripDiacriticsLower(segment);
  if (!segNorm || segNorm.split(/\s+/).length < 3) return false;
  // Detecta caudas duplicadas da TBCA (ex.: "...suco concentrado preparado uva acucar")
  const prevTokens = new Set(
    stripDiacriticsLower(previousSegments.join(' '))
      .replace(/[^a-z0-9\s]+/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length > 2),
  );
  const segTokens = segNorm
    .replace(/[^a-z0-9\s]+/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2);
  if (segTokens.length < 3) return false;
  const matched = segTokens.filter((t) => prevTokens.has(t)).length;
  return matched === segTokens.length;
}

function computeFoodDisplay(input: FoodPresentationInput): FoodDisplayInfo {
  const originalName = input.name;
  const prepInfo = detectPreparationInfo(originalName, input.preparation);

  // Alimentos personalizados, suplementos legados, estimativas IA e itens TNIB: preserva integralmente o nome curado
  if (
    input.source === 'custom' ||
    input.source === 'supplement' ||
    input.source === 'ai_estimated' ||
    input.source === 'tnib'
  ) {
    const trimmedName = originalName.trim();
    const notes = input.brandOrNotes?.trim() || null;
    return {
      primaryName: trimmedName || originalName,
      secondaryDetails: notes,
      scientificName: null,
      originalName,
      isPreparedComposite: false,
      preparationState: input.source === 'supplement' ? 'neutral' : prepInfo.state,
      preparationLabel:
        input.source === 'ai_estimated' || input.source === 'tnib' ? prepInfo.label : null,
    };
  }

  // 1. Remove parênteses estatísticos de laboratório e normaliza pontuação/abreviações
  const withoutStats = stripStatisticalParentheticals(originalName);
  const cleaned = cleanTelegraphicNotation(withoutStats);

  // 2. Separa em segmentos de vírgula (fora de parênteses) e extrai nomes científicos
  const rawSegments = splitTopLevelCommas(cleaned);
  const contentSegments: string[] = [];
  const scientificParts: string[] = [];

  for (let i = 0; i < rawSegments.length; i += 1) {
    const seg = rawSegments[i];
    if (i > 0 && isScientificTaxonSegment(seg)) {
      scientificParts.push(seg);
    } else if (i > 1 && isRedundantAsciiEchoSegment(seg, contentSegments)) {
      // Ignora caudas duplicadas em ASCII puro da TBCA
      continue;
    } else {
      contentSegments.push(seg);
    }
  }

  if (contentSegments.length === 0) {
    return {
      primaryName: originalName,
      secondaryDetails: null,
      scientificName: null,
      originalName,
      isPreparedComposite: false,
      preparationState: prepInfo.state,
      preparationLabel: prepInfo.label,
    };
  }

  const isPreparedComposite = detectPreparedComposite(contentSegments);
  const firstContentNorm = stripDiacriticsLower(contentSegments[0]);
  const isPaoFrancesBase = firstContentNorm === 'pao frances';
  const hasCollapsiblePrefix =
    firstContentNorm === 'carne' ||
    firstContentNorm === 'peixe' ||
    firstContentNorm === 'crustaceo' ||
    firstContentNorm === 'molusco' ||
    firstContentNorm === 'bebida' ||
    firstContentNorm === 'bebida alcoolica';
  const maxCoreSegments = hasCollapsiblePrefix ? 5 : 4;

  const coreSegments: string[] = [contentSegments[0]];
  const secondarySegments: string[] = [];
  let nonBasicAdditionCount = 0;
  let seenNonBasicComSegment = false;

  for (let i = 1; i < contentSegments.length; i += 1) {
    const { base: withoutParen, extracted: extractedParen } = extractInlineCookingParen(
      contentSegments[i],
    );
    if (extractedParen) {
      secondarySegments.push(normalizeDisplayTypos(extractedParen));
    }

    const { base, extracted: extractedTime } = extractCookingTimeSlash(withoutParen);
    if (extractedTime) {
      secondarySegments.push(extractedTime);
    }

    const baseNorm = stripDiacriticsLower(base);

    // Qualificadores redundantes logo após "Pão francês" (ex.: "trigo", "branco")
    if (isPaoFrancesBase && (baseNorm === 'trigo' || baseNorm === 'branco')) {
      secondarySegments.push(base);
      continue;
    }

    // Modificadores secundários de cocção, tempero, casca/pele/gordura, classificação técnica ou marca
    if (isSecondaryModifierSegment(base)) {
      secondarySegments.push(normalizeDisplayTypos(base));
      continue;
    }

    // Em preparações com coberturas/recheios ("Sanduíche, baguete, com queijo muçarela, alface, tomate e presunto"),
    // mantém a 1ª adição no nome principal e desloca os ingredientes adicionais para secondaryDetails
    if (seenNonBasicComSegment && !isPrepOrStateSegment(base)) {
      secondarySegments.push(normalizeDisplayTypos(base));
      continue;
    }

    if (baseNorm.startsWith('com ') && !isCookingAdditionModifier(baseNorm)) {
      nonBasicAdditionCount += 1;
      seenNonBasicComSegment = true;
      if (nonBasicAdditionCount > 1 && coreSegments.length >= 2) {
        secondarySegments.push(normalizeDisplayTypos(base));
        continue;
      }
    }

    // Limite conservador de extensão: mantém o núcleo conciso (preservando sempre estado de preparo)
    if (coreSegments.length >= maxCoreSegments && !isPrepOrStateSegment(base)) {
      secondarySegments.push(normalizeDisplayTypos(base));
      continue;
    }

    coreSegments.push(base);
  }

  const naturalized = naturalizeCoreSegments(coreSegments, secondarySegments);
  const primaryName = sanitizePrimaryCommas(naturalized) || originalName;
  const dedupedSecondary = Array.from(new Set(secondarySegments.filter(Boolean)));
  const secondaryDetails = dedupedSecondary.length > 0 ? dedupedSecondary.join(' · ') : null;
  const scientificName = scientificParts.length > 0 ? scientificParts.join(', ') : null;

  return {
    primaryName,
    secondaryDetails,
    scientificName,
    originalName,
    isPreparedComposite,
    preparationState: prepInfo.state,
    preparationLabel: prepInfo.label,
  };
}

/**
 * Formata um alimento de forma pura, determinística e não destrutiva, com cache em memória
 * para evitar recomputação durante renderizações e buscas.
 */
export function formatFoodDisplay(
  food: Pick<CatalogFood, 'name' | 'source' | 'brandOrNotes' | 'preparation'> | FoodPresentationInput,
): FoodDisplayInfo {
  const cacheKey = `${food.source}|${food.name}|${food.brandOrNotes ?? ''}|${food.preparation ?? ''}`;
  const cached = displayCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const computed = computeFoodDisplay({
    name: food.name,
    source: food.source,
    brandOrNotes: food.brandOrNotes,
    preparation: food.preparation,
  });

  // Proteção simples contra crescimento ilimitado em sessões longas com edições de custom foods
  if (displayCache.size > 6000) {
    displayCache.clear();
  }
  displayCache.set(cacheKey, computed);
  return computed;
}
