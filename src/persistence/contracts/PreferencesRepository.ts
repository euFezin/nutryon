export interface UserPreferences {
  rememberSessionDefault: boolean;
  /** Sugestões de hidratação configuradas por usuário (ml/dia), nunca prescrição clínica. */
  waterSuggestionByUser?: Record<string, number>;
}

export interface PreferencesRepository {
  getPreferences(): Promise<UserPreferences>;
  savePreferences(preferences: UserPreferences): Promise<void>;
}
