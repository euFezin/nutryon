import type { CustomExercise, ExerciseEntry } from './exercise';
import type { CustomFood, DailyMealLog, FavoriteFoodRef, SavedMeal } from './food';
import type { DailyHabitRecord } from './habit';
import type { HabitReferenceGoals } from './habitMetrics';
import type { NutritionPlan, PhysicalProfile } from './nutrition';
import type { NutritionQualityGoals } from './nutritionQuality';
import type { UserUiPreferences } from './uiPreferences';
import type { WeightEntry, WeightGoals } from './weight';

export const NUTRYON_BACKUP_APP_ID = 'nutryon' as const;
export const NUTRYON_BACKUP_SCHEMA_VERSION = 1 as const;
export const NUTRYON_BACKUP_MAX_BYTES = 15 * 1024 * 1024;

export interface NutryonBackupPreferences {
  waterSuggestionMl: number | null;
  habitGoals?: HabitReferenceGoals | null;
  exerciseWeeklyDaysGoal?: number | null;
  nutritionQualityGoals?: NutritionQualityGoals | null;
  weightGoals: WeightGoals | null;
  favoriteFoods: FavoriteFoodRef[];
  uiPreferences?: UserUiPreferences | null;
}

export interface NutryonBackupData {
  profile: PhysicalProfile | null;
  plans: NutritionPlan[];
  mealLogs: DailyMealLog[];
  dailyHabits: DailyHabitRecord[];
  weightEntries: WeightEntry[];
  customFoods: CustomFood[];
  savedMeals: SavedMeal[];
  exerciseEntries?: ExerciseEntry[];
  customExercises?: CustomExercise[];
  preferences: NutryonBackupPreferences;
}

/**
 * Formato versionado de backup local (JSON) do Nutryon.
 * Por segurança, credenciais, hashes de senha, salts e sessões nunca são incluídos.
 */
export interface NutryonBackupPayload {
  app: typeof NUTRYON_BACKUP_APP_ID;
  schemaVersion: typeof NUTRYON_BACKUP_SCHEMA_VERSION;
  exportedAt: string;
  userId: string;
  data: NutryonBackupData;
}

export interface BackupPreviewSummary {
  exportedAt: string;
  sourceUserId: string;
  isFromDifferentAccount: boolean;
  hasProfile: boolean;
  plansCount: number;
  mealLogDaysCount: number;
  mealItemsCount: number;
  habitDaysCount: number;
  weightEntriesCount: number;
  customFoodsCount: number;
  savedMealsCount: number;
  exerciseEntriesCount: number;
  customExercisesCount: number;
  favoritesCount: number;
}

export type BackupValidationResult =
  | { payload: NutryonBackupPayload; error: null }
  | { payload: null; error: string };
