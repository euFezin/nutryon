import { DEFAULT_EXERCISE_WEEKLY_DAYS_GOAL } from '@/domain/exercises/exerciseCalculator';
import { getCompletedFastsCount } from '@/domain/habits/intermittentFasting';
import { evaluateUserMedals } from '@/domain/medals/medalsCatalog';
import {
  SHOP_CATALOG,
  calculateEarnedNutryCoins,
  getAvailableCoins,
  getEffectiveEquippedShopFlameTier,
  type NutryCoinsBreakdown,
  type ShopCatalogItem,
} from '@/domain/shop/streakShop';
import { toLocalISODate } from '@/domain/tracker/dateUtils';
import {
  MAX_REINFORCED_SHIELDS,
  MAX_STREAK_SHIELDS,
  resolveUserUiPreferences,
  type DailyStreakSummary,
  type ISODateString,
  type UserUiPreferences,
} from '@/domain/types';
import type { PersistenceRepositories } from '@/persistence/contracts';
import { DATA_RESTORED_EVENT } from './BackupService';
import { StreakService } from './StreakService';

export class ShopError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ShopError';
  }
}

export interface ShopSummary {
  earnedCoins: number;
  spentCoins: number;
  availableCoins: number;
  coinsBreakdown: NutryCoinsBreakdown;
  streakShieldCount: number;
  reinforcedShieldCount: number;
  purchasedShopItems: string[];
  protectedStreakDates: ISODateString[];
  streakSummary: DailyStreakSummary;
}

export interface ShopMutationResult {
  summary: ShopSummary;
  preferencesPatch: Partial<UserUiPreferences>;
  item: ShopCatalogItem;
}

export class ShopService {
  private readonly repositories: PersistenceRepositories;
  private readonly streakService: StreakService;

  constructor(repositories: PersistenceRepositories) {
    this.repositories = repositories;
    this.streakService = new StreakService(
      repositories.mealLogs,
      repositories.dailyHabits,
      repositories.preferences,
    );
  }

  private emitPreferencesSync() {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event(DATA_RESTORED_EVENT));
    }
  }

  async getSummary(userId: string, referenceDate?: ISODateString): Promise<ShopSummary> {
    const today = referenceDate ?? toLocalISODate();
    const [
      streakSummary,
      mealLogs,
      dailyHabits,
      exerciseEntries,
      customFoods,
      savedMeals,
      weightEntries,
      profile,
      activePlan,
      prefs,
    ] = await Promise.all([
      this.streakService.getSummary(userId, today),
      this.repositories.mealLogs.listByUser(userId),
      this.repositories.dailyHabits.listByUser(userId),
      this.repositories.exerciseEntries.listByUser(userId),
      this.repositories.customFoods.listByUser(userId),
      this.repositories.savedMeals.listByUser(userId),
      this.repositories.weightEntries.listByUser(userId),
      this.repositories.profilePlans.getProfileByUserId(userId),
      this.repositories.profilePlans.getActivePlanByUserId(userId),
      this.repositories.preferences.getPreferences(),
    ]);

    const userPrefs = resolveUserUiPreferences(prefs.uiPreferencesByUser?.[userId]);
    const customWater = prefs.waterSuggestionByUser?.[userId];
    const waterGoalMl = typeof customWater === 'number' ? customWater : (profile?.waterGoalMl ?? null);
    const habitGoals = prefs.habitGoalsByUser?.[userId] ?? null;
    const weeklyDaysGoal =
      prefs.exerciseWeeklyDaysByUser?.[userId] ?? DEFAULT_EXERCISE_WEEKLY_DAYS_GOAL;

    const equippedFlameTier = getEffectiveEquippedShopFlameTier(
      userPrefs.selectedStreakFlameTier,
      userPrefs.purchasedShopItems,
    );

    const medalsSummary = evaluateUserMedals({
      mealLogs,
      dailyHabits,
      exerciseEntries,
      customFoods,
      savedMeals,
      weightEntries,
      activePlan,
      userSex: profile?.sex,
      waterGoalMl: waterGoalMl ?? 2000,
      sleepGoalHours: habitGoals?.sleepTargetHours ?? undefined,
      stepsGoal: habitGoals?.stepsTarget ?? undefined,
      weeklyDaysGoal,
      weeklyExerciseRoutine: userPrefs.weeklyExerciseRoutine,
      weeklyFlexDays: userPrefs.weeklyFlexDays,
      weeklyFlexBonusKcal: userPrefs.weeklyFlexBonusKcal,
      streakSummary,
      uiPreferences: userPrefs,
    });

    const coinsBreakdown = calculateEarnedNutryCoins({
      mealLogs,
      dailyHabits,
      exerciseEntries,
      waterGoalMl,
      habitGoals,
      equippedFlameTier,
      medalBonusCoins: medalsSummary.totalMedalCoins,
      completedFastsCount: getCompletedFastsCount(userPrefs.fastingState),
    });

    return {
      earnedCoins: coinsBreakdown.totalCoins,
      spentCoins: userPrefs.shopSpentCoins,
      availableCoins: getAvailableCoins(coinsBreakdown.totalCoins, userPrefs.shopSpentCoins),
      coinsBreakdown,
      streakShieldCount: userPrefs.streakShieldCount,
      reinforcedShieldCount: userPrefs.reinforcedShieldCount,
      purchasedShopItems: userPrefs.purchasedShopItems,
      protectedStreakDates: userPrefs.protectedStreakDates,
      streakSummary,
    };
  }

  async getAvailableCoinsOnly(userId: string): Promise<number> {
    const summary = await this.getSummary(userId);
    return summary.availableCoins;
  }

  async purchaseItem(
    userId: string,
    itemId: string,
    referenceDate?: ISODateString,
  ): Promise<ShopMutationResult> {
    const item = SHOP_CATALOG.find((entry) => entry.id === itemId);
    if (!item) {
      throw new ShopError('Item da lojinha não encontrado.');
    }

    const current = await this.getSummary(userId, referenceDate);

    if (item.kind === 'shield_standard' && current.streakShieldCount >= MAX_STREAK_SHIELDS) {
      throw new ShopError(
        `Você já atingiu o limite máximo de ${MAX_STREAK_SHIELDS} escudos padrão no estoque.`,
      );
    }

    if (
      item.kind === 'shield_reinforced' &&
      current.reinforcedShieldCount >= MAX_REINFORCED_SHIELDS
    ) {
      throw new ShopError(
        `Você já atingiu o limite máximo de ${MAX_REINFORCED_SHIELDS} escudos reforçados no estoque.`,
      );
    }

    if (
      (item.kind === 'flame' || item.kind === 'vix' || item.kind === 'frame') &&
      current.purchasedShopItems.includes(item.id)
    ) {
      throw new ShopError(`${item.title} já faz parte da sua coleção.`);
    }

    if (current.availableCoins < item.costCoins) {
      throw new ShopError(
        `Saldo insuficiente. Você precisa de ${item.costCoins} NutryCoins para adquirir ${item.title}.`,
      );
    }

    const prefs = await this.repositories.preferences.getPreferences();
    const existingRaw = prefs.uiPreferencesByUser?.[userId] ?? {};
    const resolved = resolveUserUiPreferences(existingRaw);

    const preferencesPatch: Partial<UserUiPreferences> = {
      shopSpentCoins: resolved.shopSpentCoins + item.costCoins,
    };

    if (item.kind === 'shield_standard') {
      preferencesPatch.streakShieldCount = Math.min(
        MAX_STREAK_SHIELDS,
        resolved.streakShieldCount + 1,
      );
    } else if (item.kind === 'shield_reinforced') {
      preferencesPatch.reinforcedShieldCount = Math.min(
        MAX_REINFORCED_SHIELDS,
        resolved.reinforcedShieldCount + 1,
      );
    } else if (item.kind === 'flame' || item.kind === 'vix' || item.kind === 'frame') {
      preferencesPatch.purchasedShopItems = Array.from(
        new Set([...resolved.purchasedShopItems, item.id]),
      ).sort((a, b) => a.localeCompare(b));
    }

    await this.repositories.preferences.savePreferences({
      ...prefs,
      uiPreferencesByUser: {
        ...(prefs.uiPreferencesByUser ?? {}),
        [userId]: {
          ...existingRaw,
          ...preferencesPatch,
        },
      },
    });

    this.emitPreferencesSync();
    const summary = await this.getSummary(userId, referenceDate);
    return { summary, preferencesPatch, item };
  }

  async equipItem(
    userId: string,
    itemId: string,
    referenceDate?: ISODateString,
  ): Promise<ShopMutationResult> {
    const item = SHOP_CATALOG.find((entry) => entry.id === itemId);
    if (!item || (item.kind !== 'flame' && item.kind !== 'vix' && item.kind !== 'frame')) {
      throw new ShopError('Este item não pode ser equipado.');
    }

    const prefs = await this.repositories.preferences.getPreferences();
    const existingRaw = prefs.uiPreferencesByUser?.[userId] ?? {};
    const resolved = resolveUserUiPreferences(existingRaw);

    if (!resolved.purchasedShopItems.includes(item.id)) {
      throw new ShopError(`Compre ${item.title} antes de equipar.`);
    }

    const preferencesPatch: Partial<UserUiPreferences> =
      item.kind === 'flame' && item.flameTier
        ? { selectedStreakFlameTier: item.flameTier }
        : item.kind === 'vix' && item.vixAvatarId
          ? { selectedVixAvatarId: item.vixAvatarId }
          : item.kind === 'frame' && item.frameId
            ? { selectedAvatarFrameId: item.frameId }
            : {};

    await this.repositories.preferences.savePreferences({
      ...prefs,
      uiPreferencesByUser: {
        ...(prefs.uiPreferencesByUser ?? {}),
        [userId]: {
          ...existingRaw,
          ...preferencesPatch,
        },
      },
    });

    this.emitPreferencesSync();
    const summary = await this.getSummary(userId, referenceDate);
    return { summary, preferencesPatch, item };
  }

  async purchaseStreakShield(userId: string, referenceDate?: ISODateString): Promise<ShopSummary> {
    const { summary } = await this.purchaseItem(userId, 'escudo_padrao', referenceDate);
    return summary;
  }
}
