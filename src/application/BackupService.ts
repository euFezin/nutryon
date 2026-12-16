import { StreakService } from '@/application/StreakService';
import {
  buildBackupPreview,
  parseAndValidateBackup,
} from '@/domain/backup/backupValidators';
import { toLocalISODate } from '@/domain/tracker/dateUtils';
import {
  NUTRYON_BACKUP_APP_ID,
  NUTRYON_BACKUP_SCHEMA_VERSION,
  type BackupPreviewSummary,
  type CustomExercise,
  type CustomFood,
  type DailyHabitRecord,
  type DailyMealLog,
  type DailyStreakSummary,
  type ExerciseEntry,
  type FavoriteFoodRef,
  type ISODateString,
  type NutryonBackupPayload,
  type NutryonBackupPreferences,
  type NutritionPlan,
  type PhysicalProfile,
  type SavedMeal,
  type WeightEntry,
} from '@/domain/types';
import type {
  CustomExerciseRepository,
  CustomFoodRepository,
  DailyHabitRepository,
  ExerciseRepository,
  MealLogRepository,
  PreferencesRepository,
  ProfilePlanRepository,
  SavedMealRepository,
  UserBackupDomainSnapshot,
  UserDataBackupRepository,
  UserPreferences,
  WeightRepository,
} from '@/persistence/contracts';

export class BackupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupError';
  }
}

export interface BackupServiceRepositories {
  profilePlans: ProfilePlanRepository;
  mealLogs: MealLogRepository;
  dailyHabits: DailyHabitRepository;
  weightEntries: WeightRepository;
  customFoods: CustomFoodRepository;
  savedMeals: SavedMealRepository;
  exerciseEntries?: ExerciseRepository;
  customExercises?: CustomExerciseRepository;
  preferences: PreferencesRepository;
  userDataBackup: UserDataBackupRepository;
}

export interface BackupImportResult {
  preview: BackupPreviewSummary;
  streak: DailyStreakSummary;
  isCrossAccount: boolean;
  remappedCustomFoodIds: ReadonlyMap<string, string>;
  remappedCustomExerciseIds: ReadonlyMap<string, string>;
}

export interface PreparedBackupRestore {
  domainSnapshot: UserBackupDomainSnapshot;
  preferences: NutryonBackupPreferences;
  isCrossAccount: boolean;
  remappedCustomFoodIds: Map<string, string>;
  remappedCustomExerciseIds: Map<string, string>;
}

/**
 * Evento global leve emitido após restauração bem-sucedida de backup para atualizar
 * componentes reativos (como Dashboard e Streak) sem exigir recarregamento manual da página.
 */
export const DATA_RESTORED_EVENT = 'nutryon:data-restored';

export function notifyDataRestored(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(DATA_RESTORED_EVENT));
  }
}

/**
 * Reassocia todos os registros de um backup validado à conta de destino (`targetUserId`).
 * Quando `payload.userId !== targetUserId` (importação entre contas), remapeia IDs de
 * `plans`, `customFoods`, `savedMeals` e itens dependentes, propagando todas as referências
 * (`mealLogs`, `savedMeals` e `favoriteFoods`) sem colidir com dados de outras contas.
 */
export function prepareBackupForTargetUser(
  targetUserId: string,
  payload: NutryonBackupPayload,
): PreparedBackupRestore {
  const isCrossAccount = payload.userId !== targetUserId;
  const remappedCustomFoodIds = new Map<string, string>();
  const remappedCustomExerciseIds = new Map<string, string>();

  const profile: PhysicalProfile | null = payload.data.profile
    ? {
        ...payload.data.profile,
        id: isCrossAccount ? `profile-${targetUserId}` : payload.data.profile.id,
        userId: targetUserId,
      }
    : null;

  const plans: NutritionPlan[] = payload.data.plans.map((plan) => ({
    ...plan,
    id: isCrossAccount ? crypto.randomUUID() : plan.id,
    userId: targetUserId,
  }));

  const customFoods: CustomFood[] = payload.data.customFoods.map((food) => {
    const nextId = isCrossAccount ? `custom-${crypto.randomUUID()}` : food.id;
    if (isCrossAccount) {
      remappedCustomFoodIds.set(food.id, nextId);
    }
    return {
      ...food,
      id: nextId,
      userId: targetUserId,
      per100g: { ...food.per100g },
    };
  });

  const remapCustomFoodId = (foodId: string, foodSource?: string): string => {
    if (!isCrossAccount) return foodId;
    if (foodSource === 'custom' || foodId.startsWith('custom-')) {
      return remappedCustomFoodIds.get(foodId) ?? foodId;
    }
    return foodId;
  };

  const mealLogs: DailyMealLog[] = payload.data.mealLogs.map((log) => ({
    ...log,
    id: `${targetUserId}:${log.date}`,
    userId: targetUserId,
    meals: log.meals.map((meal) => ({
      ...meal,
      items: meal.items.map((item) => ({
        ...item,
        id: isCrossAccount ? crypto.randomUUID() : item.id,
        foodId: remapCustomFoodId(item.foodId, item.foodSource),
      })),
    })),
  }));

  const dailyHabits: DailyHabitRecord[] = payload.data.dailyHabits.map((habit) => ({
    ...habit,
    id: `${targetUserId}:${habit.date}`,
    userId: targetUserId,
  }));

  const weightEntries: WeightEntry[] = payload.data.weightEntries.map((entry) => ({
    ...entry,
    id: `${targetUserId}:${entry.date}`,
    userId: targetUserId,
  }));

  const savedMeals: SavedMeal[] = payload.data.savedMeals.map((meal) => ({
    ...meal,
    id: isCrossAccount ? `saved-meal-${crypto.randomUUID()}` : meal.id,
    userId: targetUserId,
    items: meal.items.map((item) => ({
      ...item,
      id: isCrossAccount ? crypto.randomUUID() : item.id,
      foodId: remapCustomFoodId(item.foodId, item.foodSource),
      snapshotPer100g: { ...item.snapshotPer100g },
    })),
  }));

  const customExercises: CustomExercise[] = (payload.data.customExercises ?? []).map((exercise) => {
    const nextId = isCrossAccount ? `custom-ex-${crypto.randomUUID()}` : exercise.id;
    if (isCrossAccount) {
      remappedCustomExerciseIds.set(exercise.id, nextId);
    }
    return {
      ...exercise,
      id: nextId,
      userId: targetUserId,
    };
  });

  const exerciseEntries: ExerciseEntry[] = (payload.data.exerciseEntries ?? []).map((entry) => {
    const nextCustomExerciseId =
      isCrossAccount && entry.customExerciseId !== null
        ? (remappedCustomExerciseIds.get(entry.customExerciseId) ?? entry.customExerciseId)
        : entry.customExerciseId;

    return {
      ...entry,
      id: isCrossAccount ? `ex-${crypto.randomUUID()}` : entry.id,
      userId: targetUserId,
      customExerciseId: nextCustomExerciseId,
    };
  });

  const favoriteFoods: FavoriteFoodRef[] = payload.data.preferences.favoriteFoods.map((fav) => ({
    ...fav,
    foodId: remapCustomFoodId(fav.foodId, fav.foodSource),
  }));

  return {
    domainSnapshot: {
      profile,
      plans,
      mealLogs,
      dailyHabits,
      weightEntries,
      customFoods,
      savedMeals,
      exerciseEntries,
      customExercises,
    },
    preferences: {
      waterSuggestionMl: payload.data.preferences.waterSuggestionMl,
      habitGoals: payload.data.preferences.habitGoals
        ? { ...payload.data.preferences.habitGoals }
        : null,
      exerciseWeeklyDaysGoal: payload.data.preferences.exerciseWeeklyDaysGoal ?? null,
      nutritionQualityGoals: payload.data.preferences.nutritionQualityGoals
        ? { ...payload.data.preferences.nutritionQualityGoals }
        : null,
      weightGoals: payload.data.preferences.weightGoals
        ? { ...payload.data.preferences.weightGoals }
        : null,
      favoriteFoods,
      ...(payload.data.preferences.uiPreferences
        ? { uiPreferences: { ...payload.data.preferences.uiPreferences } }
        : {}),
    },
    isCrossAccount,
    remappedCustomFoodIds,
    remappedCustomExerciseIds,
  };
}

/**
 * Serviço de exportação e restauração local de backups (JSON v1).
 *
 * Livre de acoplamento direto com a API nativa do IndexedDB: delega a gravação
 * atômica multi-store exclusivamente ao contrato `UserDataBackupRepository`.
 */
export class BackupService {
  private readonly repos: BackupServiceRepositories;
  private readonly streakService: StreakService;

  constructor(repos: BackupServiceRepositories) {
    this.repos = repos;
    this.streakService = new StreakService(repos.mealLogs, repos.dailyHabits);
  }

  async exportUserBackup(userId: string): Promise<NutryonBackupPayload> {
    if (!userId.trim()) {
      throw new BackupError('Usuário inválido para exportação de backup.');
    }

    const [
      profile,
      plans,
      mealLogs,
      dailyHabits,
      weightEntries,
      customFoods,
      savedMeals,
      exerciseEntries,
      customExercises,
      prefs,
    ] = await Promise.all([
      this.repos.profilePlans.getProfileByUserId(userId),
      this.repos.profilePlans.listPlansByUserId(userId),
      this.repos.mealLogs.listByUser(userId),
      this.repos.dailyHabits.listByUser(userId),
      this.repos.weightEntries.listByUser(userId),
      this.repos.customFoods.listByUser(userId),
      this.repos.savedMeals.listByUser(userId),
      this.repos.exerciseEntries ? this.repos.exerciseEntries.listByUser(userId) : Promise.resolve([]),
      this.repos.customExercises ? this.repos.customExercises.listByUser(userId) : Promise.resolve([]),
      this.repos.preferences.getPreferences(),
    ]);

    const validCustomIds = new Set(customFoods.map((food) => food.id));
    const rawFavorites = prefs.favoriteFoodsByUser?.[userId] ?? [];
    const favoriteFoods = rawFavorites.filter(
      (fav) => fav.foodSource !== 'custom' || validCustomIds.has(fav.foodId),
    );

    return {
      app: NUTRYON_BACKUP_APP_ID,
      schemaVersion: NUTRYON_BACKUP_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      userId,
      data: {
        profile,
        plans,
        mealLogs,
        dailyHabits,
        weightEntries,
        customFoods,
        savedMeals,
        exerciseEntries,
        customExercises,
        preferences: {
          waterSuggestionMl: prefs.waterSuggestionByUser?.[userId] ?? null,
          habitGoals: prefs.habitGoalsByUser?.[userId] ?? null,
          exerciseWeeklyDaysGoal: prefs.exerciseWeeklyDaysByUser?.[userId] ?? null,
          nutritionQualityGoals: prefs.nutritionQualityGoalsByUser?.[userId] ?? null,
          weightGoals: prefs.weightGoalsByUser?.[userId] ?? null,
          favoriteFoods,
          uiPreferences: prefs.uiPreferencesByUser?.[userId] ?? null,
        },
      },
    };
  }

  serializeBackup(payload: NutryonBackupPayload): string {
    return JSON.stringify(payload, null, 2);
  }

  buildBackupFilename(dateStr: ISODateString = toLocalISODate()): string {
    return `nutryon-backup-${dateStr}.json`;
  }

  validateRawBackup(rawJson: string): NutryonBackupPayload {
    const result = parseAndValidateBackup(rawJson);
    if (result.error || !result.payload) {
      throw new BackupError(result.error ?? 'Arquivo de backup inválido.');
    }
    return result.payload;
  }

  buildPreview(payload: NutryonBackupPayload, currentUserId: string): BackupPreviewSummary {
    return buildBackupPreview(payload, currentUserId);
  }

  async importUserBackup(
    targetUserId: string,
    payload: NutryonBackupPayload,
    referenceDate?: ISODateString,
  ): Promise<BackupImportResult> {
    if (!targetUserId.trim()) {
      throw new BackupError('Usuário de destino inválido para restauração de backup.');
    }

    // Revalidação defensiva antes de abrir qualquer transação de escrita
    const validated = this.validateRawBackup(JSON.stringify(payload));
    const prepared = prepareBackupForTargetUser(targetUserId, validated);

    // 1. Transação atômica multi-store no IndexedDB (7 stores de domínio do usuário)
    try {
      await this.repos.userDataBackup.replaceAllForUserAtomically(
        targetUserId,
        prepared.domainSnapshot,
      );
    } catch (err) {
      throw new BackupError(
        err instanceof Error
          ? `Não foi possível restaurar o backup (nenhum dado foi alterado): ${err.message}`
          : 'Não foi possível restaurar o backup. Seus dados anteriores foram preservados.',
      );
    }

    // 2. Atualização das preferências do usuário no localStorage (somente após commit do IndexedDB)
    const currentPrefs = await this.repos.preferences.getPreferences();
    const nextPrefs: UserPreferences = {
      ...currentPrefs,
    };

    const nextWater = { ...(currentPrefs.waterSuggestionByUser ?? {}) };
    if (prepared.preferences.waterSuggestionMl !== null) {
      nextWater[targetUserId] = prepared.preferences.waterSuggestionMl;
    } else {
      delete nextWater[targetUserId];
    }
    nextPrefs.waterSuggestionByUser = nextWater;

    const nextHabitGoals = { ...(currentPrefs.habitGoalsByUser ?? {}) };
    if (
      prepared.preferences.habitGoals &&
      (prepared.preferences.habitGoals.sleepTargetHours !== null ||
        prepared.preferences.habitGoals.stepsTarget !== null)
    ) {
      nextHabitGoals[targetUserId] = { ...prepared.preferences.habitGoals };
    } else {
      delete nextHabitGoals[targetUserId];
    }
    nextPrefs.habitGoalsByUser = nextHabitGoals;

    const nextExerciseGoals = { ...(currentPrefs.exerciseWeeklyDaysByUser ?? {}) };
    if (
      prepared.preferences.exerciseWeeklyDaysGoal !== undefined &&
      prepared.preferences.exerciseWeeklyDaysGoal !== null
    ) {
      nextExerciseGoals[targetUserId] = prepared.preferences.exerciseWeeklyDaysGoal;
    } else {
      delete nextExerciseGoals[targetUserId];
    }
    nextPrefs.exerciseWeeklyDaysByUser = nextExerciseGoals;

    const nextQualityGoals = { ...(currentPrefs.nutritionQualityGoalsByUser ?? {}) };
    if (
      prepared.preferences.nutritionQualityGoals &&
      (prepared.preferences.nutritionQualityGoals.fiberTargetG !== null ||
        prepared.preferences.nutritionQualityGoals.sodiumLimitMg !== null)
    ) {
      nextQualityGoals[targetUserId] = { ...prepared.preferences.nutritionQualityGoals };
    } else {
      delete nextQualityGoals[targetUserId];
    }
    nextPrefs.nutritionQualityGoalsByUser = nextQualityGoals;

    const nextWeightGoals = { ...(currentPrefs.weightGoalsByUser ?? {}) };
    if (prepared.preferences.weightGoals !== null) {
      nextWeightGoals[targetUserId] = prepared.preferences.weightGoals;
    } else {
      delete nextWeightGoals[targetUserId];
    }
    nextPrefs.weightGoalsByUser = nextWeightGoals;

    const nextFavorites = { ...(currentPrefs.favoriteFoodsByUser ?? {}) };
    if (prepared.preferences.favoriteFoods.length > 0) {
      nextFavorites[targetUserId] = prepared.preferences.favoriteFoods;
    } else {
      delete nextFavorites[targetUserId];
    }
    nextPrefs.favoriteFoodsByUser = nextFavorites;

    if (prepared.preferences.uiPreferences !== undefined) {
      const nextUiPrefs = { ...(currentPrefs.uiPreferencesByUser ?? {}) };
      if (prepared.preferences.uiPreferences) {
        nextUiPrefs[targetUserId] = { ...prepared.preferences.uiPreferences };
      } else {
        delete nextUiPrefs[targetUserId];
      }
      nextPrefs.uiPreferencesByUser = nextUiPrefs;
    }

    await this.repos.preferences.savePreferences(nextPrefs);

    // 3. Recalcula imediatamente o Streak sobre os dados recém-restaurados
    const streak = await this.streakService.getSummary(targetUserId, referenceDate);
    const preview = this.buildPreview(validated, targetUserId);

    return {
      preview,
      streak,
      isCrossAccount: prepared.isCrossAccount,
      remappedCustomFoodIds: prepared.remappedCustomFoodIds,
      remappedCustomExerciseIds: prepared.remappedCustomExerciseIds,
    };
  }
}
