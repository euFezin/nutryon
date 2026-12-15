/**
 * Referências informativas de qualidade nutricional configuráveis pelo usuário.
 * Valores `null` utilizam as referências padrão (25 g/dia de fibras e 2.000 mg/dia de sódio).
 * Não representam prescrição clínica nem alteram metas calóricas/TDEE.
 */
export interface NutritionQualityGoals {
  fiberTargetG: number | null;
  sodiumLimitMg: number | null;
}

export interface ResolvedNutritionQualityGoals {
  fiberTargetG: number;
  sodiumLimitMg: number;
  isFiberCustom: boolean;
  isSodiumCustom: boolean;
}

export interface DailyQualityTotals {
  fiberG: number;
  sodiumMg: number;
  sugarG: number;
  itemsWithFiber: number;
  itemsWithSodium: number;
  itemsWithSugar: number;
  totalItems: number;
  exceededSodiumLimit: boolean;
}

export interface NutritionReportQualityAverages {
  averageFiberG: number | null;
  daysWithFiberData: number;
  averageSodiumMg: number | null;
  daysWithSodiumData: number;
  daysExceedingSodiumLimit: number;
  averageSugarG: number | null;
  daysWithSugarData: number;
  fiberTargetG: number;
  sodiumLimitMg: number;
}
