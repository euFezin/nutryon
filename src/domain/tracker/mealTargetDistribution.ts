import type { DefaultMealSlot, MealSection } from '@/domain/types';

/**
 * Pesos distributivos sugeridos (estritamente orientativos) para as 4 refeições padrão
 * quando o usuário possui meta calórica ativa:
 * - Café da manhã: 25%
 * - Almoço: 35%
 * - Jantar: 25%
 * - Lanche: 15% (absorve eventual arredondamento de ±1 kcal para somar exatamente a meta)
 */
const DEFAULT_MEAL_WEIGHTS: Record<Exclude<DefaultMealSlot, 'snack'>, number> = {
  breakfast: 0.25,
  lunch: 0.35,
  dinner: 0.25,
};

const DASHBOARD_SLOT_ORDER: Record<DefaultMealSlot | 'custom', number> = {
  breakfast: 0,
  lunch: 1,
  dinner: 2,
  snack: 3,
  custom: 4,
};

/**
 * Ordena as refeições para exibição natural na Dashboard:
 * Café da manhã → Almoço → Jantar → Lanche → Refeições personalizadas.
 */
export function orderMealsForDashboard(meals: readonly MealSection[]): MealSection[] {
  return [...meals].sort((a, b) => {
    const orderA = DASHBOARD_SLOT_ORDER[a.slot] ?? 4;
    const orderB = DASHBOARD_SLOT_ORDER[b.slot] ?? 4;
    return orderA - orderB;
  });
}

/**
 * Calcula metas calóricas sugeridas (informativas) para cada refeição padrão
 * com base na meta calórica diária ativa. Refeições personalizadas ou ausência
 * de meta retornam `null` (sem inventar metas artificiais).
 */
export function estimateMealCalorieTargets(
  targetCalories: number | null,
  meals: readonly MealSection[],
): ReadonlyMap<string, number | null> {
  const result = new Map<string, number | null>();

  if (targetCalories === null || !Number.isFinite(targetCalories) || targetCalories <= 0) {
    for (const meal of meals) {
      result.set(meal.id, null);
    }
    return result;
  }

  const roundedTarget = Math.round(targetCalories);
  const breakfastKcal = Math.round(roundedTarget * DEFAULT_MEAL_WEIGHTS.breakfast);
  const lunchKcal = Math.round(roundedTarget * DEFAULT_MEAL_WEIGHTS.lunch);
  const dinnerKcal = Math.round(roundedTarget * DEFAULT_MEAL_WEIGHTS.dinner);
  const snackKcal = Math.max(0, roundedTarget - breakfastKcal - lunchKcal - dinnerKcal);

  const bySlot: Record<DefaultMealSlot, number> = {
    breakfast: breakfastKcal,
    lunch: lunchKcal,
    dinner: dinnerKcal,
    snack: snackKcal,
  };

  for (const meal of meals) {
    if (meal.slot === 'custom') {
      result.set(meal.id, null);
    } else {
      result.set(meal.id, bySlot[meal.slot]);
    }
  }

  return result;
}
