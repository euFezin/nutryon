import { MUSCLE_LABELS, LEGACY_TO_DETAILED } from '@/domain/exercises/muscleGroups';
import { buildMusclePerformanceSummary } from '@/domain/exercises/muscleRecovery';
import type {
  CompendiumExerciseItem,
  CustomExercise,
  ExerciseEntry,
  ISODateString,
  LegacyMuscleGroup,
  MuscleGroup,
  WeeklyExerciseDayPlan,
} from '@/domain/types';

export interface DailyExerciseSuggestionInput {
  entries: readonly ExerciseEntry[];
  customExercises: readonly CustomExercise[];
  compendiumCatalog: readonly CompendiumExerciseItem[];
  favoriteExerciseIds: readonly string[];
  todayIso: ISODateString;
  nowMs?: number;
  routineDayPlan?: WeeklyExerciseDayPlan | null;
  simplifiedMode?: boolean;
}

export interface DailyExerciseSuggestion {
  headline: string;
  reason: string;
  recommendedMuscles: MuscleGroup[];
  recommendedFilter: 'all' | 'strength' | 'walking';
  favoriteActivityId: string | null;
  favoriteActivityName: string | null;
  hasMuscularHistory: boolean;
  isRestDay: boolean;
}

function findFavoriteActivity(
  favoriteExerciseIds: readonly string[],
  customExercises: readonly CustomExercise[],
  compendiumCatalog: readonly CompendiumExerciseItem[],
  preferStrength: boolean,
): { id: string; name: string; category: string } | null {
  if (favoriteExerciseIds.length === 0) return null;

  const candidates: Array<{ id: string; name: string; category: string }> = [];

  for (const favId of favoriteExerciseIds) {
    if (favId.startsWith('comp-')) {
      const code = favId.slice('comp-'.length);
      const comp = compendiumCatalog.find((item) => item.compendiumCode === code);
      if (comp) {
        candidates.push({ id: favId, name: comp.namePtBr, category: comp.category });
      }
    } else {
      const custom = customExercises.find((item) => item.id === favId);
      if (custom) {
        candidates.push({ id: custom.id, name: custom.name, category: custom.category });
      }
    }
  }

  if (candidates.length === 0) return null;
  if (preferStrength) {
    const strengthMatch = candidates.find((c) => c.category === 'strength');
    if (strengthMatch) return strengthMatch;
  }
  return candidates[0];
}

/**
 * Gera a sugestão diária determinística combinando tempo sem estímulo por grupo muscular,
 * rotina semanal configurada (se existir para hoje) e exercícios favoritados pelo usuário.
 */
export function buildDailyExerciseSuggestion({
  entries,
  customExercises,
  compendiumCatalog,
  favoriteExerciseIds,
  todayIso,
  nowMs = Date.now(),
  routineDayPlan = null,
  simplifiedMode = false,
}: DailyExerciseSuggestionInput): DailyExerciseSuggestion {
  if (routineDayPlan?.kind === 'rest') {
    return {
      headline: 'Descanso programado para hoje',
      reason: 'Você reservou este dia para recuperação. Se quiser se movimentar, escolha uma caminhada leve.',
      recommendedMuscles: [],
      recommendedFilter: 'walking',
      favoriteActivityId: null,
      favoriteActivityName: null,
      hasMuscularHistory: true,
      isRestDay: true,
    };
  }

  if (routineDayPlan?.kind === 'workout' && routineDayPlan.muscles.length > 0) {
    const labels = routineDayPlan.muscles
      .slice(0, 3)
      .map((m) => MUSCLE_LABELS[m])
      .join(' · ');
    const fav = findFavoriteActivity(favoriteExerciseIds, customExercises, compendiumCatalog, true);
    return {
      headline: routineDayPlan.label || `Foco programado: ${labels}`,
      reason: fav
        ? `Baseado na sua rotina semanal e favorito (${fav.name}).`
        : 'Baseado na sua rotina recorrente para hoje.',
      recommendedMuscles: routineDayPlan.muscles,
      recommendedFilter: 'strength',
      favoriteActivityId: fav?.id ?? null,
      favoriteActivityName: fav?.name ?? null,
      hasMuscularHistory: true,
      isRestDay: false,
    };
  }

  const perf = buildMusclePerformanceSummary(entries, todayIso, nowMs);

  // Sem histórico muscular (iniciantes ou quem só faz cardio) -> sugestão neutra
  if (!perf.hasAnyMuscularHistory) {
    const favAny = findFavoriteActivity(favoriteExerciseIds, customExercises, compendiumCatalog, false);
    if (favAny) {
      return {
        headline: `Sugestão: ${favAny.name}`,
        reason: 'Baseado nos seus exercícios favoritados.',
        recommendedMuscles: [],
        recommendedFilter: favAny.category === 'strength' ? 'strength' : 'all',
        favoriteActivityId: favAny.id,
        favoriteActivityName: favAny.name,
        hasMuscularHistory: false,
        isRestDay: false,
      };
    }

    return {
      headline: 'Movimente-se no seu ritmo',
      reason:
        perf.cardioSummary7d.sessionsCount > 0
          ? 'Continue sua consistência com sua atividade preferida.'
          : 'Registre qualquer treino ou configure sua rotina semanal quando quiser.',
      recommendedMuscles: [],
      recommendedFilter: 'all',
      favoriteActivityId: null,
      favoriteActivityName: null,
      hasMuscularHistory: false,
      isRestDay: false,
    };
  }

  // Prioriza regiões recuperadas (> 48h) há mais tempo sem estímulo, depois regiões sem registro recente
  const readyCandidates = perf.legacyItems
    .filter((item) => item.recoveryStatus === 'ready')
    .sort((a, b) => (b.hoursSinceLastTrained ?? 0) - (a.hoursSinceLastTrained ?? 0));

  const untrainedCandidates = perf.legacyItems.filter(
    (item) => item.recoveryStatus === 'untrained',
  );

  const recoveringCandidates = perf.legacyItems
    .filter((item) => item.recoveryStatus === 'recovering')
    .sort((a, b) => (b.hoursSinceLastTrained ?? 0) - (a.hoursSinceLastTrained ?? 0));

  const chosen =
    readyCandidates[0] ??
    untrainedCandidates[0] ??
    recoveringCandidates[0] ??
    perf.legacyItems[0];

  const targetRegion: LegacyMuscleGroup = chosen.group;
  const recommendedMuscles: MuscleGroup[] = simplifiedMode
    ? [targetRegion]
    : [...LEGACY_TO_DETAILED[targetRegion]];

  const favStrength = findFavoriteActivity(
    favoriteExerciseIds,
    customExercises,
    compendiumCatalog,
    true,
  );

  let reason: string;
  if (chosen.recoveryStatus === 'ready' && chosen.hoursSinceLastTrained !== null) {
    const days = Math.max(2, Math.round(chosen.hoursSinceLastTrained / 24));
    reason = `${MUSCLE_LABELS[targetRegion]} sem estímulo há ${days} dias.`;
  } else if (chosen.recoveryStatus === 'untrained') {
    reason = `${MUSCLE_LABELS[targetRegion]} ainda sem estímulo recente.`;
  } else {
    reason = `Último estímulo em ${MUSCLE_LABELS[targetRegion]} já passou da fase crítica.`;
  }

  if (favStrength) {
    reason = `${reason} Sugestão favorita: ${favStrength.name}.`;
  }

  return {
    headline: `Foco sugerido: ${MUSCLE_LABELS[targetRegion]}`,
    reason,
    recommendedMuscles,
    recommendedFilter: 'strength',
    favoriteActivityId: favStrength?.id ?? null,
    favoriteActivityName: favStrength?.name ?? null,
    hasMuscularHistory: true,
    isRestDay: false,
  };
}
