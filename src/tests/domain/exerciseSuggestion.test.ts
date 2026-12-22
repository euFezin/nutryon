import { describe, expect, it } from 'vitest';
import { buildDailyExerciseSuggestion } from '@/domain/exercises/exerciseSuggestion';
import type { CompendiumExerciseItem, ExerciseEntry } from '@/domain/types';

function makeEntry(overrides: Partial<ExerciseEntry>): ExerciseEntry {
  return {
    id: `ex-${Math.random().toString(36).slice(2)}`,
    userId: 'user-1',
    date: '2026-12-10',
    source: 'compendium_2024',
    compendiumCode: '02054',
    customExerciseId: null,
    name: 'Musculação',
    category: 'strength',
    intensity: 'moderate',
    met: 5,
    durationMinutes: 45,
    distanceKm: null,
    weightKgUsed: 75,
    weightSource: 'weight_log',
    estimatedKcal: 281,
    notes: '',
    createdAt: '2026-12-10T10:00:00.000Z',
    updatedAt: '2026-12-10T10:00:00.000Z',
    ...overrides,
  };
}

const sampleCatalog: CompendiumExerciseItem[] = [
  {
    id: 'comp-02054',
    compendiumCode: '02054',
    category: 'strength',
    namePtBr: 'Musculação (treino geral)',
    originalDescriptionEn: 'Weight lifting',
    met: 5,
    intensity: 'moderate',
    supportsDistance: false,
    searchAliases: [],
  },
  {
    id: 'comp-12050',
    compendiumCode: '12050',
    category: 'running',
    namePtBr: 'Corrida moderada',
    originalDescriptionEn: 'Running',
    met: 9.3,
    intensity: 'vigorous',
    supportsDistance: true,
    searchAliases: [],
  },
];

describe('exerciseSuggestion (v1.27.0)', () => {
  it('oferece sugestão neutra para quem só faz cardio ou não tem histórico muscular', () => {
    const cardioOnly = buildDailyExerciseSuggestion({
      entries: [makeEntry({ category: 'running', muscleGroups: [] })],
      customExercises: [],
      compendiumCatalog: sampleCatalog,
      favoriteExerciseIds: [],
      todayIso: '2026-12-15',
      nowMs: Date.parse('2026-12-15T12:00:00.000Z'),
    });

    expect(cardioOnly.hasMuscularHistory).toBe(false);
    expect(cardioOnly.headline).toBe('Movimente-se no seu ritmo');
  });

  it('prioriza foco recuperado há mais tempo e combina com exercício favorito', () => {
    const suggestion = buildDailyExerciseSuggestion({
      entries: [
        makeEntry({
          date: '2026-12-15',
          createdAt: '2026-12-15T09:00:00.000Z',
          muscleGroups: ['upper_chest', 'triceps'],
        }),
        makeEntry({
          date: '2026-12-11',
          createdAt: '2026-12-11T10:00:00.000Z',
          muscleGroups: ['lats', 'biceps'],
        }),
      ],
      customExercises: [],
      compendiumCatalog: sampleCatalog,
      favoriteExerciseIds: ['comp-02054'],
      todayIso: '2026-12-15',
      nowMs: Date.parse('2026-12-15T15:00:00.000Z'),
    });

    expect(suggestion.hasMuscularHistory).toBe(true);
    expect(suggestion.headline).toContain('Costas');
    expect(suggestion.favoriteActivityId).toBe('comp-02054');
    expect(suggestion.reason).toContain('Musculação');
  });

  it('respeita dia de descanso programado na rotina semanal', () => {
    const restSuggestion = buildDailyExerciseSuggestion({
      entries: [],
      customExercises: [],
      compendiumCatalog: sampleCatalog,
      favoriteExerciseIds: [],
      todayIso: '2026-12-15',
      routineDayPlan: { kind: 'rest' },
    });

    expect(restSuggestion.isRestDay).toBe(true);
    expect(restSuggestion.headline).toContain('Descanso programado');
  });
});
