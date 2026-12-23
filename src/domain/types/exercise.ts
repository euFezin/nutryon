import type { ISODateString } from './habit';

export type ExerciseCategory =
  | 'strength'
  | 'walking'
  | 'running'
  | 'cycling'
  | 'swimming'
  | 'sports'
  | 'martial_arts'
  | 'cardio_dance'
  | 'daily_activities';

export type ExerciseIntensity = 'light' | 'moderate' | 'vigorous';

export type ExerciseSource = 'compendium_2024' | 'custom';

export type ExerciseWeightSource = 'weight_log' | 'profile' | 'manual' | 'missing';

export type LegacyMuscleGroup = 'chest' | 'back' | 'shoulders' | 'arms' | 'core' | 'legs';

export type SimplifiedMuscleGroup =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'core'
  | 'posterior'
  | 'quadriceps'
  | 'calves';

export type DetailedMuscleGroup =
  | 'lower_chest'
  | 'upper_chest'
  | 'anterior_deltoids'
  | 'lateral_deltoids'
  | 'posterior_deltoids'
  | 'lats'
  | 'lower_back'
  | 'trapezius'
  | 'upper_back'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'abs'
  | 'obliques'
  | 'quadriceps'
  | 'hamstrings'
  | 'glutes'
  | 'adductors'
  | 'abductors'
  | 'calves';

/** Preserva compatibilidade estrita com registros v1.16.0–v1.27.0 salvos no IndexedDB v5. */
export type HistoricalMuscleGroupId = 'quads' | 'tibialis' | 'neck_traps' | 'arms' | 'legs';

export type MuscleGroup =
  | DetailedMuscleGroup
  | SimplifiedMuscleGroup
  | LegacyMuscleGroup
  | HistoricalMuscleGroupId;

export type WeekdayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type WeeklyExerciseDayPlan =
  | {
      kind: 'workout';
      muscles: MuscleGroup[];
      label?: string;
    }
  | {
      kind: 'rest';
    };

export type WeeklyExerciseRoutine = Partial<Record<WeekdayIndex, WeeklyExerciseDayPlan>>;

export interface MuscleGroupMeta {
  key: MuscleGroup;
  label: string;
}

export type MuscleRecoveryStatus = 'fatigued' | 'recovering' | 'ready' | 'untrained';

export interface MuscleGroupBalanceItem {
  group: MuscleGroup;
  label: string;
  sessionsLast7Days: number;
  lastTrainedDate: ISODateString | null;
  hoursSinceLastTrained: number | null;
  status: MuscleRecoveryStatus;
  statusLabel: string;
}

export interface MuscleBalanceSummary {
  windowStart: ISODateString;
  windowEnd: ISODateString;
  totalGroups: number;
  groupsTrainedLast7Days: number;
  totalStrengthSessionsLast7Days: number;
  recoveringCount: number;
  readyCount: number;
  neglectedCount: number;
  items: MuscleGroupBalanceItem[];
}

export interface CompendiumExerciseItem {
  id: string;
  compendiumCode: string;
  category: ExerciseCategory;
  namePtBr: string;
  originalDescriptionEn: string;
  met: number;
  intensity: ExerciseIntensity;
  supportsDistance: boolean;
  searchAliases: string[];
}

export interface CustomExercise {
  id: string;
  userId: string;
  name: string;
  category: ExerciseCategory;
  intensity: ExerciseIntensity;
  /** MET opcional informado pelo usuário (ou derivado da intensidade se optado) */
  defaultMet: number | null;
  supportsDistance: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * Registro diário de exercício com snapshot completo do momento do treino.
 * O gasto calórico estimado é estritamente informativo e nunca altera a meta alimentar.
 */
export interface ExerciseEntry {
  id: string;
  userId: string;
  date: ISODateString;
  source: ExerciseSource;
  compendiumCode: string | null;
  customExerciseId: string | null;
  name: string;
  category: ExerciseCategory;
  intensity: ExerciseIntensity;
  met: number | null;
  durationMinutes: number;
  distanceKm: number | null;
  weightKgUsed: number | null;
  weightSource: ExerciseWeightSource;
  estimatedKcal: number | null;
  /** Grupos musculares trabalhados na sessão (aditivo/opcional, focado em musculação). */
  muscleGroups?: MuscleGroup[];
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ResolvedExerciseWeight {
  weightKg: number | null;
  source: ExerciseWeightSource;
}

export interface ExerciseCategoryMeta {
  key: ExerciseCategory;
  label: string;
  defaultSupportsDistance: boolean;
}
