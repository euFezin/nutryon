import {
  EXERCISE_BOUNDS,
  EXERCISE_CATEGORY_SET,
  EXERCISE_INTENSITY_SET,
  normalizeMuscleGroups,
  validateExerciseDistance,
  validateExerciseDuration,
  validateExerciseMet,
  validateExerciseWeeklyDaysGoal,
  validateMuscleGroups,
} from '@/domain/exercises/exerciseCalculator';
import { CUSTOM_FOOD_BOUNDS } from '@/domain/tracker/customFoodValidators';
import { isValidISODate } from '@/domain/tracker/dateUtils';
import {
  validateSleepHours,
  validateSleepTargetHours,
  validateSteps,
  validateStepsTarget,
  validateWaterMl,
  validateWaterSuggestionMl,
} from '@/domain/tracker/habitValidators';
import {
  validateFiberTargetG,
  validateSodiumLimitMg,
} from '@/domain/tracker/nutritionQualityValidators';
import {
  MAX_REINFORCED_SHIELDS,
  MAX_STREAK_SHIELDS,
  NUTRYON_BACKUP_APP_ID,
  NUTRYON_BACKUP_MAX_BYTES,
  NUTRYON_BACKUP_SCHEMA_VERSION,
  isValidSelectableStreakFlameTier,
  isValidThemePreference,
  isValidToastDuration,
  sanitizeBottomNavItems,
  sanitizeFastingState,
  sanitizeFavoriteExerciseIds,
  sanitizeFriendsPrivacy,
  sanitizeNonNegativeInt,
  sanitizePinnedMedalIds,
  sanitizeProtectedStreakDates,
  sanitizePurchasedShopItems,
  sanitizeStepsQuickShortcuts,
  sanitizeStreakGoalDays,
  sanitizeWaterQuickShortcuts,
  sanitizeWeeklyExerciseRoutine,
  sanitizeWeeklyFlexBonusKcal,
  sanitizeWeeklyFlexDays,
  type ActivityLevel,
  type BackupPreviewSummary,
  type BackupValidationResult,
  type BiologicalSex,
  type CustomExercise,
  type CustomFood,
  type DailyHabitRecord,
  type DailyMealLog,
  type DefaultMealSlot,
  type ExerciseCategory,
  type ExerciseEntry,
  type ExerciseIntensity,
  type ExerciseSource,
  type ExerciseWeightSource,
  type FavoriteFoodRef,
  type FoodSource,
  type GoalType,
  type HabitReferenceGoals,
  type MacroCustomizationMode,
  type MealFoodItem,
  type MealSection,
  type NutryonBackupPayload,
  type NutryonBackupPreferences,
  type NutritionPlan,
  type NutritionQualityGoals,
  type PhysicalProfile,
  type SavedMeal,
  type SavedMealItem,
  type WeightEntry,
  type WeightGoals,
} from '@/domain/types';

const VALID_SEX = new Set<BiologicalSex>(['male', 'female']);
const VALID_ACTIVITY = new Set<ActivityLevel>([
  'sedentary',
  'light',
  'moderate',
  'active',
  'very_active',
]);
const VALID_GOALS = new Set<GoalType>(['cutting', 'maintenance', 'bulking']);
const VALID_MACRO_MODES = new Set<MacroCustomizationMode>([
  'percentage',
  'grams',
  'grams_locked_calories',
]);
const VALID_FOOD_SOURCES = new Set<FoodSource>([
  'taco',
  'tbca',
  'ai_estimated',
  'tnib',
  'supplement',
  'custom',
]);
const VALID_EXERCISE_SOURCES = new Set<ExerciseSource>(['compendium_2024', 'custom']);
const VALID_EXERCISE_WEIGHT_SOURCES = new Set<ExerciseWeightSource>([
  'weight_log',
  'profile',
  'manual',
  'missing',
]);
const VALID_MEAL_SLOTS = new Set<DefaultMealSlot | 'custom'>([
  'breakfast',
  'lunch',
  'snack',
  'dinner',
  'custom',
]);
const FORBIDDEN_CREDENTIAL_KEYS = new Set([
  'users',
  'user',
  'password',
  'passwordHash',
  'salt',
  'session',
  'token',
  'credentials',
]);

const MIN_WEIGHT_KG = 30;
const MAX_WEIGHT_KG = 300;
const MAX_GRAMS_PER_ITEM = 5000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isValidIsoTimestamp(value: unknown): value is string {
  return isNonEmptyString(value) && !Number.isNaN(Date.parse(value));
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isNonNegativeFinite(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 0;
}

function isNullableNonNegativeFinite(value: unknown): value is number | null {
  return value === null || isNonNegativeFinite(value);
}

function isOptionalNullableNonNegativeFinite(value: unknown): value is number | null | undefined {
  return value === undefined || value === null || isNonNegativeFinite(value);
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function isNullableWeight(value: unknown): value is number | null {
  if (value === null || value === undefined) return true;
  return isFiniteNumber(value) && value >= MIN_WEIGHT_KG && value <= MAX_WEIGHT_KG;
}

function hasForbiddenCredentialKeys(obj: Record<string, unknown>): boolean {
  return Object.keys(obj).some((key) => FORBIDDEN_CREDENTIAL_KEYS.has(key));
}

function validateProfile(raw: unknown): { value: PhysicalProfile | null; error: string | null } {
  if (raw === null) return { value: null, error: null };
  if (!isRecord(raw)) {
    return { value: null, error: 'Perfil físico inválido no arquivo de backup.' };
  }

  if (
    !isNonEmptyString(raw.id) ||
    !isNonEmptyString(raw.userId) ||
    !VALID_SEX.has(raw.sex as BiologicalSex) ||
    !isFiniteNumber(raw.ageYears) ||
    raw.ageYears < 10 ||
    raw.ageYears > 120 ||
    !isFiniteNumber(raw.weightKg) ||
    raw.weightKg < MIN_WEIGHT_KG ||
    raw.weightKg > MAX_WEIGHT_KG ||
    !isFiniteNumber(raw.heightCm) ||
    raw.heightCm < 100 ||
    raw.heightCm > 250 ||
    !VALID_ACTIVITY.has(raw.activityLevel as ActivityLevel) ||
    !VALID_GOALS.has(raw.goal as GoalType) ||
    !isNullableWeight(raw.initialWeightKg) ||
    !isNullableWeight(raw.targetWeightKg) ||
    !isValidIsoTimestamp(raw.updatedAt)
  ) {
    return { value: null, error: 'Dados do perfil físico estão fora dos limites esperados.' };
  }

  const waterGoalMl = raw.waterGoalMl === undefined ? null : raw.waterGoalMl;
  if (waterGoalMl !== null) {
    if (!isFiniteNumber(waterGoalMl) || validateWaterSuggestionMl(waterGoalMl) !== null) {
      return { value: null, error: 'Meta de água do perfil físico é inválida no backup.' };
    }
  }

  return {
    value: {
      id: raw.id,
      userId: raw.userId,
      sex: raw.sex as BiologicalSex,
      ageYears: raw.ageYears,
      weightKg: raw.weightKg,
      heightCm: raw.heightCm,
      activityLevel: raw.activityLevel as ActivityLevel,
      goal: raw.goal as GoalType,
      initialWeightKg: raw.initialWeightKg === undefined ? null : (raw.initialWeightKg as number | null),
      targetWeightKg: raw.targetWeightKg === undefined ? null : (raw.targetWeightKg as number | null),
      waterGoalMl: waterGoalMl as number | null,
      updatedAt: raw.updatedAt,
    },
    error: null,
  };
}

function validatePlans(raw: unknown): { value: NutritionPlan[]; error: string | null } {
  if (!Array.isArray(raw)) {
    return { value: [], error: 'Lista de planos nutricionais inválida no arquivo de backup.' };
  }

  const seenIds = new Set<string>();
  const plans: NutritionPlan[] = [];

  for (const item of raw) {
    if (!isRecord(item)) {
      return { value: [], error: 'Um dos planos nutricionais do backup está corrompido.' };
    }
    if (
      !isNonEmptyString(item.id) ||
      !isNonEmptyString(item.userId) ||
      !isNonEmptyString(item.name) ||
      !VALID_GOALS.has(item.goal as GoalType) ||
      !isNonEmptyString(item.strategyKey) ||
      !isNonNegativeFinite(item.bmrKcal) ||
      !isNonNegativeFinite(item.tdeeKcal) ||
      !isNonNegativeFinite(item.targetCalories) ||
      !isNonNegativeFinite(item.proteinG) ||
      !isNonNegativeFinite(item.carbsG) ||
      !isNonNegativeFinite(item.fatG) ||
      typeof item.explanation !== 'string' ||
      !isValidIsoTimestamp(item.createdAt)
    ) {
      return { value: [], error: 'Um dos planos nutricionais contém campos obrigatórios inválidos.' };
    }
    if (
      item.isCustom !== undefined &&
      typeof item.isCustom !== 'boolean'
    ) {
      return { value: [], error: 'Campo isCustom inválido em um plano nutricional do backup.' };
    }
    if (
      item.customizationMode !== undefined &&
      !VALID_MACRO_MODES.has(item.customizationMode as MacroCustomizationMode)
    ) {
      return { value: [], error: 'Modo de personalização inválido em um plano nutricional do backup.' };
    }
    if (seenIds.has(item.id)) {
      return { value: [], error: 'O arquivo de backup contém planos nutricionais com IDs duplicados.' };
    }
    seenIds.add(item.id);

    plans.push({
      id: item.id,
      userId: item.userId,
      name: item.name,
      goal: item.goal as GoalType,
      strategyKey: item.strategyKey,
      bmrKcal: item.bmrKcal,
      tdeeKcal: item.tdeeKcal,
      targetCalories: item.targetCalories,
      proteinG: item.proteinG,
      carbsG: item.carbsG,
      fatG: item.fatG,
      explanation: item.explanation,
      ...(item.isCustom !== undefined ? { isCustom: item.isCustom } : {}),
      ...(item.customizationMode !== undefined
        ? { customizationMode: item.customizationMode as MacroCustomizationMode }
        : {}),
      createdAt: item.createdAt,
    });
  }

  return { value: plans, error: null };
}

function validateMealLogs(raw: unknown): { value: DailyMealLog[]; error: string | null } {
  if (!Array.isArray(raw)) {
    return { value: [], error: 'Histórico de refeições inválido no arquivo de backup.' };
  }

  const seenDates = new Set<string>();
  const logs: DailyMealLog[] = [];

  for (const log of raw) {
    if (!isRecord(log)) {
      return { value: [], error: 'Um registro diário de refeições está corrompido no backup.' };
    }
    if (
      !isNonEmptyString(log.id) ||
      !isNonEmptyString(log.userId) ||
      typeof log.date !== 'string' ||
      !isValidISODate(log.date) ||
      !Array.isArray(log.meals) ||
      !isValidIsoTimestamp(log.updatedAt)
    ) {
      return { value: [], error: 'Um registro diário de refeições possui data ou metadados inválidos.' };
    }
    if (seenDates.has(log.date)) {
      return { value: [], error: `O backup contém registros duplicados de refeições para a data ${log.date}.` };
    }
    seenDates.add(log.date);

    const meals: MealSection[] = [];
    const seenMealIds = new Set<string>();

    for (const meal of log.meals) {
      if (!isRecord(meal)) {
        return { value: [], error: `Refeição inválida no registro de ${log.date}.` };
      }
      if (
        !isNonEmptyString(meal.id) ||
        !isNonEmptyString(meal.name) ||
        !VALID_MEAL_SLOTS.has(meal.slot as DefaultMealSlot | 'custom') ||
        !Array.isArray(meal.items)
      ) {
        return { value: [], error: `Estrutura de refeição inválida na data ${log.date}.` };
      }
      if (seenMealIds.has(meal.id)) {
        return { value: [], error: `Refeição duplicada (${meal.id}) na data ${log.date}.` };
      }
      seenMealIds.add(meal.id);

      const items: MealFoodItem[] = [];
      for (const entry of meal.items) {
        if (!isRecord(entry)) {
          return { value: [], error: `Item alimentar corrompido na data ${log.date}.` };
        }
        if (
          !isNonEmptyString(entry.id) ||
          !isNonEmptyString(entry.foodId) ||
          !isNonEmptyString(entry.foodName) ||
          !isFiniteNumber(entry.grams) ||
          entry.grams <= 0 ||
          entry.grams > MAX_GRAMS_PER_ITEM ||
          !isNonNegativeFinite(entry.kcal) ||
          !isNonNegativeFinite(entry.proteinG) ||
          !isNonNegativeFinite(entry.carbsG) ||
          !isNonNegativeFinite(entry.fatG) ||
          !isValidIsoTimestamp(entry.addedAt)
        ) {
          return { value: [], error: `Item alimentar com valores inválidos na data ${log.date}.` };
        }
        if (
          entry.foodSource !== undefined &&
          !VALID_FOOD_SOURCES.has(entry.foodSource as FoodSource)
        ) {
          return { value: [], error: `Origem de alimento inválida em um registro de ${log.date}.` };
        }
        if (
          entry.unit !== undefined &&
          entry.unit !== 'g' &&
          entry.unit !== 'ml'
        ) {
          return { value: [], error: `Unidade de medida inválida em um registro de ${log.date}.` };
        }
        if (
          !isOptionalNullableNonNegativeFinite(entry.fiberG) ||
          !isOptionalNullableNonNegativeFinite(entry.sodiumMg) ||
          !isOptionalNullableNonNegativeFinite(entry.sugarG)
        ) {
          return {
            value: [],
            error: `Valores opcionais de qualidade nutricional inválidos na data ${log.date}.`,
          };
        }

        items.push({
          id: entry.id,
          foodId: entry.foodId,
          ...(entry.foodSource !== undefined ? { foodSource: entry.foodSource as FoodSource } : {}),
          foodName: entry.foodName,
          ...(entry.unit !== undefined ? { unit: entry.unit } : {}),
          grams: entry.grams,
          kcal: entry.kcal,
          proteinG: entry.proteinG,
          carbsG: entry.carbsG,
          fatG: entry.fatG,
          ...(entry.fiberG !== undefined ? { fiberG: entry.fiberG } : {}),
          ...(entry.sodiumMg !== undefined ? { sodiumMg: entry.sodiumMg } : {}),
          ...(entry.sugarG !== undefined ? { sugarG: entry.sugarG } : {}),
          addedAt: entry.addedAt,
        });
      }

      meals.push({
        id: meal.id,
        name: meal.name,
        slot: meal.slot as DefaultMealSlot | 'custom',
        items,
      });
    }

    logs.push({
      id: log.id,
      userId: log.userId,
      date: log.date,
      meals,
      updatedAt: log.updatedAt,
    });
  }

  return { value: logs, error: null };
}

function validateDailyHabits(raw: unknown): { value: DailyHabitRecord[]; error: string | null } {
  if (!Array.isArray(raw)) {
    return { value: [], error: 'Histórico de hábitos diários inválido no arquivo de backup.' };
  }

  const seenDates = new Set<string>();
  const habits: DailyHabitRecord[] = [];

  for (const item of raw) {
    if (!isRecord(item)) {
      return { value: [], error: 'Um registro de hábito diário está corrompido no backup.' };
    }
    if (
      !isNonEmptyString(item.id) ||
      !isNonEmptyString(item.userId) ||
      typeof item.date !== 'string' ||
      !isValidISODate(item.date) ||
      !isFiniteNumber(item.waterMl) ||
      validateWaterMl(item.waterMl) !== null ||
      (item.sleepHours !== null && (!isFiniteNumber(item.sleepHours) || validateSleepHours(item.sleepHours) !== null)) ||
      !isFiniteNumber(item.steps) ||
      validateSteps(item.steps) !== null ||
      !isValidIsoTimestamp(item.updatedAt)
    ) {
      return { value: [], error: 'Um registro de hábitos diários possui valores inválidos.' };
    }
    if (seenDates.has(item.date)) {
      return { value: [], error: `O backup contém hábitos duplicados para a data ${item.date}.` };
    }
    seenDates.add(item.date);

    habits.push({
      id: item.id,
      userId: item.userId,
      date: item.date,
      waterMl: item.waterMl,
      sleepHours: item.sleepHours as number | null,
      steps: item.steps,
      updatedAt: item.updatedAt,
    });
  }

  return { value: habits, error: null };
}

function validateWeightEntries(raw: unknown): { value: WeightEntry[]; error: string | null } {
  if (!Array.isArray(raw)) {
    return { value: [], error: 'Histórico de pesagens inválido no arquivo de backup.' };
  }

  const seenDates = new Set<string>();
  const entries: WeightEntry[] = [];

  for (const item of raw) {
    if (!isRecord(item)) {
      return { value: [], error: 'Uma medição de peso está corrompida no backup.' };
    }
    if (
      !isNonEmptyString(item.id) ||
      !isNonEmptyString(item.userId) ||
      typeof item.date !== 'string' ||
      !isValidISODate(item.date) ||
      !isFiniteNumber(item.weightKg) ||
      item.weightKg < MIN_WEIGHT_KG ||
      item.weightKg > MAX_WEIGHT_KG ||
      !isNullableString(item.notes) ||
      !isValidIsoTimestamp(item.createdAt) ||
      !isValidIsoTimestamp(item.updatedAt)
    ) {
      return { value: [], error: 'Uma medição de peso possui data ou valor fora dos limites.' };
    }
    if (seenDates.has(item.date)) {
      return { value: [], error: `O backup contém pesagens duplicadas para a data ${item.date}.` };
    }
    seenDates.add(item.date);

    entries.push({
      id: item.id,
      userId: item.userId,
      date: item.date,
      weightKg: item.weightKg,
      notes: item.notes,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    });
  }

  return { value: entries, error: null };
}

function validateCustomFoods(raw: unknown): { value: CustomFood[]; error: string | null } {
  if (!Array.isArray(raw)) {
    return { value: [], error: 'Lista de alimentos personalizados inválida no backup.' };
  }

  const seenIds = new Set<string>();
  const foods: CustomFood[] = [];

  for (const item of raw) {
    if (!isRecord(item) || !isRecord(item.per100g)) {
      return { value: [], error: 'Um alimento personalizado está corrompido no backup.' };
    }
    const per100g = item.per100g;
    const servingGrams = item.servingGrams;
    const validServingGrams =
      servingGrams === null ||
      (isFiniteNumber(servingGrams) &&
        servingGrams >= CUSTOM_FOOD_BOUNDS.minServingGrams &&
        servingGrams <= CUSTOM_FOOD_BOUNDS.maxServingGrams);

    if (
      !isNonEmptyString(item.id) ||
      !isNonEmptyString(item.userId) ||
      !isNonEmptyString(item.name) ||
      !isNullableString(item.brandOrNotes) ||
      !isNonEmptyString(item.category) ||
      !isNullableString(item.servingLabel) ||
      !validServingGrams ||
      !isNonNegativeFinite(per100g.kcal) ||
      per100g.kcal > CUSTOM_FOOD_BOUNDS.maxKcalPer100g ||
      !isNonNegativeFinite(per100g.proteinG) ||
      per100g.proteinG > CUSTOM_FOOD_BOUNDS.maxMacroPer100g ||
      !isNonNegativeFinite(per100g.carbsG) ||
      per100g.carbsG > CUSTOM_FOOD_BOUNDS.maxMacroPer100g ||
      !isNonNegativeFinite(per100g.fatG) ||
      per100g.fatG > CUSTOM_FOOD_BOUNDS.maxMacroPer100g ||
      !isNullableNonNegativeFinite(per100g.fiberG) ||
      (per100g.fiberG !== null && per100g.fiberG > CUSTOM_FOOD_BOUNDS.maxMacroPer100g) ||
      !isNullableNonNegativeFinite(per100g.sodiumMg) ||
      (per100g.sodiumMg !== null && per100g.sodiumMg > CUSTOM_FOOD_BOUNDS.maxSodiumMgPer100g) ||
      !isOptionalNullableNonNegativeFinite(per100g.sugarG) ||
      (typeof per100g.sugarG === 'number' && per100g.sugarG > CUSTOM_FOOD_BOUNDS.maxMacroPer100g) ||
      !isValidIsoTimestamp(item.createdAt) ||
      !isValidIsoTimestamp(item.updatedAt)
    ) {
      return { value: [], error: 'Um alimento personalizado contém dados nutricionais inválidos.' };
    }
    if (
      item.unit !== undefined &&
      item.unit !== 'g' &&
      item.unit !== 'ml'
    ) {
      return { value: [], error: 'Unidade de medida inválida em um alimento personalizado do backup.' };
    }
    if (seenIds.has(item.id)) {
      return { value: [], error: 'O backup contém alimentos personalizados com IDs duplicados.' };
    }
    seenIds.add(item.id);

    foods.push({
      id: item.id,
      userId: item.userId,
      name: item.name,
      brandOrNotes: item.brandOrNotes,
      category: item.category,
      ...(item.unit !== undefined ? { unit: item.unit } : {}),
      servingLabel: item.servingLabel,
      servingGrams: servingGrams as number | null,
      per100g: {
        kcal: per100g.kcal,
        proteinG: per100g.proteinG,
        carbsG: per100g.carbsG,
        fatG: per100g.fatG,
        fiberG: per100g.fiberG,
        sodiumMg: per100g.sodiumMg,
        ...(per100g.sugarG !== undefined ? { sugarG: per100g.sugarG } : {}),
      },
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    });
  }

  return { value: foods, error: null };
}

function validateSavedMeals(raw: unknown): { value: SavedMeal[]; error: string | null } {
  if (!Array.isArray(raw)) {
    return { value: [], error: 'Lista de refeições salvas inválida no backup.' };
  }

  const seenIds = new Set<string>();
  const meals: SavedMeal[] = [];

  for (const meal of raw) {
    if (!isRecord(meal) || !Array.isArray(meal.items)) {
      return { value: [], error: 'Uma refeição salva está corrompida no backup.' };
    }
    if (
      !isNonEmptyString(meal.id) ||
      !isNonEmptyString(meal.userId) ||
      !isNonEmptyString(meal.name) ||
      !isNullableString(meal.notes) ||
      meal.items.length === 0 ||
      !isValidIsoTimestamp(meal.createdAt) ||
      !isValidIsoTimestamp(meal.updatedAt)
    ) {
      return { value: [], error: 'Uma refeição salva possui campos obrigatórios inválidos.' };
    }
    if (seenIds.has(meal.id)) {
      return { value: [], error: 'O backup contém refeições salvas com IDs duplicados.' };
    }
    seenIds.add(meal.id);

    const items: SavedMealItem[] = [];
    for (const entry of meal.items) {
      if (!isRecord(entry) || !isRecord(entry.snapshotPer100g)) {
        return { value: [], error: `Item corrompido na refeição salva "${meal.name}".` };
      }
      const snap = entry.snapshotPer100g;
      if (
        !isNonEmptyString(entry.id) ||
        !isNonEmptyString(entry.foodId) ||
        !VALID_FOOD_SOURCES.has(entry.foodSource as FoodSource) ||
        !isNonEmptyString(entry.foodName) ||
        !isFiniteNumber(entry.grams) ||
        entry.grams <= 0 ||
        entry.grams > MAX_GRAMS_PER_ITEM ||
        !isNonNegativeFinite(snap.kcal) ||
        !isNonNegativeFinite(snap.proteinG) ||
        !isNonNegativeFinite(snap.carbsG) ||
        !isNonNegativeFinite(snap.fatG) ||
        !isOptionalNullableNonNegativeFinite(snap.fiberG) ||
        !isOptionalNullableNonNegativeFinite(snap.sodiumMg) ||
        !isOptionalNullableNonNegativeFinite(snap.sugarG)
      ) {
        return { value: [], error: `Item com nutrientes inválidos na refeição salva "${meal.name}".` };
      }

      if (
        entry.unit !== undefined &&
        entry.unit !== 'g' &&
        entry.unit !== 'ml'
      ) {
        return { value: [], error: `Unidade inválida na refeição salva "${meal.name}".` };
      }

      items.push({
        id: entry.id,
        foodId: entry.foodId,
        foodSource: entry.foodSource as FoodSource,
        foodName: entry.foodName,
        ...(entry.unit !== undefined ? { unit: entry.unit } : {}),
        grams: entry.grams,
        snapshotPer100g: {
          kcal: snap.kcal,
          proteinG: snap.proteinG,
          carbsG: snap.carbsG,
          fatG: snap.fatG,
          ...(snap.fiberG !== undefined ? { fiberG: snap.fiberG } : {}),
          ...(snap.sodiumMg !== undefined ? { sodiumMg: snap.sodiumMg } : {}),
          ...(snap.sugarG !== undefined ? { sugarG: snap.sugarG } : {}),
        },
      });
    }

    if (
      meal.kind !== undefined &&
      meal.kind !== 'meal' &&
      meal.kind !== 'recipe'
    ) {
      return { value: [], error: `Tipo inválido na refeição salva "${meal.name}".` };
    }
    if (
      meal.yieldServings !== undefined &&
      meal.yieldServings !== null &&
      (!isFiniteNumber(meal.yieldServings) || meal.yieldServings < 1 || meal.yieldServings > 30)
    ) {
      return { value: [], error: `Rendimento inválido na refeição salva "${meal.name}".` };
    }

    meals.push({
      id: meal.id,
      userId: meal.userId,
      name: meal.name,
      notes: meal.notes,
      ...(meal.kind !== undefined ? { kind: meal.kind } : {}),
      ...(meal.yieldServings !== undefined ? { yieldServings: meal.yieldServings } : {}),
      items,
      createdAt: meal.createdAt,
      updatedAt: meal.updatedAt,
    });
  }

  return { value: meals, error: null };
}

function validateCustomExercises(raw: unknown): { value: CustomExercise[]; error: string | null } {
  if (raw === undefined) {
    return { value: [], error: null };
  }
  if (!Array.isArray(raw)) {
    return { value: [], error: 'Lista de exercícios personalizados inválida no backup.' };
  }

  const seenIds = new Set<string>();
  const exercises: CustomExercise[] = [];

  for (const item of raw) {
    if (!isRecord(item)) {
      return { value: [], error: 'Um exercício personalizado está corrompido no backup.' };
    }
    const defaultMet = item.defaultMet === undefined ? null : item.defaultMet;
    if (
      !isNonEmptyString(item.id) ||
      !isNonEmptyString(item.userId) ||
      !isNonEmptyString(item.name) ||
      item.name.trim().length > EXERCISE_BOUNDS.maxNameLength ||
      !EXERCISE_CATEGORY_SET.has(item.category as ExerciseCategory) ||
      !EXERCISE_INTENSITY_SET.has(item.intensity as ExerciseIntensity) ||
      (defaultMet !== null && (!isFiniteNumber(defaultMet) || validateExerciseMet(defaultMet) !== null)) ||
      typeof item.supportsDistance !== 'boolean' ||
      !isValidIsoTimestamp(item.createdAt) ||
      !isValidIsoTimestamp(item.updatedAt)
    ) {
      return { value: [], error: 'Um exercício personalizado possui campos inválidos no backup.' };
    }
    if (seenIds.has(item.id)) {
      return { value: [], error: 'O backup contém exercícios personalizados com IDs duplicados.' };
    }
    seenIds.add(item.id);

    exercises.push({
      id: item.id,
      userId: item.userId,
      name: item.name,
      category: item.category as ExerciseCategory,
      intensity: item.intensity as ExerciseIntensity,
      defaultMet: defaultMet as number | null,
      supportsDistance: item.supportsDistance,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    });
  }

  return { value: exercises, error: null };
}

function validateExerciseEntries(raw: unknown): { value: ExerciseEntry[]; error: string | null } {
  if (raw === undefined) {
    return { value: [], error: null };
  }
  if (!Array.isArray(raw)) {
    return { value: [], error: 'Histórico de exercícios inválido no arquivo de backup.' };
  }

  const seenIds = new Set<string>();
  const entries: ExerciseEntry[] = [];

  for (const item of raw) {
    if (!isRecord(item)) {
      return { value: [], error: 'Um registro de exercício está corrompido no backup.' };
    }

    const met = item.met === undefined ? null : item.met;
    const distanceKm = item.distanceKm === undefined ? null : item.distanceKm;
    const weightKgUsed = item.weightKgUsed === undefined ? null : item.weightKgUsed;
    const estimatedKcal = item.estimatedKcal === undefined ? null : item.estimatedKcal;
    const compendiumCode = item.compendiumCode === undefined ? null : item.compendiumCode;
    const customExerciseId = item.customExerciseId === undefined ? null : item.customExerciseId;

    if (
      !isNonEmptyString(item.id) ||
      !isNonEmptyString(item.userId) ||
      typeof item.date !== 'string' ||
      !isValidISODate(item.date) ||
      !VALID_EXERCISE_SOURCES.has(item.source as ExerciseSource) ||
      !isNullableString(compendiumCode) ||
      !isNullableString(customExerciseId) ||
      !isNonEmptyString(item.name) ||
      !EXERCISE_CATEGORY_SET.has(item.category as ExerciseCategory) ||
      !EXERCISE_INTENSITY_SET.has(item.intensity as ExerciseIntensity) ||
      (met !== null && (!isFiniteNumber(met) || validateExerciseMet(met) !== null)) ||
      !isFiniteNumber(item.durationMinutes) ||
      validateExerciseDuration(item.durationMinutes) !== null ||
      (distanceKm !== null && (!isFiniteNumber(distanceKm) || validateExerciseDistance(distanceKm) !== null)) ||
      !isNullableWeight(weightKgUsed) ||
      !VALID_EXERCISE_WEIGHT_SOURCES.has(item.weightSource as ExerciseWeightSource) ||
      !isNullableNonNegativeFinite(estimatedKcal) ||
      typeof item.notes !== 'string' ||
      item.notes.length > EXERCISE_BOUNDS.maxNotesLength ||
      validateMuscleGroups(item.muscleGroups as unknown[] | undefined) !== null ||
      !isValidIsoTimestamp(item.createdAt) ||
      !isValidIsoTimestamp(item.updatedAt)
    ) {
      return { value: [], error: 'Um registro de exercício possui dados inválidos no backup.' };
    }
    if (seenIds.has(item.id)) {
      return { value: [], error: 'O backup contém registros de exercícios com IDs duplicados.' };
    }
    seenIds.add(item.id);

    const parsedMuscleGroups = normalizeMuscleGroups(
      item.muscleGroups as ExerciseEntry['muscleGroups'],
    );

    entries.push({
      id: item.id,
      userId: item.userId,
      date: item.date,
      source: item.source as ExerciseSource,
      compendiumCode,
      customExerciseId,
      name: item.name,
      category: item.category as ExerciseCategory,
      intensity: item.intensity as ExerciseIntensity,
      met: met as number | null,
      durationMinutes: item.durationMinutes,
      distanceKm: distanceKm as number | null,
      weightKgUsed: weightKgUsed as number | null,
      weightSource: item.weightSource as ExerciseWeightSource,
      estimatedKcal: estimatedKcal as number | null,
      ...(parsedMuscleGroups.length > 0 ? { muscleGroups: parsedMuscleGroups } : {}),
      notes: item.notes,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    });
  }

  return { value: entries, error: null };
}

function validatePreferences(
  raw: unknown,
  customFoodIds: ReadonlySet<string>,
): {
  value: {
    waterSuggestionMl: number | null;
    habitGoals: HabitReferenceGoals | null;
    exerciseWeeklyDaysGoal: number | null;
    nutritionQualityGoals: NutritionQualityGoals | null;
    weightGoals: WeightGoals | null;
    favoriteFoods: FavoriteFoodRef[];
  };
  error: string | null;
} {
  const empty = {
    waterSuggestionMl: null,
    habitGoals: null,
    exerciseWeeklyDaysGoal: null,
    nutritionQualityGoals: null,
    weightGoals: null,
    favoriteFoods: [],
  };
  if (!isRecord(raw)) {
    return { value: empty, error: 'Seção de preferências inválida no arquivo de backup.' };
  }

  let waterSuggestionMl: number | null = null;
  if (raw.waterSuggestionMl !== null && raw.waterSuggestionMl !== undefined) {
    if (
      !isFiniteNumber(raw.waterSuggestionMl) ||
      validateWaterSuggestionMl(raw.waterSuggestionMl) !== null
    ) {
      return { value: empty, error: 'Sugestão de água inválida nas preferências do backup.' };
    }
    waterSuggestionMl = raw.waterSuggestionMl;
  }

  let habitGoals: HabitReferenceGoals | null = null;
  if (raw.habitGoals !== null && raw.habitGoals !== undefined) {
    if (!isRecord(raw.habitGoals)) {
      return { value: empty, error: 'Metas de hábitos inválidas nas preferências do backup.' };
    }
    const rawSleep = raw.habitGoals.sleepTargetHours;
    const rawSteps = raw.habitGoals.stepsTarget;
    if (
      (rawSleep !== null &&
        rawSleep !== undefined &&
        (!isFiniteNumber(rawSleep) || validateSleepTargetHours(rawSleep) !== null)) ||
      (rawSteps !== null &&
        rawSteps !== undefined &&
        (!isFiniteNumber(rawSteps) || validateStepsTarget(rawSteps) !== null))
    ) {
      return {
        value: empty,
        error: 'Metas de sono ou passos fora dos limites nas preferências do backup.',
      };
    }
    habitGoals = {
      sleepTargetHours: (rawSleep as number | null | undefined) ?? null,
      stepsTarget: (rawSteps as number | null | undefined) ?? null,
    };
  }

  let exerciseWeeklyDaysGoal: number | null = null;
  if (raw.exerciseWeeklyDaysGoal !== null && raw.exerciseWeeklyDaysGoal !== undefined) {
    if (
      !isFiniteNumber(raw.exerciseWeeklyDaysGoal) ||
      validateExerciseWeeklyDaysGoal(raw.exerciseWeeklyDaysGoal) !== null
    ) {
      return {
        value: empty,
        error: 'Meta semanal de dias de treino inválida nas preferências do backup.',
      };
    }
    exerciseWeeklyDaysGoal = raw.exerciseWeeklyDaysGoal;
  }

  let nutritionQualityGoals: NutritionQualityGoals | null = null;
  if (raw.nutritionQualityGoals !== null && raw.nutritionQualityGoals !== undefined) {
    if (!isRecord(raw.nutritionQualityGoals)) {
      return {
        value: empty,
        error: 'Referências de qualidade nutricional inválidas nas preferências do backup.',
      };
    }
    const rawFiber =
      raw.nutritionQualityGoals.fiberTargetG === undefined
        ? null
        : raw.nutritionQualityGoals.fiberTargetG;
    const rawSodium =
      raw.nutritionQualityGoals.sodiumLimitMg === undefined
        ? null
        : raw.nutritionQualityGoals.sodiumLimitMg;
    const fiberCheck =
      rawFiber === null
        ? { value: null, error: null }
        : isFiniteNumber(rawFiber)
          ? validateFiberTargetG(rawFiber)
          : { value: null, error: 'invalid' };
    const sodiumCheck =
      rawSodium === null
        ? { value: null, error: null }
        : isFiniteNumber(rawSodium)
          ? validateSodiumLimitMg(rawSodium)
          : { value: null, error: 'invalid' };
    if (fiberCheck.error !== null || sodiumCheck.error !== null) {
      return {
        value: empty,
        error:
          'Referências de fibras ou sódio fora dos limites nas preferências do backup.',
      };
    }
    nutritionQualityGoals = {
      fiberTargetG: fiberCheck.value,
      sodiumLimitMg: sodiumCheck.value,
    };
  }

  let weightGoals: WeightGoals | null = null;
  if (raw.weightGoals !== null && raw.weightGoals !== undefined) {
    if (
      !isRecord(raw.weightGoals) ||
      !isNullableWeight(raw.weightGoals.initialWeightKg) ||
      !isNullableWeight(raw.weightGoals.targetWeightKg)
    ) {
      return { value: empty, error: 'Metas de peso inválidas nas preferências do backup.' };
    }
    weightGoals = {
      initialWeightKg: (raw.weightGoals.initialWeightKg as number | null | undefined) ?? null,
      targetWeightKg: (raw.weightGoals.targetWeightKg as number | null | undefined) ?? null,
    };
  }

  const rawFavorites = raw.favoriteFoods ?? [];
  if (!Array.isArray(rawFavorites)) {
    return { value: empty, error: 'Lista de favoritos inválida nas preferências do backup.' };
  }

  const seenFavKeys = new Set<string>();
  const favoriteFoods: FavoriteFoodRef[] = [];
  for (const fav of rawFavorites) {
    if (!isRecord(fav)) {
      return { value: empty, error: 'Um alimento favorito está corrompido no backup.' };
    }
    if (
      !isNonEmptyString(fav.foodId) ||
      !VALID_FOOD_SOURCES.has(fav.foodSource as FoodSource) ||
      !isValidIsoTimestamp(fav.addedAt)
    ) {
      return { value: empty, error: 'Um alimento favorito contém campos obrigatórios inválidos.' };
    }
    if (fav.foodSource === 'custom' && !customFoodIds.has(fav.foodId)) {
      return {
        value: empty,
        error: 'O backup contém um favorito personalizado cuja referência não existe em alimentos personalizados.',
      };
    }

    const dedupeKey = `${fav.foodSource}:${fav.foodId}`;
    if (seenFavKeys.has(dedupeKey)) continue;
    seenFavKeys.add(dedupeKey);

    favoriteFoods.push({
      foodId: fav.foodId,
      foodSource: fav.foodSource as FoodSource,
      addedAt: fav.addedAt,
    });
  }

  let uiPreferences: NutryonBackupPreferences['uiPreferences'] = null;
  if (raw.uiPreferences !== null && raw.uiPreferences !== undefined) {
    if (!isRecord(raw.uiPreferences)) {
      return { value: empty, error: 'Preferências de interface inválidas no backup.' };
    }
    const rawToastDuration = raw.uiPreferences.toastDuration;
    const rawToast = raw.uiPreferences.toastMode;
    const rawMode = raw.uiPreferences.interfaceMode;
    const rawThemePreference = raw.uiPreferences.themePreference;
    const rawMacro = raw.uiPreferences.simplifiedFocusMacro;
    const rawHousehold = raw.uiPreferences.householdMeasuresEnabled;
    const rawSimplifiedHousehold = raw.uiPreferences.simplifiedHouseholdMeasuresEnabled;
    const rawIncludeSteps = raw.uiPreferences.includeStepsInSummary;
    const rawAvatarId = raw.uiPreferences.selectedVixAvatarId;
    const rawAvatarFrameId = raw.uiPreferences.selectedAvatarFrameId;
    const rawPinnedMedalIds = raw.uiPreferences.pinnedMedalIds;
    const rawFriendsPrivacy = raw.uiPreferences.friendsPrivacy;
    const rawBirthDate = raw.uiPreferences.birthDate;
    const rawCity = raw.uiPreferences.city;
    const rawBottomNavItems = raw.uiPreferences.bottomNavItems;
    const rawOnboardingCompleted = raw.uiPreferences.onboardingCompleted;
    const rawSelectedStreakFlameTier = raw.uiPreferences.selectedStreakFlameTier;
    const rawStreakGoalDays = raw.uiPreferences.streakGoalDays;
    const rawLastStreakPopupDate = raw.uiPreferences.lastStreakPopupDate;
    const rawStreakPopupEnabled = raw.uiPreferences.streakPopupEnabled;
    const rawWeeklyFlexDays = raw.uiPreferences.weeklyFlexDays;
    const rawWeeklyFlexBonusKcal = raw.uiPreferences.weeklyFlexBonusKcal;
    const rawShopSpentCoins = raw.uiPreferences.shopSpentCoins;
    const rawStreakShieldCount = raw.uiPreferences.streakShieldCount;
    const rawReinforcedShieldCount = raw.uiPreferences.reinforcedShieldCount;
    const rawPurchasedShopItems = raw.uiPreferences.purchasedShopItems;
    const rawProtectedStreakDates = raw.uiPreferences.protectedStreakDates;
    const rawFavoriteExerciseIds = raw.uiPreferences.favoriteExerciseIds;
    const rawWeeklyExerciseRoutine = raw.uiPreferences.weeklyExerciseRoutine;
    const rawWaterQuickShortcutsMl = raw.uiPreferences.waterQuickShortcutsMl;
    const rawStepsQuickShortcuts = raw.uiPreferences.stepsQuickShortcuts;
    const rawFastingState = raw.uiPreferences.fastingState;

    if (
      (rawToast !== undefined &&
        rawToast !== 'normal' &&
        rawToast !== 'short' &&
        rawToast !== 'actions_only') ||
      (rawMode !== undefined && rawMode !== 'standard' && rawMode !== 'simplified') ||
      (rawThemePreference !== undefined && typeof rawThemePreference !== 'string') ||
      (rawMacro !== undefined && rawMacro !== 'protein' && rawMacro !== 'carbs' && rawMacro !== 'fat') ||
      (rawHousehold !== undefined && typeof rawHousehold !== 'boolean') ||
      (rawSimplifiedHousehold !== undefined && typeof rawSimplifiedHousehold !== 'boolean') ||
      (rawIncludeSteps !== undefined && typeof rawIncludeSteps !== 'boolean') ||
      (rawAvatarId !== undefined && typeof rawAvatarId !== 'string') ||
      (rawAvatarFrameId !== undefined && typeof rawAvatarFrameId !== 'string') ||
      (rawPinnedMedalIds !== undefined && !Array.isArray(rawPinnedMedalIds)) ||
      (rawFriendsPrivacy !== undefined && rawFriendsPrivacy !== null && !isRecord(rawFriendsPrivacy)) ||
      (rawBirthDate !== undefined && rawBirthDate !== null && typeof rawBirthDate !== 'string') ||
      (rawCity !== undefined && rawCity !== null && typeof rawCity !== 'string') ||
      (rawBottomNavItems !== undefined && rawBottomNavItems !== null && !Array.isArray(rawBottomNavItems)) ||
      (rawOnboardingCompleted !== undefined && typeof rawOnboardingCompleted !== 'boolean') ||
      (rawSelectedStreakFlameTier !== undefined &&
        rawSelectedStreakFlameTier !== null &&
        typeof rawSelectedStreakFlameTier !== 'string') ||
      (rawStreakGoalDays !== undefined && typeof rawStreakGoalDays !== 'number') ||
      (rawLastStreakPopupDate !== undefined &&
        rawLastStreakPopupDate !== null &&
        typeof rawLastStreakPopupDate !== 'string') ||
      (rawStreakPopupEnabled !== undefined && typeof rawStreakPopupEnabled !== 'boolean') ||
      (rawWeeklyFlexDays !== undefined && !Array.isArray(rawWeeklyFlexDays)) ||
      (rawWeeklyFlexBonusKcal !== undefined && typeof rawWeeklyFlexBonusKcal !== 'number') ||
      (rawShopSpentCoins !== undefined && typeof rawShopSpentCoins !== 'number') ||
      (rawStreakShieldCount !== undefined && typeof rawStreakShieldCount !== 'number') ||
      (rawReinforcedShieldCount !== undefined && typeof rawReinforcedShieldCount !== 'number') ||
      (rawPurchasedShopItems !== undefined && !Array.isArray(rawPurchasedShopItems)) ||
      (rawProtectedStreakDates !== undefined && !Array.isArray(rawProtectedStreakDates)) ||
      (rawFavoriteExerciseIds !== undefined && !Array.isArray(rawFavoriteExerciseIds)) ||
      (rawWeeklyExerciseRoutine !== undefined && !isRecord(rawWeeklyExerciseRoutine)) ||
      (rawWaterQuickShortcutsMl !== undefined && !Array.isArray(rawWaterQuickShortcutsMl)) ||
      (rawStepsQuickShortcuts !== undefined && !Array.isArray(rawStepsQuickShortcuts)) ||
      (rawFastingState !== undefined && rawFastingState !== null && !isRecord(rawFastingState))
    ) {
      return { value: empty, error: 'Preferências de interface inválidas no backup.' };
    }

    const sanitizedToastDuration =
      rawToastDuration !== undefined
        ? isValidToastDuration(rawToastDuration)
          ? rawToastDuration
          : '2s'
        : undefined;

    const sanitizedBirthDate =
      typeof rawBirthDate === 'string' && isValidISODate(rawBirthDate)
        ? rawBirthDate
        : rawBirthDate === null
          ? null
          : undefined;

    const sanitizedCity =
      typeof rawCity === 'string'
        ? rawCity.trim() || null
        : rawCity === null
          ? null
          : undefined;

    const sanitizedBottomNav =
      rawBottomNavItems !== undefined
        ? sanitizeBottomNavItems(rawBottomNavItems)
        : undefined;

    const sanitizedFlameTier =
      rawSelectedStreakFlameTier === null
        ? null
        : isValidSelectableStreakFlameTier(rawSelectedStreakFlameTier)
          ? rawSelectedStreakFlameTier
          : undefined;

    const sanitizedStreakGoalDays =
      rawStreakGoalDays !== undefined ? sanitizeStreakGoalDays(rawStreakGoalDays) : undefined;

    const sanitizedLastStreakPopupDate =
      typeof rawLastStreakPopupDate === 'string' && isValidISODate(rawLastStreakPopupDate)
        ? rawLastStreakPopupDate
        : rawLastStreakPopupDate === null
          ? null
          : undefined;

    const sanitizedThemePreference =
      rawThemePreference !== undefined
        ? isValidThemePreference(rawThemePreference)
          ? rawThemePreference
          : 'dark'
        : undefined;

    uiPreferences = {
      ...(sanitizedToastDuration !== undefined ? { toastDuration: sanitizedToastDuration } : {}),
      ...(rawToast !== undefined ? { toastMode: rawToast } : {}),
      ...(rawMode !== undefined ? { interfaceMode: rawMode } : {}),
      ...(sanitizedThemePreference !== undefined
        ? { themePreference: sanitizedThemePreference }
        : {}),
      ...(rawMacro !== undefined ? { simplifiedFocusMacro: rawMacro } : {}),
      ...(rawHousehold !== undefined ? { householdMeasuresEnabled: rawHousehold } : {}),
      ...(rawSimplifiedHousehold !== undefined
        ? { simplifiedHouseholdMeasuresEnabled: rawSimplifiedHousehold }
        : {}),
      ...(rawIncludeSteps !== undefined ? { includeStepsInSummary: rawIncludeSteps } : {}),
      ...(typeof rawAvatarId === 'string' && rawAvatarId.trim().length > 0
        ? { selectedVixAvatarId: rawAvatarId.trim() }
        : {}),
      ...(typeof rawAvatarFrameId === 'string' && rawAvatarFrameId.trim().length > 0
        ? { selectedAvatarFrameId: rawAvatarFrameId.trim() }
        : {}),
      ...(rawPinnedMedalIds !== undefined
        ? { pinnedMedalIds: sanitizePinnedMedalIds(rawPinnedMedalIds) }
        : {}),
      ...(rawFriendsPrivacy !== undefined
        ? { friendsPrivacy: sanitizeFriendsPrivacy(rawFriendsPrivacy) }
        : {}),
      ...(sanitizedBirthDate !== undefined ? { birthDate: sanitizedBirthDate } : {}),
      ...(sanitizedCity !== undefined ? { city: sanitizedCity } : {}),
      ...(sanitizedBottomNav !== undefined ? { bottomNavItems: sanitizedBottomNav } : {}),
      ...(rawOnboardingCompleted !== undefined
        ? { onboardingCompleted: rawOnboardingCompleted }
        : {}),
      ...(sanitizedFlameTier !== undefined
        ? { selectedStreakFlameTier: sanitizedFlameTier }
        : {}),
      ...(sanitizedStreakGoalDays !== undefined
        ? { streakGoalDays: sanitizedStreakGoalDays }
        : {}),
      ...(sanitizedLastStreakPopupDate !== undefined
        ? { lastStreakPopupDate: sanitizedLastStreakPopupDate }
        : {}),
      ...(rawStreakPopupEnabled !== undefined
        ? { streakPopupEnabled: rawStreakPopupEnabled }
        : {}),
      ...(rawWeeklyFlexDays !== undefined
        ? { weeklyFlexDays: sanitizeWeeklyFlexDays(rawWeeklyFlexDays) }
        : {}),
      ...(rawWeeklyFlexBonusKcal !== undefined
        ? { weeklyFlexBonusKcal: sanitizeWeeklyFlexBonusKcal(rawWeeklyFlexBonusKcal) }
        : {}),
      ...(rawShopSpentCoins !== undefined
        ? { shopSpentCoins: sanitizeNonNegativeInt(rawShopSpentCoins) }
        : {}),
      ...(rawStreakShieldCount !== undefined
        ? { streakShieldCount: sanitizeNonNegativeInt(rawStreakShieldCount, MAX_STREAK_SHIELDS) }
        : {}),
      ...(rawReinforcedShieldCount !== undefined
        ? {
            reinforcedShieldCount: sanitizeNonNegativeInt(
              rawReinforcedShieldCount,
              MAX_REINFORCED_SHIELDS,
            ),
          }
        : {}),
      ...(rawPurchasedShopItems !== undefined
        ? { purchasedShopItems: sanitizePurchasedShopItems(rawPurchasedShopItems) }
        : {}),
      ...(rawProtectedStreakDates !== undefined
        ? { protectedStreakDates: sanitizeProtectedStreakDates(rawProtectedStreakDates) }
        : {}),
      ...(rawFavoriteExerciseIds !== undefined
        ? { favoriteExerciseIds: sanitizeFavoriteExerciseIds(rawFavoriteExerciseIds) }
        : {}),
      ...(rawWeeklyExerciseRoutine !== undefined
        ? { weeklyExerciseRoutine: sanitizeWeeklyExerciseRoutine(rawWeeklyExerciseRoutine) }
        : {}),
      ...(rawWaterQuickShortcutsMl !== undefined
        ? { waterQuickShortcutsMl: sanitizeWaterQuickShortcuts(rawWaterQuickShortcutsMl) }
        : {}),
      ...(rawStepsQuickShortcuts !== undefined
        ? { stepsQuickShortcuts: sanitizeStepsQuickShortcuts(rawStepsQuickShortcuts) }
        : {}),
      ...(rawFastingState !== undefined
        ? { fastingState: sanitizeFastingState(rawFastingState) }
        : {}),
    };
  }

  return {
    value: {
      waterSuggestionMl,
      habitGoals,
      exerciseWeeklyDaysGoal,
      nutritionQualityGoals,
      weightGoals,
      favoriteFoods,
      ...(uiPreferences !== null ? { uiPreferences } : {}),
    },
    error: null,
  };
}

/**
 * Valida integralmente um arquivo de backup JSON antes de qualquer operação de escrita
 * no IndexedDB ou localStorage.
 */
export function parseAndValidateBackup(rawJson: string): BackupValidationResult {
  if (typeof rawJson !== 'string' || rawJson.trim().length === 0) {
    return { payload: null, error: 'O arquivo de backup está vazio.' };
  }

  const byteSize = new TextEncoder().encode(rawJson).byteLength;
  if (byteSize > NUTRYON_BACKUP_MAX_BYTES) {
    return {
      payload: null,
      error: 'O arquivo excede o limite máximo permitido de 15 MB para restauração.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      payload: null,
      error: 'Arquivo JSON inválido ou corrompido. Selecione um backup exportado pelo Nutryon.',
    };
  }

  if (!isRecord(parsed)) {
    return { payload: null, error: 'Estrutura raiz do arquivo de backup inválida.' };
  }

  if (hasForbiddenCredentialKeys(parsed)) {
    return {
      payload: null,
      error: 'O arquivo contém campos de autenticação não permitidos em backups do Nutryon.',
    };
  }

  if (parsed.app !== NUTRYON_BACKUP_APP_ID) {
    return {
      payload: null,
      error: 'Este arquivo não pertence ao aplicativo Nutryon.',
    };
  }

  if (parsed.schemaVersion !== NUTRYON_BACKUP_SCHEMA_VERSION) {
    return {
      payload: null,
      error: `Versão de backup não suportada (${String(parsed.schemaVersion ?? 'desconhecida')}). Versão esperada: ${NUTRYON_BACKUP_SCHEMA_VERSION}.`,
    };
  }

  if (!isValidIsoTimestamp(parsed.exportedAt)) {
    return { payload: null, error: 'Metadado de data de exportação (exportedAt) inválido.' };
  }

  if (!isNonEmptyString(parsed.userId)) {
    return { payload: null, error: 'Identificador de referência do usuário (userId) ausente ou inválido.' };
  }

  if (!isRecord(parsed.data)) {
    return { payload: null, error: 'Seção de dados (data) ausente ou inválida no arquivo de backup.' };
  }

  if (hasForbiddenCredentialKeys(parsed.data)) {
    return {
      payload: null,
      error: 'A seção de dados contém campos de credenciais não permitidos no backup.',
    };
  }

  const profileRes = validateProfile(parsed.data.profile);
  if (profileRes.error) return { payload: null, error: profileRes.error };

  const plansRes = validatePlans(parsed.data.plans);
  if (plansRes.error) return { payload: null, error: plansRes.error };

  const mealLogsRes = validateMealLogs(parsed.data.mealLogs);
  if (mealLogsRes.error) return { payload: null, error: mealLogsRes.error };

  const habitsRes = validateDailyHabits(parsed.data.dailyHabits);
  if (habitsRes.error) return { payload: null, error: habitsRes.error };

  const weightRes = validateWeightEntries(parsed.data.weightEntries);
  if (weightRes.error) return { payload: null, error: weightRes.error };

  const customFoodsRes = validateCustomFoods(parsed.data.customFoods);
  if (customFoodsRes.error) return { payload: null, error: customFoodsRes.error };

  const savedMealsRes = validateSavedMeals(parsed.data.savedMeals);
  if (savedMealsRes.error) return { payload: null, error: savedMealsRes.error };

  const customExercisesRes = validateCustomExercises(parsed.data.customExercises);
  if (customExercisesRes.error) return { payload: null, error: customExercisesRes.error };

  const exerciseEntriesRes = validateExerciseEntries(parsed.data.exerciseEntries);
  if (exerciseEntriesRes.error) return { payload: null, error: exerciseEntriesRes.error };

  const customFoodIds = new Set(customFoodsRes.value.map((f) => f.id));
  const prefsRes = validatePreferences(parsed.data.preferences, customFoodIds);
  if (prefsRes.error) return { payload: null, error: prefsRes.error };

  return {
    payload: {
      app: NUTRYON_BACKUP_APP_ID,
      schemaVersion: NUTRYON_BACKUP_SCHEMA_VERSION,
      exportedAt: parsed.exportedAt,
      userId: parsed.userId,
      data: {
        profile: profileRes.value,
        plans: plansRes.value,
        mealLogs: mealLogsRes.value,
        dailyHabits: habitsRes.value,
        weightEntries: weightRes.value,
        customFoods: customFoodsRes.value,
        savedMeals: savedMealsRes.value,
        exerciseEntries: exerciseEntriesRes.value,
        customExercises: customExercisesRes.value,
        preferences: prefsRes.value,
      },
    },
    error: null,
  };
}

export function buildBackupPreview(
  payload: NutryonBackupPayload,
  currentUserId: string,
): BackupPreviewSummary {
  let mealItemsCount = 0;
  for (const log of payload.data.mealLogs) {
    for (const meal of log.meals) {
      mealItemsCount += meal.items.length;
    }
  }

  return {
    exportedAt: payload.exportedAt,
    sourceUserId: payload.userId,
    isFromDifferentAccount: payload.userId !== currentUserId,
    hasProfile: payload.data.profile !== null,
    plansCount: payload.data.plans.length,
    mealLogDaysCount: payload.data.mealLogs.length,
    mealItemsCount,
    habitDaysCount: payload.data.dailyHabits.length,
    weightEntriesCount: payload.data.weightEntries.length,
    customFoodsCount: payload.data.customFoods.length,
    savedMealsCount: payload.data.savedMeals.length,
    exerciseEntriesCount: payload.data.exerciseEntries?.length ?? 0,
    customExercisesCount: payload.data.customExercises?.length ?? 0,
    favoritesCount: payload.data.preferences.favoriteFoods.length,
  };
}
