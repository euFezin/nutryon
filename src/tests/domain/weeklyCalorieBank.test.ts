import { describe, expect, it } from 'vitest';
import {
  calculateWeeklyCalorieSchedule,
  resolveDailyNutritionPlan,
} from '@/domain/metabolic/weeklyCalorieBank';
import type { NutritionPlan } from '@/domain/types';

const BASE_PLAN: NutritionPlan = {
  id: 'plan-1',
  userId: 'user-1',
  name: 'Equilíbrio diário',
  goal: 'maintenance',
  strategyKey: 'maintenance_balanced',
  bmrKcal: 1700,
  tdeeKcal: 2400,
  targetCalories: 2100,
  proteinG: 150,
  carbsG: 225,
  fatG: 67,
  explanation: 'Plano base',
  createdAt: '2026-12-01T10:00:00.000Z',
};

describe('weeklyCalorieBank', () => {
  it('redistribui até 3 dias flexíveis preservando soma semanal exata e proteína', () => {
    // 3 dias flexíveis (Dom=0, Sex=5, Sáb=6) com +400 kcal cada
    const schedule = calculateWeeklyCalorieSchedule(BASE_PLAN, 'male', [0, 5, 6], 400);

    expect(schedule.isActive).toBe(true);
    expect(schedule.flexDays).toEqual([0, 5, 6]);
    expect(schedule.clampedBySafetyFloor).toBe(false);

    const sumWeekly = schedule.days.reduce((acc, day) => acc + day.targetCalories, 0);
    expect(sumWeekly).toBe(BASE_PLAN.targetCalories * 7);

    // Todos os dias mantêm proteína fixa e dias normais >= piso de segurança (1500 masculino)
    for (const day of schedule.days) {
      expect(day.proteinG).toBe(BASE_PLAN.proteinG);
      expect(day.targetCalories).toBeGreaterThanOrEqual(1500);
      if (day.isFlexDay) {
        expect(day.targetCalories).toBe(2500);
      } else {
        expect(day.targetCalories).toBe(1800);
      }
    }
  });

  it('limita o desconto para nunca violar o piso calórico seguro feminino (1200 kcal)', () => {
    const lowPlan: NutritionPlan = {
      ...BASE_PLAN,
      targetCalories: 1350,
      proteinG: 110,
      carbsG: 120,
      fatG: 48,
    };

    // 3 dias pedindo +600 = 1800 kcal extra -> max desconto nos 4 normais = 4 * (1350 - 1200) = 600 kcal
    const schedule = calculateWeeklyCalorieSchedule(lowPlan, 'female', [0, 5, 6], 600);
    expect(schedule.clampedBySafetyFloor).toBe(true);
    expect(schedule.effectiveTotalPoolKcal).toBe(600);
    for (const day of schedule.days) {
      expect(day.targetCalories).toBeGreaterThanOrEqual(1200);
    }
    const sumWeekly = schedule.days.reduce((acc, day) => acc + day.targetCalories, 0);
    expect(sumWeekly).toBe(lowPlan.targetCalories * 7);
  });

  it('resolve o plano ajustado conforme a data ISO local', () => {
    // 2026-12-19 é Sábado (dayIndex 6) e 2026-12-16 é Quarta (dayIndex 3)
    const flexSaturday = resolveDailyNutritionPlan(BASE_PLAN, 'male', '2026-12-19', [6], 300);
    const normalWednesday = resolveDailyNutritionPlan(BASE_PLAN, 'male', '2026-12-16', [6], 300);

    expect(flexSaturday?.targetCalories).toBe(2400);
    expect(flexSaturday?.flexContext.isFlexDay).toBe(true);
    expect(normalWednesday?.targetCalories).toBe(2050);
    expect(normalWednesday?.flexContext.isFlexDay).toBe(false);
  });
});
