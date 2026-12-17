import { describe, expect, it } from 'vitest';
import {
  buildLast7DaysConsistency,
  estimateStepsCalories,
  formatStepsBurnLabel,
} from '@/domain/habits/stepCalories';
import type { DailyHabitRecord } from '@/domain/types';

describe('stepCalories (v1.19.0)', () => {
  it('calcula gasto calórico por passos com peso corporal usando 0,0005 kcal × peso × passos', () => {
    const result = estimateStepsCalories(4200, 80);
    expect(result).toEqual({
      kcal: 168,
      usedFallback: false,
      weightKg: 80,
    });
    expect(formatStepsBurnLabel(result.kcal)).toBe('~168 kcal gastas');
  });

  it('usa fallback transparente de 0,04 kcal/passo quando não há peso cadastrado', () => {
    const result = estimateStepsCalories(5000, null);
    expect(result).toEqual({
      kcal: 200,
      usedFallback: true,
      weightKg: null,
    });
  });

  it('retorna 0 kcal para zero ou valores negativos de passos', () => {
    expect(estimateStepsCalories(0, 75)).toEqual({
      kcal: 0,
      usedFallback: false,
      weightKg: 75,
    });
    expect(estimateStepsCalories(-100, null)).toEqual({
      kcal: 0,
      usedFallback: false,
      weightKg: null,
    });
  });

  it('constrói consistência dos últimos 7 dias destacando dias ativos e data selecionada', () => {
    const records: DailyHabitRecord[] = [
      {
        id: 'u1:2026-12-15',
        userId: 'u1',
        date: '2026-12-15',
        waterMl: 1500,
        sleepHours: 7.5,
        steps: 0,
        updatedAt: '2026-12-15T20:00:00.000Z',
      },
      {
        id: 'u1:2026-12-17',
        userId: 'u1',
        date: '2026-12-17',
        waterMl: 0,
        sleepHours: null,
        steps: 3500,
        updatedAt: '2026-12-17T10:00:00.000Z',
      },
    ];

    const days = buildLast7DaysConsistency(records, '2026-12-17', '2026-12-17');
    expect(days).toHaveLength(7);
    expect(days[0].date).toBe('2026-12-11');
    expect(days[6].date).toBe('2026-12-17');
    expect(days[6].isSelected).toBe(true);
    expect(days[6].isActive).toBe(true);
    expect(days[6].completedCount).toBe(1);

    const dec15 = days.find((d) => d.date === '2026-12-15')!;
    expect(dec15.isActive).toBe(true);
    expect(dec15.completedCount).toBe(2);

    const dec16 = days.find((d) => d.date === '2026-12-16')!;
    expect(dec16.isActive).toBe(false);
    expect(dec16.completedCount).toBe(0);
  });
});
