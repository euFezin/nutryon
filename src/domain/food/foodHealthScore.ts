import {
  formatNutrientValue,
  resolveFoodEnergy,
  resolveKnownNutrientNumber,
} from '@/domain/tracker/tacoCalculator';
import type { CatalogFood, TacoNutrientsPer100g } from '@/domain/types';

export type FoodHealthTier = 'very_healthy' | 'healthy' | 'moderate' | 'unhealthy' | 'unavailable';

export interface FoodHealthScoreResult {
  score: number | null;
  tier: FoodHealthTier;
  label: string;
  tags: string[];
  accentColor: string;
  glowRgb: string;
}

export interface MicronutrientDailyValueItem {
  id: 'calcium' | 'iron';
  label: string;
  valueFormatted: string;
  dailyPercent: number;
}

const CALCIUM_DAILY_REF_MG = 1000;
const IRON_DAILY_REF_MG = 14;

const TIER_META: Record<
  Exclude<FoodHealthTier, 'unavailable'>,
  { label: string; accentColor: string; glowRgb: string }
> = {
  very_healthy: {
    label: 'Muito saudável',
    accentColor: '#22c55e',
    glowRgb: '34, 197, 94',
  },
  healthy: {
    label: 'Saudável',
    accentColor: '#84cc16',
    glowRgb: '132, 204, 22',
  },
  moderate: {
    label: 'Pouco saudável',
    accentColor: '#f59e0b',
    glowRgb: '245, 158, 11',
  },
  unhealthy: {
    label: 'Não saudável',
    accentColor: '#ef4444',
    glowRgb: '239, 68, 68',
  },
};

function normalizeText(value: string | null | undefined): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function clampScore(value: number, min = 5, max = 98): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

const ZERO_OR_DIET_DRINK_RE = /\b(diet|zero|light|sem acucar|s\/ acucar)\b/;
const PURE_SUGARY_DRINK_RE =
  /\b(refrigerant[ea]?s?|refresco|xarope|energetico|soda\b|agua tonica)\b/;
const SWEETENED_JUICE_OR_MILK_DRINK_RE =
  /\b(nectar(?:es)?|suco.*(c\/ acucar|com acucar|adocado)|achocolatad[oa]s?|milkshake|milk-shake|frappuccino|capuccino|cappuccino|isotonico)\b/;

const DISTILLED_ALCOHOL_RE =
  /\b(vodka|cachaca|whisky|whiskey|rum|gin|tequila|aguardente|conhaque|grappa|saque|absinto|licor|caipirinha|batida de)\b/;
const ALCOHOL_FLAVOR_DESSERT_EXCL_RE =
  /\b(sorvete|picole|bolo|torta|trufa|bombom|creme|panetone|chocotone|pave|passas ao rum)\b/;
const FERMENTED_ALCOHOL_RE = /\b(vinho|cerveja|chopp|chope|espumante|champagne)\b/;

const NATURAL_UNSWEETENED_BEVERAGE_RE =
  /\b(agua(?! tonica)|cafe.*infusao|cafe preto|cha\b|mate\b|leite\b(?! condensad)|whey|albumina)\b/;

const PURE_SUGAR_OR_CANDY_RE =
  /(^acucar\b|\b(balas?|pirulito|goma de mascar|chiclete|marshmallow|algodao doce|rapadura|melado|xarope)\b)/;

const CANDY_OR_ULTRA_SWEET_RE =
  /\b(biscoito.*rechead[oa]?s?|bolacha.*rechead[oa]?s?|wafer|brigadeiro|beijinho|bombom|trufas?|trufad[oa]?s?|chocolat[ea]?s?|nutella|creme de avela|doce de leite|leite condensado|chantilly|pacoca|pe de moleque|cocada|pudim|mousse|pave|torta doce|sorvete|picole|sundae|milkshake|milk-shake|mcshake|mcflurry|casquinha|cascao|caldo&freddo|sonho|churros|donuts?|brownie|cupcake|cheesecake|banoffee|chocotone|panetone|rabanada|kit\s*kat|oreo|ovomaltine|caramelizad[oa]?s?|glacead[oa]?s?|confeitad[oa]?s?)\b/;

const SIMPLE_CAKE_RE =
  /\b(bolo\b|bolinho\b|panqueca doce|panqueca americana|waffle)\b/;

const SWEET_BAKERY_OR_SNACK_RE =
  /\b(biscoito|bolacha|cookie|rosquinha|doce em barra|doce de|goiabada|bananada|marmelada|geleia|cereal matinal|sucrilhos|barra de cereal|mel\b)\b/;

const SAVORY_BREADED_OR_READY_RE =
  /\b(empanad[oa]?s?|milanesa|a parmegiana|nuggets|pizza|esfiha|bib.?sfiha|hamburguer|cheeseburger|sandwich|sanduiche|misto quente|pao de queijo|pao de alho|beirute|panini|folhado|calzone|brotinho|x-salada|mcchicken|tasty|supermc)\b/;

const FRIED_OR_SAVORY_SNACK_RE =
  /\b(salgadinho|chips|tortilha de milho|doritos|cheetos|fandangos|batata palha|batata frita|mandioca frita|polenta frita|coxinha|pastel\b|empada|empadao|kibe frito|quibe frito|bolinho frito|bolinha de queijo|risole|hot dog|cachorro-quente|cachorro quente|miojo|macarrao instantaneo|tempero pronto|caldo em cubo)\b/;

const PROCESSED_MEAT_RE =
  /\b(salsicha|linguica|calabresa|mortadela|salame|presunto|apresuntado|blanquet|peito de peru defumad[oa]?|bacon|pancetta|copa\b|carne seca|charque|jerked beef|pastrami|pepperoni|steak empanado)\b/;

const OIL_OR_PURE_FAT_RE =
  /\b(azeite|oleo de|oleo vegetal|banha|manteiga|margarina|ghee|maionese)\b/;

const SUPPLEMENT_POWDER_RE = /\b(whey|albumina|hipercalorico|caseina|proteina isolada)\b/;

const CONDIMENT_OR_POWDER_RE = /\b(em po|po para|caldo em|tempero|agar agar|cafe, torrado)\b/;

const SAFE_FRUIT_PREPARATION_EXCL_RE =
  /\b(doces?|calda|cristalizad[oa]?s?|sec[oa]s?|passas?|desidratad[oa]?s?|compota|geleia|nectar|suco concentrado|frit[oa]s?|caramelizad[oa]?s?)\b/;

interface FoodProcessingProfile {
  isPureSugaryDrink: boolean;
  isSweetenedDrink: boolean;
  isDietSoda: boolean;
  isDietCreamyDessert: boolean;
  isSweetFruitBowl: boolean;
  isDistilledAlcohol: boolean;
  isFermentedAlcohol: boolean;
  isPureSugarOrCandy: boolean;
  isCandyOrUltraSweet: boolean;
  isSimpleCake: boolean;
  isSweetSnackOrBakery: boolean;
  isFriedOrSavorySnack: boolean;
  isSavoryBreadedOrReady: boolean;
  isProcessedMeat: boolean;
  isWholeFruitOrVeg: boolean;
  isHealthyWholeStaple: boolean;
  isPureFatOrOil: boolean;
  isPowderCondiment: boolean;
  isPlainSupplement: boolean;
}

function classifyFoodProcessing(
  food: CatalogFood,
  macros: { carbsG: number; fiberG: number; sugarG: number | null },
): FoodProcessingProfile {
  const name = normalizeText(food.name);
  const category = normalizeText(food.category);
  const prep = normalizeText(food.preparation);
  const text = `${name} ${prep}`.trim();

  const isDrinkCategory =
    category.includes('bebidas') ||
    PURE_SUGARY_DRINK_RE.test(name) ||
    SWEETENED_JUICE_OR_MILK_DRINK_RE.test(name) ||
    DISTILLED_ALCOHOL_RE.test(name) ||
    FERMENTED_ALCOHOL_RE.test(name);

  const isDietSoda =
    /\b(refrigerante|energetico|refresco)\b/.test(name) && ZERO_OR_DIET_DRINK_RE.test(text);
  const isZeroSugarVariant = /\b(diet|zero acucar|sem acucar|zero|fit)\b|s\/\s*acucar/.test(text);
  const isDistilledAlcohol =
    DISTILLED_ALCOHOL_RE.test(name) && !ALCOHOL_FLAVOR_DESSERT_EXCL_RE.test(name);
  const isFermentedAlcohol =
    !isDistilledAlcohol &&
    FERMENTED_ALCOHOL_RE.test(name) &&
    !ALCOHOL_FLAVOR_DESSERT_EXCL_RE.test(name);

  const isPureSugaryDrink =
    !isDietSoda &&
    !isDistilledAlcohol &&
    !isFermentedAlcohol &&
    (PURE_SUGARY_DRINK_RE.test(name) ||
      (isDrinkCategory &&
        !SWEETENED_JUICE_OR_MILK_DRINK_RE.test(name) &&
        !NATURAL_UNSWEETENED_BEVERAGE_RE.test(name) &&
        ((macros.sugarG !== null && macros.sugarG >= 7 && macros.fiberG <= 0.3) ||
          (macros.sugarG === null &&
            macros.carbsG >= 7 &&
            macros.fiberG <= 0.3 &&
            !/\bsuco\b/.test(name)))));

  const isSweetenedDrink =
    !isDietSoda &&
    !isDistilledAlcohol &&
    !isFermentedAlcohol &&
    !isPureSugaryDrink &&
    (SWEETENED_JUICE_OR_MILK_DRINK_RE.test(name) ||
      (isDrinkCategory &&
        !NATURAL_UNSWEETENED_BEVERAGE_RE.test(name) &&
        ((macros.sugarG !== null && macros.sugarG >= 5) ||
          (macros.sugarG === null && macros.carbsG >= 8 && /\bsuco\b/.test(name) && /adocad|acucar/.test(text)))));

  const isProcessedMeat = PROCESSED_MEAT_RE.test(name);
  const isPureSugarOrCandy =
    PURE_SUGAR_OR_CANDY_RE.test(name) &&
    !/\b(sem\s+acucar|diet|zero)\b|s\/\s*acucar/.test(text);

  const isWholeDishSweetOverride =
    /\b(crepioca|esfiha|smoothie bowl|acai|cupuacu|pasta de amendoim com whey)\b/.test(name);

  const isDietCreamyDessert =
    isZeroSugarVariant &&
    /\b(sorvete|picole cremoso)\b/.test(name);

  const isCandyOrUltraSweet =
    !isPureSugarOrCandy &&
    !isZeroSugarVariant &&
    (CANDY_OR_ULTRA_SWEET_RE.test(text) ||
      category.includes('sobremesas') ||
      category.includes('sorvetes') ||
      (category.includes('produtos acucarados') &&
        !isWholeDishSweetOverride &&
        !/\bmel\b/.test(name) &&
        !SIMPLE_CAKE_RE.test(name) &&
        !SWEET_BAKERY_OR_SNACK_RE.test(name)));

  const isWholeGrainHealthyCake =
    /\bintegral\b/.test(name) &&
    /\baveia\b/.test(name) &&
    SIMPLE_CAKE_RE.test(text) &&
    !/\b(biscoito|bolacha|cookie|rosquinha)\b/.test(text) &&
    macros.fiberG >= 3.5;

  const isSimpleCake =
    !isCandyOrUltraSweet &&
    !isPureSugarOrCandy &&
    !isWholeGrainHealthyCake &&
    SIMPLE_CAKE_RE.test(text) &&
    !/\brechead|cobertura|chocolate|brigadeiro|nutella|prestigio\b/.test(text);

  const isSweetFruitBowl =
    !isZeroSugarVariant &&
    !isCandyOrUltraSweet &&
    /\b(acai|cupuacu|smoothie bowl)\b/.test(name) &&
    !/\bwhey\b/.test(name);

  const isSweetSnackOrBakery =
    !isCandyOrUltraSweet &&
    !isPureSugarOrCandy &&
    !isSimpleCake &&
    !isWholeGrainHealthyCake &&
    !isZeroSugarVariant &&
    !isWholeDishSweetOverride &&
    (SWEET_BAKERY_OR_SNACK_RE.test(text) || category.includes('produtos acucarados')) &&
    !(/\baveia\b/.test(name) && !/\b(doce|mel|acucar|biscoito|bolacha|cookie|rosquinha|muffin)\b/.test(text));

  const isFriedOrSavorySnack =
    FRIED_OR_SAVORY_SNACK_RE.test(text) ||
    (category === 'fast food' && !SAVORY_BREADED_OR_READY_RE.test(name)) ||
    (/\bfrit[oa]s?\b/.test(text) && !/\bovo\b/.test(name) && !SAVORY_BREADED_OR_READY_RE.test(name));

  const isSavoryBreadedOrReady =
    !isFriedOrSavorySnack &&
    !isProcessedMeat &&
    !isCandyOrUltraSweet &&
    (SAVORY_BREADED_OR_READY_RE.test(text) ||
      category.includes('lanches') ||
      category.includes('pizzas'));

  const isPlainSupplement =
    SUPPLEMENT_POWDER_RE.test(name) &&
    !/\bhipercalorico\b/.test(name) &&
    category.includes('suplement');

  const isPowderCondiment =
    CONDIMENT_OR_POWDER_RE.test(name) && !isPlainSupplement && !/\bleite\b/.test(name);

  const isPureFatOrOil = category.includes('gorduras e oleos') || OIL_OR_PURE_FAT_RE.test(name);

  const isFruitCat = category.includes('frutas');
  const isVegCat = category.includes('verduras') || category.includes('vegetais');
  const isWholeFruitOrVeg =
    (isFruitCat || isVegCat) &&
    !isPowderCondiment &&
    !isCandyOrUltraSweet &&
    !isSweetSnackOrBakery &&
    !isFriedOrSavorySnack &&
    !SAFE_FRUIT_PREPARATION_EXCL_RE.test(text);

  const isHealthyWholeStaple =
    !isPureSugarOrCandy &&
    !isCandyOrUltraSweet &&
    !isSimpleCake &&
    !isWholeGrainHealthyCake &&
    !isSweetSnackOrBakery &&
    !isFriedOrSavorySnack &&
    !isSavoryBreadedOrReady &&
    !isProcessedMeat &&
    !isPowderCondiment &&
    !isPureSugaryDrink &&
    !isSweetenedDrink &&
    !isSweetFruitBowl &&
    !/\bbolo\b/.test(name) &&
    (category.includes('leguminosas') ||
      category.includes('ovos') ||
      category.includes('pescados') ||
      (category.includes('sementes') &&
        !/\b(salgad|temperad|caramelizad|doce|praline|acucar|chocolate|crocante)\b/.test(text)) ||
      /\b(aveia|quinoa|arroz integral)\b/.test(name)) &&
    !/\b(amendoim japones|casca crocante)\b/.test(text);

  return {
    isPureSugaryDrink,
    isSweetenedDrink,
    isDietSoda,
    isDietCreamyDessert,
    isSweetFruitBowl,
    isDistilledAlcohol,
    isFermentedAlcohol,
    isPureSugarOrCandy,
    isCandyOrUltraSweet,
    isSimpleCake,
    isSweetSnackOrBakery,
    isFriedOrSavorySnack,
    isSavoryBreadedOrReady,
    isProcessedMeat,
    isWholeFruitOrVeg,
    isHealthyWholeStaple,
    isPureFatOrOil,
    isPowderCondiment,
    isPlainSupplement,
  };
}

/**
 * Calcula deterministicamente o Score de Saúde (0–100) por 100 g / 100 ml com
 * curva suave de penalidades combinadas (evitando colapso artificial para 0) e
 * preservação estrita de `null` como neutro.
 */
export function calculateFoodHealthScore(food: CatalogFood): FoodHealthScoreResult {
  const energy = resolveFoodEnergy(food);
  if (!energy.isLoggable) {
    return {
      score: null,
      tier: 'unavailable',
      label: 'Sem dados completos',
      tags: [],
      accentColor: '#94a3b8',
      glowRgb: '100, 116, 139',
    };
  }

  const p = food.per100g;
  const kcal = resolveKnownNutrientNumber(energy.kcalPer100g, 1) ?? 0;
  const proteinG = resolveKnownNutrientNumber(p.proteinG, 1);
  const carbsG = resolveKnownNutrientNumber(p.carbsG, 1);
  const fiberG = resolveKnownNutrientNumber(p.fiberG, 1);
  const sodiumMg = resolveKnownNutrientNumber(p.sodiumMg, 1);
  const satFatG = resolveKnownNutrientNumber(p.saturatedFatG, 2);
  const sugarG = resolveKnownNutrientNumber(p.sugarG, 1);
  const calciumMg = resolveKnownNutrientNumber(p.calciumMg, 1);
  const ironMg = resolveKnownNutrientNumber(p.ironMg, 2);

  const profile = classifyFoodProcessing(food, {
    carbsG: carbsG ?? 0,
    fiberG: fiberG ?? 0,
    sugarG,
  });

  const isSevereProcessed =
    profile.isPureSugaryDrink ||
    profile.isDistilledAlcohol ||
    profile.isFermentedAlcohol ||
    profile.isPureSugarOrCandy ||
    profile.isCandyOrUltraSweet ||
    profile.isSweetSnackOrBakery ||
    profile.isFriedOrSavorySnack ||
    profile.isProcessedMeat;

  const isModerateProcessed =
    profile.isDietSoda ||
    profile.isDietCreamyDessert ||
    profile.isSweetFruitBowl ||
    profile.isSweetenedDrink ||
    profile.isSimpleCake ||
    profile.isSavoryBreadedOrReady;

  const isAnyProcessed = isSevereProcessed || isModerateProcessed;

  let bonusPts = 0;
  let penaltyRaw = 0;
  const positiveCandidates: Array<{ weight: number; tag: string }> = [];
  const negativeCandidates: Array<{ weight: number; tag: string }> = [];

  // 1. Base alimentar in natura / minimamente processada (referência 80–98)
  if (profile.isWholeFruitOrVeg) {
    bonusPts += 16;
    positiveCandidates.push({ weight: 14, tag: 'In natura' });
    if (kcal > 0 && kcal <= 105) {
      bonusPts += 5;
    }
  } else if (profile.isHealthyWholeStaple && !profile.isPureFatOrOil) {
    bonusPts += 9;
  } else if (profile.isPlainSupplement) {
    bonusPts += 5;
  }

  // 2. Proteína com teto (18 pts), modulada em carnes processadas/doces/excesso de sódio
  const reduceProteinBenefit =
    profile.isProcessedMeat ||
    profile.isCandyOrUltraSweet ||
    profile.isPureSugarOrCandy ||
    profile.isFriedOrSavorySnack ||
    (sodiumMg !== null && sodiumMg >= 500) ||
    (satFatG !== null && satFatG >= 6);

  if (proteinG !== null && !profile.isPowderCondiment) {
    const scale = reduceProteinBenefit ? 0.3 : 1;
    let proteinPts = 0;
    let proteinTag: string | null = null;
    if (proteinG >= 22) {
      proteinPts = 18;
      proteinTag = 'Rico em proteína';
    } else if (proteinG >= 14) {
      proteinPts = 14;
      proteinTag = 'Rico em proteína';
    } else if (proteinG >= 9) {
      proteinPts = 10;
      proteinTag = 'Fonte de proteína';
    } else if (proteinG >= 5) {
      proteinPts = 5;
      proteinTag = 'Fonte de proteína';
    }
    if (proteinPts > 0) {
      const effectivePts = Math.round(proteinPts * scale);
      bonusPts += effectivePts;
      if (!reduceProteinBenefit && proteinTag && effectivePts >= 5) {
        positiveCandidates.push({ weight: effectivePts, tag: proteinTag });
      }
    }
  }

  // 3. Fibras com teto (13 pts), reduzidas em ultraprocessados doces/fritos
  if (fiberG !== null && !profile.isPowderCondiment) {
    const fiberMultiplier = isSevereProcessed ? 0.3 : isModerateProcessed ? 0.6 : 1;
    let fiberPts = 0;
    let fiberTag: string | null = null;
    if (fiberG >= 6) {
      fiberPts = 13;
      fiberTag = 'Rico em fibras';
    } else if (fiberG >= 3) {
      fiberPts = 9;
      fiberTag = 'Fonte de fibras';
    } else if (fiberG >= 1.5 || (profile.isWholeFruitOrVeg && fiberG >= 1)) {
      fiberPts = 6;
      if (profile.isWholeFruitOrVeg) {
        fiberTag = 'Fonte de fibras';
      }
    }
    if (fiberPts > 0) {
      const effectiveFiberPts = Math.round(fiberPts * fiberMultiplier);
      bonusPts += effectiveFiberPts;
      if (!isSevereProcessed && fiberTag && effectiveFiberPts >= 5) {
        positiveCandidates.push({ weight: effectiveFiberPts, tag: fiberTag });
      }
    }
  }

  // 4. Sódio (null permanece estritamente neutro; doces/ultraprocessados não ganham bônus)
  if (sodiumMg !== null) {
    if (sodiumMg >= 1000) {
      penaltyRaw += 18;
      negativeCandidates.push({ weight: 18, tag: 'Muito alto em sódio' });
    } else if (sodiumMg >= 650) {
      penaltyRaw += 14;
      negativeCandidates.push({ weight: 14, tag: 'Alto em sódio' });
    } else if (sodiumMg >= 380) {
      penaltyRaw += 9;
      negativeCandidates.push({ weight: 9, tag: 'Alto em sódio' });
    } else if (sodiumMg >= 230) {
      penaltyRaw += 4;
    } else if (sodiumMg <= 120 && !isAnyProcessed && !profile.isPureFatOrOil) {
      bonusPts += 5;
      positiveCandidates.push({ weight: 5, tag: 'Baixo em sódio' });
    }
  }

  // 5. Gordura saturada (null permanece estritamente neutro)
  if (satFatG !== null) {
    if (satFatG >= 13) {
      const w = profile.isPureFatOrOil ? 14 : 16;
      penaltyRaw += w;
      negativeCandidates.push({ weight: w, tag: 'Rico em gordura sat.' });
    } else if (satFatG >= 8) {
      penaltyRaw += 12;
      negativeCandidates.push({ weight: 12, tag: 'Rico em gordura sat.' });
    } else if (satFatG >= 4.5) {
      penaltyRaw += 7;
      negativeCandidates.push({ weight: 7, tag: 'Rico em gordura sat.' });
    } else if (satFatG >= 2.5 && !normalizeText(food.category).includes('ovos')) {
      penaltyRaw += 3;
    } else if (satFatG <= 1.5 && !isAnyProcessed && !profile.isPureFatOrOil) {
      bonusPts += 3;
      positiveCandidates.push({ weight: 3, tag: 'Baixa gordura sat.' });
    }
  }

  // 6. Açúcares explícitos e inferência para açúcares livres/refinados quando sugarG === null
  const isIntrinsicNaturalSugarOnly = profile.isWholeFruitOrVeg && !isAnyProcessed;
  if (sugarG !== null && !isIntrinsicNaturalSugarOnly) {
    if (sugarG >= 30) {
      penaltyRaw += 20;
      negativeCandidates.push({ weight: 20, tag: 'Alto em açúcares' });
    } else if (sugarG >= 18) {
      penaltyRaw += 15;
      negativeCandidates.push({ weight: 15, tag: 'Alto em açúcares' });
    } else if (sugarG >= 9) {
      penaltyRaw += 9;
      negativeCandidates.push({ weight: 9, tag: 'Alto em açúcares' });
    } else if (sugarG >= 4.5 && isAnyProcessed) {
      penaltyRaw += 4;
    }
  } else if (sugarG === null) {
    if (profile.isPureSugaryDrink || profile.isPureSugarOrCandy) {
      penaltyRaw += 20;
      negativeCandidates.push({ weight: 20, tag: 'Alto em açúcar livre' });
    } else if (profile.isCandyOrUltraSweet) {
      penaltyRaw += 14;
      negativeCandidates.push({ weight: 14, tag: 'Alto em açúcar livre' });
    } else if (profile.isSweetSnackOrBakery || profile.isSweetenedDrink || profile.isSimpleCake) {
      penaltyRaw += 10;
      negativeCandidates.push({ weight: 10, tag: 'Carboidrato refinado' });
    } else if (
      carbsG !== null &&
      carbsG >= 35 &&
      (fiberG ?? 0) < 3.5 &&
      !profile.isWholeFruitOrVeg &&
      !profile.isHealthyWholeStaple &&
      (isAnyProcessed || normalizeText(food.category).includes('cereais'))
    ) {
      penaltyRaw += isSevereProcessed ? 8 : 5;
      negativeCandidates.push({ weight: 7, tag: 'Baixo teor de fibras' });
    }
  }

  // 7. Densidade calórica moderada (sem empilhar peso punitivo excessivo)
  if (!profile.isPureFatOrOil && !profile.isHealthyWholeStaple && !profile.isPlainSupplement) {
    if (kcal >= 420 && (proteinG ?? 0) < 14 && (fiberG ?? 0) < 5) {
      penaltyRaw += 9;
      negativeCandidates.push({ weight: 9, tag: 'Alta densidade calórica' });
    } else if (kcal >= 300 && isSevereProcessed && (proteinG ?? 0) < 12) {
      penaltyRaw += 5;
      negativeCandidates.push({ weight: 5, tag: 'Alta densidade calórica' });
    }
  } else if (profile.isPureFatOrOil && kcal >= 700 && (satFatG ?? 0) >= 22) {
    penaltyRaw += 10;
    negativeCandidates.push({ weight: 10, tag: 'Alta densidade calórica' });
  }

  // 8. Micronutrientes (teto +4; bloqueado em severamente processados)
  if (!isSevereProcessed && !profile.isPowderCondiment) {
    let microBonus = 0;
    if (calciumMg !== null && calciumMg >= CALCIUM_DAILY_REF_MG * 0.15) {
      microBonus += 2;
      positiveCandidates.push({ weight: 2, tag: 'Fonte de cálcio' });
    }
    if (ironMg !== null && ironMg >= IRON_DAILY_REF_MG * 0.15) {
      microBonus += 2;
      positiveCandidates.push({ weight: 2, tag: 'Fonte de ferro' });
    }
    bonusPts += Math.min(4, microBonus);
  }

  // Curva suave de decaimento nas penalidades acumuladas (evita colapso para 0)
  const compressedPenalty =
    penaltyRaw <= 20 ? penaltyRaw : 20 + (penaltyRaw - 20) * 0.45;
  const maxPenaltyBudget = profile.isPureSugarOrCandy || profile.isPureFatOrOil ? 42 : 36;
  const effectivePenalty = Math.min(maxPenaltyBudget, compressedPenalty);

  let score = 58 + bonusPts - effectivePenalty;
  let floor = 5;

  // 9. Calibração de faixas por categoria/processamento
  if (profile.isPureSugaryDrink) {
    score = Math.min(score - 22, 18);
    floor = 8;
    negativeCandidates.push({ weight: 24, tag: 'Bebida açucarada' });
  } else if (profile.isPureSugarOrCandy) {
    score = Math.min(score - 20, 17);
    floor = 5;
    negativeCandidates.push({ weight: 23, tag: 'Açúcar concentrado' });
  } else if (profile.isDistilledAlcohol) {
    score = Math.min(score - 22, 17);
    floor = 6;
    negativeCandidates.push({ weight: 24, tag: 'Bebida alcoólica' });
  } else if (profile.isFermentedAlcohol) {
    score = Math.min(score - 14, 34);
    floor = 20;
    negativeCandidates.push({ weight: 19, tag: 'Bebida alcoólica' });
  } else if (profile.isCandyOrUltraSweet) {
    score = Math.min(score - 6, 36);
    floor = 20;
    negativeCandidates.push({ weight: 18, tag: 'Ultraprocessado doce' });
  } else if (profile.isProcessedMeat) {
    const cap = (sodiumMg ?? 0) >= 650 || (satFatG ?? 0) >= 8 ? 35 : 39;
    score = Math.min(score - 8, cap);
    floor = 20;
    negativeCandidates.push({ weight: 18, tag: 'Carne processada' });
  } else if (profile.isFriedOrSavorySnack) {
    score = Math.min(score - 6, 37);
    floor = 20;
    negativeCandidates.push({ weight: 17, tag: 'Fritura / ultraprocessado' });
  } else if (profile.isSweetSnackOrBakery) {
    score = Math.min(score - 4, 38);
    floor = 20;
    negativeCandidates.push({ weight: 16, tag: 'Doce / panificação' });
  } else if (profile.isDietSoda) {
    score = Math.min(score - 6, 48);
    floor = 30;
    negativeCandidates.push({ weight: 14, tag: 'Bebida ultraprocessada' });
  } else if (profile.isDietCreamyDessert) {
    score = Math.min(score - 4, 52);
    floor = 36;
    negativeCandidates.push({ weight: 12, tag: 'Sobremesa ultraprocessada' });
  } else if (profile.isSweetenedDrink) {
    score = Math.min(score - 4, 52);
    floor = 36;
    negativeCandidates.push({ weight: 14, tag: 'Bebida adoçada' });
  } else if (profile.isSweetFruitBowl) {
    score = Math.min(score, 58);
    floor = 40;
    negativeCandidates.push({ weight: 8, tag: 'Açúcar livre' });
  } else if (profile.isSimpleCake || profile.isSavoryBreadedOrReady) {
    score = Math.min(score, 54);
    floor = 36;
  } else if (profile.isPureFatOrOil) {
    // Permite piso menor (2) apenas para gorduras puras com agravantes máximos (sal + alta sat.)
    const hasExtremeFatAggravants = (sodiumMg ?? 0) >= 650 && (satFatG ?? 0) >= 15;
    floor = hasExtremeFatAggravants ? 2 : 12;
  }

  if (profile.isPowderCondiment) {
    score = Math.min(score, 74);
  }

  // Bebidas não calóricas puras (água, chá sem açúcar, café puro) sem serem refrigerante/álcool
  if (
    kcal <= 5 &&
    (sodiumMg === null || sodiumMg <= 50) &&
    !isAnyProcessed &&
    !profile.isPowderCondiment
  ) {
    score = Math.max(score, 74);
    positiveCandidates.push({ weight: 8, tag: 'Baixo teor calórico' });
  }

  const finalScore = clampScore(score, floor, 98);
  const tier: Exclude<FoodHealthTier, 'unavailable'> =
    finalScore >= 80
      ? 'very_healthy'
      : finalScore >= 60
        ? 'healthy'
        : finalScore >= 40
          ? 'moderate'
          : 'unhealthy';

  positiveCandidates.sort((a, b) => b.weight - a.weight);
  negativeCandidates.sort((a, b) => b.weight - a.weight);

  const tags: string[] = [];
  if (finalScore >= 60) {
    for (const cand of positiveCandidates) {
      if (tags.length >= 2) break;
      if (!tags.includes(cand.tag)) tags.push(cand.tag);
    }
    if (tags.length < 2 && negativeCandidates.length > 0 && finalScore < 75) {
      tags.push(negativeCandidates[0].tag);
    }
  } else {
    for (const cand of negativeCandidates) {
      if (tags.length >= 2) break;
      if (!tags.includes(cand.tag)) tags.push(cand.tag);
    }
    if (tags.length < 2 && positiveCandidates.length > 0 && finalScore >= 42) {
      tags.push(positiveCandidates[0].tag);
    }
  }

  const meta = TIER_META[tier];
  return {
    score: finalScore,
    tier,
    label: meta.label,
    tags,
    accentColor: meta.accentColor,
    glowRgb: meta.glowRgb,
  };
}

/**
 * Retorna apenas os micronutrientes efetivamente preenchidos no alimento
 * com percentual do valor diário de referência (% VD).
 */
export function resolveMicronutrientDailyValues(
  nutrients: TacoNutrientsPer100g,
): MicronutrientDailyValueItem[] {
  const items: MicronutrientDailyValueItem[] = [];
  const calcium = resolveKnownNutrientNumber(nutrients.calciumMg, 1);
  if (calcium !== null) {
    items.push({
      id: 'calcium',
      label: 'Cálcio',
      valueFormatted: formatNutrientValue(nutrients.calciumMg, 'mg'),
      dailyPercent: Math.min(200, Math.round((calcium / CALCIUM_DAILY_REF_MG) * 100)),
    });
  }

  const iron = resolveKnownNutrientNumber(nutrients.ironMg, 2);
  if (iron !== null) {
    items.push({
      id: 'iron',
      label: 'Ferro',
      valueFormatted: formatNutrientValue(nutrients.ironMg, 'mg', 2),
      dailyPercent: Math.min(200, Math.round((iron / IRON_DAILY_REF_MG) * 100)),
    });
  }

  return items;
}
