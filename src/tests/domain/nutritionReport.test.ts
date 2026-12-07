import { describe, expect, it } from 'vitest';
import {
  buildNutritionReport,
  classifyDayRecordQuality,
} from '@/domain/reports/nutritionReport';
import type { DailyMealLog } from '@/domain/types';

function makeLog(
  date: string,
  meals: Array<{ kcal: number; proteinG: number; carbsG: number; fatG: number }>,
): DailyMealLog {
  return {
    id: `u1:${date}`,
    userId: 'u1',
    date,
    meals: meals.map((m, idx) => ({
      id: `m-${idx}`,
      name: `Refeição ${idx + 1}`,
      slot: 'custom',
      items: [
        {
          id: `i-${idx}`,
          foodId: 'taco-1',
          foodSource: 'taco',
          foodName: 'Alimento teste',
          grams: 100,
          kcal: m.kcal,
          proteinG: m.proteinG,
          carbsG: m.carbsG,
          fatG: m.fatG,
          addedAt: `${date}T12:00:00.000Z`,
        },
      ],
    })),
    updatedAt: `${date}T12:00:00.000Z`,
  };
}

describe('nutritionReport (v1.5.0)', () => {
  it('classifica dias sem registros, parciais (heurística), aparentemente completos e suporta fechamento manual futuro', () => {
    expect(
      classifyDayRecordQuality({
        totals: { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 },
        itemCount: 0,
        mealsWithItems: 0,
        targetCalories: 2000,
      }).quality,
    ).toBe('empty');

    const partialWithTarget = classifyDayRecordQuality({
      totals: { kcal: 700, proteinG: 40, carbsG: 80, fatG: 20 },
      itemCount: 2,
      mealsWithItems: 1,
      targetCalories: 2000,
    });
    expect(partialWithTarget.quality).toBe('partial_heuristic');
    expect(partialWithTarget.reason).toBe('below_half_calorie_target');

    const completeWithTarget = classifyDayRecordQuality({
      totals: { kcal: 1950, proteinG: 150, carbsG: 210, fatG: 55 },
      itemCount: 5,
      mealsWithItems: 3,
      targetCalories: 2000,
    });
    expect(completeWithTarget.quality).toBe('apparently_complete');

    const partialNoTarget = classifyDayRecordQuality({
      totals: { kcal: 600, proteinG: 30, carbsG: 70, fatG: 15 },
      itemCount: 1,
      mealsWithItems: 1,
      targetCalories: null,
    });
    expect(partialNoTarget.quality).toBe('partial_heuristic');
    expect(partialNoTarget.reason).toBe('single_meal_without_target');

    const manualClosed = classifyDayRecordQuality({
      totals: { kcal: 700, proteinG: 40, carbsG: 80, fatG: 20 },
      itemCount: 2,
      mealsWithItems: 1,
      targetCalories: 2000,
      manualClosed: true,
    });
    expect(manualClosed.quality).toBe('apparently_complete');
    expect(manualClosed.confirmationSource).toBe('manual_closed');
  });

  it('calcula médias semanais excluindo dias vazios e separando dias parciais por padrão', () => {
    const logs: DailyMealLog[] = [
      makeLog('2026-12-05', [
        { kcal: 1000, proteinG: 80, carbsG: 100, fatG: 30 },
        { kcal: 1000, proteinG: 70, carbsG: 110, fatG: 30 },
      ]), // 2000 kcal -> apparently_complete (within ±10% of 2000)
      makeLog('2026-12-06', [
        { kcal: 1100, proteinG: 90, carbsG: 110, fatG: 30 },
        { kcal: 1100, proteinG: 90, carbsG: 110, fatG: 30 },
      ]), // 2200 kcal -> apparently_complete (within ±10% of 2000)
      makeLog('2026-12-07', [{ kcal: 400, proteinG: 20, carbsG: 50, fatG: 10 }]), // 400 kcal < 50% -> partial_heuristic
    ];

    const target = { targetCalories: 2000, proteinG: 160, carbsG: 220, fatG: 60 };

    const defaultReport = buildNutritionReport({
      logs,
      target,
      period: '7d',
      endDate: '2026-12-07',
      includePartialDaysInAverages: false,
    });

    expect(defaultReport.totalDays).toBe(7);
    expect(defaultReport.counts).toEqual({
      emptyDays: 4,
      partialDays: 1,
      apparentlyCompleteDays: 2,
      loggedDays: 3,
    });
    expect(defaultReport.effectiveDayCount).toBe(2);
    expect(defaultReport.effectiveAverages?.kcal).toBe(2100);
    expect(defaultReport.effectiveAverages?.proteinG).toBe(165);
    expect(defaultReport.comparison?.kcal.delta).toBe(100);
    expect(defaultReport.comparison?.kcal.percentOfTarget).toBe(105);
    expect(defaultReport.daysWithinTargetBand).toBe(2);

    // Quando o usuário opta por incluir dias parciais nas médias
    const withPartial = buildNutritionReport({
      logs,
      target,
      period: '7d',
      endDate: '2026-12-07',
      includePartialDaysInAverages: true,
    });
    expect(withPartial.effectiveDayCount).toBe(3);
    expect(withPartial.effectiveAverages?.kcal).toBe(Math.round((2000 + 2200 + 400) / 3));
  });

  it('gera janela mensal completa de 30 dias em ordem cronológica crescente', () => {
    const report = buildNutritionReport({
      logs: [],
      target: null,
      period: '30d',
      endDate: '2026-12-07',
    });

    expect(report.totalDays).toBe(30);
    expect(report.days).toHaveLength(30);
    expect(report.days[0].date).toBe('2026-11-08');
    expect(report.days[29].date).toBe('2026-12-07');
    expect(report.effectiveAverages).toBeNull();
  });
});
