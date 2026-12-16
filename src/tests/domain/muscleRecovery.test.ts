import { describe, expect, it } from 'vitest';
import {
  buildMuscleBalanceSummary,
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

describe('muscleRecovery (Etapa 2 — v1.16.0)', () => {
  it('prioriza muscleGroups explícitos e faz leitura retroativa das tags legadas em notes', () => {
    expect(
      resolveEntryMuscleGroups({
        muscleGroups: ['chest', 'triceps', 'chest'],
        notes: 'Pernas',
      }),
    ).toEqual(['chest', 'triceps']);

    expect(resolveEntryMuscleGroups({ notes: 'Peito / Tríceps' })).toEqual(['chest', 'triceps']);
    expect(resolveEntryMuscleGroups({ notes: 'Costas / Bíceps' })).toEqual(['back', 'biceps']);
    expect(resolveEntryMuscleGroups({ notes: 'Pernas' })).toEqual([
      'quads',
      'hamstrings',
      'glutes',
      'calves',
    ]);
    expect(resolveEntryMuscleGroups({ notes: 'Upper' })).toEqual([
      'chest',
      'back',
      'shoulders',
      'biceps',
      'triceps',
    ]);
    expect(resolveEntryMuscleGroups({ notes: 'Full Body' })).toEqual([
      'chest',
      'back',
      'shoulders',
      'quads',
      'hamstrings',
      'glutes',
      'abs',
    ]);
    expect(resolveEntryMuscleGroups({ notes: 'Treino leve sem foco' })).toEqual([]);
  });

  it('classifica corretamente Em recuperação (<48h), Pronto (48h–7d) e Sem estímulo (+7d), ignorando datas futuras', () => {
    const today = '2026-12-15';
    const nowMs = Date.parse('2026-12-15T20:00:00.000Z');

    const entries: ExerciseEntry[] = [
      // Hoje há 8h -> Peito e Tríceps em recuperação
      makeEntry({
        date: '2026-12-15',
        createdAt: '2026-12-15T12:00:00.000Z',
        muscleGroups: ['chest', 'triceps'],
      }),
      // Há 3 dias -> Costas e Bíceps prontos para treinar
      makeEntry({
        date: '2026-12-12',
        createdAt: '2026-12-12T15:00:00.000Z',
        muscleGroups: ['back', 'biceps'],
      }),
      // Há 5 dias (tag legada em notes) -> Peito aparece 2x em 7 dias!
      makeEntry({
        date: '2026-12-10',
        createdAt: '2026-12-10T15:00:00.000Z',
        notes: 'Peito / Ombros',
      }),
      // Há 10 dias -> Glúteos fora da janela de 7d -> neglected (+7 dias)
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

    expect(summary.totalGroups).toBe(10);
    expect(summary.groupsTrainedLast7Days).toBe(5); // chest, triceps, back, biceps, shoulders
    expect(summary.totalStrengthSessionsLast7Days).toBe(3);

    const byGroup = new Map(summary.items.map((item) => [item.group, item]));

    expect(byGroup.get('chest')?.sessionsLast7Days).toBe(2);
    expect(byGroup.get('chest')?.status).toBe('recovering');
    expect(byGroup.get('chest')?.statusLabel).toBe('Treinado há 8h · Em recuperação');

    expect(byGroup.get('back')?.sessionsLast7Days).toBe(1);
    expect(byGroup.get('back')?.status).toBe('ready');
    expect(byGroup.get('back')?.statusLabel).toBe('Há 3 dias · Pronto para treinar');

    expect(byGroup.get('shoulders')?.sessionsLast7Days).toBe(1);
    expect(byGroup.get('shoulders')?.status).toBe('ready');

    expect(byGroup.get('glutes')?.sessionsLast7Days).toBe(0);
    expect(byGroup.get('glutes')?.status).toBe('neglected');
    expect(byGroup.get('glutes')?.statusLabel).toBe('Sem estímulo há +7 dias');

    expect(byGroup.get('calves')?.sessionsLast7Days).toBe(0);
    expect(byGroup.get('calves')?.lastTrainedDate).toBeNull();
    expect(byGroup.get('calves')?.status).toBe('neglected');
  });
});
