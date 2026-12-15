import type {
  CustomExercise,
  CustomFood,
  DailyHabitRecord,
  DailyMealLog,
  ExerciseEntry,
  NutritionPlan,
  PhysicalProfile,
  SavedMeal,
  WeightEntry,
} from '@/domain/types';

export interface UserBackupDomainSnapshot {
  profile: PhysicalProfile | null;
  plans: NutritionPlan[];
  mealLogs: DailyMealLog[];
  dailyHabits: DailyHabitRecord[];
  weightEntries: WeightEntry[];
  customFoods: CustomFood[];
  savedMeals: SavedMeal[];
  exerciseEntries?: ExerciseEntry[];
  customExercises?: CustomExercise[];
}

export interface UserDataBackupRepository {
  /**
   * Substitui atomicamente todos os dados de domínio de `userId` em uma única
   * transação multi-store `readwrite` (excluindo credenciais/usuários).
   * Qualquer falha aborta a transação inteira, preservando o estado anterior
   * sem afetar registros de outros usuários.
   */
  replaceAllForUserAtomically(
    userId: string,
    snapshot: UserBackupDomainSnapshot,
  ): Promise<void>;
}
