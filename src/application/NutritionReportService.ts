import {
  enrichLegacyMealLogsQuality,
  type MealQualityCatalogSources,
} from '@/application/legacyMealQualityEnricher';
import {
  buildNutritionReport,
  type NutritionReportSummary,
  type ReportPeriod,
} from '@/domain/reports/nutritionReport';
import { isValidISODate, toLocalISODate } from '@/domain/tracker/dateUtils';
import type { ISODateString, NutritionPlan } from '@/domain/types';
import type {
  MealLogRepository,
  PreferencesRepository,
  ProfilePlanRepository,
} from '@/persistence/contracts';

export class NutritionReportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NutritionReportError';
  }
}

export interface GetNutritionReportOptions {
  period: ReportPeriod;
  endDate?: ISODateString;
  includePartialDaysInAverages?: boolean;
}

export interface NutritionReportResult {
  report: NutritionReportSummary;
  activePlan: NutritionPlan | null;
}

export class NutritionReportService {
  private readonly mealLogs: MealLogRepository;
  private readonly profilePlans: ProfilePlanRepository;
  private readonly preferences?: PreferencesRepository;
  private readonly catalogSources?: MealQualityCatalogSources;

  constructor(
    mealLogs: MealLogRepository,
    profilePlans: ProfilePlanRepository,
    preferences?: PreferencesRepository,
    catalogSources?: MealQualityCatalogSources,
  ) {
    this.mealLogs = mealLogs;
    this.profilePlans = profilePlans;
    this.preferences = preferences;
    this.catalogSources = catalogSources;
  }

  async getReport(
    userId: string,
    options: GetNutritionReportOptions,
  ): Promise<NutritionReportResult> {
    const endDate = options.endDate ?? toLocalISODate();
    if (!isValidISODate(endDate)) {
      throw new NutritionReportError('Data final inválida para o relatório nutricional.');
    }

    const [rawLogs, activePlan, prefs] = await Promise.all([
      this.mealLogs.listByUser(userId),
      this.profilePlans.getActivePlanByUserId(userId),
      this.preferences ? this.preferences.getPreferences() : Promise.resolve(null),
    ]);

    const logs = this.catalogSources
      ? await enrichLegacyMealLogsQuality(userId, rawLogs, this.catalogSources)
      : rawLogs;

    const target = activePlan
      ? {
          targetCalories: activePlan.targetCalories,
          proteinG: activePlan.proteinG,
          carbsG: activePlan.carbsG,
          fatG: activePlan.fatG,
        }
      : null;

    const report = buildNutritionReport({
      logs,
      target,
      period: options.period,
      endDate,
      includePartialDaysInAverages: options.includePartialDaysInAverages ?? false,
      qualityGoals: prefs?.nutritionQualityGoalsByUser?.[userId] ?? null,
    });

    return { report, activePlan };
  }
}
