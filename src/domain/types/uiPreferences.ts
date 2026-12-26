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

export const DEFAULT_WATER_QUICK_SHORTCUTS_ML: readonly [number, number] = [250, 500];
export const DEFAULT_STEPS_QUICK_SHORTCUTS: readonly [number, number] = [500, 1000];
export const MIN_WATER_SHORTCUT_ML = 50;
export const MAX_WATER_SHORTCUT_ML = 3000;
export const MIN_STEPS_SHORTCUT = 100;
export const MAX_STEPS_SHORTCUT = 25000;

export type FastingProtocolId =
  | '12:12'
  | '14:10'
  | '16:8'
  | '18:6'
  | '20:4'
  | 'omad'
  | 'custom';

export interface ActiveFastingSession {
  id: string;
  protocolId: FastingProtocolId;
  targetHours: number;
  startedAtIso: string;
}

export type FastingHistoryStatus = 'completed' | 'broken';

export interface FastingHistoryEntry {
  id: string;
  protocolId: FastingProtocolId;
  targetHours: number;
  startedAtIso: string;
  endedAtIso: string;
  durationMinutes: number;
  completedTarget: boolean;
  status?: FastingHistoryStatus;
  cycleKey?: string;
}

export interface FastingRoutine {
  enabled: boolean;
  protocolId: FastingProtocolId;
  targetHours: number;
  /** Horário habitual de início do jejum no formato HH:mm */
  startTime: string;
  /** Dias da semana (0 = Dom .. 6 = Sáb) em que o jejum se repete */
  weekdays: WeekdayIndex[];
  /** Marco ISO a partir do qual ciclos da rotina são elegíveis (evita ciclos passados ao criar) */
  effectiveFromIso?: string;
  updatedAtIso: string;
}

export type FastingComfortBand = 'up_to_4h' | '5_to_8h' | '9_to_12h' | '12h_plus';
export type FastingExperienceLevel = 'beginner' | 'intermediate' | 'experienced';
export type FastingOnboardingGoal = 'routine' | 'appetite_control' | 'compact_window';

export interface FastingOnboardingAnswers {
  firstMealTime: string;
  lastMealTime: string;
  comfortBand: FastingComfortBand;
  experienceLevel: FastingExperienceLevel;
  primaryGoal: FastingOnboardingGoal;
}

export interface FastingState {
  selectedProtocolId: FastingProtocolId;
  customTargetHours: number;
  activeSession: ActiveFastingSession | null;
  history: FastingHistoryEntry[];
  routine?: FastingRoutine | null;
  /** Chaves de ciclos já confirmados ou pulados para evitar reativação no mesmo dia */
  resolvedCycleKeys?: string[];
  /** Total acumulado de jejuns cumpridos (preserva recompensa em NutryCoins além dos 30 últimos) */
  completedFastsTotal?: number;
  onboardingCompleted?: boolean;
  recommendedProtocolId?: FastingProtocolId;
  onboardingAnswers?: FastingOnboardingAnswers;
}

const VALID_FASTING_PROTOCOLS = new Set<FastingProtocolId>([
  '12:12',
  '14:10',
  '16:8',
  '18:6',
  '20:4',
  'omad',
  'custom',
]);

export function sanitizeWaterQuickShortcuts(raw: unknown): [number, number] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return [...DEFAULT_WATER_QUICK_SHORTCUTS_ML];
  }
  const clean: number[] = [];
  for (let i = 0; i < 2; i += 1) {
    const fallback = DEFAULT_WATER_QUICK_SHORTCUTS_ML[i];
    const candidate = raw[i];
    if (typeof candidate === 'number' && Number.isFinite(candidate) && candidate > 0) {
      const clamped = Math.min(
        MAX_WATER_SHORTCUT_ML,
        Math.max(MIN_WATER_SHORTCUT_ML, Math.round(candidate / 10) * 10),
      );
      clean.push(clamped);
    } else {
      clean.push(fallback);
    }
  }
  return [clean[0], clean[1]];
}

export function sanitizeStepsQuickShortcuts(raw: unknown): [number, number] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return [...DEFAULT_STEPS_QUICK_SHORTCUTS];
  }
  const clean: number[] = [];
  for (let i = 0; i < 2; i += 1) {
    const fallback = DEFAULT_STEPS_QUICK_SHORTCUTS[i];
    const candidate = raw[i];
    if (typeof candidate === 'number' && Number.isFinite(candidate) && candidate > 0) {
      const clamped = Math.min(
        MAX_STEPS_SHORTCUT,
        Math.max(MIN_STEPS_SHORTCUT, Math.round(candidate / 50) * 50),
      );
      clean.push(clamped);
    } else {
      clean.push(fallback);
    }
  }
  return [clean[0], clean[1]];
}

export function formatWaterShortcutLabel(ml: number): string {
  if (ml >= 1000 && ml % 1000 === 0) {
    return `${ml / 1000} L`;
  }
  if (ml >= 1000 && ml % 100 === 0) {
    return `${(ml / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} L`;
  }
  return `${ml.toLocaleString('pt-BR')} ml`;
}

export function formatStepsShortcutLabel(steps: number): string {
  return steps.toLocaleString('pt-BR');
}

export function sanitizeFastingState(raw: unknown): FastingState | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const selectedProtocolId: FastingProtocolId =
    typeof obj.selectedProtocolId === 'string' &&
    VALID_FASTING_PROTOCOLS.has(obj.selectedProtocolId as FastingProtocolId)
      ? (obj.selectedProtocolId as FastingProtocolId)
      : '16:8';
  const customTargetHours =
    typeof obj.customTargetHours === 'number' && Number.isFinite(obj.customTargetHours)
      ? Math.round(Math.min(48, Math.max(8, obj.customTargetHours)))
      : 16;

  let activeSession: ActiveFastingSession | null = null;
  if (obj.activeSession && typeof obj.activeSession === 'object' && !Array.isArray(obj.activeSession)) {
    const s = obj.activeSession as Record<string, unknown>;
    const startValid = typeof s.startedAtIso === 'string' && Number.isFinite(Date.parse(s.startedAtIso));
    const protoValid =
      typeof s.protocolId === 'string' &&
      VALID_FASTING_PROTOCOLS.has(s.protocolId as FastingProtocolId);
    if (typeof s.id === 'string' && s.id.trim() && startValid && protoValid) {
      const targetHours =
        typeof s.targetHours === 'number' && Number.isFinite(s.targetHours)
          ? Math.round(Math.min(48, Math.max(8, s.targetHours)))
          : customTargetHours;
      activeSession = {
        id: s.id.trim().slice(0, 80),
        protocolId: s.protocolId as FastingProtocolId,
        targetHours,
        startedAtIso: s.startedAtIso as string,
      };
    }
  }

  const history: FastingHistoryEntry[] = [];
  if (Array.isArray(obj.history)) {
    for (const item of obj.history) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const entry = item as Record<string, unknown>;
      const startValid =
        typeof entry.startedAtIso === 'string' && Number.isFinite(Date.parse(entry.startedAtIso));
      const endValid =
        typeof entry.endedAtIso === 'string' && Number.isFinite(Date.parse(entry.endedAtIso));
      const protoValid =
        typeof entry.protocolId === 'string' &&
        VALID_FASTING_PROTOCOLS.has(entry.protocolId as FastingProtocolId);
      if (
        typeof entry.id === 'string' &&
        entry.id.trim() &&
        startValid &&
        endValid &&
        protoValid &&
        typeof entry.durationMinutes === 'number' &&
        Number.isFinite(entry.durationMinutes) &&
        entry.durationMinutes >= 0
      ) {
        const targetHours =
          typeof entry.targetHours === 'number' && Number.isFinite(entry.targetHours)
            ? Math.round(Math.min(48, Math.max(8, entry.targetHours)))
            : 16;
        const status: FastingHistoryStatus =
          entry.status === 'completed' || entry.status === 'broken'
            ? entry.status
            : entry.completedTarget
              ? 'completed'
              : 'broken';
        const cycleKey =
          typeof entry.cycleKey === 'string' && entry.cycleKey.trim().length > 0
            ? entry.cycleKey.trim().slice(0, 80)
            : undefined;
        history.push({
          id: entry.id.trim().slice(0, 80),
          protocolId: entry.protocolId as FastingProtocolId,
          targetHours,
          startedAtIso: entry.startedAtIso as string,
          endedAtIso: entry.endedAtIso as string,
          durationMinutes: Math.round(entry.durationMinutes),
          completedTarget: Boolean(entry.completedTarget),
          status,
          ...(cycleKey ? { cycleKey } : {}),
        });
        if (history.length >= 30) break;
      }
    }
  }

function sanitizeTimeHHMM(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(trimmed);
  return match ? `${match[1]}:${match[2]}` : fallback;
}

const LEGACY_COMFORT_MAP: Readonly<Record<string, FastingComfortBand>> = {
  up_to_4h: 'up_to_4h',
  '5_to_8h': '5_to_8h',
  '9_to_12h': '9_to_12h',
  '12h_plus': '12h_plus',
  up_to_12h: 'up_to_4h',
  '13_to_15h': '5_to_8h',
  '16_to_18h': '9_to_12h',
  '19h_plus': '12h_plus',
};
const VALID_EXPERIENCE_LEVELS = new Set<FastingExperienceLevel>([
  'beginner',
  'intermediate',
  'experienced',
]);
const VALID_ONBOARDING_GOALS = new Set<FastingOnboardingGoal>([
  'routine',
  'appetite_control',
  'compact_window',
]);

function sanitizeFastingOnboardingAnswers(raw: unknown): FastingOnboardingAnswers | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const comfortBand =
    typeof obj.comfortBand === 'string' && LEGACY_COMFORT_MAP[obj.comfortBand]
      ? LEGACY_COMFORT_MAP[obj.comfortBand]
      : '5_to_8h';
  const experienceLevel = VALID_EXPERIENCE_LEVELS.has(obj.experienceLevel as FastingExperienceLevel)
    ? (obj.experienceLevel as FastingExperienceLevel)
    : 'beginner';
  const primaryGoal = VALID_ONBOARDING_GOALS.has(obj.primaryGoal as FastingOnboardingGoal)
    ? (obj.primaryGoal as FastingOnboardingGoal)
    : 'routine';

  return {
    firstMealTime: sanitizeTimeHHMM(obj.firstMealTime, '08:00'),
    lastMealTime: sanitizeTimeHHMM(obj.lastMealTime, '20:00'),
    comfortBand,
    experienceLevel,
    primaryGoal,
  };
}

  let routine: FastingRoutine | null | undefined;
  if (obj.routine === null) {
    routine = null;
  } else if (obj.routine && typeof obj.routine === 'object' && !Array.isArray(obj.routine)) {
    const r = obj.routine as Record<string, unknown>;
    const rProto: FastingProtocolId =
      typeof r.protocolId === 'string' && VALID_FASTING_PROTOCOLS.has(r.protocolId as FastingProtocolId)
        ? (r.protocolId as FastingProtocolId)
        : selectedProtocolId;
    const rTarget =
      typeof r.targetHours === 'number' && Number.isFinite(r.targetHours)
        ? Math.round(Math.min(48, Math.max(8, r.targetHours)))
        : customTargetHours;
    const rStart = sanitizeTimeHHMM(r.startTime, '20:00');
    const weekdaysSet = new Set<WeekdayIndex>();
    if (Array.isArray(r.weekdays)) {
      for (const wd of r.weekdays) {
        if (typeof wd === 'number' && Number.isInteger(wd) && wd >= 0 && wd <= 6) {
          weekdaysSet.add(wd as WeekdayIndex);
        }
      }
    }
    const weekdays: WeekdayIndex[] =
      weekdaysSet.size > 0
        ? Array.from(weekdaysSet).sort((a, b) => a - b)
        : [0, 1, 2, 3, 4, 5, 6];
    const updatedAtIso =
      typeof r.updatedAtIso === 'string' && Number.isFinite(Date.parse(r.updatedAtIso))
        ? r.updatedAtIso
        : new Date().toISOString();
    const effectiveFromIso =
      typeof r.effectiveFromIso === 'string' && Number.isFinite(Date.parse(r.effectiveFromIso))
        ? r.effectiveFromIso
        : undefined;
    routine = {
      enabled: typeof r.enabled === 'boolean' ? r.enabled : true,
      protocolId: rProto,
      targetHours: rTarget,
      startTime: rStart,
      weekdays,
      ...(effectiveFromIso ? { effectiveFromIso } : {}),
      updatedAtIso,
    };
  }

  let resolvedCycleKeys: string[] | undefined;
  if (Array.isArray(obj.resolvedCycleKeys)) {
    const deduped = new Set<string>();
    for (const key of obj.resolvedCycleKeys) {
      if (typeof key === 'string' && key.trim().length > 0) {
        deduped.add(key.trim().slice(0, 80));
        if (deduped.size >= 30) break;
      }
    }
    resolvedCycleKeys = Array.from(deduped);
  }

  const completedFastsTotal =
    typeof obj.completedFastsTotal === 'number' &&
    Number.isFinite(obj.completedFastsTotal) &&
    obj.completedFastsTotal >= 0
      ? Math.round(obj.completedFastsTotal)
      : undefined;

  const onboardingCompleted =
    typeof obj.onboardingCompleted === 'boolean' ? obj.onboardingCompleted : undefined;
  const recommendedProtocolId =
    typeof obj.recommendedProtocolId === 'string' &&
    VALID_FASTING_PROTOCOLS.has(obj.recommendedProtocolId as FastingProtocolId)
      ? (obj.recommendedProtocolId as FastingProtocolId)
      : undefined;
  const onboardingAnswers = sanitizeFastingOnboardingAnswers(obj.onboardingAnswers);

  return {
    selectedProtocolId,
    customTargetHours,
    activeSession,
    history,
    ...(routine !== undefined ? { routine } : {}),
    ...(resolvedCycleKeys !== undefined ? { resolvedCycleKeys } : {}),
    ...(completedFastsTotal !== undefined ? { completedFastsTotal } : {}),
    ...(onboardingCompleted !== undefined ? { onboardingCompleted } : {}),
    ...(recommendedProtocolId !== undefined ? { recommendedProtocolId } : {}),
    ...(onboardingAnswers !== undefined ? { onboardingAnswers } : {}),
  };
}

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

export const DEFAULT_AVATAR_FRAME_ID = 'frame_none';
export const MAX_PINNED_MEDALS = 3;

export type FriendsDisplayMode = 'values' | 'percent';

export interface FriendsPrivacySettings {
  displayMode: FriendsDisplayMode;
  showCalories: boolean;
  showWater: boolean;
  showExercises: boolean;
  showSteps: boolean;
}

export const DEFAULT_FRIENDS_PRIVACY: FriendsPrivacySettings = {
  displayMode: 'values',
  showCalories: true,
  showWater: true,
  showExercises: true,
  showSteps: true,
};

export function sanitizePinnedMedalIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const clean: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string') {
      const trimmed = item.trim();
      if (trimmed && !clean.includes(trimmed)) {
        clean.push(trimmed);
        if (clean.length >= MAX_PINNED_MEDALS) break;
      }
    }
  }
  return clean;
}

export function sanitizeFriendsPrivacy(raw: unknown): FriendsPrivacySettings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_FRIENDS_PRIVACY };
  }
  const obj = raw as Record<string, unknown>;
  return {
    displayMode: obj.displayMode === 'percent' ? 'percent' : 'values',
    showCalories:
      typeof obj.showCalories === 'boolean'
        ? obj.showCalories
        : DEFAULT_FRIENDS_PRIVACY.showCalories,
    showWater:
      typeof obj.showWater === 'boolean' ? obj.showWater : DEFAULT_FRIENDS_PRIVACY.showWater,
    showExercises:
      typeof obj.showExercises === 'boolean'
        ? obj.showExercises
        : DEFAULT_FRIENDS_PRIVACY.showExercises,
    showSteps:
      typeof obj.showSteps === 'boolean' ? obj.showSteps : DEFAULT_FRIENDS_PRIVACY.showSteps,
  };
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
  selectedAvatarFrameId?: string;
  pinnedMedalIds?: string[];
  friendsPrivacy?: FriendsPrivacySettings;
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
  waterQuickShortcutsMl?: number[];
  stepsQuickShortcuts?: number[];
  fastingState?: FastingState | null;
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
  selectedAvatarFrameId: string;
  pinnedMedalIds: string[];
  friendsPrivacy: FriendsPrivacySettings;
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
  waterQuickShortcutsMl: [number, number];
  stepsQuickShortcuts: [number, number];
  fastingState: FastingState | null;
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
  selectedAvatarFrameId: DEFAULT_AVATAR_FRAME_ID,
  pinnedMedalIds: [],
  friendsPrivacy: { ...DEFAULT_FRIENDS_PRIVACY },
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
  waterQuickShortcutsMl: [...DEFAULT_WATER_QUICK_SHORTCUTS_ML],
  stepsQuickShortcuts: [...DEFAULT_STEPS_QUICK_SHORTCUTS],
  fastingState: null,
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

  const cleanFrameId =
    typeof raw?.selectedAvatarFrameId === 'string' && raw.selectedAvatarFrameId.trim().length > 0
      ? raw.selectedAvatarFrameId.trim()
      : DEFAULT_AVATAR_FRAME_ID;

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
    selectedAvatarFrameId: cleanFrameId,
    pinnedMedalIds: sanitizePinnedMedalIds(raw?.pinnedMedalIds),
    friendsPrivacy: sanitizeFriendsPrivacy(raw?.friendsPrivacy),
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
    waterQuickShortcutsMl: sanitizeWaterQuickShortcuts(raw?.waterQuickShortcutsMl),
    stepsQuickShortcuts: sanitizeStepsQuickShortcuts(raw?.stepsQuickShortcuts),
    fastingState: sanitizeFastingState(raw?.fastingState),
  };
}
