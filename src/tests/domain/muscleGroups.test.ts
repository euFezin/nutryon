import { describe, expect, it } from 'vitest';
import {
  DETAILED_MUSCLE_GROUPS,
  DETAILED_TO_LEGACY,
  LEGACY_MUSCLE_GROUPS,
  LEGACY_TO_DETAILED,
  MUSCLE_LABELS,
  collapseMuscleGroupsToLegacy,
  expandMuscleGroupsToDetailed,
  isValidMuscleGroupKey,
} from '@/domain/exercises/muscleGroups';
import { sanitizeWeeklyExerciseRoutine } from '@/domain/types';

describe('muscleGroups (v1.27.0)', () => {
  it('define exatamente 6 categorias-mãe e 21 subgrupos anatômicos com mapeamento bidirecional completo', () => {
    expect(LEGACY_MUSCLE_GROUPS).toEqual(['chest', 'back', 'shoulders', 'arms', 'core', 'legs']);
    expect(DETAILED_MUSCLE_GROUPS).toHaveLength(21);

    const coveredFromLegacy = new Set(LEGACY_MUSCLE_GROUPS.flatMap((leg) => LEGACY_TO_DETAILED[leg]));
    expect(coveredFromLegacy.size).toBe(21);

    for (const sub of DETAILED_MUSCLE_GROUPS) {
      const parent = DETAILED_TO_LEGACY[sub];
      expect(LEGACY_TO_DETAILED[parent]).toContain(sub);
      expect(MUSCLE_LABELS[sub]).toBeTruthy();
      expect(isValidMuscleGroupKey(sub)).toBe(true);
    }

    for (const leg of LEGACY_MUSCLE_GROUPS) {
      expect(MUSCLE_LABELS[leg]).toBeTruthy();
      expect(isValidMuscleGroupKey(leg)).toBe(true);
    }
    expect(isValidMuscleGroupKey('quads')).toBe(true);
    expect(isValidMuscleGroupKey('invalid_muscle')).toBe(false);
  });

  it('expande categorias-mãe e "quads" legado para subgrupos detalhados e colapsa para as 6 regiões', () => {
    expect(expandMuscleGroupsToDetailed(['chest', 'quads', 'upper_chest'])).toEqual([
      'upper_chest',
      'lower_chest',
      'quadriceps',
    ]);

    expect(
      collapseMuscleGroupsToLegacy(['upper_chest', 'lower_chest', 'quads', 'biceps', 'forearms']),
    ).toEqual(['chest', 'legs', 'arms']);
  });

  it('sanitiza weeklyExerciseRoutine preservando dias de descanso e removendo músculos inválidos', () => {
    const clean = sanitizeWeeklyExerciseRoutine({
      1: { kind: 'workout', muscles: ['upper_chest', 'invalid_x', 'triceps'], label: 'Push' },
      3: { kind: 'rest' },
      5: { kind: 'workout', muscles: ['quads'] },
      9: { kind: 'rest' },
    });

    expect(clean[1]).toEqual({ kind: 'workout', muscles: ['upper_chest', 'triceps'], label: 'Push' });
    expect(clean[3]).toEqual({ kind: 'rest' });
    expect(clean[5]).toEqual({ kind: 'workout', muscles: ['quads'] });
    expect((clean as Record<number, unknown>)[9]).toBeUndefined();
  });
});
