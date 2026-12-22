import type {
  DetailedMuscleGroup,
  HistoricalMuscleGroupId,
  LegacyMuscleGroup,
  MuscleGroup,
} from '@/domain/types';

export const LEGACY_MUSCLE_GROUPS: readonly LegacyMuscleGroup[] = [
  'chest',
  'back',
  'shoulders',
  'arms',
  'core',
  'legs',
] as const;

export const DETAILED_MUSCLE_GROUPS: readonly DetailedMuscleGroup[] = [
  'neck_traps',
  'anterior_deltoids',
  'upper_chest',
  'lower_chest',
  'biceps',
  'forearms',
  'abs',
  'obliques',
  'adductors',
  'abductors',
  'quadriceps',
  'tibialis',
  'trapezius',
  'posterior_deltoids',
  'upper_back',
  'lats',
  'lower_back',
  'triceps',
  'glutes',
  'hamstrings',
  'calves',
] as const;

export const HISTORICAL_MUSCLE_GROUP_IDS: readonly HistoricalMuscleGroupId[] = ['quads'] as const;

export const DETAILED_TO_LEGACY: Readonly<Record<DetailedMuscleGroup, LegacyMuscleGroup>> = {
  upper_chest: 'chest',
  lower_chest: 'chest',
  neck_traps: 'back',
  trapezius: 'back',
  upper_back: 'back',
  lats: 'back',
  lower_back: 'back',
  anterior_deltoids: 'shoulders',
  posterior_deltoids: 'shoulders',
  biceps: 'arms',
  triceps: 'arms',
  forearms: 'arms',
  abs: 'core',
  obliques: 'core',
  quadriceps: 'legs',
  hamstrings: 'legs',
  glutes: 'legs',
  calves: 'legs',
  adductors: 'legs',
  abductors: 'legs',
  tibialis: 'legs',
};

export const LEGACY_TO_DETAILED: Readonly<Record<LegacyMuscleGroup, readonly DetailedMuscleGroup[]>> = {
  chest: ['upper_chest', 'lower_chest'],
  back: ['neck_traps', 'trapezius', 'upper_back', 'lats', 'lower_back'],
  shoulders: ['anterior_deltoids', 'posterior_deltoids'],
  arms: ['biceps', 'triceps', 'forearms'],
  core: ['abs', 'obliques'],
  legs: ['quadriceps', 'hamstrings', 'glutes', 'calves', 'adductors', 'abductors', 'tibialis'],
};

const HISTORICAL_TO_DETAILED: Readonly<Record<HistoricalMuscleGroupId, readonly DetailedMuscleGroup[]>> = {
  quads: ['quadriceps'],
};

export const MUSCLE_LABELS: Readonly<Record<MuscleGroup, string>> = {
  // 6 categorias-mãe
  chest: 'Peito',
  back: 'Costas',
  shoulders: 'Ombros',
  arms: 'Braços',
  core: 'Core',
  legs: 'Pernas',
  // Alias histórico v1.16.0–v1.26.1
  quads: 'Quadríceps',
  // 21 subgrupos anatômicos detalhados
  neck_traps: 'Pescoço / Trapézio sup.',
  anterior_deltoids: 'Deltoide anterior',
  upper_chest: 'Peitoral superior',
  lower_chest: 'Peitoral inferior',
  biceps: 'Bíceps',
  forearms: 'Antebraços',
  abs: 'Abdômen',
  obliques: 'Oblíquos',
  adductors: 'Adutores',
  abductors: 'Abdutores',
  quadriceps: 'Quadríceps',
  tibialis: 'Tibial anterior',
  trapezius: 'Trapézio',
  posterior_deltoids: 'Deltoide posterior',
  upper_back: 'Costas superiores',
  lats: 'Dorsais (Lats)',
  lower_back: 'Lombar',
  triceps: 'Tríceps',
  glutes: 'Glúteos',
  hamstrings: 'Post. de coxa',
  calves: 'Panturrilhas',
};

export interface DetailedRegionCluster {
  region: LegacyMuscleGroup;
  label: string;
  subgroups: readonly DetailedMuscleGroup[];
}

export const DETAILED_MUSCLE_CLUSTERS: readonly DetailedRegionCluster[] = LEGACY_MUSCLE_GROUPS.map(
  (region) => ({
    region,
    label: MUSCLE_LABELS[region],
    subgroups: LEGACY_TO_DETAILED[region],
  }),
);

const DETAILED_SET = new Set<string>(DETAILED_MUSCLE_GROUPS);
const LEGACY_SET = new Set<string>(LEGACY_MUSCLE_GROUPS);
const HISTORICAL_SET = new Set<string>(HISTORICAL_MUSCLE_GROUP_IDS);

export const ALL_VALID_MUSCLE_GROUP_SET: ReadonlySet<MuscleGroup> = new Set<MuscleGroup>([
  ...LEGACY_MUSCLE_GROUPS,
  ...DETAILED_MUSCLE_GROUPS,
  ...HISTORICAL_MUSCLE_GROUP_IDS,
]);

export function isValidMuscleGroupKey(value: unknown): value is MuscleGroup {
  return typeof value === 'string' && ALL_VALID_MUSCLE_GROUP_SET.has(value as MuscleGroup);
}

export function isDetailedMuscleGroup(value: MuscleGroup): value is DetailedMuscleGroup {
  return DETAILED_SET.has(value);
}

export function isLegacyMuscleGroup(value: MuscleGroup): value is LegacyMuscleGroup {
  return LEGACY_SET.has(value);
}

/**
 * Expande qualquer lista de grupos (detalhados, categorias-mãe ou IDs históricos como 'quads')
 * para a lista deduplicada de subgrupos detalhados que devem acender nas métricas.
 */
export function expandMuscleGroupsToDetailed(
  groups?: readonly MuscleGroup[] | null,
): DetailedMuscleGroup[] {
  if (!groups || groups.length === 0) return [];
  const result: DetailedMuscleGroup[] = [];
  const seen = new Set<DetailedMuscleGroup>();

  const pushUnique = (item: DetailedMuscleGroup) => {
    if (!seen.has(item)) {
      seen.add(item);
      result.push(item);
    }
  };

  for (const group of groups) {
    if (DETAILED_SET.has(group)) {
      pushUnique(group as DetailedMuscleGroup);
    } else if (LEGACY_SET.has(group)) {
      for (const child of LEGACY_TO_DETAILED[group as LegacyMuscleGroup]) {
        pushUnique(child);
      }
    } else if (HISTORICAL_SET.has(group)) {
      for (const child of HISTORICAL_TO_DETAILED[group as HistoricalMuscleGroupId]) {
        pushUnique(child);
      }
    }
  }

  return result;
}

/**
 * Agrega qualquer lista de grupos musculares para as 6 categorias-mãe do Modo Simplificado.
 */
export function collapseMuscleGroupsToLegacy(
  groups?: readonly MuscleGroup[] | null,
): LegacyMuscleGroup[] {
  if (!groups || groups.length === 0) return [];
  const result: LegacyMuscleGroup[] = [];
  const seen = new Set<LegacyMuscleGroup>();

  const pushUnique = (region: LegacyMuscleGroup) => {
    if (!seen.has(region)) {
      seen.add(region);
      result.push(region);
    }
  };

  for (const group of groups) {
    if (LEGACY_SET.has(group)) {
      pushUnique(group as LegacyMuscleGroup);
    } else if (DETAILED_SET.has(group)) {
      pushUnique(DETAILED_TO_LEGACY[group as DetailedMuscleGroup]);
    } else if (group === 'quads') {
      pushUnique('legs');
    }
  }

  return result;
}

export function getMuscleDisplayLabel(group: MuscleGroup): string {
  return MUSCLE_LABELS[group] ?? group;
}
