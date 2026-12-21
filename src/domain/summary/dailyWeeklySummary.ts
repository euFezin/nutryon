import { shiftISODate } from '@/domain/tracker/dateUtils';
import { calculateDailyTotals } from '@/domain/tracker/mealAggregator';
import { roundNutrient } from '@/domain/tracker/tacoCalculator';
import type {
  DailyHabitRecord,
  DailyMealLog,
  DailyStreakSummary,
  ExerciseEntry,
  ISODateString,
  NutritionPlan,
  WeightEntry,
} from '@/domain/types';

export interface DailyHighlightSummary {
  date: ISODateString;
  consumedKcal: number;
  targetKcal: number | null;
  remainingKcal: number | null;
  proteinG: number;
  proteinGoalG: number | null;
  carbsG: number;
  fatG: number;
  mealsLoggedCount: number;
  waterMl: number;
  waterGoalMl: number;
  waterMet: boolean;
  steps: number;
  stepsGoal: number;
  stepsMet: boolean;
  sleepHours: number;
  sleepGoalHours: number;
  sleepMet: boolean;
  exerciseCount: number;
  exerciseMinutes: number;
  exerciseKcal: number;
  streakDays: number;
  streakActiveToday: boolean;
  highlights: string[];
}

export interface WeeklyHighlightSummary {
  startDate: ISODateString;
  endDate: ISODateString;
  activeDaysCount: number;
  loggedMealDaysCount: number;
  averageDailyKcal: number | null;
  targetKcal: number | null;
  waterGoalHitDays: number;
  averageWaterMl: number | null;
  exerciseDaysCount: number;
  exerciseTotalMinutes: number;
  exerciseWeeklyDaysGoal: number;
  averageSleepHours: number | null;
  averageSteps: number | null;
  weightDeltaKg: number | null;
  latestWeightKg: number | null;
  currentStreak: number;
  bestStreak: number;
}

export interface BuildDailyHighlightInput {
  date: ISODateString;
  mealLog: DailyMealLog | null | undefined;
  activePlan: Pick<NutritionPlan, 'targetCalories' | 'proteinG' | 'carbsG' | 'fatG'> | null;
  habitRecord: DailyHabitRecord | null | undefined;
  waterGoalMl: number;
  stepsGoal: number;
  sleepGoalHours: number;
  exercises: readonly ExerciseEntry[];
  streakSummary: DailyStreakSummary | null;
}

export interface BuildWeeklyHighlightInput {
  endDate: ISODateString;
  mealLogs: readonly DailyMealLog[];
  habitRecords: readonly DailyHabitRecord[];
  exercises: readonly ExerciseEntry[];
  weightEntries: readonly WeightEntry[];
  activePlan: Pick<NutritionPlan, 'targetCalories'> | null;
  waterGoalMl: number;
  exerciseWeeklyDaysGoal: number;
  streakSummary: DailyStreakSummary | null;
}

export function buildDailyHighlightSummary(input: BuildDailyHighlightInput): DailyHighlightSummary {
  const meals = input.mealLog?.meals ?? [];
  const totals = calculateDailyTotals(meals);
  const mealsLoggedCount = meals.filter((m) => m.items.length > 0).length;

  const targetKcal = input.activePlan ? Math.round(input.activePlan.targetCalories) : null;
  const remainingKcal =
    targetKcal !== null ? Math.round(targetKcal - totals.kcal) : null;

  const waterMl = input.habitRecord?.waterMl ?? 0;
  const steps = input.habitRecord?.steps ?? 0;
  const sleepHours = input.habitRecord?.sleepHours ?? 0;

  const waterMet = waterMl >= input.waterGoalMl && input.waterGoalMl > 0;
  const stepsMet = steps >= input.stepsGoal && input.stepsGoal > 0;
  const sleepMet = sleepHours >= input.sleepGoalHours && input.sleepGoalHours > 0;

  const dayExercises = input.exercises.filter((entry) => entry.date === input.date);
  const exerciseCount = dayExercises.length;
  const exerciseMinutes = dayExercises.reduce((sum, item) => sum + item.durationMinutes, 0);
  const exerciseKcal = dayExercises.reduce((sum, item) => sum + (item.estimatedKcal ?? 0), 0);

  const streakDays = input.streakSummary?.currentStreak ?? 0;
  const streakActiveToday = Boolean(
    input.streakSummary?.isTodayCompleted && input.streakSummary.evaluatedDate === input.date,
  );

  const highlights: string[] = [];
  if (streakActiveToday && streakDays > 0) {
    highlights.push(
      streakDays === 1
        ? 'Sequência iniciada hoje'
        : `Sequência mantida em ${streakDays} dias`,
    );
  }
  if (mealsLoggedCount > 0) {
    highlights.push(
      mealsLoggedCount === 1
        ? '1 refeição registrada hoje'
        : `${mealsLoggedCount} refeições registradas hoje`,
    );
  }
  if (waterMet) {
    highlights.push('Meta diária de água concluída');
  }
  if (stepsMet) {
    highlights.push('Meta diária de passos concluída');
  }
  if (sleepMet) {
    highlights.push('Meta de sono atingida');
  }
  if (exerciseCount > 0) {
    highlights.push(`${exerciseMinutes} min de exercício hoje`);
  }

  return {
    date: input.date,
    consumedKcal: Math.round(totals.kcal),
    targetKcal,
    remainingKcal,
    proteinG: roundNutrient(totals.proteinG, 1),
    proteinGoalG: input.activePlan ? Math.round(input.activePlan.proteinG) : null,
    carbsG: roundNutrient(totals.carbsG, 1),
    fatG: roundNutrient(totals.fatG, 1),
    mealsLoggedCount,
    waterMl,
    waterGoalMl: input.waterGoalMl,
    waterMet,
    steps,
    stepsGoal: input.stepsGoal,
    stepsMet,
    sleepHours: roundNutrient(sleepHours, 1),
    sleepGoalHours: input.sleepGoalHours,
    sleepMet,
    exerciseCount,
    exerciseMinutes,
    exerciseKcal: Math.round(exerciseKcal),
    streakDays,
    streakActiveToday,
    highlights,
  };
}

export function buildWeeklyHighlightSummary(
  input: BuildWeeklyHighlightInput,
): WeeklyHighlightSummary {
  const startDate = shiftISODate(input.endDate, -6);
  const inWindow = (date: ISODateString) => date >= startDate && date <= input.endDate;

  const activeDaySet = new Set<ISODateString>();
  const mealDayCalories = new Map<ISODateString, number>();

  for (const log of input.mealLogs) {
    if (!inWindow(log.date)) continue;
    const itemCount = log.meals.reduce((acc, m) => acc + m.items.length, 0);
    if (itemCount === 0) continue;
    const totals = calculateDailyTotals(log.meals);
    mealDayCalories.set(log.date, totals.kcal);
    activeDaySet.add(log.date);
  }

  const loggedMealDaysCount = mealDayCalories.size;
  const totalLoggedKcal = Array.from(mealDayCalories.values()).reduce((sum, val) => sum + val, 0);
  const averageDailyKcal =
    loggedMealDaysCount > 0 ? Math.round(totalLoggedKcal / loggedMealDaysCount) : null;

  let waterGoalHitDays = 0;
  let waterTotal = 0;
  let waterDays = 0;
  let sleepTotal = 0;
  let sleepDays = 0;
  let stepsTotal = 0;
  let stepsDays = 0;

  for (const habit of input.habitRecords) {
    if (!inWindow(habit.date)) continue;
    const sleep = habit.sleepHours ?? 0;
    const hasHabitActivity = habit.waterMl > 0 || sleep > 0 || habit.steps > 0;
    if (hasHabitActivity) {
      activeDaySet.add(habit.date);
    }
    if (habit.waterMl > 0) {
      waterTotal += habit.waterMl;
      waterDays += 1;
      if (input.waterGoalMl > 0 && habit.waterMl >= input.waterGoalMl) {
        waterGoalHitDays += 1;
      }
    }
    if (sleep > 0) {
      sleepTotal += sleep;
      sleepDays += 1;
    }
    if (habit.steps > 0) {
      stepsTotal += habit.steps;
      stepsDays += 1;
    }
  }

  const exerciseDateSet = new Set<ISODateString>();
  let exerciseTotalMinutes = 0;
  for (const ex of input.exercises) {
    if (!inWindow(ex.date)) continue;
    exerciseDateSet.add(ex.date);
    activeDaySet.add(ex.date);
    exerciseTotalMinutes += ex.durationMinutes;
  }

  const windowWeights = input.weightEntries
    .filter((entry) => inWindow(entry.date))
    .sort((a, b) => a.date.localeCompare(b.date));

  const sortedAllWeights = [...input.weightEntries]
    .filter((entry) => entry.date <= input.endDate)
    .sort((a, b) => b.date.localeCompare(a.date));

  const latestWeightKg = sortedAllWeights[0]?.weightKg ?? null;
  const weightDeltaKg =
    windowWeights.length >= 2
      ? roundNutrient(
          windowWeights[windowWeights.length - 1].weightKg - windowWeights[0].weightKg,
          1,
        )
      : null;

  return {
    startDate,
    endDate: input.endDate,
    activeDaysCount: activeDaySet.size,
    loggedMealDaysCount,
    averageDailyKcal,
    targetKcal: input.activePlan ? Math.round(input.activePlan.targetCalories) : null,
    waterGoalHitDays,
    averageWaterMl: waterDays > 0 ? Math.round(waterTotal / waterDays) : null,
    exerciseDaysCount: exerciseDateSet.size,
    exerciseTotalMinutes,
    exerciseWeeklyDaysGoal: input.exerciseWeeklyDaysGoal,
    averageSleepHours: sleepDays > 0 ? roundNutrient(sleepTotal / sleepDays, 1) : null,
    averageSteps: stepsDays > 0 ? Math.round(stepsTotal / stepsDays) : null,
    weightDeltaKg,
    latestWeightKg,
    currentStreak: input.streakSummary?.currentStreak ?? 0,
    bestStreak: input.streakSummary?.bestStreak ?? 0,
  };
}
