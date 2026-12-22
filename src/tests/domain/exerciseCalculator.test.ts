import { describe, expect, it } from 'vitest';
import {
  EXERCISE_BOUNDS,
  EXERCISE_CATEGORIES,
  EXERCISE_CATEGORY_SET,
  EXERCISE_INTENSITY_SET,
  calculateExerciseKcal,
  estimateExerciseDetailMetrics,
  getCompendiumCatalog,
  getCompendiumExerciseByCode,
  getDeduplicatedPickerExercises,
  resolveExerciseWeight,
  searchCompendiumExercises,
  validateExerciseDistance,
  validateExerciseDuration,
  validateExerciseMet,
} from '@/domain/exercises/exerciseCalculator';
import type { PhysicalProfile, WeightEntry } from '@/domain/types';

describe('exerciseCalculator & catálogo 2024 Adult Compendium (Etapa 1 — v1.13.0)', () => {
  it('mantém integridade estrutural das 75 atividades curadas do Compendium 2024', () => {
    const catalog = getCompendiumCatalog();
    expect(catalog.length).toBeGreaterThanOrEqual(60);
    expect(catalog.length).toBeLessThanOrEqual(90);
    expect(catalog.length).toBe(75);

    const seenCodes = new Set<string>();
    const seenIds = new Set<string>();
    const coveredCategories = new Set<string>();

    for (const item of catalog) {
      expect(item.compendiumCode).toMatch(/^\d{5}$/);
      expect(seenCodes.has(item.compendiumCode)).toBe(false);
      seenCodes.add(item.compendiumCode);

      expect(item.id).toBe(`comp-${item.compendiumCode}`);
      expect(seenIds.has(item.id)).toBe(false);
      seenIds.add(item.id);

      expect(EXERCISE_CATEGORY_SET.has(item.category)).toBe(true);
      coveredCategories.add(item.category);

      expect(EXERCISE_INTENSITY_SET.has(item.intensity)).toBe(true);
      expect(item.namePtBr.trim().length).toBeGreaterThan(2);
      expect(item.originalDescriptionEn.trim().length).toBeGreaterThan(2);
      expect(item.met).toBeGreaterThanOrEqual(EXERCISE_BOUNDS.minMet);
      expect(item.met).toBeLessThanOrEqual(EXERCISE_BOUNDS.maxMet);
    }

    // Todas as 9 categorias devem estar cobertas
    expect(coveredCategories.size).toBe(EXERCISE_CATEGORIES.length);

    // Amostra de valores exatos verificados do Compendium 2024
    expect(getCompendiumExerciseByCode('02054')?.met).toBe(3.5);
    expect(getCompendiumExerciseByCode('02050')?.met).toBe(6.0);
    expect(getCompendiumExerciseByCode('17190')?.met).toBe(3.8);
    expect(getCompendiumExerciseByCode('12030')?.met).toBe(8.5);
    expect(getCompendiumExerciseByCode('15430')?.met).toBe(10.3);
  });

  it('calcula gasto energético exatamente pela fórmula MET × peso × (min / 60)', () => {
    // 6.0 MET × 80 kg × (45 / 60) = 360 kcal
    expect(calculateExerciseKcal(6.0, 80, 45)).toBe(360);
    // 3.8 MET × 72.5 kg × (30 / 60) = 137.75 → 138 kcal
    expect(calculateExerciseKcal(3.8, 72.5, 30)).toBe(138);
    // Sem peso ou sem MET nunca inventa estimativa
    expect(calculateExerciseKcal(6.0, null, 45)).toBeNull();
    expect(calculateExerciseKcal(null, 80, 45)).toBeNull();
    expect(calculateExerciseKcal(6.0, 80, 0)).toBeNull();
  });

  it('resolve peso na cascata: manual > pesagem <= data > última pesagem > perfil > missing', () => {
    const weightEntries: WeightEntry[] = [
      {
        id: 'u:2026-12-01',
        userId: 'u',
        date: '2026-12-01',
        weightKg: 82.0,
        notes: null,
        createdAt: '2026-12-01T08:00:00.000Z',
        updatedAt: '2026-12-01T08:00:00.000Z',
      },
      {
        id: 'u:2026-12-10',
        userId: 'u',
        date: '2026-12-10',
        weightKg: 79.4,
        notes: null,
        createdAt: '2026-12-10T08:00:00.000Z',
        updatedAt: '2026-12-10T08:00:00.000Z',
      },
    ];

    const profile: PhysicalProfile = {
      id: 'profile-u',
      userId: 'u',
      sex: 'male',
      ageYears: 28,
      weightKg: 84,
      heightCm: 178,
      activityLevel: 'moderate',
      goal: 'cutting',
      initialWeightKg: 84,
      targetWeightKg: 78,
      waterGoalMl: 2800,
      updatedAt: '2026-12-01T08:00:00.000Z',
    };

    expect(
      resolveExerciseWeight({
        exerciseDate: '2026-12-05',
        weightEntries,
        profile,
        manualWeightKg: 77.5,
      }),
    ).toEqual({ weightKg: 77.5, source: 'manual' });

    // Para 2026-12-05, usa a pesagem de 2026-12-01 (não a futura de 2026-12-10)
    expect(
      resolveExerciseWeight({
        exerciseDate: '2026-12-05',
        weightEntries,
        profile,
      }),
    ).toEqual({ weightKg: 82.0, source: 'weight_log' });

    // Para 2026-12-12, usa a pesagem mais recente (2026-12-10)
    expect(
      resolveExerciseWeight({
        exerciseDate: '2026-12-12',
        weightEntries,
        profile,
      }),
    ).toEqual({ weightKg: 79.4, source: 'weight_log' });

    // Sem pesagens, cai no perfil físico
    expect(
      resolveExerciseWeight({
        exerciseDate: '2026-12-12',
        weightEntries: [],
        profile,
      }),
    ).toEqual({ weightKg: 84, source: 'profile' });

    // Sem pesagens nem perfil, retorna missing (nunca inventa peso fictício)
    expect(
      resolveExerciseWeight({
        exerciseDate: '2026-12-12',
        weightEntries: [],
        profile: null,
      }),
    ).toEqual({ weightKg: null, source: 'missing' });
  });

  it('busca atividades por nome sem acentos, sinônimos, código e categoria', () => {
    const musculacao = searchCompendiumExercises({ query: 'musculacao', category: 'strength' });
    expect(musculacao.some((item) => item.compendiumCode === '02054')).toBe(true);
    expect(musculacao.every((item) => item.category === 'strength')).toBe(true);

    const jiuJitsu = searchCompendiumExercises({ query: 'jiu jitsu' });
    expect(jiuJitsu.some((item) => item.compendiumCode === '15430')).toBe(true);

    const byCode = searchCompendiumExercises({ query: '17190' });
    expect(byCode).toHaveLength(1);
    expect(byCode[0].compendiumCode).toBe('17190');
  });

  it('valida limites de duração, distância e MET', () => {
    expect(validateExerciseDuration(45)).toBeNull();
    expect(validateExerciseDuration(0)).not.toBeNull();
    expect(validateExerciseDuration(900)).not.toBeNull();

    expect(validateExerciseDistance(null)).toBeNull();
    expect(validateExerciseDistance(5.2)).toBeNull();
    expect(validateExerciseDistance(0)).not.toBeNull();

    expect(validateExerciseMet(null)).toBeNull();
    expect(validateExerciseMet(6.0)).toBeNull();
    expect(validateExerciseMet(30)).not.toBeNull();
  });

  it('estima métricas analíticas de exercício por minuto, FC e impacto sem til (~)', () => {
    const metrics = estimateExerciseDetailMetrics({
      met: 7.5,
      weightKg: 80,
      durationMinutes: 45,
      intensity: 'moderate',
      category: 'running',
      birthDate: '1996-01-01',
      referenceDate: '2026-12-22',
      dailyTargetKcal: 2500,
    });
    expect(metrics.kcal).toBe(450);
    expect(metrics.kcalPerMin).toBe(10);
    expect(metrics.effortScore).toBe(6);
    expect(metrics.estimatedHrLabel).toMatch(/bpm$/);
    expect(metrics.goalImpactPct).toBe(18);
    expect(metrics.categoryTypeLabel).toBe('Cardio Aeróbico');
  });

  it('mescla variações redundantes de intensidade no seletor sem alterar o catálogo oficial (75 itens)', () => {
    const full = getCompendiumCatalog();
    expect(full).toHaveLength(75);

    const deduped = getDeduplicatedPickerExercises(full);
    expect(deduped.length).toBeLessThan(full.length);

    const strengthMatches = deduped.filter(
      (item) => item.category === 'strength' && item.namePtBr.toLowerCase().includes('muscula'),
    );
    expect(strengthMatches.map((m) => m.namePtBr)).toEqual([
      'Musculação',
      'Musculação em circuito / bi-set ou super-set',
    ]);
    expect(getCompendiumExerciseByCode('02054')).not.toBeNull();
    expect(getCompendiumExerciseByCode('02050')).not.toBeNull();
  });
});
