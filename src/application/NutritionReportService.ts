import {
  buildNutritionReport,
  type NutritionReportSummary,
  type ReportPeriod,
} from '@/domain/reports/nutritionReport';
import { isValidISODate, toLocalISODate } from '@/domain/tracker/dateUtils';
import type { ISODateString, NutritionPlan } from '@/domain/types';
import type { MealLogRepository, ProfilePlanRepository } from '@/persistence/contracts';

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

  constructor(mealLogs: MealLogRepository, profilePlans: ProfilePlanRepository) {
    this.mealLogs = mealLogs;
    this.profilePlans = profilePlans;
  }

  async getReport(
    userId: string,
    options: GetNutritionReportOptions,
  ): Promise<NutritionReportResult> {
    const endDate = options.endDate ?? toLocalISODate();
    if (!isValidISODate(endDate)) {
      throw new NutritionReportError('Data final inválida para o relatório nutricional.');
    }

    const [logs, activePlan] = await Promise.all([
      this.mealLogs.listByUser(userId),
      this.profilePlans.getActivePlanByUserId(userId),
    ]);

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
    });

    return { report, activePlan };
  }
}
