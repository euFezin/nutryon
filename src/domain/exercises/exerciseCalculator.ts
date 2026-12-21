import rawCompendium from '@/data/exercises/exercise-compendium.json';
import { isValidISODate } from '@/domain/tracker/dateUtils';
import type {
  CompendiumExerciseItem,
  ExerciseCategory,
  ExerciseCategoryMeta,
  ExerciseIntensity,
  ISODateString,
  MuscleGroup,
  MuscleGroupMeta,
  PhysicalProfile,
  ResolvedExerciseWeight,
  WeightEntry,
} from '@/domain/types';

export const EXERCISE_BOUNDS = {
  minDurationMinutes: 1,
  maxDurationMinutes: 720,
  minDistanceKm: 0.05,
  maxDistanceKm: 300,
  minMet: 0.9,
  maxMet: 25,
  minWeightKg: 30,
  maxWeightKg: 300,
  maxNameLength: 100,
  maxNotesLength: 300,
} as const;

export const EXERCISE_CATEGORIES: readonly ExerciseCategoryMeta[] = [
  { key: 'strength', label: 'Musculação e Força', defaultSupportsDistance: false },
  { key: 'walking', label: 'Caminhada', defaultSupportsDistance: true },
  { key: 'running', label: 'Corrida', defaultSupportsDistance: true },
  { key: 'cycling', label: 'Ciclismo', defaultSupportsDistance: true },
  { key: 'swimming', label: 'Natação e Aquáticos', defaultSupportsDistance: true },
  { key: 'sports', label: 'Esportes Coletivos e Raquete', defaultSupportsDistance: false },
  { key: 'martial_arts', label: 'Lutas e Artes Marciais', defaultSupportsDistance: false },
  { key: 'cardio_dance', label: 'Cardio, HIIT e Dança', defaultSupportsDistance: false },
  { key: 'daily_activities', label: 'Atividades Domésticas e Cotidianas', defaultSupportsDistance: false },
] as const;

export const EXERCISE_CATEGORY_SET: ReadonlySet<ExerciseCategory> = new Set(
  EXERCISE_CATEGORIES.map((category) => category.key),
);

export const EXERCISE_INTENSITY_SET: ReadonlySet<ExerciseIntensity> = new Set([
  'light',
  'moderate',
  'vigorous',
]);

/**
 * Referência opcional de MET apenas quando o usuário cria uma atividade personalizada
 * sem informar MET explícito e escolhe estimar pela intensidade percebida.
 */
export const CUSTOM_INTENSITY_REFERENCE_MET: Readonly<Record<ExerciseIntensity, number>> = {
  light: 3.0,
  moderate: 5.0,
  vigorous: 7.5,
};

export const EXERCISE_ESTIMATE_DISCLAIMER =
  'Estimativa referencial baseada na intensidade da atividade (MET) e no seu peso corporal. Valores reais variam conforme composição corporal e eficiência individual. Não altera sua meta calórica alimentar.';

export const DEFAULT_EXERCISE_WEEKLY_DAYS_GOAL = 4;

export const MUSCLE_GROUPS: readonly MuscleGroupMeta[] = [
  { key: 'chest', label: 'Peito' },
  { key: 'back', label: 'Costas' },
  { key: 'shoulders', label: 'Ombros' },
  { key: 'biceps', label: 'Bíceps' },
  { key: 'triceps', label: 'Tríceps' },
  { key: 'quads', label: 'Quadríceps' },
  { key: 'hamstrings', label: 'Posterior' },
  { key: 'glutes', label: 'Glúteos' },
  { key: 'calves', label: 'Panturrilha' },
  { key: 'abs', label: 'Abdômen' },
] as const;

export const MUSCLE_GROUP_SET: ReadonlySet<MuscleGroup> = new Set(
  MUSCLE_GROUPS.map((group) => group.key),
);

const MUSCLE_GROUP_LABELS: ReadonlyMap<MuscleGroup, string> = new Map(
  MUSCLE_GROUPS.map((group) => [group.key, group.label]),
);

export function getMuscleGroupLabel(group: MuscleGroup): string {
  return MUSCLE_GROUP_LABELS.get(group) ?? group;
}

export function normalizeMuscleGroups(groups?: readonly MuscleGroup[] | null): MuscleGroup[] {
  if (!groups || groups.length === 0) return [];
  const unique: MuscleGroup[] = [];
  const seen = new Set<MuscleGroup>();
  for (const item of groups) {
    if (MUSCLE_GROUP_SET.has(item) && !seen.has(item)) {
      seen.add(item);
      unique.push(item);
    }
  }
  return unique;
}

export function validateMuscleGroups(groups?: readonly unknown[] | null): string | null {
  if (groups === undefined || groups === null) return null;
  if (!Array.isArray(groups)) {
    return 'Lista de grupos musculares inválida.';
  }
  for (const item of groups) {
    if (typeof item !== 'string' || !MUSCLE_GROUP_SET.has(item as MuscleGroup)) {
      return 'Um ou mais grupos musculares informados são inválidos.';
    }
  }
  return null;
}

export const STRENGTH_FOCUS_TAGS = [
  'Peito / Tríceps',
  'Costas / Bíceps',
  'Pernas',
  'Ombros',
  'Upper',
  'Lower',
  'Full Body',
] as const;

export function validateExerciseWeeklyDaysGoal(days: number): string | null {
  if (!Number.isInteger(days) || days < 1 || days > 7) {
    return 'A meta semanal de treinos deve ser um número inteiro entre 1 e 7 dias.';
  }
  return null;
}

/**
 * Calcula o pace médio em min/km (ex.: "6:00 min/km") para corrida e caminhada.
 */
export function formatExercisePace(
  durationMinutes: number,
  distanceKm: number | null,
): string | null {
  if (
    distanceKm === null ||
    !Number.isFinite(durationMinutes) ||
    !Number.isFinite(distanceKm) ||
    durationMinutes <= 0 ||
    distanceKm <= 0
  ) {
    return null;
  }
  const totalSecondsPerKm = Math.round((durationMinutes * 60) / distanceKm);
  const mins = Math.floor(totalSecondsPerKm / 60);
  const secs = totalSecondsPerKm % 60;
  return `${mins}:${String(secs).padStart(2, '0')} min/km`;
}

/**
 * Calcula a velocidade média em km/h (ex.: "21,5 km/h") para ciclismo e cardio com distância.
 */
export function formatExerciseSpeedKmh(
  durationMinutes: number,
  distanceKm: number | null,
): string | null {
  if (
    distanceKm === null ||
    !Number.isFinite(durationMinutes) ||
    !Number.isFinite(distanceKm) ||
    durationMinutes <= 0 ||
    distanceKm <= 0
  ) {
    return null;
  }
  const kmh = distanceKm / (durationMinutes / 60);
  return `${kmh.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km/h`;
}

const COMPENDIUM_CATALOG: readonly CompendiumExerciseItem[] =
  rawCompendium as CompendiumExerciseItem[];

const COMPENDIUM_BY_CODE: ReadonlyMap<string, CompendiumExerciseItem> = new Map(
  COMPENDIUM_CATALOG.map((item) => [item.compendiumCode, item]),
);

const COMPENDIUM_BY_ID: ReadonlyMap<string, CompendiumExerciseItem> = new Map(
  COMPENDIUM_CATALOG.map((item) => [item.id, item]),
);

export function getCompendiumCatalog(): readonly CompendiumExerciseItem[] {
  return COMPENDIUM_CATALOG;
}

export function getCompendiumExerciseByCode(code: string): CompendiumExerciseItem | null {
  return COMPENDIUM_BY_CODE.get(code.trim()) ?? null;
}

export function getCompendiumExerciseById(id: string): CompendiumExerciseItem | null {
  return COMPENDIUM_BY_ID.get(id.trim()) ?? null;
}

export function getExerciseCategoryLabel(category: ExerciseCategory): string {
  return EXERCISE_CATEGORIES.find((item) => item.key === category)?.label ?? category;
}

export const EXERCISE_INTENSITY_LABELS: Readonly<Record<ExerciseIntensity, string>> = {
  light: 'Leve',
  moderate: 'Moderada',
  vigorous: 'Intensa',
};

export function getExerciseIntensityLabel(intensity: ExerciseIntensity): string {
  return EXERCISE_INTENSITY_LABELS[intensity] ?? intensity;
}

export function resolveAdjustedExerciseMet(
  baseMet: number | null,
  baseIntensity: ExerciseIntensity,
  selectedIntensity: ExerciseIntensity,
): number | null {
  if (baseMet === null) return null;
  if (baseIntensity === selectedIntensity) return baseMet;
  const baseRef = CUSTOM_INTENSITY_REFERENCE_MET[baseIntensity];
  const targetRef = CUSTOM_INTENSITY_REFERENCE_MET[selectedIntensity];
  const scaled = (baseMet * targetRef) / baseRef;
  const clamped = Math.min(EXERCISE_BOUNDS.maxMet, Math.max(EXERCISE_BOUNDS.minMet, scaled));
  return Math.round(clamped * 10) / 10;
}

export function normalizeExerciseSearchText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s/-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function searchCompendiumExercises(options?: {
  query?: string;
  category?: ExerciseCategory | 'all';
}): CompendiumExerciseItem[] {
  const category = options?.category ?? 'all';
  const normalizedQuery = normalizeExerciseSearchText(options?.query ?? '');
  const tokens = normalizedQuery ? normalizedQuery.split(' ') : [];

  const filtered = COMPENDIUM_CATALOG.filter((item) => {
    if (category !== 'all' && item.category !== category) {
      return false;
    }
    if (tokens.length === 0) {
      return true;
    }

    const haystack = normalizeExerciseSearchText(
      [
        item.namePtBr,
        item.originalDescriptionEn,
        item.compendiumCode,
        getExerciseCategoryLabel(item.category),
        ...item.searchAliases,
      ].join(' '),
    );

    return tokens.every((token) => haystack.includes(token));
  });

  if (tokens.length === 0) {
    return [...filtered];
  }

  return [...filtered].sort((a, b) => {
    const aName = normalizeExerciseSearchText(a.namePtBr);
    const bName = normalizeExerciseSearchText(b.namePtBr);
    const aStarts = aName.startsWith(normalizedQuery) ? 1 : 0;
    const bStarts = bName.startsWith(normalizedQuery) ? 1 : 0;
    if (aStarts !== bStarts) return bStarts - aStarts;

    const aIncludes = aName.includes(normalizedQuery) ? 1 : 0;
    const bIncludes = bName.includes(normalizedQuery) ? 1 : 0;
    if (aIncludes !== bIncludes) return bIncludes - aIncludes;

    return a.namePtBr.localeCompare(b.namePtBr, 'pt-BR');
  });
}

/**
 * Fórmula padrão do Compendium of Physical Activities:
 * kcal = MET × peso corporal (kg) × (duração em minutos / 60).
 *
 * Retorna `null` quando não houver MET válido ou peso corporal disponível — nunca
 * assume um peso padrão fictício silenciosamente.
 */
export function calculateExerciseKcal(
  met: number | null,
  weightKg: number | null,
  durationMinutes: number,
): number | null {
  if (
    met === null ||
    weightKg === null ||
    !Number.isFinite(met) ||
    !Number.isFinite(weightKg) ||
    !Number.isFinite(durationMinutes) ||
    met <= 0 ||
    weightKg <= 0 ||
    durationMinutes <= 0
  ) {
    return null;
  }

  return Math.round(met * weightKg * (durationMinutes / 60));
}

/**
 * Resolve o peso corporal para estimativa de gasto energético na ordem:
 * 1. Peso manual pontual informado no formulário (se válido).
 * 2. Pesagem mais recente em `WeightEntry` com `date <= exerciseDate` (ou mais recente geral).
 * 3. `PhysicalProfile.weightKg`.
 * 4. Fallback transparente: `weightKg: null`, `source: 'missing'`.
 */
export function resolveExerciseWeight(params: {
  exerciseDate: ISODateString;
  weightEntries: readonly WeightEntry[];
  profile: PhysicalProfile | null;
  manualWeightKg?: number | null;
}): ResolvedExerciseWeight {
  const { exerciseDate, weightEntries, profile, manualWeightKg } = params;

  if (
    manualWeightKg !== undefined &&
    manualWeightKg !== null &&
    Number.isFinite(manualWeightKg) &&
    manualWeightKg >= EXERCISE_BOUNDS.minWeightKg &&
    manualWeightKg <= EXERCISE_BOUNDS.maxWeightKg
  ) {
    return { weightKg: manualWeightKg, source: 'manual' };
  }

  const validEntries = weightEntries
    .filter(
      (entry) =>
        Number.isFinite(entry.weightKg) &&
        entry.weightKg >= EXERCISE_BOUNDS.minWeightKg &&
        entry.weightKg <= EXERCISE_BOUNDS.maxWeightKg,
    )
    .sort((a, b) => b.date.localeCompare(a.date));

  if (validEntries.length > 0) {
    const onOrBeforeDate = validEntries.find((entry) => entry.date <= exerciseDate);
    const chosen = onOrBeforeDate ?? validEntries[0];
    return { weightKg: chosen.weightKg, source: 'weight_log' };
  }

  if (
    profile &&
    Number.isFinite(profile.weightKg) &&
    profile.weightKg >= EXERCISE_BOUNDS.minWeightKg &&
    profile.weightKg <= EXERCISE_BOUNDS.maxWeightKg
  ) {
    return { weightKg: profile.weightKg, source: 'profile' };
  }

  return { weightKg: null, source: 'missing' };
}

export function validateExerciseDuration(durationMinutes: number): string | null {
  if (!Number.isFinite(durationMinutes)) {
    return 'Informe uma duração válida em minutos.';
  }
  if (
    durationMinutes < EXERCISE_BOUNDS.minDurationMinutes ||
    durationMinutes > EXERCISE_BOUNDS.maxDurationMinutes
  ) {
    return `A duração deve ficar entre ${EXERCISE_BOUNDS.minDurationMinutes} e ${EXERCISE_BOUNDS.maxDurationMinutes} minutos.`;
  }
  return null;
}

export function validateExerciseDistance(distanceKm: number | null): string | null {
  if (distanceKm === null) return null;
  if (!Number.isFinite(distanceKm)) {
    return 'Informe uma distância válida em quilômetros.';
  }
  if (
    distanceKm < EXERCISE_BOUNDS.minDistanceKm ||
    distanceKm > EXERCISE_BOUNDS.maxDistanceKm
  ) {
    return `A distância deve ficar entre ${EXERCISE_BOUNDS.minDistanceKm} km e ${EXERCISE_BOUNDS.maxDistanceKm} km.`;
  }
  return null;
}

export function validateExerciseMet(met: number | null): string | null {
  if (met === null) return null;
  if (!Number.isFinite(met)) {
    return 'Informe um valor de MET numérico válido.';
  }
  if (met < EXERCISE_BOUNDS.minMet || met > EXERCISE_BOUNDS.maxMet) {
    return `O valor de MET deve ficar entre ${EXERCISE_BOUNDS.minMet} e ${EXERCISE_BOUNDS.maxMet}.`;
  }
  return null;
}

export function validateExerciseManualWeight(weightKg: number | null | undefined): string | null {
  if (weightKg === null || weightKg === undefined) return null;
  if (!Number.isFinite(weightKg)) {
    return 'Informe um peso corporal válido em kg.';
  }
  if (weightKg < EXERCISE_BOUNDS.minWeightKg || weightKg > EXERCISE_BOUNDS.maxWeightKg) {
    return `O peso corporal deve ficar entre ${EXERCISE_BOUNDS.minWeightKg} kg e ${EXERCISE_BOUNDS.maxWeightKg} kg.`;
  }
  return null;
}

export function validateExerciseName(name: string): string | null {
  const trimmed = name.trim();
  if (trimmed.length < 2) {
    return 'Informe um nome de exercício com pelo menos 2 caracteres.';
  }
  if (trimmed.length > EXERCISE_BOUNDS.maxNameLength) {
    return `O nome do exercício pode ter no máximo ${EXERCISE_BOUNDS.maxNameLength} caracteres.`;
  }
  return null;
}

export function validateExerciseDate(date: string): string | null {
  if (!isValidISODate(date)) {
    return 'Data do exercício inválida. Use o formato AAAA-MM-DD.';
  }
  return null;
}

export function validateExerciseNotes(notes: string): string | null {
  if (notes.length > EXERCISE_BOUNDS.maxNotesLength) {
    return `As observações podem ter no máximo ${EXERCISE_BOUNDS.maxNotesLength} caracteres.`;
  }
  return null;
}
