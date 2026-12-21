import {
  DEFAULT_EXERCISE_WEEKLY_DAYS_GOAL,
  validateExerciseWeeklyDaysGoal,
} from '@/domain/exercises/exerciseCalculator';
import {
  buildDailyHighlightSummary,
  buildWeeklyHighlightSummary,
  type DailyHighlightSummary,
  type WeeklyHighlightSummary,
} from '@/domain/summary/dailyWeeklySummary';
import { toLocalISODate } from '@/domain/tracker/dateUtils';
import type { ISODateString } from '@/domain/types';
import type {
  DailyHabitRepository,
  ExerciseRepository,
  MealLogRepository,
  PreferencesRepository,
  ProfilePlanRepository,
  WeightRepository,
} from '@/persistence/contracts';
import { HabitMetricsService } from './HabitMetricsService';
import { StreakService } from './StreakService';

export interface SummarySnapshotRepositories {
  mealLogs: MealLogRepository;
  dailyHabits: DailyHabitRepository;
  exerciseEntries: ExerciseRepository;
  weightEntries: WeightRepository;
  profilePlans: ProfilePlanRepository;
  preferences: PreferencesRepository;
}

export interface SummarySnapshot {
  daily: DailyHighlightSummary;
  weekly: WeeklyHighlightSummary;
}

/**
 * Consolida os dados reais de hoje e dos últimos 7 dias para o modal de Resumo Diário e Semanal.
 */
export class SummarySnapshotService {
  private readonly repos: SummarySnapshotRepositories;
  private readonly habitMetrics: HabitMetricsService;
  private readonly streakService: StreakService;

  constructor(repos: SummarySnapshotRepositories) {
    this.repos = repos;
    this.habitMetrics = new HabitMetricsService({
      dailyHabits: repos.dailyHabits,
      mealLogs: repos.mealLogs,
      weightEntries: repos.weightEntries,
      profilePlans: repos.profilePlans,
      preferences: repos.preferences,
    });
    this.streakService = new StreakService(repos.mealLogs, repos.dailyHabits);
  }

  async loadSnapshot(userId: string, referenceDate?: ISODateString): Promise<SummarySnapshot> {
    const targetDate = referenceDate ?? toLocalISODate();

    const [
      mealLogs,
      habitRecords,
      exercises,
      weightEntries,
      activePlan,
      goals,
      prefs,
      streakSummary,
    ] = await Promise.all([
      this.repos.mealLogs.listByUser(userId),
      this.repos.dailyHabits.listByUser(userId),
      this.repos.exerciseEntries.listByUser(userId),
      this.repos.weightEntries.listByUser(userId),
      this.repos.profilePlans.getActivePlanByUserId(userId),
      this.habitMetrics.getReferenceGoals(userId),
      this.repos.preferences.getPreferences(),
      this.streakService.getSummary(userId, targetDate),
    ]);

    const rawWeeklyGoal = prefs.exerciseWeeklyDaysByUser?.[userId];
    const exerciseWeeklyDaysGoal =
      typeof rawWeeklyGoal === 'number' && validateExerciseWeeklyDaysGoal(rawWeeklyGoal) === null
        ? Math.round(rawWeeklyGoal)
        : DEFAULT_EXERCISE_WEEKLY_DAYS_GOAL;

    const todayMealLog = mealLogs.find((item) => item.date === targetDate) ?? null;
    const todayHabitRecord = habitRecords.find((item) => item.date === targetDate) ?? null;

    const daily = buildDailyHighlightSummary({
      date: targetDate,
      mealLog: todayMealLog,
      activePlan,
      habitRecord: todayHabitRecord,
      waterGoalMl: goals.water.ml,
      stepsGoal: goals.steps.steps,
      sleepGoalHours: goals.sleep.hours,
      exercises,
      streakSummary,
    });

    const weekly = buildWeeklyHighlightSummary({
      endDate: targetDate,
      mealLogs,
      habitRecords,
      exercises,
      weightEntries,
      activePlan,
      waterGoalMl: goals.water.ml,
      exerciseWeeklyDaysGoal,
      streakSummary,
    });

    return { daily, weekly };
  }
}
