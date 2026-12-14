import type { FavoriteFoodRef, HabitReferenceGoals, WeightGoals } from '@/domain/types';

export interface UserPreferences {
  rememberSessionDefault: boolean;
  /** Sugestões de hidratação configuradas por usuário (ml/dia), nunca prescrição clínica. */
  waterSuggestionByUser?: Record<string, number>;
  /** Metas de referência configuráveis de sono e passos por usuário. */
  habitGoalsByUser?: Record<string, HabitReferenceGoals>;
  /** Metas de peso inicial e desejado configuradas por usuário. */
  weightGoalsByUser?: Record<string, WeightGoals>;
  /** Referências leves de alimentos favoritos por usuário (sem duplicar dados nutricionais). */
  favoriteFoodsByUser?: Record<string, FavoriteFoodRef[]>;
}

export interface PreferencesRepository {
  getPreferences(): Promise<UserPreferences>;
  savePreferences(preferences: UserPreferences): Promise<void>;
}
