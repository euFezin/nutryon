import type { ISODateString } from './habit';

/**
 * Semântica fiel à Tabela TACO (4ª edição - NEPA/UNICAMP):
 * - number: valor numérico por 100g da porção comestível
 * - 'Tr': traços (quantidade presente abaixo do limite de quantificação)
 * - null: dado não aplicável ('NA') ou não disponível ('*') na fonte oficial
 */
export type TacoNutrientValue = number | 'Tr' | null;

export interface TacoNutrientsPer100g {
  kcal: TacoNutrientValue;
  proteinG: TacoNutrientValue;
  carbsG: TacoNutrientValue;
  fatG: TacoNutrientValue;
  fiberG: TacoNutrientValue;
  sodiumMg: TacoNutrientValue;
  calciumMg: TacoNutrientValue;
  ironMg: TacoNutrientValue;
  cholesterolMg: TacoNutrientValue;
  saturatedFatG: TacoNutrientValue;
}

export interface TacoFood {
  id: string;
  tacoCode: number;
  name: string;
  category: string;
  preparation: string | null;
  per100g: TacoNutrientsPer100g;
}

export type DefaultMealSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner';

export interface MealFoodItem {
  id: string;
  foodId: string;
  foodName: string;
  grams: number;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  addedAt: string;
}

export interface MealSection {
  id: string;
  name: string;
  slot: DefaultMealSlot | 'custom';
  items: MealFoodItem[];
}

export interface DailyMealLog {
  id: string;
  userId: string;
  date: ISODateString;
  meals: MealSection[];
  updatedAt: string;
}
