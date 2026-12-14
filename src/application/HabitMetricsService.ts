import {
  buildHabitMetricsSummary,
  DEFAULT_HABIT_GOALS,
} from '@/domain/habits/habitMetricsCalculator';
import { calculateSuggestedWaterMl } from '@/domain/metabolic/calculator';
import { isValidISODate, toLocalISODate } from '@/domain/tracker/dateUtils';
import {
  validateSleepTargetHours,
  validateStepsTarget,
  validateWaterSuggestionMl,
} from '@/domain/tracker/habitValidators';
import type {
  HabitMetricsPeriod,
  HabitMetricsSummary,
  HabitReferenceGoals,
  ISODateString,
  ResolvedHabitGoals,
} from '@/domain/types';
import type {
  DailyHabitRepository,
  MealLogRepository,
  PreferencesRepository,
  ProfilePlanRepository,
  WeightRepository,
} from '@/persistence/contracts';

export class HabitMetricsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'HabitMetricsError';
  }
}

export interface HabitMetricsRepositories {
  dailyHabits: DailyHabitRepository;
  mealLogs: MealLogRepository;
  weightEntries: WeightRepository;
  profilePlans: ProfilePlanRepository;
  preferences: PreferencesRepository;
}

/**
 * Serviço de métricas consolidadas de hábitos diários (7, 30 e 90 dias)
 * com isolamento estrito por `userId`, metas configuráveis em `PreferencesRepository`
 * e cruzamento com ingestão calórica e evolução de peso.
 */
export class HabitMetricsService {
  private readonly repos: HabitMetricsRepositories;

  constructor(repos: HabitMetricsRepositories) {
    this.repos = repos;
  }

  async getReferenceGoals(userId: string): Promise<ResolvedHabitGoals> {
    const [prefs, profile] = await Promise.all([
      this.repos.preferences.getPreferences(),
      this.repos.profilePlans.getProfileByUserId(userId),
    ]);

    // 1. Água: preserva exatamente a mesma cascata do DailyHabitService
    let water: ResolvedHabitGoals['water'];
    const customWater = prefs.waterSuggestionByUser?.[userId];
    if (typeof customWater === 'number' && validateWaterSuggestionMl(customWater) === null) {
      water = { ml: customWater, source: 'custom' };
    } else if (profile?.waterGoalMl && validateWaterSuggestionMl(profile.waterGoalMl) === null) {
      water = { ml: profile.waterGoalMl, source: 'weight_estimate' };
    } else if (profile?.weightKg) {
      water = { ml: calculateSuggestedWaterMl(profile.weightKg), source: 'weight_estimate' };
    } else {
      water = { ml: DEFAULT_HABIT_GOALS.waterMl, source: 'default' };
    }

    // 2. Sono e Passos: preferência configurável do usuário com fallback padrão explícito
    const customGoals = prefs.habitGoalsByUser?.[userId];
    const customSleep = customGoals?.sleepTargetHours;
    const sleep: ResolvedHabitGoals['sleep'] =
      typeof customSleep === 'number' && validateSleepTargetHours(customSleep) === null
        ? { hours: customSleep, source: 'custom' }
        : { hours: DEFAULT_HABIT_GOALS.sleepHours, source: 'default' };

    const customSteps = customGoals?.stepsTarget;
    const steps: ResolvedHabitGoals['steps'] =
      typeof customSteps === 'number' && validateStepsTarget(customSteps) === null
        ? { steps: customSteps, source: 'custom' }
        : { steps: DEFAULT_HABIT_GOALS.steps, source: 'default' };

    return { water, sleep, steps };
  }

  async saveReferenceGoals(
    userId: string,
    input: HabitReferenceGoals,
  ): Promise<ResolvedHabitGoals> {
    const normalizedSleep =
      input.sleepTargetHours === null ? null : Math.round(input.sleepTargetHours * 10) / 10;
    const normalizedSteps =
      input.stepsTarget === null ? null : Math.round(input.stepsTarget);

    const sleepError = validateSleepTargetHours(normalizedSleep);
    if (sleepError) {
      throw new HabitMetricsError(sleepError);
    }

    const stepsError = validateStepsTarget(normalizedSteps);
    if (stepsError) {
      throw new HabitMetricsError(stepsError);
    }

    const prefs = await this.repos.preferences.getPreferences();
    const nextHabitGoalsMap = { ...(prefs.habitGoalsByUser ?? {}) };

    if (normalizedSleep === null && normalizedSteps === null) {
      delete nextHabitGoalsMap[userId];
    } else {
      nextHabitGoalsMap[userId] = {
        sleepTargetHours: normalizedSleep,
        stepsTarget: normalizedSteps,
      };
    }

    await this.repos.preferences.savePreferences({
      ...prefs,
      habitGoalsByUser: nextHabitGoalsMap,
    });

    return this.getReferenceGoals(userId);
  }

  async getSummary(
    userId: string,
    period: HabitMetricsPeriod,
    referenceDate?: ISODateString,
  ): Promise<HabitMetricsSummary> {
    const endDate = referenceDate ?? toLocalISODate();
    if (!isValidISODate(endDate)) {
      throw new HabitMetricsError('Data de referência inválida. Use o formato AAAA-MM-DD.');
    }

    const [habitRecords, mealLogs, weightEntries, activePlan, goals] = await Promise.all([
      this.repos.dailyHabits.listByUser(userId),
      this.repos.mealLogs.listByUser(userId),
      this.repos.weightEntries.listByUser(userId),
      this.repos.profilePlans.getActivePlanByUserId(userId),
      this.getReferenceGoals(userId),
    ]);

    return buildHabitMetricsSummary({
      habitRecords,
      mealLogs,
      weightEntries,
      goals,
      calorieTargetKcal: activePlan?.targetCalories ?? null,
      period,
      endDate,
    });
  }
}
