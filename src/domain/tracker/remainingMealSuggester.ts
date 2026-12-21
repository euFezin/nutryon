import type { RecentCatalogFoodItem } from '@/application/CalorieTrackerService';
import { shiftISODate } from '@/domain/tracker/dateUtils';
import { resolveFoodUnit } from '@/domain/tracker/foodUnit';
import { calculatePortionNutrients } from '@/domain/tracker/tacoCalculator';
import type { CatalogFood, FoodUnit, ISODateString } from '@/domain/types';

export const MIN_REMAINING_SUGGESTION_KCAL = 50;
export const MIN_HISTORY_FOODS_FOR_SUGGESTION = 3;

export interface RemainingMealCandidate {
  food: CatalogFood;
  preferredGrams: number;
  isFavorite: boolean;
  isRecent: boolean;
}

export interface SuggestedFoodItemPortion {
  food: CatalogFood;
  grams: number;
  unit: FoodUnit;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export interface RemainingMealSuggestion {
  id: string;
  title: string;
  reason: string;
  items: SuggestedFoodItemPortion[];
  totalKcal: number;
  totalProteinG: number;
  totalCarbsG: number;
  totalFatG: number;
}

export interface BuildRemainingMealSuggestionsInput {
  remainingKcal: number;
  remainingProteinG: number;
  remainingCarbsG: number;
  remainingFatG: number;
  recentFoods: readonly RecentCatalogFoodItem[];
  favoriteFoods: readonly CatalogFood[];
  today?: ISODateString;
}

export interface RemainingMealSuggestionsResult {
  status: 'ready' | 'low_remaining' | 'insufficient_history';
  suggestions: RemainingMealSuggestion[];
  poolCount: number;
}

function roundPortion(value: number): number {
  if (value <= 10) return 10;
  if (value <= 60) return Math.round(value / 5) * 5;
  return Math.round(value / 10) * 10;
}

function clampPortion(grams: number, minGrams: number, maxGrams: number): number {
  return Math.max(minGrams, Math.min(maxGrams, roundPortion(grams)));
}

function buildPortionSnapshot(food: CatalogFood, grams: number): SuggestedFoodItemPortion {
  const scaled = calculatePortionNutrients(food, grams);
  return {
    food,
    grams,
    unit: resolveFoodUnit(food),
    kcal: Math.round(scaled.totals.kcal),
    proteinG: Math.round(scaled.totals.proteinG * 10) / 10,
    carbsG: Math.round(scaled.totals.carbsG * 10) / 10,
    fatG: Math.round(scaled.totals.fatG * 10) / 10,
  };
}

/**
 * Gera 2 a 3 sugestões realistas com base no saldo restante do dia,
 * utilizando EXCLUSIVAMENTE favoritos do usuário e alimentos registrados nos últimos 30 dias.
 */
export function buildRemainingMealSuggestions(
  input: BuildRemainingMealSuggestionsInput,
): RemainingMealSuggestionsResult {
  const cutoffDate = input.today ? shiftISODate(input.today, -30) : null;
  const candidateMap = new Map<string, RemainingMealCandidate>();

  for (const recent of input.recentFoods) {
    if (cutoffDate && recent.lastUsedDate < cutoffDate) continue;
    const kcalPer100 = recent.food.per100g.kcal;
    if (typeof kcalPer100 !== 'number' || !Number.isFinite(kcalPer100) || kcalPer100 <= 0) {
      continue;
    }
    const key = `${recent.food.source}:${recent.food.id}`;
    candidateMap.set(key, {
      food: recent.food,
      preferredGrams:
        recent.lastGrams > 0 ? recent.lastGrams : (recent.food.servingGrams ?? 100),
      isFavorite: false,
      isRecent: true,
    });
  }

  for (const fav of input.favoriteFoods) {
    const kcalPer100 = fav.per100g.kcal;
    if (typeof kcalPer100 !== 'number' || !Number.isFinite(kcalPer100) || kcalPer100 <= 0) {
      continue;
    }
    const key = `${fav.source}:${fav.id}`;
    const existing = candidateMap.get(key);
    if (existing) {
      existing.isFavorite = true;
    } else {
      candidateMap.set(key, {
        food: fav,
        preferredGrams: fav.servingGrams ?? 100,
        isFavorite: true,
        isRecent: false,
      });
    }
  }

  const candidates = Array.from(candidateMap.values());

  if (input.remainingKcal <= MIN_REMAINING_SUGGESTION_KCAL) {
    return {
      status: 'low_remaining',
      suggestions: [],
      poolCount: candidates.length,
    };
  }

  if (candidates.length < MIN_HISTORY_FOODS_FOR_SUGGESTION) {
    return {
      status: 'insufficient_history',
      suggestions: [],
      poolCount: candidates.length,
    };
  }

  const needProtein = input.remainingProteinG > 10;
  const needCarbs = input.remainingCarbsG > 15;
  const needFat = input.remainingFatG > 6;

  // Pontuar candidatos pelo quanto ajudam a cobrir os macros restantes sem estourar o saldo calórico
  const scored = candidates
    .map((candidate) => {
      const kcal100 = candidate.food.per100g.kcal as number;
      const p100 = typeof candidate.food.per100g.proteinG === 'number' ? candidate.food.per100g.proteinG : 0;
      const c100 = typeof candidate.food.per100g.carbsG === 'number' ? candidate.food.per100g.carbsG : 0;
      const f100 = typeof candidate.food.per100g.fatG === 'number' ? candidate.food.per100g.fatG : 0;

      // Escalar porção realista em torno do histórico ou para caber no orçamento restante
      const maxKcalBudget = input.remainingKcal * 0.95;
      const desiredBudget = Math.min(maxKcalBudget, Math.max(80, input.remainingKcal * 0.72));
      const idealGramsForBudget = (desiredBudget / kcal100) * 100;
      const preferredKcal = (kcal100 * candidate.preferredGrams) / 100;
      const baseGrams =
        preferredKcal <= maxKcalBudget && preferredKcal >= 45
          ? candidate.preferredGrams
          : idealGramsForBudget;
      const grams = clampPortion(baseGrams, 15, 350);
      const snapshot = buildPortionSnapshot(candidate.food, grams);

      let score = 0;
      if (candidate.isFavorite) score += 12;
      if (candidate.isRecent) score += 8;
      if (snapshot.kcal <= input.remainingKcal) score += 25;
      if (needProtein && p100 >= 8) score += Math.min(20, p100 * 0.8);
      if (needCarbs && c100 >= 12) score += Math.min(14, c100 * 0.35);
      if (needFat && f100 >= 6) score += Math.min(10, f100 * 0.5);

      return { candidate, snapshot, score, p100, c100 };
    })
    .filter((entry) => entry.snapshot.kcal > 0 && entry.snapshot.kcal <= input.remainingKcal * 1.05)
    .sort((a, b) => b.score - a.score);

  const suggestions: RemainingMealSuggestion[] = [];
  const usedSignatures = new Set<string>();

  // Sugestão 1 e 2: opções únicas bem ajustadas do histórico/favoritos
  for (const entry of scored) {
    if (suggestions.length >= 2) break;
    const sig = `${entry.snapshot.food.source}:${entry.snapshot.food.id}`;
    if (usedSignatures.has(sig)) continue;
    usedSignatures.add(sig);

    const reasonParts: string[] = [];
    if (entry.candidate.isFavorite) reasonParts.push('dos seus favoritos');
    else reasonParts.push('usado recentemente');
    if (needProtein && entry.snapshot.proteinG >= 10) {
      reasonParts.push(`+${entry.snapshot.proteinG}g de proteína`);
    } else {
      reasonParts.push('encaixa bem no saldo restante');
    }

    suggestions.push({
      id: `single-${sig}`,
      title: entry.snapshot.food.name,
      reason: reasonParts.join(' · '),
      items: [entry.snapshot],
      totalKcal: entry.snapshot.kcal,
      totalProteinG: entry.snapshot.proteinG,
      totalCarbsG: entry.snapshot.carbsG,
      totalFatG: entry.snapshot.fatG,
    });
  }

  // Sugestão 3 (ou fallback se só 1 única coube): combinação complementar de 2 alimentos do histórico
  if (scored.length >= 2 && input.remainingKcal >= 180) {
    const primary = scored.find((s) => s.p100 >= s.c100) ?? scored[0];
    const secondary = scored.find(
      (s) => s.snapshot.food.id !== primary.snapshot.food.id,
    );

    if (primary && secondary) {
      const targetHalf = input.remainingKcal * 0.45;
      const kcal1 = (primary.candidate.food.per100g.kcal as number) || 100;
      const kcal2 = (secondary.candidate.food.per100g.kcal as number) || 100;
      const g1 = clampPortion((targetHalf / kcal1) * 100, 20, 250);
      const g2 = clampPortion((targetHalf / kcal2) * 100, 20, 250);
      const item1 = buildPortionSnapshot(primary.candidate.food, g1);
      const item2 = buildPortionSnapshot(secondary.candidate.food, g2);
      const totalKcal = item1.kcal + item2.kcal;

      if (totalKcal <= input.remainingKcal * 1.05 && totalKcal > 0) {
        suggestions.push({
          id: `combo-${item1.food.id}-${item2.food.id}`,
          title: `${item1.food.name} + ${item2.food.name}`,
          reason: 'Combinação equilibrada com base no seu histórico',
          items: [item1, item2],
          totalKcal,
          totalProteinG: Math.round((item1.proteinG + item2.proteinG) * 10) / 10,
          totalCarbsG: Math.round((item1.carbsG + item2.carbsG) * 10) / 10,
          totalFatG: Math.round((item1.fatG + item2.fatG) * 10) / 10,
        });
      }
    }
  }

  // Completar até 3 sugestões se houver um 3º item disponível
  if (suggestions.length < 3) {
    for (const entry of scored) {
      if (suggestions.length >= 3) break;
      const sig = `${entry.snapshot.food.source}:${entry.snapshot.food.id}`;
      if (usedSignatures.has(sig)) continue;
      usedSignatures.add(sig);
      suggestions.push({
        id: `single-${sig}`,
        title: entry.snapshot.food.name,
        reason: entry.candidate.isFavorite ? 'Dos seus favoritos' : 'Recente no seu diário',
        items: [entry.snapshot],
        totalKcal: entry.snapshot.kcal,
        totalProteinG: entry.snapshot.proteinG,
        totalCarbsG: entry.snapshot.carbsG,
        totalFatG: entry.snapshot.fatG,
      });
    }
  }

  if (suggestions.length === 0) {
    return {
      status: 'low_remaining',
      suggestions: [],
      poolCount: candidates.length,
    };
  }

  return {
    status: 'ready',
    suggestions,
    poolCount: candidates.length,
  };
}
