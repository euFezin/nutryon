import { describe, expect, it } from 'vitest';
import {
  DETAILED_MUSCLE_GROUPS,
  DETAILED_TO_LEGACY,
  LEGACY_MUSCLE_GROUPS,
  LEGACY_TO_DETAILED,
  MUSCLE_LABELS,
  SIMPLIFIED_MUSCLE_GROUPS,
  collapseMuscleGroupsToLegacy,
  collapseMuscleGroupsToSimplified,
  expandMuscleGroupsToDetailed,
  getMuscleDisplayLabel,
  isValidMuscleGroupKey,
} from '@/domain/exercises/muscleGroups';
import { sanitizeWeeklyExerciseRoutine } from '@/domain/types';

describe('muscleGroups (v1.28.0 — 20 padrão + 10 simplificado + retrocompatibilidade)', () => {
  it('define exatamente 20 grupos no Modo Padrão e 10 grupos no Modo Simplificado com rótulos esperados', () => {
    expect(LEGACY_MUSCLE_GROUPS).toEqual(['chest', 'back', 'shoulders', 'arms', 'core', 'legs']);
    expect(DETAILED_MUSCLE_GROUPS).toHaveLength(20);
    expect(DETAILED_MUSCLE_GROUPS).toContain('lateral_deltoids');
    expect(SIMPLIFIED_MUSCLE_GROUPS).toEqual([
      'chest',
      'back',
      'shoulders',
      'biceps',
      'triceps',
      'forearms',
      'core',
      'posterior',
      'quadriceps',
      'calves',
    ]);
    expect(SIMPLIFIED_MUSCLE_GROUPS).toHaveLength(10);

    expect(DETAILED_MUSCLE_GROUPS).not.toContain('tibialis');
    expect(DETAILED_MUSCLE_GROUPS).not.toContain('neck_traps');

    expect(getMuscleDisplayLabel('upper_chest')).toBe('Peitoral médio e superior');
    expect(getMuscleDisplayLabel('lateral_deltoids')).toBe('Deltoide medial');
    expect(getMuscleDisplayLabel('calves', false)).toBe('Panturrilha');
    expect(getMuscleDisplayLabel('calves', true)).toBe('Panturrilhas');
    expect(getMuscleDisplayLabel('posterior', true)).toBe('Posterior');

    expect(expandMuscleGroupsToDetailed(['shoulders'])).toEqual([
      'anterior_deltoids',
      'lateral_deltoids',
      'posterior_deltoids',
    ]);
    expect(
      collapseMuscleGroupsToSimplified([
        'anterior_deltoids',
        'lateral_deltoids',
        'posterior_deltoids',
      ]),
    ).toEqual(['shoulders']);

    for (const sub of DETAILED_MUSCLE_GROUPS) {
      expect(DETAILED_TO_LEGACY[sub]).toBeTruthy();
      expect(MUSCLE_LABELS[sub]).toBeTruthy();
      expect(isValidMuscleGroupKey(sub)).toBe(true);
    }

    for (const simp of SIMPLIFIED_MUSCLE_GROUPS) {
      expect(getMuscleDisplayLabel(simp, true)).toBeTruthy();
      expect(isValidMuscleGroupKey(simp)).toBe(true);
    }

    expect(LEGACY_TO_DETAILED.legs).toEqual(['quadriceps', 'hamstrings', 'glutes', 'calves']);
    expect(isValidMuscleGroupKey('quads')).toBe(true);
    expect(isValidMuscleGroupKey('tibialis')).toBe(true);
    expect(isValidMuscleGroupKey('neck_traps')).toBe(true);
    expect(isValidMuscleGroupKey('invalid_muscle')).toBe(false);
  });

  it('mantém retrocompatibilidade silenciosa de IDs legados ao expandir e colapsar', () => {
    expect(
      expandMuscleGroupsToDetailed(['quads', 'arms', 'tibialis', 'neck_traps']),
    ).toEqual(['quadriceps', 'biceps', 'triceps', 'forearms', 'calves', 'trapezius']);

    expect(expandMuscleGroupsToDetailed(['legs'])).toEqual([
      'quadriceps',
      'hamstrings',
      'glutes',
      'calves',
    ]);

    expect(
      collapseMuscleGroupsToSimplified([
        'upper_chest',
        'lower_chest',
        'quads',
        'hamstrings',
        'glutes',
        'arms',
        'tibialis',
        'neck_traps',
      ]),
    ).toEqual(['chest', 'quadriceps', 'posterior', 'biceps', 'triceps', 'forearms', 'calves', 'back']);

    expect(
      collapseMuscleGroupsToLegacy(['upper_chest', 'quads', 'biceps', 'posterior']),
    ).toEqual(['chest', 'legs', 'arms']);
  });

  it('sanitiza weeklyExerciseRoutine preservando dias de descanso, legados e removendo músculos inválidos', () => {
    const clean = sanitizeWeeklyExerciseRoutine({
      1: { kind: 'workout', muscles: ['upper_chest', 'invalid_x', 'triceps'], label: 'Push' },
      3: { kind: 'rest' },
      5: { kind: 'workout', muscles: ['quads', 'posterior'] },
      9: { kind: 'rest' },
    });

    expect(clean[1]).toEqual({ kind: 'workout', muscles: ['upper_chest', 'triceps'], label: 'Push' });
    expect(clean[3]).toEqual({ kind: 'rest' });
    expect(clean[5]).toEqual({ kind: 'workout', muscles: ['quads', 'posterior'] });
    expect((clean as Record<number, unknown>)[9]).toBeUndefined();
  });
});
