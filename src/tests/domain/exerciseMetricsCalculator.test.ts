import { describe, expect, it } from 'vitest';
import {
  buildExerciseMetricsSummary,
  formatExerciseDuration,
} from '@/domain/exercises/exerciseMetricsCalculator';
import type { ExerciseEntry } from '@/domain/types';

function makeEntry(overrides: Partial<ExerciseEntry> & Pick<ExerciseEntry, 'id' | 'date'>): ExerciseEntry {
  return {
    userId: 'user-1',
    source: 'compendium_2024',
    compendiumCode: '02050',
    customExerciseId: null,
    name: 'Musculação vigorosa / treino de força intenso',
    category: 'strength',
    intensity: 'vigorous',
    met: 6.0,
    durationMinutes: 60,
    distanceKm: null,
    weightKgUsed: 80,
    weightSource: 'weight_log',
    estimatedKcal: 480,
    notes: '',
    createdAt: `${overrides.date}T10:00:00.000Z`,
    updatedAt: `${overrides.date}T10:00:00.000Z`,
    ...overrides,
  };
}

describe('exerciseMetricsCalculator (Etapa 2 — v1.13.0)', () => {
  it('trata períodos vazios com proteção total contra divisão por zero', () => {
    const summary = buildExerciseMetricsSummary({
      entries: [],
      period: '7d',
      endDate: '2026-12-14',
    });

    expect(summary.startDate).toBe('2026-12-08');
    expect(summary.endDate).toBe('2026-12-14');
    expect(summary.totalDays).toBe(7);
    expect(summary.hasAnyExerciseData).toBe(false);
    expect(summary.sessionsCount).toBe(0);
    expect(summary.activeDays).toBe(0);
    expect(summary.consistencyRatePct).toBe(0);
    expect(summary.totalDurationMinutes).toBe(0);
    expect(summary.averageDurationPerSessionMinutes).toBeNull();
    expect(summary.averageDurationPerActiveDayMinutes).toBeNull();
    expect(summary.averageSessionsPerWeek).toBe(0);
    expect(summary.averageActiveDaysPerWeek).toBe(0);
    expect(summary.totalEstimatedKcal).toBe(0);
    expect(summary.averageEstimatedKcalPerSession).toBeNull();
    expect(summary.categoryDistribution).toEqual([]);
    expect(summary.weeklyBuckets).toHaveLength(1);
    expect(summary.weeklyBuckets[0].sessionsCount).toBe(0);
  });

  it('consolida múltiplos treinos no mesmo dia, ignora datas futuras e sessões sem estimativa não distorcem a média calórica', () => {
    const entries: ExerciseEntry[] = [
      // Fora da janela 7d (anterior a 2026-12-08) -> ignorado
      makeEntry({ id: 'old', date: '2026-12-07', durationMinutes: 50, estimatedKcal: 400 }),
      // Data futura -> ignorado
      makeEntry({ id: 'future', date: '2026-12-15', durationMinutes: 90, estimatedKcal: 720 }),
      // 2 sessões no mesmo dia (2026-12-10)
      makeEntry({
        id: 's1',
        date: '2026-12-10',
        category: 'strength',
        durationMinutes: 60,
        estimatedKcal: 480,
      }),
      makeEntry({
        id: 's2',
        date: '2026-12-10',
        category: 'walking',
        compendiumCode: '17190',
        name: 'Caminhada moderada',
        durationMinutes: 30,
        distanceKm: 2.5,
        weightKgUsed: null,
        weightSource: 'missing',
        estimatedKcal: null,
      }),
      // 1 sessão em 2026-12-13
      makeEntry({
        id: 's3',
        date: '2026-12-13',
        category: 'running',
        compendiumCode: '12050',
        name: 'Corrida ritmo constante',
        durationMinutes: 45,
        distanceKm: 7.5,
        estimatedKcal: 558,
      }),
    ];

    const summary = buildExerciseMetricsSummary({
      entries,
      period: '7d',
      endDate: '2026-12-14',
    });

    expect(summary.hasAnyExerciseData).toBe(true);
    expect(summary.sessionsCount).toBe(3);
    expect(summary.activeDays).toBe(2); // 2026-12-10 e 2026-12-13
    expect(summary.consistencyRatePct).toBe(28.6);
    expect(summary.totalDurationMinutes).toBe(135);
    expect(summary.averageDurationPerSessionMinutes).toBe(45);
    expect(summary.averageDurationPerActiveDayMinutes).toBe(67.5);
    expect(summary.averageSessionsPerWeek).toBe(3);
    expect(summary.averageActiveDaysPerWeek).toBe(2);
    expect(summary.totalDistanceKm).toBe(10);
    expect(summary.totalEstimatedKcal).toBe(480 + 558);
    expect(summary.sessionsWithEstimate).toBe(2);
    expect(summary.sessionsWithoutEstimate).toBe(1);
    // Média calórica considera apenas as 2 sessões com estimativa: (480 + 558) / 2 = 519
    expect(summary.averageEstimatedKcalPerSession).toBe(519);

    // Distribuição ordenada por tempo total decrescente: strength (60) > running (45) > walking (30)
    expect(summary.categoryDistribution.map((c) => c.category)).toEqual([
      'strength',
      'running',
      'walking',
    ]);
    expect(summary.categoryDistribution[0].durationSharePct).toBe(44.4);
    expect(summary.categoryDistribution[1].durationSharePct).toBe(33.3);
    expect(summary.categoryDistribution[2].durationSharePct).toBe(22.2);
  });

  it('lida corretamente com viradas de mês/ano nas janelas de 30d e 90d e gera blocos semanais', () => {
    const entries: ExerciseEntry[] = [
      // Virada de ano: referência 2026-01-05 -> 30d começa em 2025-12-07
      makeEntry({ id: 'dec-out', date: '2025-12-06', durationMinutes: 30, estimatedKcal: 200 }),
      makeEntry({ id: 'dec-in', date: '2025-12-07', durationMinutes: 40, estimatedKcal: 320 }),
      makeEntry({ id: 'dec-31', date: '2025-12-31', durationMinutes: 50, estimatedKcal: 400 }),
      makeEntry({ id: 'jan-05', date: '2026-01-05', durationMinutes: 60, estimatedKcal: 480 }),
    ];

    const summary30 = buildExerciseMetricsSummary({
      entries,
      period: '30d',
      endDate: '2026-01-05',
    });

    expect(summary30.startDate).toBe('2025-12-07');
    expect(summary30.endDate).toBe('2026-01-05');
    expect(summary30.sessionsCount).toBe(3);
    expect(summary30.totalDurationMinutes).toBe(150);
    // 30 dias -> 4 semanas de 7 dias + 1 bloco final de 2 dias = 5 blocos
    expect(summary30.weeklyBuckets).toHaveLength(5);
    expect(summary30.weeklyBuckets[0].startDate).toBe('2025-12-07');
    expect(summary30.weeklyBuckets[4].endDate).toBe('2026-01-05');
    expect(summary30.weeklyBuckets[4].totalDays).toBe(2);

    const summary90 = buildExerciseMetricsSummary({
      entries,
      period: '90d',
      endDate: '2026-01-05',
    });

    expect(summary90.totalDays).toBe(90);
    expect(summary90.sessionsCount).toBe(4);
    expect(summary90.weeklyBuckets).toHaveLength(13); // 12*7 + 6 = 90
  });

  it('formata durações em português de forma legível', () => {
    expect(formatExerciseDuration(null)).toBe('—');
    expect(formatExerciseDuration(0)).toBe('—');
    expect(formatExerciseDuration(45)).toBe('45 min');
    expect(formatExerciseDuration(60)).toBe('1h');
    expect(formatExerciseDuration(95)).toBe('1h 35min');
  });
});
