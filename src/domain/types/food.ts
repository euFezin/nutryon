import type { ISODateString } from './habit';

/**
 * Semântica fiel à Tabela TACO (4ª edição - NEPA/UNICAMP):
 * - number: valor numérico por 100g da porção comestível
 * - 'Tr': traços (quantidade presente abaixo do limite de quantificação)
 * - null: dado não aplicável ('NA') ou não disponível ('*') na fonte oficial
 */
export type TacoNutrientValue = number | 'Tr' | null;

export type FoodSource = 'taco' | 'tbca' | 'ai_estimated' | 'tnib' | 'supplement' | 'custom';

export type FoodUnit = 'g' | 'ml';

/** Referência leve de alimento favoritado pelo usuário (isolada por userId). */
export interface FavoriteFoodRef {
  foodId: string;
  foodSource: FoodSource;
  addedAt: string;
}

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
  /** Opcional: ausente nas bases TACO e TBCA embarcadas; disponível quando preenchido em alimentos personalizados. */
  sugarG?: TacoNutrientValue;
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

export interface AiFood {
  id: string;
  source: 'ai_estimated';
  name: string;
  category: string;
  unit: FoodUnit;
  preparation: string | null;
  servingLabel: string | null;
  servingGrams: number | null;
  aliases?: readonly string[];
  per100g: TacoNutrientsPer100g;
}

export interface TnibFood {
  id: string;
  source: 'tnib';
  tnibSource?: 'label' | 'estimado';
  name: string;
  category: string;
  unit: FoodUnit;
  preparation: string | null;
  brandOrNotes: string | null;
  servingLabel: string | null;
  servingGrams: number | null;
  aliases?: readonly string[];
  per100g: TacoNutrientsPer100g;
}

export interface CustomFoodNutrientsPer100g {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number | null;
  sodiumMg: number | null;
  /** Opcional (v1.14.0): açúcares totais declarados no rótulo, por 100 g. */
  sugarG?: number | null;
}

export interface CustomFood {
  id: string;
  userId: string;
  name: string;
  brandOrNotes: string | null;
  category: string;
  /** Unidade de medida de referência do alimento (padrão retroativo: 'g'; 1 ml equivale a 1 g na base). */
  unit?: FoodUnit;
  servingLabel: string | null;
  servingGrams: number | null;
  per100g: CustomFoodNutrientsPer100g;
  createdAt: string;
  updatedAt: string;
}

export interface GenericSupplementSourceRef {
  manufacturer: string;
  product: string;
  flavor: string;
  servingGrams: number;
  kcalPerServing: number;
  proteinPerServingG: number;
  carbsPerServingG: number;
  fatPerServingG: number;
  referenceUrl: string;
}

export interface GenericSupplementFood {
  id: string;
  code: string;
  name: string;
  shortDescription: string;
  category: string;
  servingLabel: string;
  servingGrams: number;
  aliases: readonly string[];
  per100g: CustomFoodNutrientsPer100g;
  /** Faixas observadas por 100 g nos rótulos reais analisados (transparência nutricional). */
  observedRangeNote: string;
  /** Nota informativa exibida no detalhe explicando que se trata de média estimada de mercado. */
  referenceNote: string;
  /** Referências reais auditadas que compuseram a média representativa. */
  sources: readonly GenericSupplementSourceRef[];
}

/**
 * Representação unificada de alimento para busca e cálculo proporcional,
 * preservando distinção explícita entre Tabela TACO oficial, TBCA/USP,
 * suplemento genérico estimado e alimento personalizado.
 */
export interface CatalogFood {
  id: string;
  source: FoodSource;
  tacoCode: number | null;
  tbcaCode: string | null;
  name: string;
  category: string;
  /** Unidade de medida explícita quando definida (ex.: alimento personalizado em ml). */
  unit?: FoodUnit;
  preparation: string | null;
  brandOrNotes: string | null;
  servingLabel: string | null;
  servingGrams: number | null;
  per100g: TacoNutrientsPer100g;
  /** Indica referência genérica estimada a partir de média de rótulos reais (ex.: suplementos). */
  isGenericEstimate?: boolean;
  /** Nota sobre faixa de variação e metodologia da referência estimada. */
  referenceNote?: string | null;
}

export type DefaultMealSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner';

export interface MealFoodItem {
  id: string;
  foodId: string;
  /** Default implícito 'taco' para retrocompatibilidade com registros da v1.0/v1.1. */
  foodSource?: FoodSource;
  foodName: string;
  /** Unidade opcional de exibição ('g' ou 'ml'); inferida retroativamente via resolveFoodUnit quando ausente. */
  unit?: FoodUnit;
  grams: number;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  /** Opcional (v1.14.0): snapshot proporcional de fibras (g). null/undefined = indisponível na fonte/legado. */
  fiberG?: number | null;
  /** Opcional (v1.14.0): snapshot proporcional de sódio (mg). null/undefined = indisponível na fonte/legado. */
  sodiumMg?: number | null;
  /** Opcional (v1.14.0): snapshot proporcional de açúcares totais (g). null/undefined = indisponível na fonte. */
  sugarG?: number | null;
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
  /** Opcional (v1.14.0): snapshot de qualidade nutricional por 100 g. */
  fiberG?: number | null;
  sodiumMg?: number | null;
  sugarG?: number | null;
}

export interface SavedMealItem {
  id: string;
  foodId: string;
  foodSource: FoodSource;
  foodName: string;
  unit?: FoodUnit;
  grams: number;
  snapshotPer100g: NutrientSnapshotPer100g;
}

export type SavedMealKind = 'meal' | 'recipe';

export interface SavedMeal {
  id: string;
  userId: string;
  name: string;
  notes: string | null;
  /** Opcional (v1.28.0): distingue modelo simples de receita com rendimento em porções. */
  kind?: SavedMealKind;
  /** Opcional (v1.28.0): rendimento total da receita em porções (padrão 1). */
  yieldServings?: number | null;
  items: SavedMealItem[];
  createdAt: string;
  updatedAt: string;
}
