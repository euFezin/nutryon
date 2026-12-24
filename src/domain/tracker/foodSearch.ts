import { formatFoodDisplay, type FoodDisplayInfo } from '@/domain/tracker/foodPresentation';
import { resolveFoodEnergy } from '@/domain/tracker/tacoCalculator';
import type {
  AiFood,
  CatalogFood,
  CustomFood,
  FoodSource,
  GenericSupplementFood,
  TacoFood,
  TbcaFood,
  TnibFood,
} from '@/domain/types';

export interface ParsedFoodSearchQuery {
  raw: string;
  normalizedPhrase: string;
  meaningfulPhrase: string;
  singularPhrase: string;
  rawTokens: string[];
  meaningfulTokens: string[];
  singularTokens: string[];
  requestsComposite: boolean;
  requestsRaw: boolean;
}

export interface FoodSearchIndexEntry {
  id: string;
  source: FoodSource;
  display: FoodDisplayInfo;
  isLoggable: boolean;
  prefersPrepared: boolean;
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
  allTokens: string[];
  allSingularTokens: string[];
  allTokenSet: Set<string>;
  allSingularTokenSet: Set<string>;
  aliasPhrases: string[];
  primaryLength: number;
  secondaryLength: number;
  sortName: string;
  sortKey: string;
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
 * Correções ortográficas evidentes, correções de grafia das fontes oficiais
 * (ex.: TACO #379 "mingnon", TBCA "madioca") e sinônimos culinários regionais inequívocos (PT-BR).
 */
const ORTHOGRAPHIC_EQUIVALENTS: Record<string, string> = {
  mussarela: 'mucarela',
  mozarela: 'mucarela',
  mozzarella: 'mucarela',
  yogurte: 'iogurte',
  iogurt: 'iogurte',
  mingnon: 'mignon',
  madioca: 'mandioca',
  aipim: 'mandioca',
  macaxeira: 'mandioca',
  mexerica: 'tangerina',
  bergamota: 'tangerina',
  jerimum: 'abobora',
  hamburgue: 'hamburguer',
  cheeseburguer: 'cheeseburger',
  cuzcuz: 'cuscuz',
  esfirra: 'esfiha',
  quibe: 'kibe',
  strogonoff: 'estrogonofe',
};

/**
 * Normalização segura de gênero para adjetivos/particípios de preparo culinário
 * (ex.: "carne moída" <-> "carne moído", "batata cozida" <-> "batata cozido", "crua" <-> "cru").
 */
const CULINARY_GENDER_EQUIVALENTS: Record<string, string> = {
  cozida: 'cozido',
  grelhada: 'grelhado',
  assada: 'assado',
  frita: 'frito',
  crua: 'cru',
  moida: 'moido',
  refogada: 'refogado',
  desfiada: 'desfiado',
  ensopada: 'ensopado',
  drenada: 'drenado',
  salgada: 'salgado',
  fresca: 'fresco',
  inteira: 'inteiro',
  picada: 'picado',
  ralada: 'ralado',
  defumada: 'defumado',
  seca: 'seco',
  madura: 'maduro',
  congelada: 'congelado',
  enlatada: 'enlatado',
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
 * Singularização e normalização de gênero conservadoras para termos em português (PT-BR).
 * Preserva palavras invariantes como "frances", "ingles", "minas", "simples" e "arroz".
 */
export function singularizePtBr(token: string): string {
  const canonical = canonicalizeSearchToken(token);
  if (canonical.length < 4 || INVARIANT_S_WORDS.has(canonical)) {
    return CULINARY_GENDER_EQUIVALENTS[canonical] ?? canonical;
  }

  let singular = canonical;
  if (/(?:oes|aes|aos)$/.test(canonical)) {
    singular = `${canonical.slice(0, -3)}ao`;
  } else if (canonical.length >= 5 && canonical.endsWith('eis')) {
    singular = `${canonical.slice(0, -3)}el`;
  } else if (canonical.length >= 5 && canonical.endsWith('ais')) {
    singular = `${canonical.slice(0, -3)}al`;
  } else if (canonical.length >= 5 && canonical.endsWith('ois')) {
    singular = `${canonical.slice(0, -3)}ol`;
  } else if (canonical.length >= 4 && canonical.endsWith('ns')) {
    singular = `${canonical.slice(0, -2)}m`;
  } else if (canonical.length >= 5 && /(?:res|zes)$/.test(canonical)) {
    singular = canonical.slice(0, -2);
  } else if (/[aeiou]s$/.test(canonical)) {
    singular = canonical.slice(0, -1);
  }

  return CULINARY_GENDER_EQUIVALENTS[singular] ?? singular;
}

/**
 * Normaliza uma frase para busca: remove acentos, expande "c/" e "s/",
 * substitui pontuação por espaço e aplica equivalências ortográficas e regionais evidentes.
 */
export function normalizeSearchPhrase(text: string): string {
  const cleaned = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/(^|[\s,(])c\s*\/\s*/g, '$1com ')
    .replace(/(^|[\s,(])s\s*\/\s*/g, '$1sem ')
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
  const requestsRaw =
    rawTokens.some((token) => singularizePtBr(token) === 'cru') ||
    normalizedPhrase.includes('in natura');

  return {
    raw: rawQuery,
    normalizedPhrase,
    meaningfulPhrase: meaningfulTokens.join(' '),
    singularPhrase: singularTokens.join(' '),
    rawTokens,
    meaningfulTokens,
    singularTokens,
    requestsComposite,
    requestsRaw,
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
  extraAliases?: readonly string[];
  isLoggable: boolean;
}

const PREPARED_PREFERRED_CATEGORIES = new Set<string>([
  'carnes e derivados',
  'pescados e frutos do mar',
  'ovos e derivados',
  'leguminosas e derivados',
]);

const CEREAL_RAW_OK_RE =
  /^(?:aveia|pao|farinha|farelo|granola|biscoito|bolacha|torrada|bolo|cereal|flocos|fuba|polvilho|amido|germe)\b/;

const TUBER_COOKED_RE = /^(?:batata|mandioca|inhame|cara)\b/;

/**
 * Indica se o alimento pertence a um grupo cujo consumo cotidiano é preparado
 * (cozido/grelhado/assado/frito), sem penalizar frutas, hortaliças de salada,
 * sementes, oleaginosas ou aveia consumidos crus habitualmente.
 */
function shouldPreferPrepared(category: string, primaryPhrase: string): boolean {
  const catNorm = normalizeSearchPhrase(category);
  if (PREPARED_PREFERRED_CATEGORIES.has(catNorm)) {
    return true;
  }
  if (catNorm === 'cereais e derivados') {
    return !CEREAL_RAW_OK_RE.test(primaryPhrase);
  }
  if (catNorm === 'verduras hortalicas e derivados' || catNorm === 'vegetais e derivados') {
    return TUBER_COOKED_RE.test(primaryPhrase);
  }
  return false;
}

/**
 * Calcula aliases culinários curados (inequívocos em PT-BR) uma única vez na indexação,
 * sem alterar o texto original nem introduzir expansões genéricas imprecisas.
 */
function computeCuratedAliases(
  primaryPhrase: string,
  originalPhrase: string,
  primaryTokenSet: Set<string>,
  isPreparedComposite: boolean,
): { extraTokens: string[]; aliasPhrases: string[] } {
  const extraTokens: string[] = [];
  const aliasPhrases: string[] = [];

  // "Arroz, tipo 1" (TACO) e "Arroz, polido" (TBCA) correspondem cotidianamente a "arroz branco"
  if (
    !isPreparedComposite &&
    (/^(?:arroz tipo 1|arroz tipo 2|arroz polido)\b/.test(primaryPhrase) ||
      /^(?:arroz tipo 1|arroz tipo 2|arroz polido)\b/.test(originalPhrase))
  ) {
    extraTokens.push('branco');
    aliasPhrases.push('arroz branco');
  }

  // "Café, infusão 10%" (TACO) e infusões de café correspondem a "café preto / coado / passado"
  if (
    !isPreparedComposite &&
    (/^cafe infusao\b/.test(primaryPhrase) || /^cafe infusao\b/.test(originalPhrase))
  ) {
    extraTokens.push('preto', 'coado', 'passado');
    aliasPhrases.push('cafe preto', 'cafe coado', 'cafe passado');
  }

  // "Frango, peito" / "Peito de frango" corresponde cotidianamente a "filé de frango"
  if (
    !isPreparedComposite &&
    primaryTokenSet.has('frango') &&
    primaryTokenSet.has('peito')
  ) {
    extraTokens.push('file');
    aliasPhrases.push('file frango');
  }

  return { extraTokens, aliasPhrases };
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

  const primaryTokenSet = new Set(primaryTokens);
  const primarySingularTokenSet = new Set(primarySingularTokens);

  const originalPhrase = normalizeSearchPhrase(display.originalName);
  const { extraTokens, aliasPhrases } = computeCuratedAliases(
    primaryPhrase,
    originalPhrase,
    primaryTokenSet,
    display.isPreparedComposite,
  );
  if (input.extraAliases && input.extraAliases.length > 0) {
    for (const rawAlias of input.extraAliases) {
      const normalizedAlias = normalizeSearchPhrase(rawAlias);
      if (!normalizedAlias) continue;
      const aliasTokens = extractMeaningfulTokens(normalizedAlias.split(' '));
      const meaningfulAlias = aliasTokens.join(' ');
      if (meaningfulAlias) {
        aliasPhrases.push(meaningfulAlias);
      }
      for (const token of aliasTokens) {
        extraTokens.push(token);
      }
    }
  }
  for (const extra of extraTokens) {
    primaryTokenSet.add(extra);
    primarySingularTokenSet.add(singularizePtBr(extra));
  }

  const fullText = display.secondaryDetails
    ? `${display.primaryName} ${display.secondaryDetails}`
    : display.primaryName;
  const fullPhrase = normalizeSearchPhrase(fullText);
  const fullRawTokens = fullPhrase ? fullPhrase.split(' ') : [];
  const fullTokens = extractMeaningfulTokens(fullRawTokens);
  const fullSingularTokens = fullTokens.map(singularizePtBr);
  const fullMeaningfulPhrase = fullTokens.join(' ');
  const fullSingularPhrase = fullSingularTokens.join(' ');
  const fullTokenSet = new Set(fullTokens);
  const fullSingularTokenSet = new Set(fullSingularTokens);
  for (const extra of extraTokens) {
    fullTokenSet.add(extra);
    fullSingularTokenSet.add(singularizePtBr(extra));
  }

  const extraText = [
    display.originalName,
    display.secondaryDetails ?? '',
    display.scientificName ?? '',
    input.category,
    input.preparation ?? '',
    input.brandOrNotes ?? '',
    input.servingLabel ?? '',
    input.codeToken ?? '',
    extraTokens.join(' '),
  ]
    .filter(Boolean)
    .join(' ');

  const allBlob = normalizeSearchPhrase(`${fullText} ${extraText}`);
  const allTokens = allBlob ? Array.from(new Set(allBlob.split(' '))) : [];
  const allSingularTokens = Array.from(new Set(allTokens.map(singularizePtBr)));
  const allSingularBlob = allSingularTokens.join(' ');

  return {
    id: input.id,
    source: input.source,
    display,
    isLoggable: input.isLoggable,
    prefersPrepared: shouldPreferPrepared(input.category, primaryPhrase),
    primaryPhrase,
    primaryMeaningfulPhrase,
    primarySingularPhrase,
    primaryTokens,
    primarySingularTokens,
    primaryTokenSet,
    primarySingularTokenSet,
    fullPhrase,
    fullMeaningfulPhrase,
    fullSingularPhrase,
    fullTokens,
    fullSingularTokens,
    fullTokenSet,
    fullSingularTokenSet,
    allBlob,
    allSingularBlob,
    allTokens,
    allSingularTokens,
    allTokenSet: new Set(allTokens),
    allSingularTokenSet: new Set(allSingularTokens),
    aliasPhrases,
    primaryLength: display.primaryName.length,
    secondaryLength: display.secondaryDetails?.length ?? 0,
    sortName: display.primaryName,
    sortKey: primaryPhrase || normalizeSearchPhrase(display.primaryName),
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

export function indexAiFood(food: AiFood): FoodSearchIndexEntry {
  const existing = sharedCatalogIndex.get(food.id);
  if (existing) return existing;

  const entry = buildFoodSearchIndexEntry({
    id: food.id,
    source: 'ai_estimated',
    name: food.name,
    category: food.category,
    preparation: food.preparation,
    servingLabel: food.servingLabel,
    extraAliases: food.aliases,
    isLoggable: resolveFoodEnergy(food).isLoggable,
  });
  sharedCatalogIndex.set(food.id, entry);
  return entry;
}

export function indexTnibFood(food: TnibFood): FoodSearchIndexEntry {
  const existing = sharedCatalogIndex.get(food.id);
  if (existing) return existing;

  const aliases = [
    ...(food.aliases ?? []),
    ...(food.brandOrNotes ? [food.brandOrNotes] : []),
  ];
  const entry = buildFoodSearchIndexEntry({
    id: food.id,
    source: 'tnib',
    name: food.name,
    category: food.category,
    preparation: food.preparation,
    brandOrNotes: food.brandOrNotes,
    servingLabel: food.servingLabel,
    extraAliases: aliases.length > 0 ? aliases : undefined,
    isLoggable: resolveFoodEnergy(food).isLoggable,
  });
  sharedCatalogIndex.set(food.id, entry);
  return entry;
}

export function indexGenericSupplement(supplement: GenericSupplementFood): FoodSearchIndexEntry {
  const existing = sharedCatalogIndex.get(supplement.id);
  if (existing) return existing;

  const entry = buildFoodSearchIndexEntry({
    id: supplement.id,
    source: 'supplement',
    name: supplement.name,
    category: supplement.category,
    brandOrNotes: supplement.shortDescription,
    servingLabel: supplement.servingLabel,
    codeToken: supplement.code,
    extraAliases: supplement.aliases,
    isLoggable: true,
  });
  sharedCatalogIndex.set(supplement.id, entry);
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

function tokenMatchesEntryBoundary(
  token: string,
  singular: string,
  entry: FoodSearchIndexEntry,
): boolean {
  if (entry.allTokenSet.has(token) || entry.allSingularTokenSet.has(singular)) {
    return true;
  }

  for (let i = 0; i < entry.allTokens.length; i += 1) {
    if (entry.allTokens[i].startsWith(token)) {
      return true;
    }
  }

  for (let i = 0; i < entry.allSingularTokens.length; i += 1) {
    if (entry.allSingularTokens[i].startsWith(singular)) {
      return true;
    }
  }

  return false;
}

/**
 * Verifica se o alimento corresponde a todos os tokens significativos da consulta
 * por fronteira de palavra completa ou prefixo de palavra (eliminando ruídos de substring
 * interna como "mel" -> "vermelho").
 */
export function matchesFoodSearchEntry(
  entry: FoodSearchIndexEntry,
  query: ParsedFoodSearchQuery,
): boolean {
  if (query.meaningfulTokens.length === 0) return true;

  for (let i = 0; i < query.meaningfulTokens.length; i += 1) {
    const token = query.meaningfulTokens[i];
    const singular = query.singularTokens[i];
    if (!tokenMatchesEntryBoundary(token, singular, entry)) {
      return false;
    }
  }
  return true;
}

/**
 * Calcula pontuação de relevância seguindo a hierarquia de 6 níveis com
 * ajuste contextual de preparo (cozido/grelhado > cru em grupos de cocção habitual,
 * sem penalizar frutas, saladas ou buscas explícitas por "cru"):
 * 1. Correspondência exata com o nome principal (`600`)
 * 2. Correspondência exata com o nome completo (`500`)
 * 3. Nome principal começa com o termo pesquisado ou casa com sinônimo culinário curado (`420` / `360`)
 * 4. Correspondência parcial com o nome principal (`300` simples / `220` preparação quando solicitado)
 * 5. Preparações e variações compostas que contenham o alimento (`170`)
 * 6. Correspondências em informações complementares, categoria, marca ou código (`100`)
 */
export function buildFoodFavoriteKey(source: FoodSource, foodId: string): string {
  const canonicalSource = source === 'supplement' ? 'ai_estimated' : source;
  return `${canonicalSource}:${foodId}`;
}

export function scoreFoodSearchEntry(
  entry: FoodSearchIndexEntry,
  query: ParsedFoodSearchQuery,
  favoriteKeys?: ReadonlySet<string>,
): number {
  const availabilityBoost = entry.isLoggable ? 0 : -500;
  const isFavorite =
    favoriteKeys != null &&
    favoriteKeys.size > 0 &&
    (favoriteKeys.has(buildFoodFavoriteKey(entry.source, entry.id)) || favoriteKeys.has(entry.id));

  if (query.meaningfulTokens.length === 0) {
    const sourceOrder =
      entry.source === 'custom'
        ? 30
        : entry.source === 'taco'
          ? 20
          : entry.source === 'ai_estimated'
            ? 15
            : entry.source === 'tnib'
              ? 13
              : entry.source === 'tbca'
                ? 10
                : 5;
    return sourceOrder + (isFavorite ? 10 : 0) + availabilityBoost;
  }

  const isCompositePenaltyActive = entry.display.isPreparedComposite && !query.requestsComposite;

  // Avalia qualidade de correspondência no nome principal
  let allInPrimary = true;
  let allExactInPrimary = true;
  let allExactOrSingularInPrimary = true;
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
      allExactOrSingularInPrimary = false;
      break;
    }
    if (matchKind !== 'exact') {
      allExactInPrimary = false;
    }
    if (matchKind === 'prefix') {
      allExactOrSingularInPrimary = false;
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

  // Nível 3: Nome principal começa com o termo pesquisado ou corresponde a sinônimo culinário curado
  const matchesCuratedAlias =
    entry.aliasPhrases.length > 0 &&
    entry.aliasPhrases.some(
      (alias) => alias === query.meaningfulPhrase || alias === query.singularPhrase,
    );

  const startsPrimary =
    matchesCuratedAlias ||
    entry.primaryPhrase.startsWith(query.normalizedPhrase) ||
    entry.primaryMeaningfulPhrase.startsWith(query.meaningfulPhrase) ||
    entry.primarySingularPhrase.startsWith(query.singularPhrase);

  let tierScore = 100; // Nível 6: descrições/informações complementares/categoria/código

  if (isExactPrimary) {
    tierScore = entry.source === 'tnib' ? 420 : 600;
  } else if (isExactFull) {
    tierScore = entry.source === 'tnib' ? 420 : 500;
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
    // Prioriza alimentos cujo termo principal de abertura coincide exatamente com a busca
    // (ex.: "Maçã" acima de "Macarrão", "Leite vaca integral" acima de "Coalhada leite integral")
    fineBonus += 22;
  }
  if (
    entry.primaryPhrase.includes(query.normalizedPhrase) ||
    entry.primaryMeaningfulPhrase.includes(query.meaningfulPhrase)
  ) {
    fineBonus += 15;
  }
  if (allExactInPrimary) {
    fineBonus += 24;
  } else if (allExactOrSingularInPrimary) {
    fineBonus += 14;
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

  // Ajuste contextual de preparo (cozido/grelhado > cru em carnes/grãos/leguminosas/ovos/tubérculos)
  if (query.requestsRaw) {
    if (entry.display.preparationState === 'raw') {
      fineBonus += 24;
    } else if (entry.display.preparationState === 'prepared') {
      fineBonus -= 12;
    }
  } else if (entry.prefersPrepared) {
    if (entry.display.preparationState === 'prepared') {
      fineBonus += 18;
    } else if (entry.display.preparationState === 'raw') {
      fineBonus -= 22;
    }
  }

  if (entry.source === 'custom') {
    fineBonus += 5;
  } else if (entry.source === 'tnib') {
    // Itens industrializados/de rede ficam discretamente abaixo de alimentos base TACO/TBCA no mesmo nível
    fineBonus -= 70;
  }

  // Bônus fino para favoritos dentro do mesmo nível de relevância (jamais inverte exato vs. composto)
  if (isFavorite) {
    fineBonus += 10;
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

  if (a.entry.sortKey < b.entry.sortKey) return -1;
  if (a.entry.sortKey > b.entry.sortKey) return 1;
  return ptBrCollator.compare(a.entry.sortName, b.entry.sortName);
}
