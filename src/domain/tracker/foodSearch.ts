import { formatFoodDisplay, type FoodDisplayInfo } from '@/domain/tracker/foodPresentation';
import { resolveFoodEnergy } from '@/domain/tracker/tacoCalculator';
import type { CatalogFood, CustomFood, FoodSource, TacoFood, TbcaFood } from '@/domain/types';

export interface ParsedFoodSearchQuery {
  raw: string;
  normalizedPhrase: string;
  meaningfulPhrase: string;
  singularPhrase: string;
  rawTokens: string[];
  meaningfulTokens: string[];
  singularTokens: string[];
  requestsComposite: boolean;
}

export interface FoodSearchIndexEntry {
  id: string;
  source: FoodSource;
  display: FoodDisplayInfo;
  isLoggable: boolean;
  primaryPhrase: string;
  primaryMeaningfulPhrase: string;
  primarySingularPhrase: string;
  primaryTokens: string[];
  primarySingularTokens: string[];
  primaryTokenSet: Set<string>;
  primarySingularTokenSet: Set<string>;
  fullPhrase: string;
  fullMeaningfulPhrase: string;
  fullSingularPhrase: string;
  fullTokens: string[];
  fullSingularTokens: string[];
  fullTokenSet: Set<string>;
  fullSingularTokenSet: Set<string>;
  allBlob: string;
  allSingularBlob: string;
  primaryLength: number;
  secondaryLength: number;
  sortName: string;
}

const ptBrCollator = new Intl.Collator('pt-BR');

/**
 * Stopwords puramente gramaticais em português (filtradas apenas quando restar >= 1 token significativo).
 * Mantém "com" e "sem" explicitamente para respeitar buscas como "pão francês com manteiga" ou "leite sem lactose".
 */
const PT_BR_STOPWORDS = new Set<string>([
  'de',
  'da',
  'do',
  'das',
  'dos',
  'e',
  'em',
  'a',
  'o',
  'as',
  'os',
  'ao',
  'aos',
  'para',
  'no',
  'na',
  'nos',
  'nas',
]);

/**
 * Correções ortográficas evidentes (sem equivalências semânticas nesta versão).
 * Inclui "mingnon" -> "mignon" para contornar o erro tipográfico oficial na TACO #379.
 */
const ORTHOGRAPHIC_EQUIVALENTS: Record<string, string> = {
  mussarela: 'mucarela',
  mozarela: 'mucarela',
  mozzarella: 'mucarela',
  yogurte: 'iogurte',
  iogurt: 'iogurte',
  mingnon: 'mignon',
  hamburgue: 'hamburguer',
  cheeseburguer: 'cheeseburger',
  cuzcuz: 'cuscuz',
  esfirra: 'esfiha',
  quibe: 'kibe',
  strogonoff: 'estrogonofe',
};

/**
 * Palavras invariantes terminadas em "s" que NÃO devem ter o "s" final removido.
 */
const INVARIANT_S_WORDS = new Set<string>([
  'frances',
  'ingles',
  'portugues',
  'japones',
  'chines',
  'holandes',
  'minas',
  'simples',
  'arroz',
  'cuscuz',
  'hummus',
  'homus',
  'mais',
  'menos',
  'tres',
  'dois',
  'seis',
  'depois',
  'antes',
  'atras',
  'gases',
  'lapis',
  'pires',
  'onibus',
  'chips',
  'nuggets',
  'flakes',
  'loops',
  'bits',
  'mix',
  'fitness',
  'paris',
  'pilsen',
  'mousse',
  'anis',
  'tapioca',
  'acai',
  'frescal',
  'integral',
  'natural',
  'animal',
  'vegetal',
  'mineral',
  'tradicional',
  'artesanal',
  'industrial',
  'original',
  'especial',
  'parcial',
]);

/**
 * Palavras na consulta que sinalizam intenção explícita por uma preparação composta.
 */
const COMPOSITE_QUERY_TERMS = new Set<string>([
  'com',
  'sanduiche',
  'torrada',
  'salada',
  'tapioca',
  'croissant',
  'empada',
  'empadinha',
  'coxinha',
  'pastel',
  'pizza',
  'lasanha',
  'hamburguer',
  'bolo',
  'torta',
  'sopa',
  'caldo',
  'molho',
  'vitamina',
  'macarrao',
  'pudim',
  'mousse',
  'brigadeiro',
  'panqueca',
  'esfiha',
  'kibe',
  'risoto',
  'estrogonofe',
  'escondidinho',
  'farofa',
  'omelete',
  'crepioca',
  'feijoada',
  'moqueca',
  'bombom',
  'sorvete',
  'picole',
  'mingau',
  'biscoito',
  'bolacha',
  'recheado',
  'recheada',
  'misto',
  'quente',
]);

/**
 * Cache compartilhado de índices pré-computados por `food.id` (alimentado 1x no loadCatalog
 * de TacoFoodRepository e TbcaFoodRepository, eliminando regex/parsing por tecla).
 */
const sharedCatalogIndex = new Map<string, FoodSearchIndexEntry>();

/**
 * Cache leve para alimentos personalizados por referência de objeto (evita re-parsing durante digitação).
 */
const customFoodIndexCache = new WeakMap<CustomFood, FoodSearchIndexEntry>();

export function canonicalizeSearchToken(token: string): string {
  return ORTHOGRAPHIC_EQUIVALENTS[token] ?? token;
}

/**
 * Singularização conservadora para termos em português (PT-BR).
 * Preserva palavras invariantes como "frances", "ingles", "minas", "simples" e "arroz".
 */
export function singularizePtBr(token: string): string {
  const canonical = canonicalizeSearchToken(token);
  if (canonical.length < 4 || INVARIANT_S_WORDS.has(canonical)) {
    return canonical;
  }

  if (/(?:oes|aes|aos)$/.test(canonical)) {
    return `${canonical.slice(0, -3)}ao`;
  }
  if (canonical.length >= 5 && canonical.endsWith('eis')) {
    return `${canonical.slice(0, -3)}el`;
  }
  if (canonical.length >= 5 && canonical.endsWith('ais')) {
    return `${canonical.slice(0, -3)}al`;
  }
  if (canonical.length >= 5 && canonical.endsWith('ois')) {
    return `${canonical.slice(0, -3)}ol`;
  }
  if (canonical.length >= 4 && canonical.endsWith('ns')) {
    return `${canonical.slice(0, -2)}m`;
  }
  if (canonical.length >= 5 && /(?:res|zes)$/.test(canonical)) {
    return canonical.slice(0, -2);
  }
  if (/[aeiou]s$/.test(canonical)) {
    return canonical.slice(0, -1);
  }

  return canonical;
}

/**
 * Normaliza uma frase para busca: remove acentos, expande "c/" e "s/",
 * substitui pontuação por espaço e aplica equivalências ortográficas evidentes.
 */
export function normalizeSearchPhrase(text: string): string {
  const cleaned = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/(^|[\s,(])c\/\s*/g, '$1com ')
    .replace(/(^|[\s,(])s\/\s*/g, '$1sem ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

  if (!cleaned) return '';
  return cleaned
    .split(' ')
    .filter(Boolean)
    .map(canonicalizeSearchToken)
    .join(' ');
}

function extractMeaningfulTokens(tokens: string[]): string[] {
  const filtered = tokens.filter((token) => !PT_BR_STOPWORDS.has(token));
  return filtered.length > 0 ? filtered : tokens;
}

export function parseFoodSearchQuery(rawQuery: string): ParsedFoodSearchQuery {
  const normalizedPhrase = normalizeSearchPhrase(rawQuery);
  const rawTokens = normalizedPhrase ? normalizedPhrase.split(' ') : [];
  const meaningfulTokens = extractMeaningfulTokens(rawTokens);
  const singularTokens = meaningfulTokens.map(singularizePtBr);
  const requestsComposite = rawTokens.some((token) => {
    const singular = singularizePtBr(token);
    return COMPOSITE_QUERY_TERMS.has(token) || COMPOSITE_QUERY_TERMS.has(singular);
  });

  return {
    raw: rawQuery,
    normalizedPhrase,
    meaningfulPhrase: meaningfulTokens.join(' '),
    singularPhrase: singularTokens.join(' '),
    rawTokens,
    meaningfulTokens,
    singularTokens,
    requestsComposite,
  };
}

export interface IndexableFoodSource {
  id: string;
  source: FoodSource;
  name: string;
  category: string;
  preparation?: string | null;
  brandOrNotes?: string | null;
  servingLabel?: string | null;
  codeToken?: string | null;
  isLoggable: boolean;
}

export function buildFoodSearchIndexEntry(input: IndexableFoodSource): FoodSearchIndexEntry {
  const display = formatFoodDisplay({
    name: input.name,
    source: input.source,
    brandOrNotes: input.brandOrNotes,
    preparation: input.preparation,
  });

  const primaryPhrase = normalizeSearchPhrase(display.primaryName);
  const primaryRawTokens = primaryPhrase ? primaryPhrase.split(' ') : [];
  const primaryTokens = extractMeaningfulTokens(primaryRawTokens);
  const primarySingularTokens = primaryTokens.map(singularizePtBr);
  const primaryMeaningfulPhrase = primaryTokens.join(' ');
  const primarySingularPhrase = primarySingularTokens.join(' ');

  const fullText = display.secondaryDetails
    ? `${display.primaryName} ${display.secondaryDetails}`
    : display.primaryName;
  const fullPhrase = normalizeSearchPhrase(fullText);
  const fullRawTokens = fullPhrase ? fullPhrase.split(' ') : [];
  const fullTokens = extractMeaningfulTokens(fullRawTokens);
  const fullSingularTokens = fullTokens.map(singularizePtBr);
  const fullMeaningfulPhrase = fullTokens.join(' ');
  const fullSingularPhrase = fullSingularTokens.join(' ');

  const extraText = [
    display.originalName,
    display.secondaryDetails ?? '',
    display.scientificName ?? '',
    input.category,
    input.preparation ?? '',
    input.brandOrNotes ?? '',
    input.servingLabel ?? '',
    input.codeToken ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  const allBlob = normalizeSearchPhrase(`${fullText} ${extraText}`);
  const allBlobTokens = allBlob ? allBlob.split(' ') : [];
  const allSingularBlob = allBlobTokens.map(singularizePtBr).join(' ');

  return {
    id: input.id,
    source: input.source,
    display,
    isLoggable: input.isLoggable,
    primaryPhrase,
    primaryMeaningfulPhrase,
    primarySingularPhrase,
    primaryTokens,
    primarySingularTokens,
    primaryTokenSet: new Set(primaryTokens),
    primarySingularTokenSet: new Set(primarySingularTokens),
    fullPhrase,
    fullMeaningfulPhrase,
    fullSingularPhrase,
    fullTokens,
    fullSingularTokens,
    fullTokenSet: new Set(fullTokens),
    fullSingularTokenSet: new Set(fullSingularTokens),
    allBlob,
    allSingularBlob,
    primaryLength: display.primaryName.length,
    secondaryLength: display.secondaryDetails?.length ?? 0,
    sortName: display.primaryName,
  };
}

export function indexTacoFood(food: TacoFood): FoodSearchIndexEntry {
  const existing = sharedCatalogIndex.get(food.id);
  if (existing) return existing;

  const entry = buildFoodSearchIndexEntry({
    id: food.id,
    source: 'taco',
    name: food.name,
    category: food.category,
    preparation: food.preparation,
    codeToken: `taco ${food.tacoCode}`,
    isLoggable: resolveFoodEnergy(food).isLoggable,
  });
  sharedCatalogIndex.set(food.id, entry);
  return entry;
}

export function indexTbcaFood(food: TbcaFood): FoodSearchIndexEntry {
  const existing = sharedCatalogIndex.get(food.id);
  if (existing) return existing;

  const entry = buildFoodSearchIndexEntry({
    id: food.id,
    source: 'tbca',
    name: food.name,
    category: food.category,
    preparation: food.preparation,
    codeToken: `tbca ${food.tbcaCode}`,
    isLoggable: resolveFoodEnergy(food).isLoggable,
  });
  sharedCatalogIndex.set(food.id, entry);
  return entry;
}

export function indexCustomFood(food: CustomFood): FoodSearchIndexEntry {
  const cached = customFoodIndexCache.get(food);
  if (cached) return cached;

  const entry = buildFoodSearchIndexEntry({
    id: food.id,
    source: 'custom',
    name: food.name,
    category: food.category,
    brandOrNotes: food.brandOrNotes,
    servingLabel: food.servingLabel,
    isLoggable: true,
  });
  customFoodIndexCache.set(food, entry);
  return entry;
}

export function getCatalogFoodIndexEntry(food: CatalogFood): FoodSearchIndexEntry {
  if (food.source !== 'custom') {
    const cached = sharedCatalogIndex.get(food.id);
    if (cached) return cached;
  }

  return buildFoodSearchIndexEntry({
    id: food.id,
    source: food.source,
    name: food.name,
    category: food.category,
    preparation: food.preparation,
    brandOrNotes: food.brandOrNotes,
    servingLabel: food.servingLabel,
    codeToken:
      food.source === 'tbca'
        ? `tbca ${food.tbcaCode ?? ''}`
        : food.source === 'taco'
          ? `taco ${food.tacoCode ?? ''}`
          : null,
    isLoggable: resolveFoodEnergy(food).isLoggable,
  });
}

function tokenMatchesList(
  token: string,
  singularToken: string,
  exactSet: Set<string>,
  singularSet: Set<string>,
  tokens: string[],
  singularTokens: string[],
): 'exact' | 'singular' | 'prefix' | null {
  if (exactSet.has(token)) return 'exact';
  if (singularSet.has(singularToken)) return 'singular';
  if (
    tokens.some((candidate) => candidate.startsWith(token)) ||
    singularTokens.some((candidate) => candidate.startsWith(singularToken))
  ) {
    return 'prefix';
  }
  return null;
}

function tokensAppearInOrder(
  queryTokens: string[],
  querySingularTokens: string[],
  targetTokens: string[],
  targetSingularTokens: string[],
): boolean {
  let cursor = 0;
  for (let i = 0; i < queryTokens.length; i += 1) {
    const qt = queryTokens[i];
    const qst = querySingularTokens[i];
    let found = -1;
    for (let j = cursor; j < targetTokens.length; j += 1) {
      if (
        targetTokens[j] === qt ||
        targetSingularTokens[j] === qst ||
        targetTokens[j].startsWith(qt) ||
        targetSingularTokens[j].startsWith(qst)
      ) {
        found = j;
        break;
      }
    }
    if (found < 0) return false;
    cursor = found + 1;
  }
  return true;
}

function hasAllTokensSetEquality(
  querySingularTokens: string[],
  targetSingularTokens: string[],
): boolean {
  if (querySingularTokens.length === 0 || querySingularTokens.length !== targetSingularTokens.length) {
    return false;
  }
  const targetCounts = new Map<string, number>();
  for (const t of targetSingularTokens) {
    targetCounts.set(t, (targetCounts.get(t) ?? 0) + 1);
  }
  for (const qt of querySingularTokens) {
    const remaining = targetCounts.get(qt) ?? 0;
    if (remaining <= 0) return false;
    targetCounts.set(qt, remaining - 1);
  }
  return true;
}

/**
 * Verifica se o alimento corresponde a todos os tokens significativos da consulta
 * (incluindo correspondência por acento normalizado, singular/plural e prefixo em digitação).
 */
export function matchesFoodSearchEntry(
  entry: FoodSearchIndexEntry,
  query: ParsedFoodSearchQuery,
): boolean {
  if (query.meaningfulTokens.length === 0) return true;

  for (let i = 0; i < query.meaningfulTokens.length; i += 1) {
    const token = query.meaningfulTokens[i];
    const singular = query.singularTokens[i];
    if (!entry.allBlob.includes(token) && !entry.allSingularBlob.includes(singular)) {
      return false;
    }
  }
  return true;
}

/**
 * Calcula pontuação de relevância seguindo estritamente a hierarquia de 6 níveis:
 * 1. Correspondência exata com o nome principal (`600`)
 * 2. Correspondência exata com o nome completo (`500`)
 * 3. Nome principal começa com o termo pesquisado (`420` simples / `360` preparação)
 * 4. Correspondência parcial com o nome principal (`300` simples / `220` preparação quando solicitado)
 * 5. Preparações e variações compostas que contenham o alimento (`170`)
 * 6. Correspondências em informações complementares, categoria, marca ou código (`100`)
 */
export function scoreFoodSearchEntry(
  entry: FoodSearchIndexEntry,
  query: ParsedFoodSearchQuery,
): number {
  const availabilityBoost = entry.isLoggable ? 0 : -500;

  if (query.meaningfulTokens.length === 0) {
    const sourceOrder = entry.source === 'custom' ? 30 : entry.source === 'taco' ? 20 : 10;
    return sourceOrder + availabilityBoost;
  }

  const isCompositePenaltyActive = entry.display.isPreparedComposite && !query.requestsComposite;

  // Avalia qualidade de correspondência no nome principal
  let allInPrimary = true;
  let allExactInPrimary = true;
  for (let i = 0; i < query.meaningfulTokens.length; i += 1) {
    const matchKind = tokenMatchesList(
      query.meaningfulTokens[i],
      query.singularTokens[i],
      entry.primaryTokenSet,
      entry.primarySingularTokenSet,
      entry.primaryTokens,
      entry.primarySingularTokens,
    );
    if (!matchKind) {
      allInPrimary = false;
      allExactInPrimary = false;
      break;
    }
    if (matchKind !== 'exact') {
      allExactInPrimary = false;
    }
  }

  // Nível 1: Correspondência exata com o nome principal do alimento
  const isExactPrimary =
    entry.primaryPhrase === query.normalizedPhrase ||
    entry.primaryMeaningfulPhrase === query.meaningfulPhrase ||
    entry.primarySingularPhrase === query.singularPhrase ||
    hasAllTokensSetEquality(query.singularTokens, entry.primarySingularTokens);

  // Nível 2: Correspondência exata com o nome completo limpo
  const isExactFull =
    !isExactPrimary &&
    (entry.fullPhrase === query.normalizedPhrase ||
      entry.fullMeaningfulPhrase === query.meaningfulPhrase ||
      entry.fullSingularPhrase === query.singularPhrase ||
      hasAllTokensSetEquality(query.singularTokens, entry.fullSingularTokens));

  // Nível 3: Nome principal começa com o termo pesquisado
  const startsPrimary =
    entry.primaryPhrase.startsWith(query.normalizedPhrase) ||
    entry.primaryMeaningfulPhrase.startsWith(query.meaningfulPhrase) ||
    entry.primarySingularPhrase.startsWith(query.singularPhrase);

  let tierScore = 100; // Nível 6: descrições/informações complementares/categoria/código

  if (isExactPrimary) {
    tierScore = 600;
  } else if (isExactFull) {
    tierScore = 500;
  } else if (startsPrimary) {
    tierScore = isCompositePenaltyActive ? 360 : 420;
  } else if (allInPrimary) {
    if (isCompositePenaltyActive) {
      // Nível 5: preparações/pratos compostos que contêm o alimento pesquisado (ex.: Sanduíche, Tapioca, Torrada)
      tierScore = 170;
    } else {
      // Nível 4: correspondência parcial no nome principal (ex.: "peito de frango" -> "Frango, peito, grelhado")
      tierScore = 300;
    }
  } else {
    // Verifica se todos os tokens estão no nome completo (ex.: alimento + complemento)
    let allInFull = true;
    for (let i = 0; i < query.meaningfulTokens.length; i += 1) {
      const matchKind = tokenMatchesList(
        query.meaningfulTokens[i],
        query.singularTokens[i],
        entry.fullTokenSet,
        entry.fullSingularTokenSet,
        entry.fullTokens,
        entry.fullSingularTokens,
      );
      if (!matchKind) {
        allInFull = false;
        break;
      }
    }

    if (allInFull) {
      tierScore = isCompositePenaltyActive ? 150 : 210;
    }
  }

  // Bônus finos dentro do mesmo nível (nunca invertendo a hierarquia entre níveis)
  let fineBonus = 0;
  if (
    entry.primaryTokens.length > 0 &&
    (entry.primaryTokens[0] === query.meaningfulTokens[0] ||
      entry.primarySingularTokens[0] === query.singularTokens[0])
  ) {
    // Prioriza alimentos cujo termo principal de abertura coincide com a busca
    // (ex.: "Leite vaca integral" acima de "Coalhada leite integral")
    fineBonus += 20;
  }
  if (
    entry.primaryPhrase.includes(query.normalizedPhrase) ||
    entry.primaryMeaningfulPhrase.includes(query.meaningfulPhrase)
  ) {
    fineBonus += 15;
  }
  if (allExactInPrimary) {
    fineBonus += 12;
  }
  if (
    allInPrimary &&
    tokensAppearInOrder(
      query.meaningfulTokens,
      query.singularTokens,
      entry.primaryTokens,
      entry.primarySingularTokens,
    )
  ) {
    fineBonus += 8;
  }
  if (entry.source === 'custom') {
    fineBonus += 5;
  }

  return tierScore + fineBonus + availabilityBoost;
}

export function compareScoredFoodEntries(
  a: { entry: FoodSearchIndexEntry; score: number },
  b: { entry: FoodSearchIndexEntry; score: number },
  hasQuery: boolean,
): number {
  const scoreDiff = b.score - a.score;
  if (scoreDiff !== 0) return scoreDiff;

  if (hasQuery) {
    const primaryLenDiff = a.entry.primaryLength - b.entry.primaryLength;
    if (primaryLenDiff !== 0) return primaryLenDiff;

    const secondaryLenDiff = a.entry.secondaryLength - b.entry.secondaryLength;
    if (secondaryLenDiff !== 0) return secondaryLenDiff;
  }

  return ptBrCollator.compare(a.entry.sortName, b.entry.sortName);
}
