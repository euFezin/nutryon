import { describe, expect, it } from 'vitest';
import type { WeightEntry } from '@/domain/types';
import {
  buildWeightSeries,
  calculateWeightSummary,
  validateWeightKg,
  validateWeightNotes,
} from '@/domain/weight/weightAnalytics';

function makeEntry(date: string, weightKg: number, notes: string | null = null): WeightEntry {
  return {
    id: `w-${date}`,
    userId: 'user-1',
    date,
    weightKg,
    notes,
    createdAt: `${date}T08:00:00.000Z`,
    updatedAt: `${date}T08:00:00.000Z`,
  };
}

describe('weightAnalytics', () => {
  it('valida limites de peso e comprimento das observações', () => {
    expect(validateWeightKg(75.5)).toBeNull();
    expect(validateWeightKg(20)).not.toBeNull();
    expect(validateWeightKg(350)).not.toBeNull();

    expect(validateWeightNotes('Em jejum')).toBeNull();
    expect(validateWeightNotes('a'.repeat(241))).not.toBeNull();
  });

  it('calcula média móvel de 7 dias apenas quando há ao menos 3 registros na janela de calendário', () => {
    const entries = [
      makeEntry('2026-12-01', 80.0),
      makeEntry('2026-12-03', 79.4),
      makeEntry('2026-12-05', 79.1),
      // 15 dias depois: janela de 7 dias volta a ter apenas 1 registro -> null
      makeEntry('2026-12-20', 78.2),
    ];

    const series = buildWeightSeries(entries);
    expect(series.map((p) => p.movingAverage7d)).toEqual([null, null, 79.5, null]);
  });

  it('calcula diferença até a meta, variação acumulada e progresso direcional em cutting e bulking', () => {
    const entries = [
      makeEntry('2026-12-01', 80.0),
      makeEntry('2026-12-03', 79.0),
      makeEntry('2026-12-05', 78.0),
    ];

    const cuttingSummary = calculateWeightSummary(entries, {
      initialWeightKg: null, // usa primeira medição (80.0)
      targetWeightKg: 76.0,
    });

    expect(cuttingSummary.currentWeightKg).toBe(78.0);
    expect(cuttingSummary.effectiveInitialWeightKg).toBe(80.0);
    expect(cuttingSummary.differenceToGoalKg).toBe(2.0);
    expect(cuttingSummary.totalChangeKg).toBe(-2.0);
    expect(cuttingSummary.latestMovingAverage7d).toBe(79.0);
    expect(cuttingSummary.progressPercent).toBe(50);

    const bulkingSummary = calculateWeightSummary(
      [makeEntry('2026-12-01', 60.0), makeEntry('2026-12-06', 63.0)],
      { initialWeightKg: 60.0, targetWeightKg: 66.0 },
    );

    expect(bulkingSummary.differenceToGoalKg).toBe(-3.0);
    expect(bulkingSummary.totalChangeKg).toBe(3.0);
    expect(bulkingSummary.progressPercent).toBe(50);
  });
});
