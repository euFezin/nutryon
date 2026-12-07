export type BiologicalSex = 'male' | 'female';

export type ActivityLevel =
  | 'sedentary'
  | 'light'
  | 'moderate'
  | 'active'
  | 'very_active';

export type GoalType = 'cutting' | 'maintenance' | 'bulking';

export interface PhysicalProfile {
  id: string;
  userId: string;
  sex: BiologicalSex;
  ageYears: number;
  weightKg: number;
  heightCm: number;
  activityLevel: ActivityLevel;
  goal: GoalType;
  initialWeightKg?: number | null;
  targetWeightKg: number | null;
  /** Sugestão configurável pelo usuário (ml/dia), nunca prescrição clínica. */
  waterGoalMl: number | null;
  updatedAt: string;
}

export type MacroCustomizationMode = 'percentage' | 'grams' | 'grams_locked_calories';

export interface NutritionPlan {
  id: string;
  userId: string;
  name: string;
  goal: GoalType;
  strategyKey: string;
  bmrKcal: number;
  tdeeKcal: number;
  targetCalories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  explanation: string;
  isCustom?: boolean;
  customizationMode?: MacroCustomizationMode;
  createdAt: string;
}
