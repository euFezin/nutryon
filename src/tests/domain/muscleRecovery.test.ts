import { describe, expect, it } from 'vitest';
import {
  buildMuscleBalanceSummary,
  buildMusclePerformanceSummary,
  estimateRecoveryImpactLabels,
  resolveEntryMuscleGroups,
} from '@/domain/exercises/muscleRecovery';
import type { ExerciseEntry } from '@/domain/types';

function makeEntry(overrides: Partial<ExerciseEntry>): ExerciseEntry {
  return {
    id: `ex-${Math.random().toString(36).slice(2)}`,
    userId: 'user-1',
    date: '2026-12-15',
    source: 'compendium_2024',
    compendiumCode: '02054',
    customExerciseId: null,
    name: 'Musculação (treino geral / hipertrofia)',
    category: 'strength',
    intensity: 'moderate',
    met: 5.0,
    durationMinutes: 60,
    distanceKm: null,
    weightKgUsed: 78,
    weightSource: 'weight_log',
    estimatedKcal: 390,
    notes: '',
    createdAt: '2026-12-15T12:00:00.000Z',
    updatedAt: '2026-12-15T12:00:00.000Z',
    ...overrides,
  };
}

describe('muscleRecovery (v1.27.0 — 21 subgrupos + retrocompatibilidade)', () => {
  it('prioriza muscleGroups explícitos e faz leitura retroativa das tags legadas em notes', () => {
    expect(
      resolveEntryMuscleGroups({
        muscleGroups: ['chest', 'triceps', 'chest'],
        notes: 'Pernas',
      }),
    ).toEqual(['chest', 'triceps']);

    expect(resolveEntryMuscleGroups({ muscleGroups: ['quads', 'upper_chest'] })).toEqual([
      'quads',
      'upper_chest',
    ]);

    expect(resolveEntryMuscleGroups({ notes: 'Peito / Tríceps' })).toEqual(['chest', 'triceps']);
    expect(resolveEntryMuscleGroups({ notes: 'Costas / Bíceps' })).toEqual(['back', 'biceps']);
    expect(resolveEntryMuscleGroups({ notes: 'Pernas' })).toEqual([
      'quads',
      'hamstrings',
      'glutes',
      'calves',
    ]);
    expect(resolveEntryMuscleGroups({ notes: 'Treino leve sem foco' })).toEqual([]);
  });

  it('classifica corretamente Fadiga recente (<24h), Em recuperação (24h–48h), Recuperado (>48h) e Sem registro, ignorando futuro e mantendo "quads" legado', () => {
    const today = '2026-12-15';
    const nowMs = Date.parse('2026-12-15T20:00:00.000Z');

    const entries: ExerciseEntry[] = [
      // Hoje há 8h -> Peitoral superior/inferior (via 'chest') e Tríceps em fadiga recente (<24h)
      makeEntry({
        date: '2026-12-15',
        createdAt: '2026-12-15T12:00:00.000Z',
        intensity: 'vigorous',
        muscleGroups: ['chest', 'triceps'],
      }),
      // Há 30h -> Quadríceps legado ('quads') e Posterior em recuperação (24h–48h)
      makeEntry({
        date: '2026-12-14',
        createdAt: '2026-12-14T14:00:00.000Z',
        muscleGroups: ['quads', 'hamstrings'],
      }),
      // Há 3 dias -> Dorsais e Bíceps recuperados (>48h)
      makeEntry({
        date: '2026-12-12',
        createdAt: '2026-12-12T15:00:00.000Z',
        muscleGroups: ['lats', 'biceps'],
      }),
      // Há 10 dias -> Glúteos fora da janela de 7d -> já recuperado com histórico prévio
      makeEntry({
        date: '2026-12-05',
        createdAt: '2026-12-05T15:00:00.000Z',
        muscleGroups: ['glutes'],
      }),
      // Data futura -> deve ser ignorada completamente
      makeEntry({
        date: '2026-12-17',
        createdAt: '2026-12-17T12:00:00.000Z',
        muscleGroups: ['calves'],
      }),
    ];

    const summary = buildMuscleBalanceSummary(entries, today, nowMs);
    expect(summary.totalGroups).toBe(19);
    expect(summary.groupsTrainedLast7Days).toBe(7); // upper_chest, lower_chest, triceps, quadriceps, hamstrings, lats, biceps
    expect(summary.totalStrengthSessionsLast7Days).toBe(3);

    const perf = buildMusclePerformanceSummary(entries, today, nowMs);
    expect(perf.simplifiedItems).toHaveLength(10);
    expect(perf.simplifiedTrainedLast7Days).toBe(6); // chest, triceps, quadriceps, posterior, back, biceps
    const bySub = new Map(perf.detailedItems.map((item) => [item.group, item]));

    expect(bySub.get('upper_chest')?.sessionsLast7Days).toBe(1);
    expect(bySub.get('upper_chest')?.activityIntensity).toBe('vigorous');
    expect(bySub.get('upper_chest')?.recoveryStatus).toBe('fatigued');
    expect(bySub.get('upper_chest')?.statusLabel).toBe('Há 8h · Fadiga recente');

    expect(bySub.get('quadriceps')?.sessionsLast7Days).toBe(1);
    expect(bySub.get('quadriceps')?.recoveryStatus).toBe('recovering');

    expect(bySub.get('lats')?.sessionsLast7Days).toBe(1);
    expect(bySub.get('lats')?.recoveryStatus).toBe('ready');

    expect(bySub.get('glutes')?.sessionsLast7Days).toBe(0);
    expect(bySub.get('glutes')?.recoveryStatus).toBe('ready');

    expect(bySub.get('calves')?.sessionsLast7Days).toBe(0);
    expect(bySub.get('calves')?.lastTrainedDate).toBeNull();
    expect(bySub.get('calves')?.recoveryStatus).toBe('untrained');

    expect(estimateRecoveryImpactLabels(['chest', 'quads'])).toEqual([
      'Peitoral médio e superior',
      'Peitoral inferior',
      'Quadríceps',
    ]);
  });
});
