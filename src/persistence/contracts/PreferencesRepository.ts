export interface UserPreferences {
  rememberSessionDefault: boolean;
}

export interface PreferencesRepository {
  getPreferences(): Promise<UserPreferences>;
  savePreferences(preferences: UserPreferences): Promise<void>;
}
