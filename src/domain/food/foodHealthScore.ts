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

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

/**
 * Calcula deterministicamente o Score de Saúde (0–100) a partir dos campos
 * nutricionais por 100 g / 100 ml já presentes em `CatalogFood`.
 * Valores ausentes (`null`/`undefined`) permanecem neutros.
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
  const fiberG = resolveKnownNutrientNumber(p.fiberG, 1);
  const sodiumMg = resolveKnownNutrientNumber(p.sodiumMg, 1);
  const satFatG = resolveKnownNutrientNumber(p.saturatedFatG, 2);
  const sugarG = resolveKnownNutrientNumber(p.sugarG, 1);
  const calciumMg = resolveKnownNutrientNumber(p.calciumMg, 1);
  const ironMg = resolveKnownNutrientNumber(p.ironMg, 2);

  let score = 60;
  const positiveCandidates: Array<{ weight: number; tag: string }> = [];
  const negativeCandidates: Array<{ weight: number; tag: string }> = [];

  if (proteinG !== null) {
    if (proteinG >= 20) {
      score += 22;
      positiveCandidates.push({ weight: 22, tag: 'Rico em proteína' });
    } else if (proteinG >= 12) {
      score += 16;
      positiveCandidates.push({ weight: 16, tag: 'Rico em proteína' });
    } else if (proteinG >= 6) {
      score += 9;
      positiveCandidates.push({ weight: 9, tag: 'Fonte de proteína' });
    } else if (proteinG >= 3) {
      score += 4;
    }
  }

  if (fiberG !== null) {
    if (fiberG >= 6) {
      score += 16;
      positiveCandidates.push({ weight: 16, tag: 'Rico em fibras' });
    } else if (fiberG >= 3) {
      score += 11;
      positiveCandidates.push({ weight: 11, tag: 'Fonte de fibras' });
    } else if (fiberG >= 1.5) {
      score += 6;
    }
  }

  if (sodiumMg !== null) {
    if (sodiumMg >= 800) {
      score -= 22;
      negativeCandidates.push({ weight: 22, tag: 'Alto em sódio' });
    } else if (sodiumMg >= 450) {
      score -= 14;
      negativeCandidates.push({ weight: 14, tag: 'Alto em sódio' });
    } else if (sodiumMg >= 250) {
      score -= 7;
    } else if (sodiumMg <= 120) {
      score += 6;
      positiveCandidates.push({ weight: 6, tag: 'Baixo em sódio' });
    }
  }

  if (satFatG !== null) {
    if (satFatG >= 10) {
      score -= 18;
      negativeCandidates.push({ weight: 18, tag: 'Rico em gordura sat.' });
    } else if (satFatG >= 5) {
      score -= 11;
      negativeCandidates.push({ weight: 11, tag: 'Rico em gordura sat.' });
    } else if (satFatG >= 2.5) {
      score -= 5;
    } else if (satFatG <= 1.5) {
      score += 4;
      positiveCandidates.push({ weight: 4, tag: 'Baixa gordura sat.' });
    }
  }

  if (sugarG !== null) {
    if (sugarG >= 22) {
      score -= 18;
      negativeCandidates.push({ weight: 18, tag: 'Alto em açúcares' });
    } else if (sugarG >= 12) {
      score -= 11;
      negativeCandidates.push({ weight: 11, tag: 'Alto em açúcares' });
    } else if (sugarG >= 6) {
      score -= 5;
    }
  }

  if (calciumMg !== null && calciumMg >= CALCIUM_DAILY_REF_MG * 0.15) {
    score += 4;
    positiveCandidates.push({ weight: 4, tag: 'Fonte de cálcio' });
  }
  if (ironMg !== null && ironMg >= IRON_DAILY_REF_MG * 0.15) {
    score += 4;
    positiveCandidates.push({ weight: 4, tag: 'Fonte de ferro' });
  }

  if (kcal >= 450 && (proteinG ?? 0) < 10 && (fiberG ?? 0) < 3) {
    score -= 10;
    negativeCandidates.push({ weight: 10, tag: 'Alta densidade calórica' });
  }

  if (kcal <= 5 && (sodiumMg ?? 0) <= 50 && positiveCandidates.length <= 1) {
    score = Math.max(score, 72);
    positiveCandidates.push({ weight: 8, tag: 'Baixo teor calórico' });
  }

  const finalScore = clampScore(score);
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
    if (tags.length < 2 && positiveCandidates.length > 0) {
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
