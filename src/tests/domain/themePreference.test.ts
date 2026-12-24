import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { syncAndroidStandaloneDataset } from '@/app/platform/androidSafeArea';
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

  it('impede uso inválido do shorthand --border-card-midnight em CSS Modules (v1.29.1)', () => {
    function collectCssFiles(dir: string): string[] {
      const files: string[] = [];
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) {
          files.push(...collectCssFiles(full));
        } else if (entry.name.endsWith('.css')) {
          files.push(full);
        }
      }
      return files;
    }

    const cssFiles = collectCssFiles(join(process.cwd(), 'src'));
    expect(cssFiles.length).toBeGreaterThan(10);

    for (const filePath of cssFiles) {
      const content = readFileSync(filePath, 'utf8');
      expect(content).not.toMatch(/1px\s+solid\s+var\(--border-card-midnight\)/);
      expect(content).not.toMatch(/border-color:\s*var\(--border-card-midnight\)/);
    }
  });

  it('marca data-android-standalone somente em PWA Android standalone/fullscreen (v1.29.1)', () => {
    const mockRoot = { dataset: {} as DOMStringMap };
    const makeDoc = (referrer = '') =>
      ({
        referrer,
        documentElement: mockRoot,
      }) as unknown as Document;

    const androidStandaloneWin = {
      navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 8) Chrome/136.0 Mobile' },
      matchMedia: (q: string) => ({ matches: q.includes('standalone') }),
    } as unknown as Window;

    expect(syncAndroidStandaloneDataset(androidStandaloneWin, makeDoc())).toBe(true);
    expect(mockRoot.dataset.androidStandalone).toBe('true');

    const iosStandaloneWin = {
      navigator: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' },
      matchMedia: (q: string) => ({ matches: q.includes('standalone') }),
    } as unknown as Window;

    expect(syncAndroidStandaloneDataset(iosStandaloneWin, makeDoc())).toBe(false);
    expect(mockRoot.dataset.androidStandalone).toBeUndefined();

    const androidBrowserWin = {
      navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 15) Chrome/136.0 Mobile' },
      matchMedia: () => ({ matches: false }),
    } as unknown as Window;

    expect(syncAndroidStandaloneDataset(androidBrowserWin, makeDoc())).toBe(false);
    expect(syncAndroidStandaloneDataset(androidBrowserWin, makeDoc('android-app://com.nutryon'))).toBe(true);
  });

  it('mantém theme-color alinhado a --color-bg-base (#0f172a) e glows contínuos até o topo no Android', () => {
    const indexHtml = readFileSync(join(process.cwd(), 'index.html'), 'utf8');
    expect(indexHtml).toContain('viewport-fit=cover');
    expect(indexHtml).toContain('content="#0f172a"');
    expect(indexHtml).not.toContain('#090a14');

    const viteConfig = readFileSync(join(process.cwd(), 'vite.config.ts'), 'utf8');
    expect(viteConfig).toContain("background_color: '#0f172a'");
    expect(viteConfig).toContain("theme_color: '#0f172a'");

    const providerSource = readFileSync(
      join(process.cwd(), 'src/app/providers/UiPreferencesProvider.tsx'),
      'utf8',
    );
    expect(providerSource).not.toContain('#090a14');
    expect(providerSource).toContain('#0f172a');

    const resetCss = readFileSync(join(process.cwd(), 'src/styles/reset.css'), 'utf8');
    expect(resetCss).toMatch(/html\s*\{[^}]*background-color:\s*var\(--color-bg-base\)/);

    const tokensCss = readFileSync(join(process.cwd(), 'src/styles/tokens.css'), 'utf8');
    expect(tokensCss).toContain('--safe-top: env(safe-area-inset-top, 0px);');
    expect(tokensCss).not.toMatch(/data-android-standalone/);

    const glowFiles = [
      'src/pages/StreaksPage/StreaksPage.module.css',
      'src/pages/CalorieTrackerPage/AddFoodModal.module.css',
      'src/pages/CalorieTrackerPage/RecipeBuilderModal.module.css',
      'src/components/SummaryModal/DailyWeeklySummaryModal.module.css',
      'src/pages/ExercisesPage/LogExerciseModal.module.css',
    ];
    for (const relPath of glowFiles) {
      const css = readFileSync(join(process.cwd(), relPath), 'utf8');
      expect(css).not.toMatch(/data-android-standalone/);
    }
  });
});
