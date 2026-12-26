import type { FoodSource, FoodUnit } from '@/domain/types';

export interface FoodUnitInput {
  name: string;
  category?: string | null;
  source?: FoodSource;
  unit?: FoodUnit | null;
}

function normalizeForUnit(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Formas sólidas, em pó, pastosas ou secas que NUNCA devem ser exibidas em `ml`,
 * mesmo que contenham termos líquidos como "leite", "café", "chá" ou "caldo".
 */
const SOLID_FORM_EXCLUSIONS: readonly RegExp[] = [
  /\bem po\b/,
  /\bpo\b/,
  /\bcondensad[oa]\b/,
  /\bdoce de leite\b/,
  /\bcoalhada\b/,
  /\biogurte grego\b/,
  /\bsorvete\b/,
  /\bpicole\b/,
  /\bgelatina\b/,
  /\bfolhas?\b/,
  /\bervas?\b(?!\s*-?\s*(doce|cidreira|mate))/,
  /\bgraos?\b/,
  /\btorrad[oa]s?\b/,
  /\bmoid[oa]s?\b/,
  /\bextrato\b/,
  /\btablete\b/,
  /\bcubo\b/,
  /\bdesidratad[oa]\b/,
  /\bsoluvel\b/,
  /\bcreme de leite\b/,
  /\bgranulad[oa]\b/,
  /\bqueijo\b/,
  /\brequeijao\b/,
  /\bmanteiga\b/,
  /\bricota\b/,
  /\bmussarela\b/,
  /\bparmesao\b/,
  /\bnata\b/,
  /\bao leite\b/,
  /\b(pipoca|salgadinho|chips|amendoim|castanha|amendoa|nozes|noz|pastel|coxinha|esfiha|esfirra|sanduiche|hamburguer|pizza|macarrao|feijao|batata|carne|frango|peixe)\b/,
  /^(bolo|pao|biscoito|bolacha|chocolate|bombom|torta|pudim|mousse|brigadeiro|beijinho|arroz|mingau|bala|wafer|cookie|panetone|barra|doce|creme|molho|sobremesa|cereal|aveia|granola|farinha|acai|whey)\b/,
];

/**
 * Termos líquidos usuais em bebidas e preparações líquidas nas bases TACO, TBCA, IA e TNIB.
 */
const LIQUID_NAME_PATTERNS: readonly RegExp[] = [
  /\bsucos?\b/,
  /\bleite\b/,
  /\bcafe\b/,
  /\bcha\b/,
  /\binfusao\b/,
  /\brefrigerantes?\b/,
  /\brefresco\b/,
  /\bagua de coco\b/,
  /\bagua mineral\b/,
  /\bagua com gas\b/,
  /\bagua tonica\b/,
  /\bbebida lactea\b/,
  /\bbebida proteica\b/,
  /\bbebida vegetal\b/,
  /\bbebida a base de\b/,
  /\bnectar\b/,
  /\bcaldo\b/,
  /\biogurte liquido\b/,
  /\bachocolatado liquido\b/,
  /\bachocolatado pronto\b/,
  /\bcerveja\b/,
  /\bchopp\b/,
  /\bvinho\b/,
  /\bespumante\b/,
  /\bisotonico\b/,
  /\benergetico\b/,
  /\bkombucha\b/,
  /\bkefir\b/,
  /\bvitamina\b/,
  /\bsmoothie\b/,
  /\bmilk\s*shake\b/,
  /\bcappuccino\b/,
  /\be[xs]presso\b/,
  /\b(coca[\s-]*cola|fanta|sprite|pepsi|schweppes|red bull|monster|h2oh|yakult|chamyto|toddynho)\b/,
];

/**
 * Resolve de forma pura a unidade de exibição (`'g'` ou `'ml'`) de um alimento,
 * respeitando a escolha explícita (`food.unit`) e inferindo `'ml'` automaticamente
 * para bebidas e líquidos dos catálogos TACO/TBCA, excluindo formas sólidas/em pó.
 */
export function resolveFoodUnit(food: FoodUnitInput): FoodUnit {
  if (food.unit === 'g' || food.unit === 'ml') {
    return food.unit;
  }

  if (food.source === 'supplement') {
    return 'g';
  }

  const normalizedName = normalizeForUnit(food.name);
  if (!normalizedName) {
    return 'g';
  }

  for (const exclusion of SOLID_FORM_EXCLUSIONS) {
    if (exclusion.test(normalizedName)) {
      return 'g';
    }
  }

  const normalizedCategory = food.category ? normalizeForUnit(food.category) : '';
  if (normalizedCategory === 'bebidas' || normalizedCategory.startsWith('bebidas ')) {
    return 'ml';
  }

  for (const pattern of LIQUID_NAME_PATTERNS) {
    if (pattern.test(normalizedName)) {
      return 'ml';
    }
  }

  return 'g';
}
