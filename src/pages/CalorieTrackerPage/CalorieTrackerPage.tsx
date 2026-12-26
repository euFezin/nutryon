import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Apple,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Moon,
  Pencil,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Utensils,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CalorieTrackerError,
  CalorieTrackerService,
  type RecentCatalogFoodItem,
  type YesterdayMealEquivalent,
} from '@/application/CalorieTrackerService';
import { DailyHabitService } from '@/application/DailyHabitService';
import { ExerciseService, type DailyExerciseSummary } from '@/application/ExerciseService';
import { FavoriteFoodService } from '@/application/FavoriteFoodService';
import {
  NutritionQualityError,
  NutritionQualityService,
} from '@/application/NutritionQualityService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { SavedMealError, SavedMealService } from '@/application/SavedMealService';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { notifyStreakRefresh } from '@/hooks/useCurrentStreak';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { resolveCatalogFoodFromSources } from '@/application/resolveCatalogFood';
import { CompactWeeklyScoreCard } from '@/components/scores/CompactWeeklyScoreCard';
import { UnifiedStatusPill } from '@/components/Navbar/UnifiedStatusPill';
import {
  Badge,
  Button,
  buttonClassName,
  Card,
  ConfirmInline,
  Input,
  ProgressBar,
  useToast,
} from '@/components/ui';
import { calculateFoodHealthScore } from '@/domain/food/foodHealthScore';
import { suggestHouseholdMeasures } from '@/domain/food/householdMeasures';
import { estimateStepsCalories } from '@/domain/habits/stepCalories';
import { resolveDailyNutritionPlan } from '@/domain/metabolic/weeklyCalorieBank';
import {
  buildNutritionWeeklyScore,
  buildWeeklyWindowDates,
} from '@/domain/scores/weeklyScores';
import {
  formatPtBrDisplayDate,
  isValidISODate,
  shiftISODate,
  toLocalISODate,
} from '@/domain/tracker/dateUtils';
import { formatFoodDisplay } from '@/domain/tracker/foodPresentation';
import { resolveFoodUnit } from '@/domain/tracker/foodUnit';
import {
  calculateDailyBalance,
  calculateDailyQualityTotals,
  calculateDailyTotals,
  calculateMealTotals,
} from '@/domain/tracker/mealAggregator';
import {
  estimateMealCalorieTargets,
  orderMealsForDashboard,
} from '@/domain/tracker/mealTargetDistribution';
import { DEFAULT_NUTRITION_QUALITY_GOALS } from '@/domain/tracker/nutritionQualityValidators';
import { formatNutrientValue } from '@/domain/tracker/tacoCalculator';
import type {
  CustomFood,
  DailyHabitRecord,
  DailyMealLog,
  FoodSource,
  ISODateString,
  MealSection,
  NutritionPlan,
  NutritionWeeklyScore,
  PhysicalProfile,
  ResolvedNutritionQualityGoals,
  SavedMeal,
} from '@/domain/types';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { AddFoodModal, type AddFoodBatchItem } from './AddFoodModal';
import { CopyMealModal } from './CopyMealModal';
import { ApplySavedMealModal, SaveMealTemplateModal } from './SavedMealModals';
import { SavedMealsSection } from './SavedMealsSection';
import {
  RemainingMealSuggestionsModal,
  type RemainingMealSuggestion,
} from './RemainingMealSuggestionsModal';
import { SimplifiedTrackerView } from './SimplifiedTrackerView';
import styles from './CalorieTrackerPage.module.css';

type TrackerTab = 'day' | 'templates';

const integerFormatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });

function formatTargetNumber(value: number): string {
  return integerFormatter.format(value);
}

function formatDayHeading(selectedDate: ISODateString, today: ISODateString): string {
  if (selectedDate === today) return 'Hoje';
  if (selectedDate === shiftISODate(today, -1)) return 'Ontem';
  const [year, month, day] = selectedDate.split('-').map(Number);
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
  })
    .format(new Date(year, month - 1, day))
    .replace(/\.$/, '');
}

function renderMealIcon(slot: MealSection['slot']) {
  if (slot === 'breakfast') return <Coffee size={16} aria-hidden="true" />;
  if (slot === 'dinner') return <Moon size={16} aria-hidden="true" />;
  if (slot === 'snack') return <Apple size={16} aria-hidden="true" />;
  return <Utensils size={16} aria-hidden="true" />;
}

function getMealIconClass(slot: MealSection['slot']): string {
  if (slot === 'breakfast') return styles.mealIconWarm;
  if (slot === 'lunch') return styles.mealIconGreen;
  if (slot === 'dinner') return styles.mealIconIndigo;
  return styles.mealIconCyan;
}

export function CalorieTrackerPage() {
  const { user } = useAuth();
  const {
    isSimplifiedActive,
    simplifiedFocusMacro,
    includeStepsInSummary,
    weeklyFlexDays,
    weeklyFlexBonusKcal,
    updateUiPreferences,
  } = useUiPreferences();
  const repositories = useRepositories();
  const { showToast } = useToast();
  const isMobile = useMediaQuery('(max-width: 767px)');
  const dateInputRef = useRef<HTMLInputElement>(null);

  const trackerService = useMemo(
    () =>
      new CalorieTrackerService(
        repositories.mealLogs,
        repositories.foodCatalog,
        repositories.customFoods,
        repositories.tbcaCatalog,
        repositories.aiCatalog,
        repositories.tnibCatalog,
      ),
    [
      repositories.mealLogs,
      repositories.foodCatalog,
      repositories.customFoods,
      repositories.tbcaCatalog,
      repositories.aiCatalog,
      repositories.tnibCatalog,
    ],
  );

  const nutritionService = useMemo(
    () => new ProfileNutritionService(repositories.profilePlans),
    [repositories.profilePlans],
  );

  const savedMealService = useMemo(
    () =>
      new SavedMealService(
        repositories.savedMeals,
        repositories.foodCatalog,
        repositories.customFoods,
        repositories.mealLogs,
        repositories.tbcaCatalog,
        repositories.aiCatalog,
        repositories.tnibCatalog,
      ),
    [
      repositories.savedMeals,
      repositories.foodCatalog,
      repositories.customFoods,
      repositories.mealLogs,
      repositories.tbcaCatalog,
      repositories.aiCatalog,
      repositories.tnibCatalog,
    ],
  );

  const favoriteService = useMemo(
    () =>
      new FavoriteFoodService(
        repositories.preferences,
        repositories.foodCatalog,
        repositories.customFoods,
        repositories.tbcaCatalog,
        repositories.aiCatalog,
        repositories.tnibCatalog,
      ),
    [
      repositories.preferences,
      repositories.foodCatalog,
      repositories.customFoods,
      repositories.tbcaCatalog,
      repositories.aiCatalog,
      repositories.tnibCatalog,
    ],
  );

  const qualityService = useMemo(
    () => new NutritionQualityService(repositories.preferences),
    [repositories.preferences],
  );

  const habitService = useMemo(
    () =>
      new DailyHabitService(
        repositories.dailyHabits,
        repositories.profilePlans,
        repositories.preferences,
      ),
    [repositories.dailyHabits, repositories.profilePlans, repositories.preferences],
  );

  const exerciseService = useMemo(
    () =>
      new ExerciseService({
        exerciseEntries: repositories.exerciseEntries,
        customExercises: repositories.customExercises,
        weightEntries: repositories.weightEntries,
        profilePlans: repositories.profilePlans,
        preferences: repositories.preferences,
      }),
    [
      repositories.exerciseEntries,
      repositories.customExercises,
      repositories.weightEntries,
      repositories.profilePlans,
      repositories.preferences,
    ],
  );

  const [searchParams, setSearchParams] = useSearchParams();
  const today = toLocalISODate();
  const [activeTab, setActiveTab] = useState<TrackerTab>(() =>
    searchParams.get('tab') === 'templates' ? 'templates' : 'day',
  );

  function handleSelectTab(nextTab: TrackerTab) {
    setActiveTab(nextTab);
    setSearchParams(nextTab === 'templates' ? { tab: 'templates' } : {}, { replace: true });
  }
  const [selectedDate, setSelectedDate] = useState<ISODateString>(() => {
    const paramDate = searchParams.get('date');
    return paramDate && isValidISODate(paramDate) ? paramDate : today;
  });
  const [dailyLog, setDailyLog] = useState<DailyMealLog | null>(null);
  const [dayHabits, setDayHabits] = useState<DailyHabitRecord | null>(null);
  const [dayExercises, setDayExercises] = useState<DailyExerciseSummary | null>(null);
  const [latestWeightKg, setLatestWeightKg] = useState<number | null>(null);
  const [profile, setProfile] = useState<PhysicalProfile | null>(null);
  const [activePlan, setActivePlan] = useState<NutritionPlan | null>(null);
  const [savedMeals, setSavedMeals] = useState<SavedMeal[]>([]);
  const [yesterdayEquivalents, setYesterdayEquivalents] = useState<
    Record<string, YesterdayMealEquivalent>
  >({});
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [suggestionRecentFoods, setSuggestionRecentFoods] = useState<RecentCatalogFoodItem[]>([]);
  const [suggestionFavoriteFoods, setSuggestionFavoriteFoods] = useState<
    import('@/domain/types').CatalogFood[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [addingToMeal, setAddingToMeal] = useState<MealSection | null>(null);
  const [copyingToMeal, setCopyingToMeal] = useState<MealSection | null>(null);
  const [applyingTemplateToMeal, setApplyingTemplateToMeal] = useState<MealSection | null>(null);
  const [savingTemplateFromMeal, setSavingTemplateFromMeal] = useState<MealSection | null>(null);
  const [editingItem, setEditingItem] = useState<{
    mealId: string;
    itemId: string;
    grams: string;
    measureId?: string | null;
    multiplier?: number;
  } | null>(null);

  const [customMealName, setCustomMealName] = useState('');
  const [qualityGoals, setQualityGoals] = useState<ResolvedNutritionQualityGoals>(
    DEFAULT_NUTRITION_QUALITY_GOALS,
  );
  const [weeklyScoreLogs, setWeeklyScoreLogs] = useState<DailyMealLog[]>([]);
  const [weeklyScoreHabits, setWeeklyScoreHabits] = useState<DailyHabitRecord[]>([]);
  const [weeklyWaterGoalMl, setWeeklyWaterGoalMl] = useState<number>(2000);
  const [weeklyFoodScoresByKey, setWeeklyFoodScoresByKey] = useState<Map<string, number | null>>(
    () => new Map(),
  );
  const weeklyFoodScoresRef = useRef(weeklyFoodScoresByKey);
  weeklyFoodScoresRef.current = weeklyFoodScoresByKey;
  const [weeklyScoreLoading, setWeeklyScoreLoading] = useState(true);
  const [showQualityDetails, setShowQualityDetails] = useState(false);
  const [editingQualityGoals, setEditingQualityGoals] = useState(false);
  const [fiberTargetInput, setFiberTargetInput] = useState(
    String(DEFAULT_NUTRITION_QUALITY_GOALS.fiberTargetG),
  );
  const [sodiumLimitInput, setSodiumLimitInput] = useState(
    String(DEFAULT_NUTRITION_QUALITY_GOALS.sodiumLimitMg),
  );
  const [qualityError, setQualityError] = useState<string | null>(null);
  const [savingQualityGoals, setSavingQualityGoals] = useState(false);

  const loadSavedMeals = useCallback(async () => {
    if (!user) return;
    const list = await savedMealService.listByUser(user.id);
    setSavedMeals(list);
  }, [user, savedMealService]);

  const loadDay = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [
        log,
        savedProfile,
        plan,
        templates,
        resolvedQualityGoals,
        habits,
        exercises,
        weightList,
        yesterdayMap,
      ] = await Promise.all([
        trackerService.getDailyLog(user.id, selectedDate),
        nutritionService.getProfile(user.id),
        nutritionService.getActivePlan(user.id),
        savedMealService.listByUser(user.id),
        qualityService.getGoals(user.id),
        habitService.getByDate(user.id, selectedDate),
        exerciseService.listByDate(user.id, selectedDate),
        repositories.weightEntries.listByUser(user.id),
        trackerService.getYesterdayEquivalents(user.id, selectedDate),
      ]);
      setDailyLog(log);
      setProfile(savedProfile);
      setActivePlan(plan);
      setSavedMeals(templates);
      setQualityGoals(resolvedQualityGoals);
      setDayHabits(habits);
      setDayExercises(exercises);
      setYesterdayEquivalents(yesterdayMap);
      const sortedWeights = [...weightList].sort((a, b) => b.date.localeCompare(a.date));
      setLatestWeightKg(sortedWeights[0]?.weightKg ?? savedProfile?.weightKg ?? null);
      setFiberTargetInput(String(resolvedQualityGoals.fiberTargetG));
      setSodiumLimitInput(String(resolvedQualityGoals.sodiumLimitMg));
    } finally {
      setLoading(false);
    }
  }, [
    user,
    selectedDate,
    trackerService,
    nutritionService,
    savedMealService,
    qualityService,
    habitService,
    exerciseService,
    repositories.weightEntries,
  ]);

  useEffect(() => {
    void loadDay();
  }, [loadDay]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    async function loadWeeklyNutritionInputs() {
      setWeeklyScoreLoading(true);
      try {
        const windowDates = buildWeeklyWindowDates(today);
        const [logs, habits, waterInfo, customFoodsList] = await Promise.all([
          Promise.all(windowDates.map((date) => trackerService.getDailyLog(user!.id, date))),
          habitService.listHistory(user!.id, 14).catch(() => []),
          habitService.getWaterSuggestion(user!.id).catch(() => ({ ml: 2000 })),
          trackerService.listUserCustomFoods(user!.id).catch(() => []),
        ]);

        const customById = new Map<string, CustomFood>(
          customFoodsList.map((food) => [food.id, food]),
        );

        const uniqueFoods = new Map<string, { foodId: string; foodSource?: FoodSource }>();
        for (const log of logs) {
          for (const meal of log.meals) {
            for (const item of meal.items) {
              const key = `${item.foodSource ?? 'taco'}:${item.foodId}`;
              if (!uniqueFoods.has(key)) {
                uniqueFoods.set(key, { foodId: item.foodId, foodSource: item.foodSource });
              }
            }
          }
        }

        const scoreEntries = await Promise.all(
          Array.from(uniqueFoods.entries()).map(async ([key, ref]) => {
            const resolved = await resolveCatalogFoodFromSources({
              userId: user!.id,
              foodId: ref.foodId,
              foodSource: ref.foodSource,
              foodCatalog: repositories.foodCatalog,
              tbcaCatalog: repositories.tbcaCatalog,
              aiCatalog: repositories.aiCatalog,
              tnibCatalog: repositories.tnibCatalog,
              customFoods: repositories.customFoods,
              customById,
            });
            const score = resolved ? calculateFoodHealthScore(resolved).score : null;
            return [key, score] as const;
          }),
        );

        if (!active) return;
        setWeeklyScoreLogs(logs);
        setWeeklyScoreHabits(habits);
        setWeeklyWaterGoalMl(waterInfo.ml);
        setWeeklyFoodScoresByKey(new Map(scoreEntries));
      } catch {
        // Falha silenciosa para nunca bloquear o diário alimentar
      } finally {
        if (active) setWeeklyScoreLoading(false);
      }
    }

    void loadWeeklyNutritionInputs();
    return () => {
      active = false;
    };
  }, [habitService, repositories, today, trackerService, user]);

  // Sincroniza alterações feitas na data selecionada (ex.: hoje) diretamente no cálculo semanal
  useEffect(() => {
    if (!user || !dailyLog) return;
    const windowDates = buildWeeklyWindowDates(today);
    if (!windowDates.includes(dailyLog.date)) return;

    setWeeklyScoreLogs((prev) => {
      const idx = prev.findIndex((entry) => entry.date === dailyLog.date);
      if (idx === -1) return [...prev, dailyLog];
      const next = [...prev];
      next[idx] = dailyLog;
      return next;
    });

    const missingFoods: Array<{ key: string; foodId: string; foodSource?: FoodSource }> = [];
    for (const meal of dailyLog.meals) {
      for (const item of meal.items) {
        const key = `${item.foodSource ?? 'taco'}:${item.foodId}`;
        if (!weeklyFoodScoresRef.current.has(key)) {
          missingFoods.push({ key, foodId: item.foodId, foodSource: item.foodSource });
        }
      }
    }
    if (missingFoods.length === 0) return;

    let active = true;
    void Promise.all(
      missingFoods.map(async (ref) => {
        const resolved = await resolveCatalogFoodFromSources({
          userId: user.id,
          foodId: ref.foodId,
          foodSource: ref.foodSource,
          foodCatalog: repositories.foodCatalog,
          tbcaCatalog: repositories.tbcaCatalog,
          aiCatalog: repositories.aiCatalog,
          tnibCatalog: repositories.tnibCatalog,
          customFoods: repositories.customFoods,
        });
        const score = resolved ? calculateFoodHealthScore(resolved).score : null;
        return [ref.key, score] as const;
      }),
    ).then((entries) => {
      if (!active) return;
      setWeeklyFoodScoresByKey((prev) => {
        const next = new Map(prev);
        for (const [key, score] of entries) {
          next.set(key, score);
        }
        return next;
      });
    });

    return () => {
      active = false;
    };
  }, [dailyLog, repositories, today, user]);

  useEffect(() => {
    if (dailyLog?.updatedAt) {
      notifyStreakRefresh();
    }
  }, [dailyLog?.updatedAt]);

  const dailyTotals = useMemo(
    () => (dailyLog ? calculateDailyTotals(dailyLog.meals) : { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 }),
    [dailyLog],
  );

  const dailyQuality = useMemo(
    () =>
      dailyLog
        ? calculateDailyQualityTotals(dailyLog.meals, qualityGoals.sodiumLimitMg)
        : {
            fiberG: 0,
            sodiumMg: 0,
            sugarG: 0,
            itemsWithFiber: 0,
            itemsWithSodium: 0,
            itemsWithSugar: 0,
            totalItems: 0,
            exceededSodiumLimit: false,
          },
    [dailyLog, qualityGoals.sodiumLimitMg],
  );

  async function handleSaveQualityGoals(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setQualityError(null);
    setSavingQualityGoals(true);
    try {
      const fiberVal =
        fiberTargetInput.trim() === '' ? null : Number(fiberTargetInput.replace(',', '.'));
      const sodiumVal =
        sodiumLimitInput.trim() === '' ? null : Number(sodiumLimitInput.replace(',', '.'));
      const saved = await qualityService.saveGoals(user.id, {
        fiberTargetG: fiberVal,
        sodiumLimitMg: sodiumVal,
      });
      setQualityGoals(saved);
      setFiberTargetInput(String(saved.fiberTargetG));
      setSodiumLimitInput(String(saved.sodiumLimitMg));
      setEditingQualityGoals(false);
      showToast({
        message: 'Referências informativas de fibras e sódio atualizadas.',
        tone: 'success',
      });
    } catch (err) {
      setQualityError(
        err instanceof NutritionQualityError
          ? err.message
          : 'Não foi possível salvar as referências.',
      );
    } finally {
      setSavingQualityGoals(false);
    }
  }

  async function handleResetQualityGoals() {
    if (!user) return;
    setQualityError(null);
    setSavingQualityGoals(true);
    try {
      const reset = await qualityService.resetGoals(user.id);
      setQualityGoals(reset);
      setFiberTargetInput(String(reset.fiberTargetG));
      setSodiumLimitInput(String(reset.sodiumLimitMg));
      setEditingQualityGoals(false);
      showToast({
        message: 'Referências restauradas para o padrão (25 g fibras · 2.000 mg sódio).',
        tone: 'info',
      });
    } finally {
      setSavingQualityGoals(false);
    }
  }

  const effectivePlan = useMemo(
    () =>
      resolveDailyNutritionPlan(
        activePlan,
        profile?.sex,
        selectedDate,
        weeklyFlexDays,
        weeklyFlexBonusKcal,
      ),
    [activePlan, profile?.sex, selectedDate, weeklyFlexDays, weeklyFlexBonusKcal],
  );

  const balance = useMemo(
    () =>
      calculateDailyBalance(
        dailyTotals,
        effectivePlan
          ? {
              targetCalories: effectivePlan.targetCalories,
              proteinG: effectivePlan.proteinG,
              carbsG: effectivePlan.carbsG,
              fatG: effectivePlan.fatG,
            }
          : null,
      ),
    [dailyTotals, effectivePlan],
  );

  const nutritionWeeklyScore = useMemo<NutritionWeeklyScore>(() => {
    const windowDates = buildWeeklyWindowDates(today);
    return buildNutritionWeeklyScore({
      windowDates,
      mealLogs: weeklyScoreLogs,
      activePlan,
      userSex: profile?.sex,
      dailyHabits: weeklyScoreHabits,
      waterGoalMl: weeklyWaterGoalMl,
      weeklyFlexDays,
      weeklyFlexBonusKcal,
      foodScoresByKey: weeklyFoodScoresByKey,
    });
  }, [
    activePlan,
    profile?.sex,
    today,
    weeklyFlexBonusKcal,
    weeklyFlexDays,
    weeklyFoodScoresByKey,
    weeklyScoreHabits,
    weeklyScoreLogs,
    weeklyWaterGoalMl,
  ]);

  async function handleOpenSuggestions() {
    if (!user) return;
    setSuggestionsOpen(true);
    setLoadingSuggestions(true);
    try {
      const [recent, favorites] = await Promise.all([
        trackerService.listRecentCatalogFoods(user.id, 35),
        favoriteService.listFavoriteCatalogFoods(user.id),
      ]);
      setSuggestionRecentFoods(recent);
      setSuggestionFavoriteFoods(favorites);
    } finally {
      setLoadingSuggestions(false);
    }
  }

  async function handleApplySuggestion(
    targetMealId: string,
    suggestion: RemainingMealSuggestion,
  ) {
    if (!user) return;
    let latestLog = dailyLog;
    for (const item of suggestion.items) {
      latestLog = await trackerService.addFoodToMeal(
        user.id,
        selectedDate,
        targetMealId,
        item.food.id,
        item.grams,
        item.food.source,
      );
    }
    if (latestLog) {
      setDailyLog(latestLog);
    }
    if (selectedDate === today) {
      notifyStreakRefresh();
    }
    showToast({
      message: `${suggestion.title} adicionado às refeições.`,
      tone: 'success',
    });
  }

  async function handleAddFood(
    foodId: string,
    grams: number,
    foodSource: FoodSource,
    _food?: unknown,
    targetMealId?: string,
  ) {
    if (!user) return;
    const mealId = targetMealId ?? addingToMeal?.id;
    if (!mealId) return;
    const updated = await trackerService.addFoodToMeal(
      user.id,
      selectedDate,
      mealId,
      foodId,
      grams,
      foodSource,
    );
    setDailyLog(updated);
    const targetMeal = updated.meals.find((m) => m.id === mealId);
    showToast({
      message: `Alimento adicionado em ${targetMeal?.name ?? 'sua refeição'}.`,
      tone: 'success',
    });
  }

  async function handleAddFoodBatch(items: AddFoodBatchItem[], targetMealId?: string) {
    if (!user || items.length === 0) return;
    const mealId = targetMealId ?? addingToMeal?.id;
    if (!mealId) return;
    let latestLog: DailyMealLog | null = null;
    for (const item of items) {
      latestLog = await trackerService.addFoodToMeal(
        user.id,
        selectedDate,
        mealId,
        item.foodId,
        item.grams,
        item.foodSource,
      );
    }
    if (latestLog) {
      setDailyLog(latestLog);
      const targetMeal = latestLog.meals.find((m) => m.id === mealId);
      const targetName = targetMeal?.name ?? 'sua refeição';
      showToast({
        message:
          items.length === 1
            ? `Alimento adicionado em ${targetName}.`
            : `${items.length} alimentos adicionados em ${targetName}.`,
        tone: 'success',
      });
    }
  }

  async function handleCreateMealFromModal(mealName: string): Promise<MealSection> {
    if (!user) {
      throw new CalorieTrackerError('Sessão inválida.');
    }
    const updated = await trackerService.addCustomMeal(user.id, selectedDate, mealName);
    setDailyLog(updated);
    const created = updated.meals[updated.meals.length - 1];
    setAddingToMeal(created);
    return created;
  }

  async function handleEditItemGramsDirect(mealId: string, itemId: string, grams: number) {
    if (!user) return;
    setError(null);
    try {
      const currentItem = dailyLog?.meals
        .find((m) => m.id === mealId)
        ?.items.find((entry) => entry.id === itemId);
      const itemUnit = currentItem
        ? resolveFoodUnit({
            name: currentItem.foodName,
            source: currentItem.foodSource,
            unit: currentItem.unit,
          })
        : 'g';
      const updated = await trackerService.updateFoodItemGrams(
        user.id,
        selectedDate,
        mealId,
        itemId,
        grams,
      );
      setDailyLog(updated);
      showToast({
        message: `Quantidade atualizada para ${grams} ${itemUnit}.`,
        tone: 'success',
      });
    } catch (err) {
      setError(err instanceof CalorieTrackerError ? err.message : 'Erro ao atualizar quantidade.');
    }
  }

  async function handleSaveEditedGrams(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !editingItem) return;
    setError(null);

    try {
      const parsed = Number(editingItem.grams.replace(',', '.'));
      const currentItem = dailyLog?.meals
        .find((m) => m.id === editingItem.mealId)
        ?.items.find((entry) => entry.id === editingItem.itemId);
      const itemUnit = currentItem
        ? resolveFoodUnit({
            name: currentItem.foodName,
            source: currentItem.foodSource,
            unit: currentItem.unit,
          })
        : 'g';
      const updated = await trackerService.updateFoodItemGrams(
        user.id,
        selectedDate,
        editingItem.mealId,
        editingItem.itemId,
        parsed,
      );
      setDailyLog(updated);
      setEditingItem(null);
      showToast({
        message: `Quantidade atualizada para ${parsed} ${itemUnit}.`,
        tone: 'success',
      });
    } catch (err) {
      setError(err instanceof CalorieTrackerError ? err.message : 'Erro ao atualizar quantidade.');
    }
  }

  async function handleRemoveItem(mealId: string, itemId: string) {
    if (!user) return;
    setError(null);
    const targetDate = selectedDate;
    const removedItem = dailyLog?.meals
      .find((m) => m.id === mealId)
      ?.items.find((i) => i.id === itemId);

    const updated = await trackerService.removeFoodItem(user.id, targetDate, mealId, itemId);
    setDailyLog(updated);

    if (removedItem) {
      showToast({
        message: `${removedItem.foodName} removido.`,
        tone: 'warning',
        action: {
          label: 'Desfazer',
          onClick: async () => {
            const restored = await trackerService.addFoodToMeal(
              user.id,
              targetDate,
              mealId,
              removedItem.foodId,
              removedItem.grams,
              removedItem.foodSource,
            );
            setDailyLog(restored);
            showToast({
              message: `${removedItem.foodName} restaurado.`,
              tone: 'info',
            });
          },
        },
      });
    }
  }

  async function handleAddCustomMeal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setError(null);

    try {
      const updated = await trackerService.addCustomMeal(user.id, selectedDate, customMealName);
      setDailyLog(updated);
      const created = updated.meals[updated.meals.length - 1];
      setCustomMealName('');
      showToast({
        message: `Refeição "${created?.name ?? customMealName}" criada.`,
        tone: 'success',
      });
    } catch (err) {
      setError(err instanceof CalorieTrackerError ? err.message : 'Erro ao criar refeição.');
    }
  }

  async function handleRemoveCustomMeal(mealId: string) {
    if (!user) return;
    setError(null);
    setNotice(null);
    const mealName = dailyLog?.meals.find((m) => m.id === mealId)?.name ?? 'Refeição';
    try {
      const updated = await trackerService.removeCustomMeal(user.id, selectedDate, mealId);
      setDailyLog(updated);
      showToast({
        message: `Refeição "${mealName}" removida.`,
        tone: 'info',
      });
    } catch (err) {
      setError(err instanceof CalorieTrackerError ? err.message : 'Erro ao remover refeição.');
    }
  }

  async function handleCopyMealFromDate(sourceDate: ISODateString, sourceMealId: string) {
    if (!user || !copyingToMeal) return;
    setError(null);
    const result = await trackerService.copyMealFromDate(user.id, {
      sourceDate,
      sourceMealId,
      targetDate: selectedDate,
      targetMealId: copyingToMeal.id,
    });
    setDailyLog(result.updatedLog);
    const [, month, day] = sourceDate.split('-');
    const shortDate = day && month ? `${day}/${month}` : sourceDate;
    showToast({
      message: `${result.copiedCount} ${
        result.copiedCount === 1 ? 'alimento copiado' : 'alimentos copiados'
      } de ${shortDate} para ${result.targetMealName}.`,
      tone: 'success',
    });
  }

  async function handleRepeatYesterdayMeal(meal: MealSection) {
    if (!user) return;
    setError(null);
    const targetDate = selectedDate;
    try {
      const result = await trackerService.repeatMealFromYesterday(user.id, targetDate, meal.id);
      setDailyLog(result.updatedLog);
      showToast({
        message: `${result.copiedCount} ${
          result.copiedCount === 1 ? 'alimento repetido' : 'alimentos repetidos'
        } de ontem para ${result.targetMealName}.`,
        tone: 'success',
        action: {
          label: 'Desfazer',
          onClick: async () => {
            const reverted = await trackerService.removeFoodItems(
              user.id,
              targetDate,
              meal.id,
              result.copiedItemIds,
            );
            setDailyLog(reverted);
            showToast({
              message: `Itens repetidos removidos de ${result.targetMealName}.`,
              tone: 'info',
            });
          },
        },
      });
    } catch (err) {
      setError(
        err instanceof CalorieTrackerError
          ? err.message
          : 'Não foi possível repetir a refeição de ontem.',
      );
    }
  }

  async function handleSaveMealAsTemplate(templateName: string, templateNotes: string | null) {
    if (!user || !savingTemplateFromMeal) return;
    setError(null);
    const created = await savedMealService.createFromMealSection(
      user.id,
      savingTemplateFromMeal,
      templateName,
      templateNotes,
    );
    await loadSavedMeals();
    setNotice(`Modelo "${created.name}" salvo com sucesso.`);
  }

  async function handleApplyTemplateToMeal(
    savedMealId: string,
    targetMealId: string,
    scaleFactor: number = 1,
  ) {
    if (!user) return;
    setError(null);
    try {
      const updated = await savedMealService.applyToDailyMeal(
        user.id,
        selectedDate,
        targetMealId,
        savedMealId,
        scaleFactor,
      );
      setDailyLog(updated);
      const template = savedMeals.find((m) => m.id === savedMealId);
      const targetMeal = updated.meals.find((m) => m.id === targetMealId);
      setNotice(
        `Modelo "${template?.name ?? 'Refeição salva'}" adicionado em ${targetMeal?.name ?? 'refeição'}.`,
      );
      setActiveTab('day');
    } catch (err) {
      setError(err instanceof SavedMealError ? err.message : 'Erro ao aplicar refeição salva.');
      throw err;
    }
  }

  const isToday = selectedDate === today;
  const dayHeadingLabel = formatDayHeading(selectedDate, today);
  const fullDateLabel = formatPtBrDisplayDate(selectedDate);
  const targetsByMealId = useMemo(
    () => estimateMealCalorieTargets(effectivePlan?.targetCalories ?? null, dailyLog?.meals ?? []),
    [effectivePlan?.targetCalories, dailyLog?.meals],
  );
  const stepsEstimate = useMemo(
    () => estimateStepsCalories(dayHabits?.steps ?? 0, latestWeightKg),
    [dayHabits?.steps, latestWeightKg],
  );
  const exerciseBurnedKcal = dayExercises?.totalEstimatedKcal ?? 0;
  const stepsBurnedKcal = includeStepsInSummary ? stepsEstimate.kcal : 0;
  const totalBurnedKcal = exerciseBurnedKcal + stepsBurnedKcal;

  return (
    <>
      {isSimplifiedActive ? (
        <SimplifiedTrackerView
          selectedDate={selectedDate}
          today={today}
          onSelectDate={setSelectedDate}
          dailyLog={dailyLog}
          loading={loading}
          profile={profile}
          hasActivePlan={effectivePlan !== null}
          balance={balance}
          focusMacro={simplifiedFocusMacro}
          onChangeFocusMacro={(macro) => updateUiPreferences({ simplifiedFocusMacro: macro })}
          onAddFoodToMeal={(meal) => setAddingToMeal(meal)}
          onEditItemGrams={handleEditItemGramsDirect}
          onRemoveItem={handleRemoveItem}
          yesterdayEquivalents={yesterdayEquivalents}
          onRepeatYesterday={handleRepeatYesterdayMeal}
          onOpenSuggestions={() => void handleOpenSuggestions()}
          nutritionScore={nutritionWeeklyScore}
          nutritionScoreLoading={weeklyScoreLoading}
          error={error}
          notice={notice}
        />
      ) : (
    <div className="container">
      <div className={styles.wrapper}>
        <header className={styles.compactHeader}>
          <div className={styles.compactHeaderLeft}>
            <h1 className={styles.pageTitle}>Refeições</h1>

            <nav className={styles.inlineDateNav} aria-label="Selecionar data das refeições">
              <button
                type="button"
                className={styles.dateNavBtn}
                aria-label="Dia anterior"
                onClick={() => setSelectedDate((prev) => shiftISODate(prev, -1))}
              >
                <ChevronLeft size={20} aria-hidden="true" />
              </button>

              <div className={styles.dateTriggerWrap}>
                <span className={styles.dayHeading} title={fullDateLabel}>
                  {dayHeadingLabel}
                </span>
                <button
                  type="button"
                  className={styles.calendarTrigger}
                  aria-label={`Selecionar data (${fullDateLabel})`}
                  title={fullDateLabel}
                  onClick={() => {
                    const input = dateInputRef.current;
                    if (!input) return;
                    if (typeof input.showPicker === 'function') {
                      input.showPicker();
                    } else {
                      input.focus();
                      input.click();
                    }
                  }}
                >
                  <Calendar size={16} aria-hidden="true" />
                </button>
                <input
                  ref={dateInputRef}
                  type="date"
                  className={styles.hiddenDateInput}
                  aria-label="Data selecionada"
                  max={today}
                  value={selectedDate}
                  onChange={(e) => {
                    if (isValidISODate(e.target.value) && e.target.value <= today) {
                      setSelectedDate(e.target.value);
                    }
                  }}
                />
              </div>

              <button
                type="button"
                className={styles.dateNavBtn}
                aria-label="Próximo dia"
                disabled={isToday}
                onClick={() =>
                  setSelectedDate((prev) => {
                    const next = shiftISODate(prev, 1);
                    return next > today ? today : next;
                  })
                }
              >
                <ChevronRight size={20} aria-hidden="true" />
              </button>
            </nav>
          </div>

          {isMobile && user && (
            <UnifiedStatusPill
              user={user}
              streakRefreshKey={dailyLog?.updatedAt}
              compact
            />
          )}
        </header>

        {error && (
          <div className={styles.alertError} role="alert">
            {error}
          </div>
        )}

        {notice && (
          <div className={styles.alertSuccess} role="status">
            {notice}
          </div>
        )}

        <div className={styles.tabBar} role="tablist" aria-label="Visualização do rastreador">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'day'}
            className={`${styles.tabButton} ${activeTab === 'day' ? styles.tabButtonActive : ''}`}
            onClick={() => handleSelectTab('day')}
          >
            Registro do dia
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'templates'}
            className={`${styles.tabButton} ${
              activeTab === 'templates' ? styles.tabButtonActive : ''
            }`}
            onClick={() => handleSelectTab('templates')}
          >
            Refeições salvas ({savedMeals.length})
          </button>
        </div>

        {activeTab === 'templates' && user && dailyLog ? (
          <SavedMealsSection
            userId={user.id}
            savedMeals={savedMeals}
            dayMeals={dailyLog.meals}
            selectedDateLabel={formatPtBrDisplayDate(selectedDate)}
            trackerService={trackerService}
            savedMealService={savedMealService}
            favoriteService={favoriteService}
            onSavedMealsChanged={loadSavedMeals}
            onApplyToDay={(savedMealId, targetMealId, scaleFactor = 1) =>
              handleApplyTemplateToMeal(savedMealId, targetMealId, scaleFactor)
            }
          />
        ) : (
          <>
        <CompactWeeklyScoreCard
          variant="nutrition"
          score={nutritionWeeklyScore.score}
          tier={nutritionWeeklyScore.tier}
          tierLabel={nutritionWeeklyScore.tierLabel}
          loading={weeklyScoreLoading}
          subtitle={
            nutritionWeeklyScore.loggedDaysCount > 0
              ? `${nutritionWeeklyScore.loggedDaysCount}/${nutritionWeeklyScore.windowDays} dias · ${
                  nutritionWeeklyScore.meanCalories !== null
                    ? `~${formatTargetNumber(nutritionWeeklyScore.meanCalories)} kcal/dia`
                    : 'ver detalhes'
                }`
              : 'Registre suas refeições para calcular seu score'
          }
        />

        <Card className={styles.summaryCard}>
          {!loading && !effectivePlan && (
            <div className={styles.noPlanBanner}>
              <span>
                {profile
                  ? 'Seu perfil já está salvo, mas você ainda não ativou um plano nutricional.'
                  : 'Ative uma meta nutricional em Perfil e Metas para acompanhar seu saldo diário.'}
              </span>
              <Link
                to={profile ? '/calculadora#recomendacoes' : '/calculadora'}
                className={buttonClassName({ size: 'sm', variant: 'secondary' })}
              >
                {profile ? 'Ativar plano' : 'Configurar meta'}
              </Link>
            </div>
          )}

          <div className={styles.compactSummaryTop}>
            <div className={styles.compactStat}>
              <strong className={styles.compactStatValue}>
                {formatNutrientValue(balance.consumed.kcal, '')}
              </strong>
              <span className={styles.compactStatLabel}>Consumidas</span>
            </div>

            <div className={`${styles.compactStat} ${styles.compactStatCenter}`}>
              <strong
                className={`${styles.compactStatValue} ${
                  balance.remaining
                    ? balance.exceededCalories
                      ? styles.statExceeded
                      : styles.statRemaining
                    : ''
                }`}
              >
                {balance.remaining
                  ? formatNutrientValue(Math.abs(balance.remaining.kcal), '')
                  : '—'}
              </strong>
              <span className={styles.compactStatLabel}>
                {balance.exceededCalories ? 'Excedentes' : 'Restantes'}
              </span>
            </div>

            <div className={`${styles.compactStat} ${styles.compactStatRight}`}>
              <strong className={styles.compactStatValue}>
                {balance.target ? formatTargetNumber(balance.target.targetCalories) : '—'}
              </strong>
              <span className={styles.compactStatLabel}>Meta</span>
            </div>
          </div>

          <div className={styles.overallCalorieBar}>
            <ProgressBar
              value={balance.consumed.kcal}
              max={balance.target?.targetCalories ?? 100}
              inactive={!balance.target}
              tone={balance.exceededCalories ? 'danger' : 'brand'}
              label="Progresso de calorias do dia"
            />
          </div>

          <div className={styles.macroBarsThreeCol}>
            <div className={styles.macroBarItem}>
              <span className={styles.macroBarName}>Proteínas</span>
              <span className={styles.macroBarValue}>
                <strong>{formatNutrientValue(balance.consumed.proteinG, '')}</strong>
                {balance.target ? ` / ${formatTargetNumber(balance.target.proteinG)} g` : ' g'}
              </span>
              <ProgressBar
                value={balance.consumed.proteinG}
                max={balance.target?.proteinG ?? 100}
                inactive={!balance.target}
                tone="protein"
                label="Progresso de proteínas do dia"
              />
            </div>

            <div className={styles.macroBarItem}>
              <span className={styles.macroBarName}>Carboidratos</span>
              <span className={styles.macroBarValue}>
                <strong>{formatNutrientValue(balance.consumed.carbsG, '')}</strong>
                {balance.target ? ` / ${formatTargetNumber(balance.target.carbsG)} g` : ' g'}
              </span>
              <ProgressBar
                value={balance.consumed.carbsG}
                max={balance.target?.carbsG ?? 100}
                inactive={!balance.target}
                tone="carbs"
                label="Progresso de carboidratos do dia"
              />
            </div>

            <div className={styles.macroBarItem}>
              <span className={styles.macroBarName}>Gorduras</span>
              <span className={styles.macroBarValue}>
                <strong>{formatNutrientValue(balance.consumed.fatG, '')}</strong>
                {balance.target ? ` / ${formatTargetNumber(balance.target.fatG)} g` : ' g'}
              </span>
              <ProgressBar
                value={balance.consumed.fatG}
                max={balance.target?.fatG ?? 100}
                inactive={!balance.target}
                tone="fat"
                label="Progresso de gorduras do dia"
              />
            </div>
          </div>

          {totalBurnedKcal > 0 && (
            <div className={styles.burnedInfoRow} aria-label="Gasto calórico estimado informativo">
              <span className={styles.burnedInfoLabel}>Gasto estimado</span>
              <span className={styles.burnedInfoValue}>
                ~{formatTargetNumber(Math.round(totalBurnedKcal))} kcal
              </span>
            </div>
          )}

          {effectivePlan && (
            <div className={styles.suggestionsBar}>
              <button
                type="button"
                className={styles.suggestionsTriggerBtn}
                onClick={() => void handleOpenSuggestions()}
              >
                <Sparkles size={15} aria-hidden="true" />
                <span>O que posso comer agora?</span>
              </button>
            </div>
          )}

          <div className={styles.qualityAccordion}>
            <button
              type="button"
              className={styles.qualityToggle}
              aria-expanded={showQualityDetails}
              aria-controls="daily-quality-details"
              onClick={() => setShowQualityDetails((open) => !open)}
            >
              <span className={styles.qualityToggleLabel}>
                <span>Exibir mais detalhes</span>
                {dailyQuality.exceededSodiumLimit && (
                  <Badge variant="warning">Sódio acima da ref.</Badge>
                )}
              </span>
              <ChevronDown
                size={16}
                aria-hidden="true"
                className={`${styles.qualityChevron} ${
                  showQualityDetails ? styles.qualityChevronOpen : ''
                }`}
              />
            </button>

            {showQualityDetails && (
              <div id="daily-quality-details" className={styles.qualityPanel}>
                <div className={styles.qualityGrid}>
                  <div className={styles.qualityItem}>
                    <div className={styles.macroBarHeader}>
                      <span className={styles.macroBarName}>Fibras</span>
                      <span className={styles.macroBarValue}>
                        {dailyQuality.itemsWithFiber > 0
                          ? formatNutrientValue(dailyQuality.fiberG, 'g')
                          : '—'}{' '}
                        / {formatTargetNumber(qualityGoals.fiberTargetG)} g
                      </span>
                    </div>
                    <ProgressBar
                      value={dailyQuality.fiberG}
                      max={qualityGoals.fiberTargetG}
                      inactive={dailyQuality.itemsWithFiber === 0}
                      tone="brand"
                      label="Fibras do dia frente à referência informativa"
                    />
                    <span className={styles.qualityHint}>
                      Referência informativa ({formatTargetNumber(qualityGoals.fiberTargetG)} g/dia)
                    </span>
                  </div>

                  <div className={styles.qualityItem}>
                    <div className={styles.macroBarHeader}>
                      <span className={styles.macroBarName}>Sódio</span>
                      <span
                        className={`${styles.macroBarValue} ${
                          dailyQuality.exceededSodiumLimit ? styles.statExceeded : ''
                        }`}
                      >
                        {dailyQuality.itemsWithSodium > 0
                          ? formatNutrientValue(dailyQuality.sodiumMg, 'mg')
                          : '—'}{' '}
                        / {formatTargetNumber(qualityGoals.sodiumLimitMg)} mg
                      </span>
                    </div>
                    <ProgressBar
                      value={dailyQuality.sodiumMg}
                      max={qualityGoals.sodiumLimitMg}
                      inactive={dailyQuality.itemsWithSodium === 0}
                      tone={dailyQuality.exceededSodiumLimit ? 'danger' : 'carbs'}
                      label="Sódio do dia frente ao limite referencial"
                    />
                    <span
                      className={`${styles.qualityHint} ${
                        dailyQuality.exceededSodiumLimit ? styles.qualityWarningText : ''
                      }`}
                    >
                      {dailyQuality.exceededSodiumLimit
                        ? `Acima do limite referencial de ${formatTargetNumber(qualityGoals.sodiumLimitMg)} mg/dia`
                        : `Limite referencial informativo (${formatTargetNumber(qualityGoals.sodiumLimitMg)} mg/dia)`}
                    </span>
                  </div>

                  {dailyQuality.itemsWithSugar > 0 && (
                    <div className={styles.qualityItem}>
                      <div className={styles.macroBarHeader}>
                        <span className={styles.macroBarName}>Açúcares totais</span>
                        <span className={styles.macroBarValue}>
                          {formatNutrientValue(dailyQuality.sugarG, 'g')}
                        </span>
                      </div>
                      <span className={styles.qualityHint}>
                        Soma dos {dailyQuality.itemsWithSugar}{' '}
                        {dailyQuality.itemsWithSugar === 1
                          ? 'alimento com açúcares informados no rótulo'
                          : 'alimentos com açúcares informados no rótulo'}
                      </span>
                    </div>
                  )}

                  {totalBurnedKcal > 0 && (
                    <div className={styles.qualityItem}>
                      <div className={styles.macroBarHeader}>
                        <span className={styles.macroBarName}>Gasto estimado (informativo)</span>
                        <span className={styles.macroBarValue}>
                          ~{formatTargetNumber(Math.round(totalBurnedKcal))} kcal
                        </span>
                      </div>
                      <span className={styles.qualityHint}>
                        {exerciseBurnedKcal > 0 && stepsBurnedKcal > 0
                          ? `Exercícios (~${formatTargetNumber(Math.round(exerciseBurnedKcal))} kcal) + Passos (~${formatTargetNumber(Math.round(stepsBurnedKcal))} kcal) · não altera sua meta alimentar.`
                          : stepsBurnedKcal > 0
                            ? `Passos do dia (~${formatTargetNumber(Math.round(stepsBurnedKcal))} kcal) · não altera sua meta alimentar.`
                            : `Exercícios do dia (~${formatTargetNumber(Math.round(exerciseBurnedKcal))} kcal) · não altera sua meta alimentar.`}
                      </span>
                    </div>
                  )}
                </div>

                <div className={styles.qualityFooter}>
                  <span className={styles.qualityCoverage}>
                    {dailyQuality.totalItems === 0
                      ? 'Registre alimentos nas refeições para acompanhar fibras e sódio do dia.'
                      : dailyQuality.itemsWithFiber < dailyQuality.totalItems ||
                          dailyQuality.itemsWithSodium < dailyQuality.totalItems
                        ? `Cobertura dos dados: fibras em ${dailyQuality.itemsWithFiber}/${dailyQuality.totalItems} e sódio em ${dailyQuality.itemsWithSodium}/${dailyQuality.totalItems} alimentos com dado disponível.`
                        : `Baseado em todos os ${dailyQuality.totalItems} ${
                            dailyQuality.totalItems === 1 ? 'alimento' : 'alimentos'
                          } do dia.`}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setEditingQualityGoals((open) => !open);
                      setQualityError(null);
                    }}
                  >
                    <SlidersHorizontal size={14} aria-hidden="true" />
                    Ajustar referências
                  </Button>
                </div>

                {editingQualityGoals && (
                  <form
                    className={styles.qualityGoalsForm}
                    onSubmit={handleSaveQualityGoals}
                    noValidate
                  >
                    {qualityError && (
                      <div className={styles.alertError} role="alert">
                        {qualityError}
                      </div>
                    )}
                    <div className={styles.qualityGoalsInputs}>
                      <Input
                        label="Referência de fibras"
                        type="number"
                        min={5}
                        max={100}
                        step="1"
                        unit="g/dia"
                        value={fiberTargetInput}
                        onChange={(e) => setFiberTargetInput(e.target.value)}
                      />
                      <Input
                        label="Limite referencial de sódio"
                        type="number"
                        min={500}
                        max={6000}
                        step="50"
                        unit="mg/dia"
                        value={sodiumLimitInput}
                        onChange={(e) => setSodiumLimitInput(e.target.value)}
                      />
                    </div>
                    <p className={styles.qualityHint}>
                      Referências estritamente informativas — não alteram suas metas calóricas ou
                      de macronutrientes.
                    </p>
                    <div className={styles.qualityGoalsActions}>
                      <Button type="submit" size="sm" disabled={savingQualityGoals}>
                        {savingQualityGoals ? 'Salvando...' : 'Salvar referências'}
                      </Button>
                      {(qualityGoals.isFiberCustom || qualityGoals.isSodiumCustom) && (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          disabled={savingQualityGoals}
                          onClick={() => void handleResetQualityGoals()}
                        >
                          Restaurar padrão
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setEditingQualityGoals(false);
                          setQualityError(null);
                        }}
                      >
                        Cancelar
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        </Card>

        {loading || !dailyLog ? (
          <Card className={styles.customMealCard}>
            <p className={styles.emptyMeal}>Carregando refeições do dia...</p>
          </Card>
        ) : (
          <div className={styles.mealsStack}>
            {orderMealsForDashboard(dailyLog.meals).map((meal) => {
              const totals = calculateMealTotals(meal);
              const suggestedTarget = targetsByMealId.get(meal.id) ?? null;
              const hasItems = meal.items.length > 0;
              const yesterdayEq = yesterdayEquivalents[meal.id];
              return (
                <Card key={meal.id} className={styles.mealCard}>
                  <div className={styles.mealHeader}>
                    <div className={styles.mealHeaderLeft}>
                      <span className={`${styles.mealIcon} ${getMealIconClass(meal.slot)}`}>
                        {renderMealIcon(meal.slot)}
                      </span>
                      <div className={styles.mealTitleGroup}>
                        <h2 className={styles.mealTitle}>{meal.name}</h2>
                        {hasItems && (
                          <span className={styles.mealMacrosLine}>
                            <span className={styles.dotProtein} aria-hidden="true" /> P:{' '}
                            {formatNutrientValue(totals.proteinG, 'g')} ·{' '}
                            <span className={styles.dotCarbs} aria-hidden="true" /> C:{' '}
                            {formatNutrientValue(totals.carbsG, 'g')} ·{' '}
                            <span className={styles.dotFat} aria-hidden="true" /> G:{' '}
                            {formatNutrientValue(totals.fatG, 'g')}
                          </span>
                        )}
                      </div>
                    </div>

                    <strong className={styles.mealKcalTotal}>
                      {!hasItems && suggestedTarget !== null
                        ? `0 / ${formatTargetNumber(suggestedTarget)} kcal`
                        : formatNutrientValue(totals.kcal, 'kcal')}
                    </strong>
                  </div>

                  {!hasItems ? (
                    <div className={styles.emptyMealRow}>
                      <p className={styles.emptyMeal}>Nenhum item adicionado</p>
                      {yesterdayEq && (
                        <button
                          type="button"
                          className={styles.repeatYesterdayBtn}
                          aria-label={`Repetir ontem em ${meal.name}`}
                          onClick={() => void handleRepeatYesterdayMeal(meal)}
                        >
                          <RotateCcw size={13} aria-hidden="true" />
                          <span>
                            Repetir ontem ({yesterdayEq.itemCount}{' '}
                            {yesterdayEq.itemCount === 1 ? 'item' : 'itens'} ·{' '}
                            {Math.round(yesterdayEq.kcal)} kcal)
                          </span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <ul className={styles.itemList}>
                      {meal.items.map((item) => {
                        const isEditing =
                          editingItem?.mealId === meal.id && editingItem?.itemId === item.id;
                        const display = formatFoodDisplay({
                          name: item.foodName,
                          source: item.foodSource ?? 'taco',
                        });
                        const itemUnit = resolveFoodUnit({
                          name: item.foodName,
                          source: item.foodSource,
                          unit: item.unit,
                        });
                        const inlineMeasures = isEditing
                          ? suggestHouseholdMeasures({
                              name: item.foodName,
                              source: item.foodSource ?? 'taco',
                              unit: itemUnit,
                            })
                          : [];
                        const activeInlineMeasure = isEditing
                          ? (inlineMeasures.find((m) => m.id === editingItem.measureId) ?? null)
                          : null;

                        return (
                          <li key={item.id} className={styles.itemRow}>
                            <div className={styles.itemMainRow}>
                              <div className={styles.itemInfo}>
                                <span className={styles.itemBullet} aria-hidden="true">
                                  •
                                </span>
                                <span
                                  className={styles.itemName}
                                  title={
                                    display.originalName !== display.primaryName
                                      ? display.originalName
                                      : undefined
                                  }
                                >
                                  {display.primaryName} ({item.grams} {itemUnit})
                                </span>
                              </div>

                              <div className={styles.itemRight}>
                                <span className={styles.itemKcal}>
                                  {formatNutrientValue(item.kcal, 'kcal')}
                                </span>
                                {!isEditing && (
                                  <div className={styles.itemControls}>
                                    <button
                                      type="button"
                                      className={styles.itemIconBtn}
                                      aria-label={`Editar gramas de ${display.primaryName}`}
                                      title="Editar porção"
                                      onClick={() =>
                                        setEditingItem({
                                          mealId: meal.id,
                                          itemId: item.id,
                                          grams: String(item.grams),
                                        })
                                      }
                                    >
                                      <Pencil size={13} aria-hidden="true" />
                                    </button>
                                    <button
                                      type="button"
                                      className={styles.itemIconBtnDanger}
                                      aria-label={`Remover ${display.primaryName}`}
                                      title="Remover alimento"
                                      onClick={() => handleRemoveItem(meal.id, item.id)}
                                    >
                                      <Trash2 size={13} aria-hidden="true" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>

                            {isEditing && (
                              <div className={styles.inlineEditWrap}>
                                {inlineMeasures.length > 0 && (
                                  <div
                                    className={styles.inlineMeasuresRow}
                                    role="group"
                                    aria-label="Medidas caseiras rápidas"
                                  >
                                    {inlineMeasures.map((measure) => {
                                      const isActive = editingItem.measureId === measure.id;
                                      return (
                                        <button
                                          key={measure.id}
                                          type="button"
                                          className={`${styles.inlineMeasureChip} ${
                                            isActive ? styles.inlineMeasureChipActive : ''
                                          }`}
                                          onClick={() =>
                                            setEditingItem({
                                              ...editingItem,
                                              grams: String(measure.amount),
                                              measureId: measure.id,
                                              multiplier: 1,
                                            })
                                          }
                                        >
                                          <span className={styles.inlineMeasureLabel}>
                                            {measure.label}
                                          </span>
                                          <span className={styles.inlineMeasureAmt}>
                                            {measure.amount} {measure.unit}
                                          </span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}

                                {activeInlineMeasure && (
                                  <div className={styles.inlineStepperRow}>
                                    <span className={styles.inlineStepperLabel}>Quantidade</span>
                                    <div className={styles.inlineMultipliers}>
                                      <button
                                        type="button"
                                        className={styles.inlineMultBtn}
                                        aria-label="Diminuir porções"
                                        disabled={(editingItem.multiplier ?? 1) <= 0.5}
                                        onClick={() => {
                                          const current = editingItem.multiplier ?? 1;
                                          const next = Math.max(
                                            0.5,
                                            Math.round(
                                              (current <= 1 ? current - 0.5 : current - 1) * 10,
                                            ) / 10,
                                          );
                                          setEditingItem({
                                            ...editingItem,
                                            grams: String(
                                              Math.max(
                                                1,
                                                Math.round(activeInlineMeasure.amount * next),
                                              ),
                                            ),
                                            multiplier: next,
                                          });
                                        }}
                                      >
                                        −
                                      </button>
                                      <span className={styles.inlineMultBtnActive}>
                                        {editingItem.multiplier ?? 1}×
                                      </span>
                                      <button
                                        type="button"
                                        className={styles.inlineMultBtn}
                                        aria-label="Aumentar porções"
                                        disabled={(editingItem.multiplier ?? 1) >= 20}
                                        onClick={() => {
                                          const current = editingItem.multiplier ?? 1;
                                          const next = Math.min(
                                            20,
                                            Math.round(
                                              (current < 1 ? current + 0.5 : current + 1) * 10,
                                            ) / 10,
                                          );
                                          setEditingItem({
                                            ...editingItem,
                                            grams: String(
                                              Math.max(
                                                1,
                                                Math.round(activeInlineMeasure.amount * next),
                                              ),
                                            ),
                                            multiplier: next,
                                          });
                                        }}
                                      >
                                        +
                                      </button>
                                    </div>
                                  </div>
                                )}

                                <form
                                  className={styles.inlineEditForm}
                                  onSubmit={handleSaveEditedGrams}
                                >
                                  <div className={styles.inlineInputBox}>
                                    <input
                                      type="number"
                                      min={1}
                                      max={5000}
                                      step="1"
                                      aria-label={`Nova gramagem para ${display.primaryName}`}
                                      className={styles.inlineGramsInput}
                                      value={editingItem.grams}
                                      onChange={(e) =>
                                        setEditingItem({
                                          ...editingItem,
                                          grams: e.target.value,
                                          measureId: null,
                                          multiplier: 1,
                                        })
                                      }
                                    />
                                    <span className={styles.inlineInputUnit}>{itemUnit}</span>
                                  </div>
                                  <div className={styles.inlineEditActions}>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => setEditingItem(null)}
                                    >
                                      Cancelar
                                    </Button>
                                    <Button type="submit" size="sm">
                                      Salvar
                                    </Button>
                                  </div>
                                </form>
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  <div className={styles.mealFooterBar}>
                    <div className={styles.mealFooterSecondary}>
                      {hasItems && yesterdayEq && (
                        <button
                          type="button"
                          className={styles.mealPillAction}
                          aria-label={`Repetir ontem em ${meal.name}`}
                          onClick={() => void handleRepeatYesterdayMeal(meal)}
                        >
                          <RotateCcw size={12} aria-hidden="true" />
                          Ontem
                        </button>
                      )}
                      <button
                        type="button"
                        className={styles.mealPillAction}
                        aria-label={`Copiar anterior para ${meal.name}`}
                        onClick={() => setCopyingToMeal(meal)}
                      >
                        Copiar anterior
                      </button>
                      {savedMeals.length > 0 && (
                        <button
                          type="button"
                          className={styles.mealPillActionOutline}
                          aria-label={`Usar modelo em ${meal.name}`}
                          onClick={() => setApplyingTemplateToMeal(meal)}
                        >
                          Usar modelo
                        </button>
                      )}
                      {hasItems && (
                        <button
                          type="button"
                          className={styles.mealPillActionOutline}
                          aria-label={`Salvar ${meal.name} como modelo`}
                          onClick={() => setSavingTemplateFromMeal(meal)}
                        >
                          Salvar modelo
                        </button>
                      )}
                      {meal.slot === 'custom' && (
                        <ConfirmInline
                          triggerLabel={`Remover refeição ${meal.name}`}
                          triggerContent={<Trash2 size={14} aria-hidden="true" />}
                          triggerVariant="danger"
                          promptText="Remover refeição?"
                          onConfirm={() => handleRemoveCustomMeal(meal.id)}
                        />
                      )}
                    </div>

                    <button
                      type="button"
                      className={styles.mealAddCircleBtn}
                      aria-label={`Adicionar alimento em ${meal.name}`}
                      title={`Adicionar alimento em ${meal.name}`}
                      onClick={() => setAddingToMeal(meal)}
                    >
                      <Plus size={18} aria-hidden="true" />
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        <Card className={styles.customMealCard}>
          <form className={styles.customMealForm} onSubmit={handleAddCustomMeal} noValidate>
            <div className={styles.customMealInputWrap}>
              <Input
                label="Adicionar refeição personalizada"
                placeholder="Ex.: Pré-treino, Pós-treino, Ceia..."
                value={customMealName}
                onChange={(e) => setCustomMealName(e.target.value)}
              />
            </div>
            <Button type="submit" variant="secondary">
              <Plus size={15} aria-hidden="true" />
              Nova refeição
            </Button>
          </form>
        </Card>
          </>
        )}
      </div>
    </div>
      )}

      {addingToMeal && user && dailyLog && (
        <AddFoodModal
          userId={user.id}
          mealName={addingToMeal.name}
          meals={dailyLog.meals}
          selectedMealId={addingToMeal.id}
          onSelectMealId={(nextId) => {
            const found = dailyLog.meals.find((m) => m.id === nextId);
            if (found) setAddingToMeal(found);
          }}
          onCreateMeal={handleCreateMealFromModal}
          trackerService={trackerService}
          favoriteService={favoriteService}
          savedMealService={savedMealService}
          savedMeals={savedMeals}
          onSavedMealsChanged={loadSavedMeals}
          onConfirm={handleAddFood}
          onConfirmBatch={handleAddFoodBatch}
          onClose={() => setAddingToMeal(null)}
        />
      )}

      {copyingToMeal && user && (
        <CopyMealModal
          userId={user.id}
          targetDate={selectedDate}
          targetMeal={copyingToMeal}
          trackerService={trackerService}
          onConfirm={handleCopyMealFromDate}
          onClose={() => setCopyingToMeal(null)}
        />
      )}

      {savingTemplateFromMeal && (
        <SaveMealTemplateModal
          meal={savingTemplateFromMeal}
          onConfirm={handleSaveMealAsTemplate}
          onClose={() => setSavingTemplateFromMeal(null)}
        />
      )}

      {applyingTemplateToMeal && (
        <ApplySavedMealModal
          mealName={applyingTemplateToMeal.name}
          savedMeals={savedMeals}
          onConfirm={(savedMealId, scaleFactor) =>
            handleApplyTemplateToMeal(savedMealId, applyingTemplateToMeal.id, scaleFactor)
          }
          onOpenManageTab={() => setActiveTab('templates')}
          onClose={() => setApplyingTemplateToMeal(null)}
        />
      )}
      {dailyLog && (
        <RemainingMealSuggestionsModal
          open={suggestionsOpen}
          onClose={() => setSuggestionsOpen(false)}
          meals={dailyLog.meals}
          balance={balance}
          recentFoods={suggestionRecentFoods}
          favoriteFoods={suggestionFavoriteFoods}
          today={today}
          loading={loadingSuggestions}
          onApplySuggestion={handleApplySuggestion}
        />
      )}
    </>
  );
}
