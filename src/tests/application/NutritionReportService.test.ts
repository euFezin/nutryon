import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NutritionReportService } from '@/application/NutritionReportService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('NutritionReportService', () => {
  let bundle: LocalPersistenceBundle;
  let reportService: NutritionReportService;
  let nutritionService: ProfileNutritionService;

  beforeEach(() => {
    bundle = createLocalPersistence(`nutryon_report_srv_${crypto.randomUUID()}`);
    reportService = new NutritionReportService(
      bundle.repositories.mealLogs,
      bundle.repositories.profilePlans,
    );
    nutritionService = new ProfileNutritionService(bundle.repositories.profilePlans);
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('agrega histórico nutricional do usuário com isolamento e compara frente à meta ativa', async () => {
    const calc = await nutritionService.calculateAndSaveProfile('user-a', {
      sex: 'male',
      ageYears: 28,
      weightKg: 78,
      heightCm: 178,
      activityLevel: 'moderate',
      goal: 'maintenance',
    });
    const plan = await nutritionService.activateCustomPlan('user-a', {
      sex: 'male',
      weightKg: 78,
      bmrKcal: calc.metrics.bmrKcal,
      tdeeKcal: calc.metrics.tdeeKcal,
      goal: 'maintenance',
      mode: 'grams',
      name: 'Meta 2000',
      proteinG: 160,
      carbsG: 205,
      fatG: 60, // 640 + 820 + 540 = 2000 kcal
    });

    await bundle.repositories.mealLogs.save({
      id: 'user-a:2026-12-06',
      userId: 'user-a',
      date: '2026-12-06',
      meals: [
        {
          id: 'meal-lunch',
          name: 'Almoço',
          slot: 'lunch',
          items: [
            {
              id: 'i1',
              foodId: 'taco-1',
              foodSource: 'taco',
              foodName: 'Almoço completo',
              grams: 500,
              kcal: 1900,
              proteinG: 150,
              carbsG: 200,
              fatG: 55,
              addedAt: '2026-12-06T13:00:00.000Z',
            },
          ],
        },
      ],
      updatedAt: '2026-12-06T13:00:00.000Z',
    });

    await bundle.repositories.mealLogs.save({
      id: 'user-a:2026-12-07',
      userId: 'user-a',
      date: '2026-12-07',
      meals: [
        {
          id: 'meal-breakfast',
          name: 'Café da manhã',
          slot: 'breakfast',
          items: [
            {
              id: 'i2',
              foodId: 'taco-2',
              foodSource: 'taco',
              foodName: 'Café rápido',
              grams: 100,
              kcal: 350,
              proteinG: 20,
              carbsG: 45,
              fatG: 10,
              addedAt: '2026-12-07T08:00:00.000Z',
            },
          ],
        },
      ],
      updatedAt: '2026-12-07T08:00:00.000Z',
    });

    const resultA = await reportService.getReport('user-a', {
      period: '7d',
      endDate: '2026-12-07',
    });
    expect(resultA.activePlan?.id).toBe(plan.id);
    expect(resultA.report.counts.apparentlyCompleteDays).toBe(1);
    expect(resultA.report.counts.partialDays).toBe(1);
    expect(resultA.report.counts.emptyDays).toBe(5);
    expect(resultA.report.effectiveAverages?.kcal).toBe(1900);

    const resultB = await reportService.getReport('user-b', {
      period: '7d',
      endDate: '2026-12-07',
    });
    expect(resultB.report.counts.loggedDays).toBe(0);
    expect(resultB.activePlan).toBeNull();
  });
});
