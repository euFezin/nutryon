import { describe, expect, it } from 'vitest';
import {
  buildBackupPreview,
  parseAndValidateBackup,
} from '@/domain/backup/backupValidators';
import {
  NUTRYON_BACKUP_APP_ID,
  NUTRYON_BACKUP_MAX_BYTES,
  NUTRYON_BACKUP_SCHEMA_VERSION,
  type NutryonBackupPayload,
} from '@/domain/types';

function makeValidBackup(overrides: Partial<NutryonBackupPayload> = {}): NutryonBackupPayload {
  return {
    app: NUTRYON_BACKUP_APP_ID,
    schemaVersion: NUTRYON_BACKUP_SCHEMA_VERSION,
    exportedAt: '2026-12-14T10:00:00.000Z',
    userId: 'user-origin-1',
    data: {
      profile: {
        id: 'profile-user-origin-1',
        userId: 'user-origin-1',
        sex: 'male',
        ageYears: 28,
        weightKg: 80,
        heightCm: 180,
        activityLevel: 'moderate',
        goal: 'cutting',
        initialWeightKg: 82,
        targetWeightKg: 76,
        waterGoalMl: 2800,
        updatedAt: '2026-12-14T09:00:00.000Z',
      },
      plans: [
        {
          id: 'plan-1',
          userId: 'user-origin-1',
          name: 'Emagrecimento moderado',
          goal: 'cutting',
          strategyKey: 'cutting_moderate',
          bmrKcal: 1810,
          tdeeKcal: 2806,
          targetCalories: 2306,
          proteinG: 160,
          carbsG: 280,
          fatG: 61,
          explanation: 'Plano equilibrado.',
          createdAt: '2026-12-14T09:00:00.000Z',
        },
      ],
      mealLogs: [
        {
          id: 'user-origin-1:2026-12-14',
          userId: 'user-origin-1',
          date: '2026-12-14',
          meals: [
            {
              id: 'meal-breakfast',
              name: 'Café da manhã',
              slot: 'breakfast',
              items: [
                {
                  id: 'item-1',
                  foodId: 'custom-whey-1',
                  foodSource: 'custom',
                  foodName: 'Whey Concentrado Meu',
                  grams: 30,
                  kcal: 120,
                  proteinG: 21,
                  carbsG: 4.5,
                  fatG: 2,
                  addedAt: '2026-12-14T08:00:00.000Z',
                },
                {
                  id: 'item-2',
                  foodId: 'supp-wpc',
                  foodSource: 'supplement',
                  foodName: 'Whey Protein Concentrado (WPC)',
                  grams: 30,
                  kcal: 121.2,
                  proteinG: 20.8,
                  carbsG: 4.9,
                  fatG: 2.2,
                  addedAt: '2026-12-14T08:05:00.000Z',
                },
              ],
            },
          ],
          updatedAt: '2026-12-14T08:05:00.000Z',
        },
      ],
      dailyHabits: [
        {
          id: 'user-origin-1:2026-12-14',
          userId: 'user-origin-1',
          date: '2026-12-14',
          waterMl: 1500,
          sleepHours: 7.5,
          steps: 6000,
          updatedAt: '2026-12-14T09:00:00.000Z',
        },
      ],
      weightEntries: [
        {
          id: 'user-origin-1:2026-12-14',
          userId: 'user-origin-1',
          date: '2026-12-14',
          weightKg: 80.2,
          notes: 'Em jejum',
          createdAt: '2026-12-14T07:00:00.000Z',
          updatedAt: '2026-12-14T07:00:00.000Z',
        },
      ],
      customFoods: [
        {
          id: 'custom-whey-1',
          userId: 'user-origin-1',
          name: 'Whey Concentrado Meu',
          brandOrNotes: 'Rótulo real',
          category: 'Industrializados e suplementos',
          servingLabel: '1 scoop',
          servingGrams: 30,
          per100g: {
            kcal: 400,
            proteinG: 70,
            carbsG: 15,
            fatG: 6.7,
            fiberG: null,
            sodiumMg: null,
          },
          createdAt: '2026-12-13T10:00:00.000Z',
          updatedAt: '2026-12-13T10:00:00.000Z',
        },
      ],
      savedMeals: [
        {
          id: 'saved-meal-1',
          userId: 'user-origin-1',
          name: 'Shake matinal',
          notes: null,
          items: [
            {
              id: 'sm-item-1',
              foodId: 'custom-whey-1',
              foodSource: 'custom',
              foodName: 'Whey Concentrado Meu',
              grams: 30,
              snapshotPer100g: { kcal: 400, proteinG: 70, carbsG: 15, fatG: 6.7 },
            },
          ],
          createdAt: '2026-12-13T11:00:00.000Z',
          updatedAt: '2026-12-13T11:00:00.000Z',
        },
      ],
      preferences: {
        waterSuggestionMl: 2800,
        weightGoals: { initialWeightKg: 82, targetWeightKg: 76 },
        favoriteFoods: [
          {
            foodId: 'custom-whey-1',
            foodSource: 'custom',
            addedAt: '2026-12-14T08:00:00.000Z',
          },
          {
            foodId: 'taco-53',
            foodSource: 'taco',
            addedAt: '2026-12-14T08:01:00.000Z',
          },
        ],
      },
    },
    ...overrides,
  };
}

describe('backupValidators (Etapa 1 — v1.11.0)', () => {
  it('valida um payload completo e calcula corretamente o resumo de prévia', () => {
    const valid = makeValidBackup();
    const result = parseAndValidateBackup(JSON.stringify(valid));
    expect(result.error).toBeNull();
    expect(result.payload).toMatchObject(valid);
    expect(result.payload?.data.exerciseEntries).toEqual([]);
    expect(result.payload?.data.customExercises).toEqual([]);

    const sameUserPreview = buildBackupPreview(result.payload!, 'user-origin-1');
    expect(sameUserPreview).toEqual({
      exportedAt: '2026-12-14T10:00:00.000Z',
      sourceUserId: 'user-origin-1',
      isFromDifferentAccount: false,
      hasProfile: true,
      plansCount: 1,
      mealLogDaysCount: 1,
      mealItemsCount: 2,
      habitDaysCount: 1,
      weightEntriesCount: 1,
      customFoodsCount: 1,
      savedMealsCount: 1,
      exerciseEntriesCount: 0,
      customExercisesCount: 0,
      favoritesCount: 2,
    });

    const otherUserPreview = buildBackupPreview(result.payload!, 'user-other-2');
    expect(otherUserPreview.isFromDifferentAccount).toBe(true);
  });

  it('rejeita JSON vazio, malformado, acima de 15 MB, app inválido, versão incompatível e campos de credenciais', () => {
    expect(parseAndValidateBackup('').error).toMatch(/vazio/i);
    expect(parseAndValidateBackup('{invalido').error).toMatch(/inválido ou corrompido/i);

    const hugeString = 'a'.repeat(NUTRYON_BACKUP_MAX_BYTES + 10);
    expect(parseAndValidateBackup(hugeString).error).toMatch(/15 MB/i);

    const wrongApp = { ...makeValidBackup(), app: 'outro-app' };
    expect(parseAndValidateBackup(JSON.stringify(wrongApp)).error).toMatch(/não pertence ao aplicativo Nutryon/i);

    const wrongVersion = { ...makeValidBackup(), schemaVersion: 99 };
    expect(parseAndValidateBackup(JSON.stringify(wrongVersion)).error).toMatch(/Versão de backup não suportada/i);

    const withPassword = { ...makeValidBackup(), password: 'secret' };
    expect(parseAndValidateBackup(JSON.stringify(withPassword)).error).toMatch(/autenticação não permitidos/i);

    const withUsersInData = {
      ...makeValidBackup(),
      data: { ...makeValidBackup().data, users: [] },
    };
    expect(parseAndValidateBackup(JSON.stringify(withUsersInData)).error).toMatch(/credenciais não permitidos/i);
  });

  it('rejeita datas inválidas/duplicadas, valores fora dos limites e referências quebradas em favoritos personalizados', () => {
    const invalidDateHabit = makeValidBackup();
    invalidDateHabit.data.dailyHabits[0].date = '2026-02-30';
    expect(parseAndValidateBackup(JSON.stringify(invalidDateHabit)).error).toMatch(/hábitos diários/i);

    const duplicateMealDate = makeValidBackup();
    duplicateMealDate.data.mealLogs.push({ ...duplicateMealDate.data.mealLogs[0] });
    expect(parseAndValidateBackup(JSON.stringify(duplicateMealDate)).error).toMatch(/duplicados/i);

    const invalidWeight = makeValidBackup();
    invalidWeight.data.weightEntries[0].weightKg = 5;
    expect(parseAndValidateBackup(JSON.stringify(invalidWeight)).error).toMatch(/medição de peso/i);

    const invalidSource = makeValidBackup();
    (invalidSource.data.mealLogs[0].meals[0].items[0] as { foodSource: string }).foodSource =
      'desconhecida';
    expect(parseAndValidateBackup(JSON.stringify(invalidSource)).error).toMatch(/Origem de alimento inválida/i);

    const danglingCustomFav = makeValidBackup();
    danglingCustomFav.data.preferences.favoriteFoods.push({
      foodId: 'custom-inexistente',
      foodSource: 'custom',
      addedAt: '2026-12-14T08:10:00.000Z',
    });
    expect(parseAndValidateBackup(JSON.stringify(danglingCustomFav)).error).toMatch(
      /favorito personalizado cuja referência não existe/i,
    );
  });

  it('valida novos campos de uiPreferences e aplica fallback 2s quando toastDuration for inválido', () => {
    const withUiPrefs = makeValidBackup();
    withUiPrefs.data.preferences.uiPreferences = {
      toastDuration: '3s',
      selectedVixAvatarId: 'vix_aqua',
      birthDate: '1996-05-12',
      city: 'São Paulo',
      bottomNavItems: ['dashboard', 'tracker', 'profile'],
      weeklyFlexDays: [5, 6, 0, 2],
      weeklyFlexBonusKcal: 400,
      shopSpentCoins: 40,
      streakShieldCount: 2,
      reinforcedShieldCount: 3,
      purchasedShopItems: ['vix_natalino', 'flame_silver', 'invalido'],
      protectedStreakDates: ['2026-12-18'],
      favoriteExerciseIds: ['comp-12020', 'comp-12020', 'custom-1'],
      weeklyExerciseRoutine: {
        1: { kind: 'workout', muscles: ['upper_chest', 'triceps'], label: 'Push' },
        3: { kind: 'rest' },
      },
    };

    const parsed = parseAndValidateBackup(JSON.stringify(withUiPrefs));
    expect(parsed.error).toBeNull();
    expect(parsed.payload?.data.preferences.uiPreferences).toEqual({
      toastDuration: '3s',
      selectedVixAvatarId: 'vix_aqua',
      birthDate: '1996-05-12',
      city: 'São Paulo',
      bottomNavItems: ['dashboard', 'tracker', 'profile'],
      weeklyFlexDays: [0, 5, 6],
      weeklyFlexBonusKcal: 400,
      shopSpentCoins: 40,
      streakShieldCount: 2,
      reinforcedShieldCount: 3,
      purchasedShopItems: ['flame_silver', 'vix_natalino'],
      protectedStreakDates: ['2026-12-18'],
      favoriteExerciseIds: ['comp-12020', 'custom-1'],
      weeklyExerciseRoutine: {
        1: { kind: 'workout', muscles: ['upper_chest', 'triceps'], label: 'Push' },
        3: { kind: 'rest' },
      },
    });

    const invalidDuration = makeValidBackup();
    (
      invalidDuration.data.preferences as unknown as { uiPreferences: Record<string, unknown> }
    ).uiPreferences = {
      toastDuration: '99s',
    };
    const fallbackResult = parseAndValidateBackup(JSON.stringify(invalidDuration));
    expect(fallbackResult.error).toBeNull();
    expect(fallbackResult.payload?.data.preferences.uiPreferences?.toastDuration).toBe('2s');
  });
});
