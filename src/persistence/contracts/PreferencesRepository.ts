import type {
  BottomNavRouteId,
  FavoriteFoodRef,
  HabitReferenceGoals,
  InterfaceMode,
  NutritionQualityGoals,
  SimplifiedFocusMacro,
  ToastDuration,
  ToastPreferenceMode,
  UserUiPreferences,
  WeightGoals,
} from '@/domain/types';

export type {
  BottomNavRouteId,
  InterfaceMode,
  SimplifiedFocusMacro,
  ToastDuration,
  ToastPreferenceMode,
  UserUiPreferences,
};

export interface UserPreferences {
  rememberSessionDefault: boolean;
  /** Sugestões de hidratação configuradas por usuário (ml/dia), nunca prescrição clínica. */
  waterSuggestionByUser?: Record<string, number>;
  /** Metas de referência configuráveis de sono e passos por usuário. */
  habitGoalsByUser?: Record<string, HabitReferenceGoals>;
  /** Meta semanal configurável de dias de treino por usuário (1 a 7 dias/semana). */
  exerciseWeeklyDaysByUser?: Record<string, number>;
  /** Referências informativas configuráveis de qualidade nutricional (fibras/sódio) por usuário. */
  nutritionQualityGoalsByUser?: Record<string, NutritionQualityGoals>;
  /** Metas de peso inicial e desejado configuradas por usuário. */
  weightGoalsByUser?: Record<string, WeightGoals>;
  /** Referências leves de alimentos favoritos por usuário (sem duplicar dados nutricionais). */
  favoriteFoodsByUser?: Record<string, FavoriteFoodRef[]>;
  /** Preferências leves de interface por usuário (ex.: comportamento de avisos rápidos). */
  uiPreferencesByUser?: Record<string, UserUiPreferences>;
}

export interface PreferencesRepository {
  getPreferences(): Promise<UserPreferences>;
  savePreferences(preferences: UserPreferences): Promise<void>;
}
