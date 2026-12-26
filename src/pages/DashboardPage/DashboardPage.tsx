import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { DATA_RESTORED_EVENT } from '@/application/BackupService';
import { CalorieTrackerService } from '@/application/CalorieTrackerService';
import { DailyHabitService } from '@/application/DailyHabitService';
import { ExerciseService, type DailyExerciseSummary } from '@/application/ExerciseService';
import { FavoriteFoodService } from '@/application/FavoriteFoodService';
import { HabitMetricsService } from '@/application/HabitMetricsService';
import { NutritionQualityService } from '@/application/NutritionQualityService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { StreakService } from '@/application/StreakService';
import { WeightTrackingService, type WeightOverview } from '@/application/WeightTrackingService';
import {
  HABIT_UNDO_APPLIED_EVENT,
  useHabitUndoToast,
  type HabitUndoAppliedDetail,
} from '@/app/hooks/useHabitUndoToast';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { UnifiedStatusPill } from '@/components/Navbar/UnifiedStatusPill';
import { ActiveFastingBanner } from '@/components/habits/ActiveFastingBanner';
import { OnboardingGuide } from '@/components/OnboardingGuide/OnboardingGuide';
import { PwaInstallBanner } from '@/components/PwaInstall/PwaInstallBanner';
import { DailyWeeklySummaryModal } from '@/components/SummaryModal/DailyWeeklySummaryModal';
import { useToast } from '@/components/ui';
import { evaluateUserMedals } from '@/domain/medals/medalsCatalog';
import { isNightlySummaryWindow } from '@/domain/summary/summarySchedule';
import {
  calculateEarnedNutryCoins,
  getAvailableCoins,
  getEffectiveEquippedShopFlameTier,
} from '@/domain/shop/streakShop';
import { getVixAvatarById } from '@/domain/vix/vixCatalog';
import { notifyStreakEvaluated } from '@/hooks/useCurrentStreak';
import { notifyNutryCoinsEvaluated } from '@/hooks/useNutryCoins';
import { triggerHaptic } from '@/shared/haptics';
import {
  DEFAULT_HABIT_GOALS,
  formatSleepDuration,
} from '@/domain/habits/habitMetricsCalculator';
import {
  clearStepsUndo,
  pushSleepUndo,
  pushStepsUndo,
  pushWaterUndo,
} from '@/domain/habits/habitUndoHistory';
import { estimateStepsCalories } from '@/domain/habits/stepCalories';
import { resolveDailyNutritionPlan } from '@/domain/metabolic/weeklyCalorieBank';
import { isValidISODate, shiftISODate } from '@/domain/tracker/dateUtils';
import { formatFoodDisplay } from '@/domain/tracker/foodPresentation';
import { resolveFoodUnit } from '@/domain/tracker/foodUnit';
import {
  calculateDailyBalance,
  calculateDailyQualityTotals,
  calculateDailyTotals,
} from '@/domain/tracker/mealAggregator';
import { DEFAULT_NUTRITION_QUALITY_GOALS } from '@/domain/tracker/nutritionQualityValidators';
import type {
  CatalogFood,
  DailyHabitRecord,
  DailyMealLog,
  FoodSource,
  HistoricalStreakBaseline,
  ISODateString,
  MealSection,
  NutritionPlan,
  NutritionQualityGoals,
  PhysicalProfile,
  ResolvedNutritionQualityGoals,
} from '@/domain/types';
import { useLocalDate } from '@/hooks/useLocalDate';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import {
  AddFoodModal,
  type AddFoodBatchItem,
} from '@/pages/CalorieTrackerPage/AddFoodModal';
import { DashboardHabitsBodySection } from './DashboardHabitsBodySection';
import { DashboardNutritionSection } from './DashboardNutritionSection';
import { DashboardSummaryCard } from './DashboardSummaryCard';
import { SimplifiedDashboardView } from './SimplifiedDashboardView';
import styles from './DashboardPage.module.css';

const decimalFormatter = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

function formatDayHeading(selectedDate: ISODateString, today: ISODateString): string {
  if (selectedDate === today) return 'Hoje';
  if (selectedDate === shiftISODate(today, -1)) return 'Ontem';
  const [year, month, day] = selectedDate.split('-').map(Number);
  const formatted = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
  }).format(new Date(year, month - 1, day));
  return formatted.replace(/\.$/, '');
}

function formatFullPtBrDate(isoDate: ISODateString): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  }).format(new Date(year, month - 1, day));
}

export function DashboardPage() {
  const { user } = useAuth();
  const {
    isSimplifiedActive,
    simplifiedFocusMacro,
    includeStepsInSummary,
    weeklyFlexDays,
    weeklyFlexBonusKcal,
    weeklyExerciseRoutine,
    fastingState,
    shopSpentCoins,
    selectedVixAvatarId,
    selectedStreakFlameTier,
    purchasedShopItems,
    updateUiPreferences,
  } = useUiPreferences();
  const repositories = useRepositories();
  const { showToast } = useToast();
  const { showHabitUndoToast } = useHabitUndoToast();
  const navigate = useNavigate();
  const isMobile = useMediaQuery('(max-width: 767px)');
  const dateInputRef = useRef<HTMLInputElement>(null);

  const nutritionService = useMemo(
    () => new ProfileNutritionService(repositories.profilePlans),
    [repositories.profilePlans],
  );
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
  const habitService = useMemo(
    () =>
      new DailyHabitService(
        repositories.dailyHabits,
        repositories.profilePlans,
        repositories.preferences,
      ),
    [repositories.dailyHabits, repositories.profilePlans, repositories.preferences],
  );
  const weightService = useMemo(
    () =>
      new WeightTrackingService(
        repositories.weightEntries,
        repositories.profilePlans,
        repositories.preferences,
      ),
    [repositories.weightEntries, repositories.profilePlans, repositories.preferences],
  );
  const streakService = useMemo(
    () =>
      new StreakService(
        repositories.mealLogs,
        repositories.dailyHabits,
        repositories.preferences,
      ),
    [repositories.dailyHabits, repositories.mealLogs, repositories.preferences],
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
  const qualityService = useMemo(
    () => new NutritionQualityService(repositories.preferences),
    [repositories.preferences],
  );
  const habitMetricsService = useMemo(
    () =>
      new HabitMetricsService({
        dailyHabits: repositories.dailyHabits,
        mealLogs: repositories.mealLogs,
        weightEntries: repositories.weightEntries,
        profilePlans: repositories.profilePlans,
        preferences: repositories.preferences,
      }),
    [
      repositories.dailyHabits,
      repositories.mealLogs,
      repositories.weightEntries,
      repositories.profilePlans,
      repositories.preferences,
    ],
  );

  const today = useLocalDate();
  const [selectedDate, setSelectedDate] = useState<ISODateString>(today);
  const [prevToday, setPrevToday] = useState<ISODateString>(today);
  if (prevToday !== today) {
    setPrevToday(today);
    if (selectedDate === prevToday) {
      setSelectedDate(today);
    }
  }

  const [profile, setProfile] = useState<PhysicalProfile | null>(null);
  const [activePlan, setActivePlan] = useState<NutritionPlan | null>(null);
  const [dayLog, setDayLog] = useState<DailyMealLog | null>(null);
  const [dayHabits, setDayHabits] = useState<DailyHabitRecord | null>(null);
  const [dayExercises, setDayExercises] = useState<DailyExerciseSummary | null>(null);
  const [todayLogForStreak, setTodayLogForStreak] = useState<DailyMealLog | null>(null);
  const [todayHabitsForStreak, setTodayHabitsForStreak] = useState<DailyHabitRecord | null>(null);
  const [weightOverview, setWeightOverview] = useState<WeightOverview | null>(null);
  const [streakBaseline, setStreakBaseline] = useState<HistoricalStreakBaseline | null>(null);
  const [pastCoinsRecords, setPastCoinsRecords] = useState<{
    mealLogs: DailyMealLog[];
    dailyHabits: DailyHabitRecord[];
    exerciseEntries: Awaited<ReturnType<typeof repositories.exerciseEntries.listByUser>>;
    todayExercises: Awaited<ReturnType<typeof repositories.exerciseEntries.listByUser>>;
    customFoods: Awaited<ReturnType<typeof repositories.customFoods.listByUser>>;
    savedMeals: Awaited<ReturnType<typeof repositories.savedMeals.listByUser>>;
    weeklyDaysGoal: number;
  } | null>(null);
  const [qualityGoals, setQualityGoals] = useState<ResolvedNutritionQualityGoals>(
    DEFAULT_NUTRITION_QUALITY_GOALS,
  );
  const [waterSuggestionMl, setWaterSuggestionMl] = useState(2000);
  const [sleepTargetHours, setSleepTargetHours] = useState<number>(DEFAULT_HABIT_GOALS.sleepHours);
  const [stepsTarget, setStepsTarget] = useState<number>(DEFAULT_HABIT_GOALS.steps);
  const [addingToMealId, setAddingToMealId] = useState<string | null>(null);
  const [loadingAccountData, setLoadingAccountData] = useState(true);
  const [loadingDayData, setLoadingDayData] = useState(true);

  // Carrega dados de conta/perfil/baseline 1x por dia local (evita reler histórico inteiro ao navegar datas)
  useEffect(() => {
    if (!user) return;
    let mounted = true;

    async function loadAccountData() {
      try {
        const [
          savedProfile,
          savedPlan,
          habitRefGoals,
          weightData,
          streakData,
          allExercises,
          resolvedQuality,
          allCustomFoods,
          allSavedMeals,
          exerciseGoalInfo,
        ] = await Promise.all([
          nutritionService.getProfile(user!.id),
          nutritionService.getActivePlan(user!.id),
          habitMetricsService.getReferenceGoals(user!.id),
          weightService.getOverview(user!.id),
          streakService.getSummaryWithRecordsAndBaseline(user!.id, today),
          repositories.exerciseEntries.listByUser(user!.id),
          qualityService.getGoals(user!.id),
          repositories.customFoods.listByUser(user!.id),
          repositories.savedMeals.listByUser(user!.id),
          exerciseService.getWeeklyDaysGoal(user!.id),
        ]);
        if (!mounted) return;
        setProfile(savedProfile);
        setActivePlan(savedPlan);
        setWaterSuggestionMl(habitRefGoals.water.ml);
        setSleepTargetHours(habitRefGoals.sleep.hours);
        setStepsTarget(habitRefGoals.steps.steps);
        setWeightOverview(weightData);
        setStreakBaseline(streakData.baseline);
        setPastCoinsRecords({
          mealLogs: streakData.mealLogs.filter((log) => log.date !== today),
          dailyHabits: streakData.habitRecords.filter((habit) => habit.date !== today),
          exerciseEntries: allExercises.filter((entry) => entry.date !== today),
          todayExercises: allExercises.filter((entry) => entry.date === today),
          customFoods: allCustomFoods,
          savedMeals: allSavedMeals,
          weeklyDaysGoal: exerciseGoalInfo.days,
        });
        setQualityGoals(resolvedQuality);
      } catch {
        // Mantém fallback seguro sem derrubar o estado de carregamento do painel
      } finally {
        if (mounted) {
          setLoadingAccountData(false);
        }
      }
    }

    void loadAccountData();

    const handleDataRestored = () => {
      void loadAccountData();
    };
    window.addEventListener(DATA_RESTORED_EVENT, handleDataRestored);

    return () => {
      mounted = false;
      window.removeEventListener(DATA_RESTORED_EVENT, handleDataRestored);
    };
  }, [
    exerciseService,
    habitMetricsService,
    nutritionService,
    qualityService,
    repositories.customFoods,
    repositories.exerciseEntries,
    repositories.savedMeals,
    streakService,
    today,
    user,
    weightService,
  ]);

  // Carrega registros do dia selecionado (refeições, hábitos e exercícios)
  useEffect(() => {
    if (!user) return;
    let mounted = true;

    async function loadSelectedDate() {
      setLoadingDayData(true);
      try {
        const [mealLog, habits, exerciseDay] = await Promise.all([
          trackerService.getDailyLog(user!.id, selectedDate),
          habitService.getByDate(user!.id, selectedDate),
          exerciseService.listByDate(user!.id, selectedDate),
        ]);
        if (!mounted) return;
        setDayLog(mealLog);
        setDayHabits(habits);
        setDayExercises(exerciseDay);
        if (selectedDate === today) {
          setTodayLogForStreak(mealLog);
          setTodayHabitsForStreak(habits);
        }
      } finally {
        if (mounted) {
          setLoadingDayData(false);
        }
      }
    }

    void loadSelectedDate();

    const handleDataRestored = () => {
      void loadSelectedDate();
    };
    const handleHabitUndo = (event: Event) => {
      const detail = (event as CustomEvent<HabitUndoAppliedDetail>).detail;
      if (!user || detail?.userId !== user.id || detail.date !== selectedDate) return;
      void loadSelectedDate();
    };
    window.addEventListener(DATA_RESTORED_EVENT, handleDataRestored);
    window.addEventListener(HABIT_UNDO_APPLIED_EVENT, handleHabitUndo);

    return () => {
      mounted = false;
      window.removeEventListener(DATA_RESTORED_EVENT, handleDataRestored);
      window.removeEventListener(HABIT_UNDO_APPLIED_EVENT, handleHabitUndo);
    };
  }, [exerciseService, habitService, selectedDate, today, trackerService, user]);

  async function handleQuickAddWater(deltaMl: number) {
    if (!user) return;
    const targetDate = selectedDate;
    const updated = await habitService.addWaterMl(user.id, targetDate, deltaMl);
    pushWaterUndo(user.id, targetDate, deltaMl);
    setDayHabits(updated);
    if (targetDate === today) {
      setTodayHabitsForStreak(updated);
    }
    showHabitUndoToast({
      kind: 'water',
      userId: user.id,
      date: targetDate,
      message: `+${deltaMl} ml adicionados (${updated.waterMl} ml).`,
    });
  }

  async function handleSaveSleep(hours: number | null) {
    if (!user) return;
    const targetDate = selectedDate;
    const previousSleep = dayHabits?.sleepHours ?? null;
    const updated = await habitService.setSleepHours(user.id, targetDate, hours);
    pushSleepUndo(user.id, targetDate, previousSleep);
    setDayHabits(updated);
    if (targetDate === today) {
      setTodayHabitsForStreak(updated);
    }
    showHabitUndoToast({
      kind: 'sleep',
      userId: user.id,
      date: targetDate,
      message:
        updated.sleepHours !== null
          ? `Sono registrado: ${formatSleepDuration(updated.sleepHours)}.`
          : 'Registro de sono limpo.',
    });
  }

  async function handleSaveSteps(steps: number) {
    if (!user) return;
    const targetDate = selectedDate;
    const updated = await habitService.setSteps(user.id, targetDate, steps);
    clearStepsUndo(user.id, targetDate);
    setDayHabits(updated);
    if (targetDate === today) {
      setTodayHabitsForStreak(updated);
    }
    showToast({
      message: `Passos atualizados: ${updated.steps.toLocaleString('pt-BR')}.`,
      tone: 'success',
    });
  }

  async function handleAddSteps(delta: number) {
    if (!user) return;
    const targetDate = selectedDate;
    const updated = await habitService.addSteps(user.id, targetDate, delta);
    pushStepsUndo(user.id, targetDate, delta);
    setDayHabits(updated);
    if (targetDate === today) {
      setTodayHabitsForStreak(updated);
    }
    showHabitUndoToast({
      kind: 'steps',
      userId: user.id,
      date: targetDate,
      message: `+${delta.toLocaleString('pt-BR')} passos (${updated.steps.toLocaleString('pt-BR')}).`,
    });
  }

  async function handleSaveWeight(weightKg: number, notes: string) {
    if (!user) return;
    await weightService.recordWeight(user.id, {
      date: selectedDate,
      weightKg,
      notes: notes.trim() ? notes.trim() : null,
    });
    const refreshed = await weightService.getOverview(user.id);
    setWeightOverview(refreshed);
    showToast({
      message: `Peso registrado: ${decimalFormatter.format(weightKg)} kg.`,
      tone: 'success',
    });
  }

  async function handleAddFoodFromDashboard(
    foodId: string,
    grams: number,
    foodSource: FoodSource,
    food: CatalogFood,
    targetMealId?: string,
  ) {
    if (!user) return;
    const mealId = targetMealId ?? addingToMealId;
    if (!mealId) return;
    const targetDate = selectedDate;
    const updated = await trackerService.addFoodToMeal(
      user.id,
      targetDate,
      mealId,
      foodId,
      grams,
      foodSource,
    );
    setDayLog(updated);
    if (targetDate === today) {
      setTodayLogForStreak(updated);
    }
    const mealName = updated.meals.find((m) => m.id === mealId)?.name ?? 'refeição';
    const displayName = formatFoodDisplay({ name: food.name, source: food.source }).primaryName;
    setAddingToMealId(null);
    showToast({
      message: `${displayName} (${grams} g) adicionado em ${mealName}.`,
      tone: 'success',
    });
  }

  async function handleAddFoodBatchFromDashboard(
    items: AddFoodBatchItem[],
    targetMealId?: string,
  ) {
    if (!user || items.length === 0) return;
    const mealId = targetMealId ?? addingToMealId;
    if (!mealId) return;
    const targetDate = selectedDate;
    let updated: DailyMealLog | null = null;
    for (const item of items) {
      updated = await trackerService.addFoodToMeal(
        user.id,
        targetDate,
        mealId,
        item.foodId,
        item.grams,
        item.foodSource,
      );
    }
    if (!updated) return;
    setDayLog(updated);
    if (targetDate === today) {
      setTodayLogForStreak(updated);
    }
    const mealName = updated.meals.find((m) => m.id === mealId)?.name ?? 'refeição';
    setAddingToMealId(null);
    if (items.length === 1) {
      const only = items[0];
      const displayName = formatFoodDisplay({
        name: only.food.name,
        source: only.food.source,
      }).primaryName;
      const unit = resolveFoodUnit(only.food);
      showToast({
        message: `${displayName} (${only.grams} ${unit}) adicionado em ${mealName}.`,
        tone: 'success',
      });
    } else {
      showToast({
        message: `${items.length} alimentos adicionados em ${mealName}.`,
        tone: 'success',
      });
    }
  }

  async function handleCreateMealFromDashboard(mealName: string): Promise<MealSection> {
    if (!user) {
      throw new Error('Sessão inválida.');
    }
    const targetDate = selectedDate;
    const updated = await trackerService.addCustomMeal(user.id, targetDate, mealName);
    setDayLog(updated);
    if (targetDate === today) {
      setTodayLogForStreak(updated);
    }
    const created = updated.meals[updated.meals.length - 1];
    setAddingToMealId(created.id);
    return created;
  }

  async function handleSaveQualityGoals(nextGoals: NutritionQualityGoals) {
    if (!user) return;
    const saved = await qualityService.saveGoals(user.id, nextGoals);
    setQualityGoals(saved);
    showToast({
      message: 'Referências informativas de fibras e sódio atualizadas.',
      tone: 'success',
    });
  }

  async function handleResetQualityGoals() {
    if (!user) return;
    const reset = await qualityService.resetGoals(user.id);
    setQualityGoals(reset);
    showToast({
      message: 'Referências restauradas para o padrão (25 g fibras · 2.000 mg sódio).',
      tone: 'info',
    });
  }

  const loading = loadingAccountData || loadingDayData;

  const consumedDay = useMemo(
    () =>
      dayLog ? calculateDailyTotals(dayLog.meals) : { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 },
    [dayLog],
  );

  const dailyQuality = useMemo(
    () =>
      dayLog
        ? calculateDailyQualityTotals(dayLog.meals, qualityGoals.sodiumLimitMg)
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
    [dayLog, qualityGoals.sodiumLimitMg],
  );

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
        consumedDay,
        effectivePlan
          ? {
              targetCalories: effectivePlan.targetCalories,
              proteinG: effectivePlan.proteinG,
              carbsG: effectivePlan.carbsG,
              fatG: effectivePlan.fatG,
            }
          : null,
      ),
    [consumedDay, effectivePlan],
  );

  const streakSummary = useMemo(() => {
    if (!streakBaseline) return null;
    return streakService.recomposeForToday(streakBaseline, todayLogForStreak, todayHabitsForStreak);
  }, [streakBaseline, streakService, todayHabitsForStreak, todayLogForStreak]);

  const dashboardCoins = useMemo(() => {
    if (!pastCoinsRecords) return null;
    const mealLogs = todayLogForStreak
      ? [...pastCoinsRecords.mealLogs, todayLogForStreak]
      : pastCoinsRecords.mealLogs;
    const dailyHabits = todayHabitsForStreak
      ? [...pastCoinsRecords.dailyHabits, todayHabitsForStreak]
      : pastCoinsRecords.dailyHabits;
    const exerciseEntries =
      selectedDate === today && dayExercises
        ? [...pastCoinsRecords.exerciseEntries, ...dayExercises.entries]
        : [...pastCoinsRecords.exerciseEntries, ...pastCoinsRecords.todayExercises];
    const equippedFlameTier = getEffectiveEquippedShopFlameTier(
      selectedStreakFlameTier,
      purchasedShopItems,
    );
    const medalsSummary = evaluateUserMedals({
      mealLogs,
      dailyHabits,
      exerciseEntries,
      customFoods: pastCoinsRecords.customFoods,
      savedMeals: pastCoinsRecords.savedMeals,
      weightEntries: weightOverview?.entries ?? [],
      activePlan,
      userSex: profile?.sex,
      waterGoalMl: waterSuggestionMl,
      sleepGoalHours: sleepTargetHours,
      stepsGoal: stepsTarget,
      weeklyDaysGoal: pastCoinsRecords.weeklyDaysGoal,
      weeklyExerciseRoutine,
      weeklyFlexDays,
      weeklyFlexBonusKcal,
      streakSummary,
      uiPreferences: {
        purchasedShopItems,
        selectedVixAvatarId,
        selectedStreakFlameTier,
        fastingState,
      },
    });
    const breakdown = calculateEarnedNutryCoins({
      mealLogs,
      dailyHabits,
      exerciseEntries,
      waterGoalMl: waterSuggestionMl,
      habitGoals: {
        sleepTargetHours,
        stepsTarget,
      },
      equippedFlameTier,
      medalBonusCoins: medalsSummary.totalMedalCoins,
    });
    return getAvailableCoins(breakdown.totalCoins, shopSpentCoins);
  }, [
    activePlan,
    dayExercises,
    fastingState,
    pastCoinsRecords,
    profile?.sex,
    purchasedShopItems,
    selectedDate,
    selectedStreakFlameTier,
    selectedVixAvatarId,
    shopSpentCoins,
    sleepTargetHours,
    stepsTarget,
    streakSummary,
    today,
    todayHabitsForStreak,
    todayLogForStreak,
    waterSuggestionMl,
    weeklyExerciseRoutine,
    weeklyFlexBonusKcal,
    weeklyFlexDays,
    weightOverview?.entries,
  ]);

  useEffect(() => {
    if (streakSummary && streakSummary.evaluatedDate === today) {
      notifyStreakEvaluated(streakSummary, user?.id);
    }
  }, [streakSummary, today, user?.id]);

  useEffect(() => {
    if (dashboardCoins !== null) {
      notifyNutryCoinsEvaluated(dashboardCoins, user?.id);
    }
  }, [dashboardCoins, user?.id]);

  const [summaryModalOpen, setSummaryModalOpen] = useState(false);
  const [nightlySummaryVisible, setNightlySummaryVisible] = useState<boolean>(() =>
    isNightlySummaryWindow(),
  );

  useEffect(() => {
    const syncWindow = () => setNightlySummaryVisible(isNightlySummaryWindow());
    syncWindow();
    const timerId = window.setInterval(syncWindow, 60_000);
    document.addEventListener('visibilitychange', syncWindow);
    return () => {
      window.clearInterval(timerId);
      document.removeEventListener('visibilitychange', syncWindow);
    };
  }, []);

  const addingToMeal = useMemo(
    () => (addingToMealId && dayLog ? dayLog.meals.find((m) => m.id === addingToMealId) ?? null : null),
    [addingToMealId, dayLog],
  );

  const currentWeightForSteps = weightOverview?.summary.currentWeightKg ?? profile?.weightKg ?? null;
  const stepsEstimate = useMemo(
    () => estimateStepsCalories(dayHabits?.steps ?? 0, currentWeightForSteps),
    [dayHabits?.steps, currentWeightForSteps],
  );
  const exerciseBurnedKcal = dayExercises?.totalEstimatedKcal ?? 0;
  const stepsBurnedKcal = includeStepsInSummary ? stepsEstimate.kcal : 0;
  const totalBurnedKcal = exerciseBurnedKcal + stepsBurnedKcal;

  const dayHeadingLabel = formatDayHeading(selectedDate, today);
  const fullSelectedDateLabel = formatFullPtBrDate(selectedDate);
  const isToday = selectedDate === today;
  const firstName = user?.name.trim().split(/\s+/)[0] || 'Usuário';

  function handleOpenSimplifiedRegisterMeal() {
    if (!dayLog || dayLog.meals.length === 0) {
      navigate(`/rastreador?date=${encodeURIComponent(selectedDate)}`);
      return;
    }
    const hour = new Date().getHours();
    const preferredSlot =
      hour < 11 ? 'breakfast' : hour < 15 ? 'lunch' : hour < 19 ? 'snack' : 'dinner';
    const match = dayLog.meals.find((m) => m.slot === preferredSlot) ?? dayLog.meals[0];
    setAddingToMealId(match.id);
  }

  return (
    <div className={styles.pageContainer}>
      {isSimplifiedActive ? (
        <SimplifiedDashboardView
          firstName={firstName}
          user={user}
          streakSummary={streakSummary}
          availableCoins={dashboardCoins}
          showNightlySummaryCard={nightlySummaryVisible}
          vixImagePath={getVixAvatarById(selectedVixAvatarId).imagePath}
          onOpenSummary={() => {
            triggerHaptic('light');
            setSummaryModalOpen(true);
          }}
          selectedDate={selectedDate}
          today={today}
          onSelectDate={setSelectedDate}
          loading={loading}
          balance={balance}
          focusMacro={simplifiedFocusMacro}
          onChangeFocusMacro={(macro) => updateUiPreferences({ simplifiedFocusMacro: macro })}
          onRegisterMeal={handleOpenSimplifiedRegisterMeal}
          dayHabits={dayHabits}
          dayExercises={dayExercises}
          waterSuggestionMl={waterSuggestionMl}
          sleepTargetHours={sleepTargetHours}
          stepsTarget={stepsTarget}
          weightOverview={weightOverview}
          onQuickAddWater={handleQuickAddWater}
          onSaveSleep={handleSaveSleep}
          onSaveSteps={handleSaveSteps}
          onAddSteps={handleAddSteps}
          onSaveWeight={handleSaveWeight}
        />
      ) : (
      <div className={styles.wrapper}>
        <header className={styles.compactHeader}>
          <div className={styles.dateCluster}>
            <button
              type="button"
              className={styles.dateNavBtn}
              aria-label="Dia anterior"
              onClick={() => setSelectedDate((prev) => shiftISODate(prev, -1))}
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </button>

            <div className={styles.dateTitleWrap}>
              <h1 className={styles.dayHeading} title={fullSelectedDateLabel}>
                {dayHeadingLabel}
              </h1>
              <button
                type="button"
                className={styles.calendarTrigger}
                aria-label={`Selecionar data (${fullSelectedDateLabel})`}
                title={fullSelectedDateLabel}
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
                <Calendar size={15} aria-hidden="true" />
              </button>
              <input
                ref={dateInputRef}
                type="date"
                className={styles.hiddenDateInput}
                aria-label="Escolher data do painel"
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
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>

          {isMobile && (
            <div className={styles.headerRightCluster}>
              <UnifiedStatusPill
                user={user}
                streakSummary={streakSummary}
                availableCoins={dashboardCoins}
                compact
              />
            </div>
          )}
        </header>

        <PwaInstallBanner />

        {!loadingAccountData && <OnboardingGuide profile={profile} activePlan={activePlan} />}

        <ActiveFastingBanner />

        {nightlySummaryVisible && (
          <section className={styles.nightlySummarySection} aria-label="Resumo noturno do dia">
            <button
              type="button"
              className={styles.nightlySummaryCard}
              onClick={() => {
                triggerHaptic('light');
                setSummaryModalOpen(true);
              }}
            >
              <span className={styles.nightlySummaryIcon} aria-hidden="true">
                <img
                  src={getVixAvatarById(selectedVixAvatarId).imagePath}
                  alt=""
                  className={styles.nightlySummaryVixImg}
                  draggable={false}
                />
              </span>
              <strong className={styles.nightlySummaryTitle}>Seu resumo diário está pronto!</strong>
              <span className={styles.nightlySummaryArrowCircle} aria-hidden="true">
                <ArrowRight size={17} />
              </span>
            </button>
          </section>
        )}

        <div className={styles.topBand}>
          <div className={styles.bandItem}>
            <DashboardSummaryCard
              loading={loading}
              balance={balance}
              burnedKcal={totalBurnedKcal}
              exerciseBurnedKcal={exerciseBurnedKcal}
              stepsBurnedKcal={stepsBurnedKcal}
              sessionsCount={dayExercises?.sessionsCount ?? 0}
              dailyQuality={dailyQuality}
              qualityGoals={qualityGoals}
              onSaveQualityGoals={handleSaveQualityGoals}
              onResetQualityGoals={handleResetQualityGoals}
            />
          </div>

          <div className={styles.bandItem}>
            <DashboardNutritionSection
              loading={loadingDayData}
              selectedDate={selectedDate}
              meals={dayLog?.meals ?? []}
              targetCalories={activePlan?.targetCalories ?? null}
              onAddFood={(meal) => setAddingToMealId(meal.id)}
            />
          </div>
        </div>

        <DashboardHabitsBodySection
          selectedDate={selectedDate}
          today={today}
          dayHabits={dayHabits}
          dayExercises={dayExercises}
          waterSuggestionMl={waterSuggestionMl}
          sleepTargetHours={sleepTargetHours}
          stepsTarget={stepsTarget}
          weightOverview={weightOverview}
          onQuickAddWater={handleQuickAddWater}
          onSaveSleep={handleSaveSleep}
          onSaveSteps={handleSaveSteps}
          onAddSteps={handleAddSteps}
          onSaveWeight={handleSaveWeight}
        />
      </div>
      )}

      {addingToMeal && user && dayLog && (
        <AddFoodModal
          userId={user.id}
          mealName={addingToMeal.name}
          trackerService={trackerService}
          favoriteService={favoriteService}
          meals={dayLog.meals}
          selectedMealId={addingToMeal.id}
          onSelectMealId={setAddingToMealId}
          onCreateMeal={handleCreateMealFromDashboard}
          onConfirm={handleAddFoodFromDashboard}
          onConfirmBatch={handleAddFoodBatchFromDashboard}
          onClose={() => setAddingToMealId(null)}
        />
      )}

      {summaryModalOpen && (
        <DailyWeeklySummaryModal
          referenceDate={selectedDate}
          onClose={() => setSummaryModalOpen(false)}
        />
      )}
    </div>
  );
}
