import { describe, expect, it } from 'vitest';
import { parseAndValidateBackup } from '@/domain/backup/backupValidators';
import {
  DEFAULT_USER_UI_PREFERENCES,
  isValidThemePreference,
  NUTRYON_BACKUP_APP_ID,
  NUTRYON_BACKUP_SCHEMA_VERSION,
  resolveUserUiPreferences,
} from '@/domain/types';

function makeMinimalBackup(uiPreferences?: Record<string, unknown>) {
  return {
    app: NUTRYON_BACKUP_APP_ID,
    schemaVersion: NUTRYON_BACKUP_SCHEMA_VERSION,
    exportedAt: '2026-12-23T12:00:00.000Z',
    userId: 'user-theme-test',
    data: {
      profile: null,
      plans: [],
      mealLogs: [],
      dailyHabits: [],
      weightEntries: [],
      customFoods: [],
      savedMeals: [],
      preferences: {
        favoriteFoods: [],
        recentFoodIds: [],
        activePlanId: null,
        exerciseWeeklyDays: 4,
        ...(uiPreferences ? { uiPreferences } : {}),
      },
    },
  };
}

describe('themePreference (v1.29.0 Etapa 1)', () => {
  it('usa dark como padrão e resolve dark, light e system com fallback seguro', () => {
    expect(DEFAULT_USER_UI_PREFERENCES.themePreference).toBe('dark');
    expect(resolveUserUiPreferences().themePreference).toBe('dark');
    expect(resolveUserUiPreferences({ themePreference: 'light' }).themePreference).toBe('light');
    expect(resolveUserUiPreferences({ themePreference: 'system' }).themePreference).toBe('system');
    expect(
      resolveUserUiPreferences({
        themePreference: 'invalid' as unknown as 'dark',
      }).themePreference,
    ).toBe('dark');

    expect(isValidThemePreference('dark')).toBe(true);
    expect(isValidThemePreference('light')).toBe(true);
    expect(isValidThemePreference('system')).toBe(true);
    expect(isValidThemePreference('high-contrast')).toBe(false);
    expect(isValidThemePreference(123)).toBe(false);
  });

  it('valida themePreference no backup preservando compatibilidade retroativa', () => {
    const legacy = makeMinimalBackup({});
    const legacyRes = parseAndValidateBackup(JSON.stringify(legacy));
    expect(legacyRes.error).toBeNull();
    expect(legacyRes.payload?.data.preferences.uiPreferences?.themePreference).toBeUndefined();

    const light = makeMinimalBackup({ themePreference: 'light' });
    const lightRes = parseAndValidateBackup(JSON.stringify(light));
    expect(lightRes.error).toBeNull();
    expect(lightRes.payload?.data.preferences.uiPreferences?.themePreference).toBe('light');

    const unknownString = makeMinimalBackup({ themePreference: 'sepia' });
    const unknownRes = parseAndValidateBackup(JSON.stringify(unknownString));
    expect(unknownRes.error).toBeNull();
    expect(unknownRes.payload?.data.preferences.uiPreferences?.themePreference).toBe('dark');

    const badType = makeMinimalBackup({ themePreference: 42 });
    const badRes = parseAndValidateBackup(JSON.stringify(badType));
    expect(badRes.error).toBeTruthy();
  });
});
