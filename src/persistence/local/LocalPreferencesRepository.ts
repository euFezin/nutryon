import type { PreferencesRepository, UserPreferences } from '@/persistence/contracts';

const PREFERENCES_KEY = 'nutryon:v1:preferences';

const DEFAULT_PREFERENCES: UserPreferences = {
  rememberSessionDefault: true,
};

export class LocalPreferencesRepository implements PreferencesRepository {
  async getPreferences(): Promise<UserPreferences> {
    const raw = window.localStorage.getItem(PREFERENCES_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };

    try {
      const parsed = JSON.parse(raw) as Partial<UserPreferences>;
      const result: UserPreferences = {
        rememberSessionDefault:
          typeof parsed.rememberSessionDefault === 'boolean'
            ? parsed.rememberSessionDefault
            : DEFAULT_PREFERENCES.rememberSessionDefault,
      };
      if (parsed.waterSuggestionByUser && typeof parsed.waterSuggestionByUser === 'object') {
        result.waterSuggestionByUser = parsed.waterSuggestionByUser;
      }
      if (parsed.habitGoalsByUser && typeof parsed.habitGoalsByUser === 'object') {
        result.habitGoalsByUser = parsed.habitGoalsByUser;
      }
      if (parsed.exerciseWeeklyDaysByUser && typeof parsed.exerciseWeeklyDaysByUser === 'object') {
        result.exerciseWeeklyDaysByUser = parsed.exerciseWeeklyDaysByUser;
      }
      if (
        parsed.nutritionQualityGoalsByUser &&
        typeof parsed.nutritionQualityGoalsByUser === 'object'
      ) {
        result.nutritionQualityGoalsByUser = parsed.nutritionQualityGoalsByUser;
      }
      if (parsed.weightGoalsByUser && typeof parsed.weightGoalsByUser === 'object') {
        result.weightGoalsByUser = parsed.weightGoalsByUser;
      }
      if (parsed.favoriteFoodsByUser && typeof parsed.favoriteFoodsByUser === 'object') {
        result.favoriteFoodsByUser = parsed.favoriteFoodsByUser;
      }
      if (parsed.uiPreferencesByUser && typeof parsed.uiPreferencesByUser === 'object') {
        result.uiPreferencesByUser = parsed.uiPreferencesByUser;
      }
      return result;
    } catch {
      return { ...DEFAULT_PREFERENCES };
    }
  }

  async savePreferences(preferences: UserPreferences): Promise<void> {
    window.localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
  }
}
