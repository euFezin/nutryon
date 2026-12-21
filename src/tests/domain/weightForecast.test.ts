import { describe, expect, it } from 'vitest';
import type { WeightChartPoint } from '@/domain/weight/weightAnalytics';
import { calculateWeightGoalForecast } from '@/domain/weight/weightForecast';

function pt(date: string, weightKg: number): WeightChartPoint {
  return {
    id: date,
    date,
    weightKg,
    movingAverage7d: weightKg,
    notes: null,
  };
}

describe('calculateWeightGoalForecast', () => {
  it('retorna no_target quando não há meta configurada', () => {
    const result = calculateWeightGoalForecast([pt('2026-12-01', 82)], null);
    expect(result.status).toBe('no_target');
    expect(result.estimatedWeeks).toBeNull();
  });

  it('retorna already_reached quando o peso atual já atingiu a meta', () => {
    const result = calculateWeightGoalForecast(
      [pt('2026-12-01', 79), pt('2026-12-08', 78.1)],
      78,
    );
    expect(result.status).toBe('already_reached');
    expect(result.estimatedWeeks).toBe(0);
  });

  it('estima semanas corretamente quando a tendência acompanha a meta', () => {
    const result = calculateWeightGoalForecast(
      [pt('2026-12-01', 85), pt('2026-12-08', 84), pt('2026-12-15', 83)],
      78,
    );
    expect(result.status).toBe('on_track');
    expect(result.remainingKg).toBe(5);
    expect(result.estimatedWeeks).toBe(5);
    expect(result.label).toBe('5 semanas até alcançá-la');
  });

  it('detecta tendência na direção oposta à meta', () => {
    const result = calculateWeightGoalForecast(
      [pt('2026-12-01', 80), pt('2026-12-08', 81.2)],
      75,
    );
    expect(result.status).toBe('stalled_or_wrong_direction');
    expect(result.estimatedWeeks).toBeNull();
  });
});
