import { isValidMuscleGroupKey } from '@/domain/exercises/muscleGroups';
import { isValidISODate } from '@/domain/tracker/dateUtils';
import type {
  MuscleGroup,
  WeekdayIndex,
  WeeklyExerciseDayPlan,
  WeeklyExerciseRoutine,
} from './exercise';
import type { ISODateString } from './habit';
import type { SelectableStreakFlameTier } from './streak';

export type ToastPreferenceMode = 'normal' | 'short' | 'actions_only';

export type ToastDuration = 'off' | '2s' | '3s' | '4s';

export const TOAST_DURATION_MS: Record<ToastDuration, number> = {
  off: 0,
  '2s': 2000,
  '3s': 3000,
  '4s': 4000,
};

export type InterfaceMode = 'standard' | 'simplified';

export type ThemePreference = 'dark' | 'light' | 'system';

export function isValidThemePreference(value: unknown): value is ThemePreference {
  return value === 'dark' || value === 'light' || value === 'system';
}

export type SimplifiedFocusMacro = 'protein' | 'carbs' | 'fat';

export type BottomNavRouteId =
  | 'dashboard'
  | 'habits'
  | 'exercises'
  | 'tracker'
  | 'evolution'
  | 'profile';

export const VALID_BOTTOM_NAV_ROUTES: readonly BottomNavRouteId[] = [
  'dashboard',
  'habits',
  'exercises',
  'tracker',
  'evolution',
  'profile',
] as const;

export const DEFAULT_STANDARD_BOTTOM_NAV_ITEMS: readonly BottomNavRouteId[] = [
  'dashboard',
  'habits',
  'exercises',
] as const;

export const DEFAULT_SIMPLIFIED_BOTTOM_NAV_ITEMS: readonly BottomNavRouteId[] = [
  'dashboard',
  'tracker',
  'habits',
] as const;

export const DEFAULT_VIX_AVATAR_ID = 'vix_original';
export const DEFAULT_STREAK_GOAL_DAYS = 7;
export const MIN_STREAK_GOAL_DAYS = 3;
export const MAX_STREAK_GOAL_DAYS = 365;
export const MAX_WEEKLY_FLEX_DAYS = 3;
export const MIN_WEEKLY_FLEX_BONUS_KCAL = 100;
export const MAX_WEEKLY_FLEX_BONUS_KCAL = 800;
export const MAX_STREAK_SHIELDS = 10;
export const MAX_REINFORCED_SHIELDS = 5;
export const MAX_FAVORITE_EXERCISES = 150;

export function sanitizeFavoriteExerciseIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const deduped = new Set<string>();
  for (const item of raw) {
    if (typeof item === 'string') {
      const trimmed = item.trim();
      if (trimmed.length > 0 && trimmed.length <= 120) {
        deduped.add(trimmed);
        if (deduped.size >= MAX_FAVORITE_EXERCISES) break;
      }
    }
  }
  return Array.from(deduped);
}

export function sanitizeWeeklyExerciseRoutine(raw: unknown): WeeklyExerciseRoutine {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const record = raw as Record<string, unknown>;
  const clean: WeeklyExerciseRoutine = {};

  for (let day = 0; day <= 6; day += 1) {
    const dayKey = String(day);
    const entry = record[dayKey];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const item = entry as Record<string, unknown>;
    if (item.kind === 'rest') {
      clean[day as WeekdayIndex] = { kind: 'rest' };
      continue;
    }
    if (item.kind === 'workout') {
      const muscles: MuscleGroup[] = [];
      const seen = new Set<MuscleGroup>();
      if (Array.isArray(item.muscles)) {
        for (const m of item.muscles) {
          if (isValidMuscleGroupKey(m) && !seen.has(m)) {
            seen.add(m);
            muscles.push(m);
          }
        }
      }
      if (muscles.length === 0) continue;
      const label =
        typeof item.label === 'string' && item.label.trim().length > 0
          ? item.label.trim().slice(0, 60)
          : undefined;
      const dayPlan: WeeklyExerciseDayPlan = label
        ? { kind: 'workout', muscles, label }
        : { kind: 'workout', muscles };
      clean[day as WeekdayIndex] = dayPlan;
    }
  }

  return clean;
}

export const VALID_PURCHASABLE_SHOP_ITEM_IDS = [
  'flame_cosmic',
  'flame_obsidian',
  'flame_silver',
  'flame_egg',
  'vix_sombrio',
  'vix_natalino',
] as const;

export type PurchasableShopItemId = (typeof VALID_PURCHASABLE_SHOP_ITEM_IDS)[number];

export function sanitizePurchasedShopItems(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const validSet = new Set<string>(VALID_PURCHASABLE_SHOP_ITEM_IDS);
  const deduped = new Set<string>();
  for (const item of raw) {
    if (typeof item === 'string' && validSet.has(item)) {
      deduped.add(item);
    }
  }
  return Array.from(deduped).sort((a, b) => a.localeCompare(b));
}

export function sanitizeWeeklyFlexDays(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const valid = new Set<number>();
  for (const item of raw) {
    if (typeof item === 'number' && Number.isInteger(item) && item >= 0 && item <= 6) {
      valid.add(item);
      if (valid.size >= MAX_WEEKLY_FLEX_DAYS) break;
    }
  }
  return Array.from(valid).sort((a, b) => a - b);
}

export function sanitizeWeeklyFlexBonusKcal(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) {
    return 0;
  }
  const rounded = Math.round(raw);
  if (rounded < MIN_WEEKLY_FLEX_BONUS_KCAL) return MIN_WEEKLY_FLEX_BONUS_KCAL;
  if (rounded > MAX_WEEKLY_FLEX_BONUS_KCAL) return MAX_WEEKLY_FLEX_BONUS_KCAL;
  return rounded;
}

export function sanitizeNonNegativeInt(raw: unknown, max = 1_000_000): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) {
    return 0;
  }
  return Math.min(max, Math.round(raw));
}

export function sanitizeProtectedStreakDates(raw: unknown): ISODateString[] {
  if (!Array.isArray(raw)) return [];
  const valid = new Set<ISODateString>();
  for (const item of raw) {
    if (typeof item === 'string' && isValidISODate(item)) {
      valid.add(item);
    }
  }
  return Array.from(valid).sort((a, b) => a.localeCompare(b));
}

export function sanitizeStreakGoalDays(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return DEFAULT_STREAK_GOAL_DAYS;
  }
  const rounded = Math.round(raw);
  if (rounded < MIN_STREAK_GOAL_DAYS) return MIN_STREAK_GOAL_DAYS;
  if (rounded > MAX_STREAK_GOAL_DAYS) return MAX_STREAK_GOAL_DAYS;
  return rounded;
}

export function isValidSelectableStreakFlameTier(
  value: unknown,
): value is SelectableStreakFlameTier {
  return (
    value === 'normal' ||
    value === 'blue' ||
    value === 'green' ||
    value === 'purple' ||
    value === 'red' ||
    value === 'pink' ||
    value === 'flame_egg' ||
    value === 'flame_silver' ||
    value === 'flame_obsidian' ||
    value === 'flame_cosmic'
  );
}

export function isValidToastDuration(value: unknown): value is ToastDuration {
  return value === 'off' || value === '2s' || value === '3s' || value === '4s';
}

export function isValidBottomNavRouteId(value: unknown): value is BottomNavRouteId {
  return typeof value === 'string' && (VALID_BOTTOM_NAV_ROUTES as readonly string[]).includes(value);
}

export function sanitizeBottomNavItems(raw: unknown): BottomNavRouteId[] | null {
  if (!Array.isArray(raw)) return null;
  const deduped: BottomNavRouteId[] = [];
  for (const item of raw) {
    if (isValidBottomNavRouteId(item) && !deduped.includes(item)) {
      deduped.push(item);
      if (deduped.length >= 4) break;
    }
  }
  return deduped.length >= 1 ? deduped : null;
}

export function resolveToastDuration(
  toastDuration?: unknown,
  legacyToastMode?: unknown,
): ToastDuration {
  if (isValidToastDuration(toastDuration)) {
    return toastDuration;
  }
  if (legacyToastMode === 'actions_only') {
    return 'off';
  }
  return '2s';
}

export interface UserUiPreferences {
  toastDuration?: ToastDuration;
  /** @deprecated convertido automaticamente para `toastDuration` na leitura. */
  toastMode?: ToastPreferenceMode;
  interfaceMode?: InterfaceMode;
  themePreference?: ThemePreference;
  simplifiedFocusMacro?: SimplifiedFocusMacro;
  householdMeasuresEnabled?: boolean;
  simplifiedHouseholdMeasuresEnabled?: boolean;
  includeStepsInSummary?: boolean;
  selectedVixAvatarId?: string;
  birthDate?: ISODateString | null;
  city?: string | null;
  bottomNavItems?: BottomNavRouteId[] | null;
  onboardingCompleted?: boolean;
  selectedStreakFlameTier?: SelectableStreakFlameTier | null;
  streakGoalDays?: number;
  lastStreakPopupDate?: ISODateString | null;
  streakPopupEnabled?: boolean;
  weeklyFlexDays?: number[];
  weeklyFlexBonusKcal?: number;
  shopSpentCoins?: number;
  streakShieldCount?: number;
  reinforcedShieldCount?: number;
  purchasedShopItems?: string[];
  protectedStreakDates?: ISODateString[];
  favoriteExerciseIds?: string[];
  weeklyExerciseRoutine?: WeeklyExerciseRoutine;
}

export interface ResolvedUserUiPreferences {
  toastDuration: ToastDuration;
  interfaceMode: InterfaceMode;
  themePreference: ThemePreference;
  simplifiedFocusMacro: SimplifiedFocusMacro;
  householdMeasuresEnabled: boolean;
  simplifiedHouseholdMeasuresEnabled: boolean;
  includeStepsInSummary: boolean;
  selectedVixAvatarId: string;
  birthDate: ISODateString | null;
  city: string | null;
  bottomNavItems: BottomNavRouteId[] | null;
  onboardingCompleted: boolean;
  selectedStreakFlameTier: SelectableStreakFlameTier | null;
  streakGoalDays: number;
  lastStreakPopupDate: ISODateString | null;
  streakPopupEnabled: boolean;
  weeklyFlexDays: number[];
  weeklyFlexBonusKcal: number;
  shopSpentCoins: number;
  streakShieldCount: number;
  reinforcedShieldCount: number;
  purchasedShopItems: string[];
  protectedStreakDates: ISODateString[];
  favoriteExerciseIds: string[];
  weeklyExerciseRoutine: WeeklyExerciseRoutine;
}

export const DEFAULT_USER_UI_PREFERENCES: ResolvedUserUiPreferences = {
  toastDuration: '2s',
  interfaceMode: 'standard',
  themePreference: 'dark',
  simplifiedFocusMacro: 'protein',
  householdMeasuresEnabled: false,
  simplifiedHouseholdMeasuresEnabled: true,
  includeStepsInSummary: true,
  selectedVixAvatarId: DEFAULT_VIX_AVATAR_ID,
  birthDate: null,
  city: null,
  bottomNavItems: null,
  onboardingCompleted: false,
  selectedStreakFlameTier: null,
  streakGoalDays: DEFAULT_STREAK_GOAL_DAYS,
  lastStreakPopupDate: null,
  streakPopupEnabled: true,
  weeklyFlexDays: [],
  weeklyFlexBonusKcal: 0,
  shopSpentCoins: 0,
  streakShieldCount: 0,
  reinforcedShieldCount: 0,
  purchasedShopItems: [],
  protectedStreakDates: [],
  favoriteExerciseIds: [],
  weeklyExerciseRoutine: {},
};

export function resolveUserUiPreferences(
  raw?: UserUiPreferences | null,
): ResolvedUserUiPreferences {
  const interfaceMode: InterfaceMode =
    raw?.interfaceMode === 'simplified'
      ? 'simplified'
      : DEFAULT_USER_UI_PREFERENCES.interfaceMode;

  const cleanAvatarId =
    typeof raw?.selectedVixAvatarId === 'string' && raw.selectedVixAvatarId.trim().length > 0
      ? raw.selectedVixAvatarId.trim()
      : DEFAULT_VIX_AVATAR_ID;

  const cleanBirthDate =
    typeof raw?.birthDate === 'string' && isValidISODate(raw.birthDate) ? raw.birthDate : null;

  const cleanCity =
    typeof raw?.city === 'string' && raw.city.trim().length > 0 ? raw.city.trim() : null;

  return {
    toastDuration: resolveToastDuration(raw?.toastDuration, raw?.toastMode),
    interfaceMode,
    themePreference: isValidThemePreference(raw?.themePreference)
      ? raw.themePreference
      : DEFAULT_USER_UI_PREFERENCES.themePreference,
    simplifiedFocusMacro:
      raw?.simplifiedFocusMacro === 'carbs' || raw?.simplifiedFocusMacro === 'fat'
        ? raw.simplifiedFocusMacro
        : DEFAULT_USER_UI_PREFERENCES.simplifiedFocusMacro,
    householdMeasuresEnabled:
      typeof raw?.householdMeasuresEnabled === 'boolean'
        ? raw.householdMeasuresEnabled
        : DEFAULT_USER_UI_PREFERENCES.householdMeasuresEnabled,
    simplifiedHouseholdMeasuresEnabled:
      typeof raw?.simplifiedHouseholdMeasuresEnabled === 'boolean'
        ? raw.simplifiedHouseholdMeasuresEnabled
        : DEFAULT_USER_UI_PREFERENCES.simplifiedHouseholdMeasuresEnabled,
    includeStepsInSummary:
      typeof raw?.includeStepsInSummary === 'boolean'
        ? raw.includeStepsInSummary
        : DEFAULT_USER_UI_PREFERENCES.includeStepsInSummary,
    selectedVixAvatarId: cleanAvatarId,
    birthDate: cleanBirthDate,
    city: cleanCity,
    bottomNavItems: sanitizeBottomNavItems(raw?.bottomNavItems),
    onboardingCompleted:
      typeof raw?.onboardingCompleted === 'boolean'
        ? raw.onboardingCompleted
        : DEFAULT_USER_UI_PREFERENCES.onboardingCompleted,
    selectedStreakFlameTier: isValidSelectableStreakFlameTier(raw?.selectedStreakFlameTier)
      ? raw.selectedStreakFlameTier
      : DEFAULT_USER_UI_PREFERENCES.selectedStreakFlameTier,
    streakGoalDays:
      raw?.streakGoalDays !== undefined
        ? sanitizeStreakGoalDays(raw.streakGoalDays)
        : DEFAULT_USER_UI_PREFERENCES.streakGoalDays,
    lastStreakPopupDate:
      typeof raw?.lastStreakPopupDate === 'string' && isValidISODate(raw.lastStreakPopupDate)
        ? raw.lastStreakPopupDate
        : DEFAULT_USER_UI_PREFERENCES.lastStreakPopupDate,
    streakPopupEnabled:
      typeof raw?.streakPopupEnabled === 'boolean'
        ? raw.streakPopupEnabled
        : DEFAULT_USER_UI_PREFERENCES.streakPopupEnabled,
    weeklyFlexDays: sanitizeWeeklyFlexDays(raw?.weeklyFlexDays),
    weeklyFlexBonusKcal: sanitizeWeeklyFlexBonusKcal(raw?.weeklyFlexBonusKcal),
    shopSpentCoins: sanitizeNonNegativeInt(raw?.shopSpentCoins),
    streakShieldCount: sanitizeNonNegativeInt(raw?.streakShieldCount, MAX_STREAK_SHIELDS),
    reinforcedShieldCount: sanitizeNonNegativeInt(
      raw?.reinforcedShieldCount,
      MAX_REINFORCED_SHIELDS,
    ),
    purchasedShopItems: sanitizePurchasedShopItems(raw?.purchasedShopItems),
    protectedStreakDates: sanitizeProtectedStreakDates(raw?.protectedStreakDates),
    favoriteExerciseIds: sanitizeFavoriteExerciseIds(raw?.favoriteExerciseIds),
    weeklyExerciseRoutine: sanitizeWeeklyExerciseRoutine(raw?.weeklyExerciseRoutine),
  };
}
