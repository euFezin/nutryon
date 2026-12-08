import type { ISODateString } from './habit';

/**
 * Semântica fiel à Tabela TACO (4ª edição - NEPA/UNICAMP):
 * - number: valor numérico por 100g da porção comestível
 * - 'Tr': traços (quantidade presente abaixo do limite de quantificação)
 * - null: dado não aplicável ('NA') ou não disponível ('*') na fonte oficial
 */
export type TacoNutrientValue = number | 'Tr' | null;

export type FoodSource = 'taco' | 'tbca' | 'custom';

export type FoodEnergyStatus =
  | 'official'
  | 'atwater_calculated'
  | 'not_applicable'
  | 'unavailable_in_source';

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

export interface TbcaFood {
  id: string;
  tbcaCode: string;
  name: string;
  category: string;
  preparation: string | null;
  per100g: TacoNutrientsPer100g;
}

export interface CustomFoodNutrientsPer100g {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number | null;
  sodiumMg: number | null;
}

export interface CustomFood {
  id: string;
  userId: string;
  name: string;
  brandOrNotes: string | null;
  category: string;
  servingLabel: string | null;
  servingGrams: number | null;
  per100g: CustomFoodNutrientsPer100g;
  createdAt: string;
  updatedAt: string;
}

/**
 * Representação unificada de alimento para busca e cálculo proporcional,
 * preservando distinção explícita entre Tabela TACO oficial, TBCA/USP e alimento personalizado.
 */
export interface CatalogFood {
  id: string;
  source: FoodSource;
  tacoCode: number | null;
  tbcaCode: string | null;
  name: string;
  category: string;
  preparation: string | null;
  brandOrNotes: string | null;
  servingLabel: string | null;
  servingGrams: number | null;
  per100g: TacoNutrientsPer100g;
}

export type DefaultMealSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner';

export interface MealFoodItem {
  id: string;
  foodId: string;
  /** Default implícito 'taco' para retrocompatibilidade com registros da v1.0/v1.1. */
  foodSource?: FoodSource;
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

export interface NutrientSnapshotPer100g {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export interface SavedMealItem {
  id: string;
  foodId: string;
  foodSource: FoodSource;
  foodName: string;
  grams: number;
  snapshotPer100g: NutrientSnapshotPer100g;
}

export interface SavedMeal {
  id: string;
  userId: string;
  name: string;
  notes: string | null;
  items: SavedMealItem[];
  createdAt: string;
  updatedAt: string;
}
