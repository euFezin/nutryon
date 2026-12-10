import type { CatalogFood, FoodSource } from '@/domain/types';

export type FoodPreparationState = 'prepared' | 'raw' | 'neutral';

export interface FoodDisplayInfo {
  /** Nome principal limpo, legível e fiel ao significado original do alimento. */
  primaryName: string;
  /** Informações complementares preservadas (preparo auxiliar, tempero, marca, etc.), separadas por " · ". */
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
  'pleurotus',
  'podocnemis',
  'pomatomus',
  'pomatus',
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
  'ucides',
  'vaccinium',
  'vicia',
  'vitis',
  'zea',
  'zingiber',
  'zizania',
]);

/**
 * Prefixos explícitos de pratos prontos / preparações compostas.
 * Usados para sinalizar `isPreparedComposite` sem alterar o texto do alimento.
 */
const COMPOSITE_DISH_PREFIX_RE =
  /^(?:sanduiche|torrada|salada|tapioca|croissant|empada|empad[ao]|coxinha|pastel|pizza|lasanha|hamburguer|bolo|torta|sopa|caldo|molho|vitamina|macarrao|pudim|mousse|brigadeiro|beijinho|panqueca|esfiha|esfirra|kibe|quibe|risoto|estrogonofe|strogonoff|escondidinho|farofa|omelete|crepioca|baiao de dois|feijoada|moqueca|vatapa|acaraje|cachorro[- ]quente|hot dog|bombom|sorvete|picole|milk[- ]?shake|mingau|canjica|pamonha|curau|cuzcuz paulista|cuscuz paulista|biscoito|bolacha|salgadinho|nuggets|almondega|nhoque|ravioli|capeletti|canelone|yakissoba|temaki|sushi|sashimi|wrap|beirute|bauru|misto quente|queijo quente|x-)\b/i;

/**
 * Modificadores básicos de preparo/estado que NÃO transformam um alimento simples
 * em preparação composta (ex.: "Arroz cozido com óleo e sal" continua sendo arroz cozido).
 */
const BASIC_COM_MODIFIER_RE =
  /^com\s+(?:sal|oleo(?:\s+de\s+soja|\s+vegetal|\s*,\s*cebola\s+e\s+alho)?|azeite(?:\s+de\s+oliva)?|alho(?:\s+e\s+oleo)?|cebola(?:\s+e\s+alho)?|tempero|casca|pele|gordura|osso|espinha|acucar|caldo|agua|semente|sementes|fibras?|farinha\s+de\s+trigo\s+integral|margarina\s+e\s+salsa|pimenta[- ]do[- ]reino|salsa|cheiro[- ]verde|ervas?)\b/i;

/**
 * Segmentos secundários de cocção, acabamento, corte auxiliar ou embalagem que
 * podem ser deslocados com segurança para `secondaryDetails` sem alterar a identidade principal.
 */
const SECONDARY_MODIFIER_PATTERNS: RegExp[] = [
  /^(?:sem|com)\s+(?:oleo|sal|tempero|casca|sementes?|pele|gordura|osso|cabeca|espinha)\b/i,
  /^com\s+oleo\b/i,
  /^drenad[oa]s?$/i,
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

const displayCache = new Map<string, FoodDisplayInfo>();

function stripDiacriticsLower(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Remove exclusivamente parênteses de metodologia amostral/estatística da TBCA
 * (ex.: "(médias de diferentes amostras)", "(média de 5 tipos - ...)"),
 * preservando parênteses informativos como "(50% grão e 50% caldo)" ou "(aipim, macaxeira)".
 */
function stripStatisticalParentheticals(input: string): string {
  let result = '';
  let i = 0;

  while (i < input.length) {
    if (input[i] === '(') {
      // Encontra o parêntese de fechamento balanceado correspondente
      let depth = 1;
      let j = i + 1;
      while (j < input.length && depth > 0) {
        if (input[j] === '(') depth += 1;
        else if (input[j] === ')') depth -= 1;
        j += 1;
      }

      const parenBlock = input.slice(i, j);
      const innerNormalized = stripDiacriticsLower(parenBlock.slice(1, depth === 0 ? -1 : undefined));
      const isStatisticalBoilerplate =
        /^medias?\s+(?:de\s+)?(?:diferentes|vari[ao]s|divers[ao]s|amostras|\d+)\b/.test(innerNormalized);

      if (isStatisticalBoilerplate) {
        // Remove o bloco estatístico e eventuais espaços sobrando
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
    // Garante espaço após vírgula colada em texto (ex.: "congelado,cozido", "Orysa sativa L.,Colombo")
    .replace(/([A-Za-zÀ-ÿ0-9.)]),([A-Za-zÀ-ÿ])/g, '$1, $2')
    // Remove espaço solto antes de vírgula (ex.: "(c/ pão de hambúrguer) , c/")
    .replace(/\s+,/g, ',')
    // Expande "c/" e "s/" (inclusive grafias espaçadas da TBCA como "c / sal") preservando fronteira
    .replace(/(^|[\s,(])c\s*\/\s*/gi, '$1com ')
    .replace(/(^|[\s,(])s\s*\/\s*/gi, '$1sem ')
    // Corrige espaço ausente após parêntese de fechamento seguido de palavra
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

  // Caso explícito de ordem/família taxonômica (ex.: "Order Teuthoidea", "Sciuridae")
  if (/^Order\s+[A-Z][a-z]+$/.test(trimmed)) return true;
  if (trimmed === 'Sciuridae') return true;

  // Precisa começar com maiúscula (gênero em latim)
  if (!/^[A-Z][a-z]+/.test(trimmed)) return false;

  const firstWord = trimmed.split(/[\s/]+/)[0]?.toLowerCase() ?? '';
  if (!VERIFIED_TAXON_GENERA.has(firstWord)) {
    return false;
  }

  // Gênero verificado + pelo menos epíteto específico ou marcador taxonômico (ex.: "Bos taurus", "Sus ssp.", "Musa sp.")
  return (
    /^[A-Z][a-z]+\s+(?:[a-zÀ-ÿ]+\.?|Mays|Patens|x\s+[a-z]+|aff\.|cf\.|sp\.?|spp\.?|ssp\.?)/.test(
      trimmed,
    ) || /\b(?:L\.|sp\.?|spp\.?|ssp\.?|var\.?)\b/.test(trimmed)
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
 * Extrai parênteses puramente de cocção no final de um segmento
 * (ex.: "refogada (com óleo, cebola e alho)" -> { base: "refogada", extracted: "com óleo, cebola e alho" }).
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
 * Detecta de forma conservadora se o alimento é uma preparação composta
 * (prato pronto, sanduíche ou alimento com cobertura/recheio adicional),
 * sem penalizar temperos básicos de preparo (óleo, sal, alho, cebola, casca, pele).
 */
function detectPreparedComposite(segments: string[]): boolean {
  if (segments.length === 0) return false;

  const firstNormalized = stripDiacriticsLower(segments[0]);
  if (COMPOSITE_DISH_PREFIX_RE.test(firstNormalized)) {
    return true;
  }

  // Checa se o próprio primeiro segmento já contém preparação com cobertura/recheio (ex.: "Arroz com cenoura")
  if (/\b(?:com|rechead[oa]|ao\s+molho|a\s+parmegiana|a\s+bolonhesa|a\s+milanesa)\b/.test(firstNormalized)) {
    // Exclui casos onde "com ..." é apenas modificador básico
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
 * Monta o nome principal de forma conservadora, removendo apenas vírgulas redundantes
 * quando há total segurança de preservação do significado original.
 */
function buildPrimaryName(coreSegments: string[]): string {
  if (coreSegments.length === 0) return '';
  if (coreSegments.length === 1) return coreSegments[0];

  // Caso de adição direta no 2º segmento (ex.: ["Pão francês", "com geleia"] -> "Pão francês com geleia")
  if (
    coreSegments.length === 2 &&
    /^(?:com|sem|de|da|do|em|para|ao|a|à)\s+/i.test(coreSegments[1])
  ) {
    return `${coreSegments[0]} ${coreSegments[1]}`;
  }

  // Itens simples e curtos sem vírgulas internas nem prefixo de prato/categoria genérica:
  // remove vírgulas redundantes preservando 100% da ordem e palavras originais
  // (ex.: "Arroz, integral, cozido" -> "Arroz integral cozido").
  const firstNorm = stripDiacriticsLower(coreSegments[0]);
  const startsWithGenericPrefix =
    /^(?:carne|peixe|crustaceo|molusco|bebida|sanduiche|salada|biscoito|bolacha|cereais|doce|bolo|torta|sopa|molho|torrada|margarina|oleo|gordura)\b/.test(
      firstNorm,
    );

  const joinedWithSpaces = coreSegments.join(' ');
  const hasAnyParen = coreSegments.some((s) => s.includes('('));
  const hasLongSegment = coreSegments.some((s) => s.split(/\s+/).length > 3);
  const secondNorm = stripDiacriticsLower(coreSegments[1]);
  const secondIsNounDerivative =
    /^(?:farinha|farelo|flocos|creme|fibras?|oleo|suco|polpa|calda|casca|semente|folha|raiz|po|extrato|gema|clara|file|peito|coxa|sobrecoxa|asa|figado|coracao|lombo|costela|acem|patinho|alcatra|maminha|picanha|fraldinha|musculo|paleta)\b/.test(
      secondNorm,
    );

  if (
    !startsWithGenericPrefix &&
    !secondIsNounDerivative &&
    coreSegments.length <= 3 &&
    !hasAnyParen &&
    !hasLongSegment &&
    joinedWithSpaces.length <= 42
  ) {
    return joinedWithSpaces;
  }

  // Quando o 2º segmento começa com "com " (ex.: "Sanduíche, pão francês, com manteiga"),
  // une o último segmento "com ..." naturalmente se houver apenas 2 segmentos
  return coreSegments.join(', ');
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
 * Infere de forma conservadora o estado de preparo do alimento a partir do nome
 * original e do campo opcional `preparation`, sem modificar os dados da fonte.
 */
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
  if (/\brefogad[oa]s?\b/.test(combined)) {
    return { state: 'prepared', label: 'Refogado' };
  }
  if (/\bensopad[oa]s?\b/.test(combined)) {
    return { state: 'prepared', label: 'Ensopado' };
  }
  if (/\bmexid[oa]s?\b/.test(combined)) {
    return { state: 'prepared', label: 'Mexido' };
  }
  // Evita classificar o substantivo inicial "Torrada" (pão torrado) como estado se for apenas o nome do produto
  if (!normalizedName.startsWith('torrada') && /\btorrad[oa]s?\b/.test(combined)) {
    return { state: 'prepared', label: 'Torrado' };
  }
  if (/\b(?:ao\s+vapor|na\s+brasa|empanad[oa]s?|milanesa|poch[eê]|grelha)\b/.test(combined)) {
    return { state: 'prepared', label: 'Preparado' };
  }
  if (/\bcru[ao]?s?\b|\bin\s+natura\b/.test(combined)) {
    return { state: 'raw', label: 'Cru' };
  }

  return { state: 'neutral', label: null };
}

function computeFoodDisplay(input: FoodPresentationInput): FoodDisplayInfo {
  const originalName = input.name;
  const prepInfo = detectPreparationInfo(originalName, input.preparation);

  // Alimentos personalizados e suplementos genéricos: preserva integralmente o nome curado
  if (input.source === 'custom' || input.source === 'supplement') {
    const trimmedName = originalName.trim();
    const notes = input.brandOrNotes?.trim() || null;
    return {
      primaryName: trimmedName || originalName,
      secondaryDetails: notes,
      scientificName: null,
      originalName,
      isPreparedComposite: false,
      preparationState: input.source === 'supplement' ? 'neutral' : prepInfo.state,
      preparationLabel: null,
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

  // 3. Caso inequívoco da TACO: "Pão, trigo, francês" -> "Pão francês" + detalhe "trigo"
  if (
    contentSegments.length === 3 &&
    stripDiacriticsLower(contentSegments[0]) === 'pao' &&
    stripDiacriticsLower(contentSegments[1]) === 'trigo' &&
    stripDiacriticsLower(contentSegments[2]) === 'frances'
  ) {
    return {
      primaryName: 'Pão francês',
      secondaryDetails: 'trigo',
      scientificName: scientificParts.length > 0 ? scientificParts.join(', ') : null,
      originalName,
      isPreparedComposite: false,
      preparationState: prepInfo.state,
      preparationLabel: prepInfo.label,
    };
  }

  // 4. Caso inequívoco da TBCA: "Pão francês, trigo, branco, de padaria"
  const isPaoFrancesBase = stripDiacriticsLower(contentSegments[0]) === 'pao frances';

  const coreSegments: string[] = [contentSegments[0]];
  const secondarySegments: string[] = [];
  let nonBasicAdditionCount = 0;

  for (let i = 1; i < contentSegments.length; i += 1) {
    const { base: withoutParen, extracted: extractedParen } = extractInlineCookingParen(
      contentSegments[i],
    );
    if (extractedParen) {
      secondarySegments.push(extractedParen);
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

    // Modificadores secundários de cocção, tempero, casca/pele/gordura ou marca
    if (isSecondaryModifierSegment(base)) {
      secondarySegments.push(base);
      continue;
    }

    // Em preparações com múltiplas coberturas ("Pão francês, com X, com Y, com Z"),
    // mantém a 1ª adição no nome principal e desloca as extras para secondaryDetails
    if (baseNorm.startsWith('com ') && !isCookingAdditionModifier(baseNorm)) {
      nonBasicAdditionCount += 1;
      if (nonBasicAdditionCount > 1 && coreSegments.length >= 2) {
        secondarySegments.push(base);
        continue;
      }
    }

    // Limite conservador de extensão: mantém no máximo 4 segmentos no núcleo principal;
    // complementos excedentes passam para secondaryDetails sem perda de informação
    if (coreSegments.length >= 4) {
      secondarySegments.push(base);
      continue;
    }

    coreSegments.push(base);
  }

  const primaryName = buildPrimaryName(coreSegments) || originalName;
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
  if (cached) return cached;

  const computed = computeFoodDisplay(food);
  // Limite de segurança para cache caso usuários cadastrem muitos nomes efêmeros em testes
  if (displayCache.size > 6000) {
    displayCache.clear();
  }
  displayCache.set(cacheKey, computed);
  return computed;
}
