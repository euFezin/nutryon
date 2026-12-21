import { isValidISODate } from '@/domain/tracker/dateUtils';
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
    value === 'pink'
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
}

export interface ResolvedUserUiPreferences {
  toastDuration: ToastDuration;
  interfaceMode: InterfaceMode;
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
}

export const DEFAULT_USER_UI_PREFERENCES: ResolvedUserUiPreferences = {
  toastDuration: '2s',
  interfaceMode: 'standard',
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
  };
}
