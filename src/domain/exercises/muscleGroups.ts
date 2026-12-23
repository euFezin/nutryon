import type {
  DetailedMuscleGroup,
  HistoricalMuscleGroupId,
  LegacyMuscleGroup,
  MuscleGroup,
  SimplifiedMuscleGroup,
} from '@/domain/types';

export const LEGACY_MUSCLE_GROUPS: readonly LegacyMuscleGroup[] = [
  'chest',
  'back',
  'shoulders',
  'arms',
  'core',
  'legs',
] as const;

export const SIMPLIFIED_MUSCLE_GROUPS: readonly SimplifiedMuscleGroup[] = [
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
] as const;

export const DETAILED_MUSCLE_GROUPS: readonly DetailedMuscleGroup[] = [
  'lower_chest',
  'upper_chest',
  'anterior_deltoids',
  'lateral_deltoids',
  'posterior_deltoids',
  'lats',
  'lower_back',
  'trapezius',
  'upper_back',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'obliques',
  'quadriceps',
  'hamstrings',
  'glutes',
  'adductors',
  'abductors',
  'calves',
] as const;

export const HISTORICAL_MUSCLE_GROUP_IDS: readonly HistoricalMuscleGroupId[] = [
  'quads',
  'arms',
  'legs',
  'tibialis',
  'neck_traps',
] as const;

export const DETAILED_TO_LEGACY: Readonly<Record<DetailedMuscleGroup, LegacyMuscleGroup>> = {
  upper_chest: 'chest',
  lower_chest: 'chest',
  trapezius: 'back',
  upper_back: 'back',
  lats: 'back',
  lower_back: 'back',
  anterior_deltoids: 'shoulders',
  lateral_deltoids: 'shoulders',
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
};

export const LEGACY_TO_DETAILED: Readonly<Record<LegacyMuscleGroup, readonly DetailedMuscleGroup[]>> = {
  chest: ['upper_chest', 'lower_chest'],
  back: ['lats', 'upper_back', 'trapezius', 'lower_back'],
  shoulders: ['anterior_deltoids', 'lateral_deltoids', 'posterior_deltoids'],
  arms: ['biceps', 'triceps', 'forearms'],
  core: ['abs', 'obliques'],
  legs: ['quadriceps', 'hamstrings', 'glutes', 'calves'],
};

const DETAILED_TO_SIMPLIFIED: Readonly<Record<DetailedMuscleGroup, SimplifiedMuscleGroup>> = {
  lower_chest: 'chest',
  upper_chest: 'chest',
  anterior_deltoids: 'shoulders',
  lateral_deltoids: 'shoulders',
  posterior_deltoids: 'shoulders',
  lats: 'back',
  lower_back: 'back',
  trapezius: 'back',
  upper_back: 'back',
  biceps: 'biceps',
  triceps: 'triceps',
  forearms: 'forearms',
  abs: 'core',
  obliques: 'core',
  quadriceps: 'quadriceps',
  hamstrings: 'posterior',
  glutes: 'posterior',
  adductors: 'posterior',
  abductors: 'posterior',
  calves: 'calves',
};

const SIMPLIFIED_TO_DETAILED: Readonly<Record<SimplifiedMuscleGroup, readonly DetailedMuscleGroup[]>> = {
  chest: ['upper_chest', 'lower_chest'],
  back: ['lats', 'upper_back', 'trapezius', 'lower_back'],
  shoulders: ['anterior_deltoids', 'lateral_deltoids', 'posterior_deltoids'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  forearms: ['forearms'],
  core: ['abs', 'obliques'],
  posterior: ['hamstrings', 'glutes'],
  quadriceps: ['quadriceps'],
  calves: ['calves'],
};

const HISTORICAL_TO_DETAILED: Readonly<Record<HistoricalMuscleGroupId, readonly DetailedMuscleGroup[]>> = {
  quads: ['quadriceps'],
  arms: ['biceps', 'triceps', 'forearms'],
  legs: ['quadriceps', 'hamstrings', 'glutes', 'calves'],
  tibialis: ['calves'],
  neck_traps: ['trapezius'],
};

const SIMPLIFIED_TO_LEGACY: Readonly<Record<SimplifiedMuscleGroup, LegacyMuscleGroup>> = {
  chest: 'chest',
  back: 'back',
  shoulders: 'shoulders',
  biceps: 'arms',
  triceps: 'arms',
  forearms: 'arms',
  core: 'core',
  posterior: 'legs',
  quadriceps: 'legs',
  calves: 'legs',
};

export const MUSCLE_LABELS: Readonly<Record<MuscleGroup, string>> = {
  // Simplificado e regiões radar
  chest: 'Peito',
  back: 'Costas',
  shoulders: 'Ombros',
  arms: 'Braços',
  core: 'Core',
  legs: 'Pernas',
  posterior: 'Posterior',
  // Aliases históricos
  quads: 'Quadríceps',
  tibialis: 'Panturrilha',
  neck_traps: 'Trapézio',
  // 20 grupos do Modo Padrão
  lower_chest: 'Peitoral inferior',
  upper_chest: 'Peitoral médio e superior',
  anterior_deltoids: 'Deltoide anterior',
  lateral_deltoids: 'Deltoide medial',
  posterior_deltoids: 'Deltoide posterior',
  lats: 'Dorsais',
  lower_back: 'Lombar',
  trapezius: 'Trapézio',
  upper_back: 'Costas superior',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  forearms: 'Antebraço',
  abs: 'Abdômen',
  obliques: 'Oblíquo',
  quadriceps: 'Quadríceps',
  hamstrings: 'Posterior de coxa',
  glutes: 'Glúteos',
  adductors: 'Adutor',
  abductors: 'Abdutor',
  calves: 'Panturrilha',
};

const SIMPLIFIED_LABEL_OVERRIDES: Partial<Record<MuscleGroup, string>> = {
  calves: 'Panturrilhas',
};

export interface DetailedRegionCluster {
  region: LegacyMuscleGroup;
  label: string;
  subgroups: readonly DetailedMuscleGroup[];
}

export const DETAILED_MUSCLE_CLUSTERS: readonly DetailedRegionCluster[] = [
  {
    region: 'chest',
    label: MUSCLE_LABELS.chest,
    subgroups: ['upper_chest', 'lower_chest'],
  },
  {
    region: 'shoulders',
    label: MUSCLE_LABELS.shoulders,
    subgroups: ['anterior_deltoids', 'lateral_deltoids', 'posterior_deltoids'],
  },
  {
    region: 'back',
    label: MUSCLE_LABELS.back,
    subgroups: ['lats', 'upper_back', 'trapezius', 'lower_back'],
  },
  {
    region: 'arms',
    label: MUSCLE_LABELS.arms,
    subgroups: ['biceps', 'triceps', 'forearms'],
  },
  {
    region: 'core',
    label: MUSCLE_LABELS.core,
    subgroups: ['abs', 'obliques'],
  },
  {
    region: 'legs',
    label: MUSCLE_LABELS.legs,
    subgroups: ['quadriceps', 'hamstrings', 'glutes', 'adductors', 'abductors', 'calves'],
  },
] as const;

const DETAILED_SET = new Set<string>(DETAILED_MUSCLE_GROUPS);
const SIMPLIFIED_SET = new Set<string>(SIMPLIFIED_MUSCLE_GROUPS);
const LEGACY_SET = new Set<string>(LEGACY_MUSCLE_GROUPS);
const HISTORICAL_SET = new Set<string>(HISTORICAL_MUSCLE_GROUP_IDS);

export const ALL_VALID_MUSCLE_GROUP_SET: ReadonlySet<MuscleGroup> = new Set<MuscleGroup>([
  ...LEGACY_MUSCLE_GROUPS,
  ...SIMPLIFIED_MUSCLE_GROUPS,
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
 * Expande qualquer lista de grupos (20 padrão, 10 simplificados ou IDs legados)
 * para a lista deduplicada dos 20 grupos detalhados.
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
    } else if (SIMPLIFIED_SET.has(group)) {
      for (const child of SIMPLIFIED_TO_DETAILED[group as SimplifiedMuscleGroup]) {
        pushUnique(child);
      }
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
 * Mapeia qualquer lista de grupos para os 10 grupos do Modo Simplificado
 * mantendo leitura retroativa de IDs antigos ('quads', 'arms', 'legs', 'tibialis', 'neck_traps').
 */
export function collapseMuscleGroupsToSimplified(
  groups?: readonly MuscleGroup[] | null,
): SimplifiedMuscleGroup[] {
  if (!groups || groups.length === 0) return [];
  const result: SimplifiedMuscleGroup[] = [];
  const seen = new Set<SimplifiedMuscleGroup>();

  const pushUnique = (item: SimplifiedMuscleGroup) => {
    if (!seen.has(item)) {
      seen.add(item);
      result.push(item);
    }
  };

  for (const group of groups) {
    if (SIMPLIFIED_SET.has(group)) {
      pushUnique(group as SimplifiedMuscleGroup);
    } else if (DETAILED_SET.has(group)) {
      pushUnique(DETAILED_TO_SIMPLIFIED[group as DetailedMuscleGroup]);
    } else if (group === 'quads') {
      pushUnique('quadriceps');
    } else if (group === 'arms') {
      pushUnique('biceps');
      pushUnique('triceps');
      pushUnique('forearms');
    } else if (group === 'legs') {
      pushUnique('quadriceps');
      pushUnique('posterior');
      pushUnique('calves');
    } else if (group === 'tibialis') {
      pushUnique('calves');
    } else if (group === 'neck_traps') {
      pushUnique('back');
    }
  }

  return result;
}

/**
 * Agrega qualquer lista de grupos musculares para as 6 grandes regiões (Radar SVG / Sugestão).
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
    } else if (SIMPLIFIED_SET.has(group)) {
      pushUnique(SIMPLIFIED_TO_LEGACY[group as SimplifiedMuscleGroup]);
    } else if (DETAILED_SET.has(group)) {
      pushUnique(DETAILED_TO_LEGACY[group as DetailedMuscleGroup]);
    } else if (group === 'quads' || group === 'tibialis') {
      pushUnique('legs');
    } else if (group === 'neck_traps') {
      pushUnique('back');
    }
  }

  return result;
}

export function getMuscleDisplayLabel(group: MuscleGroup, simplifiedMode = false): string {
  if (simplifiedMode) {
    const override = SIMPLIFIED_LABEL_OVERRIDES[group];
    if (override) return override;
  }
  return MUSCLE_LABELS[group] ?? group;
}
