import {
  CheckCircle2,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import {
  RoutineCalendarDuotoneIcon,
  SleepMoonDuotoneIcon,
} from '@/components/icons/NutryonIcons';
import { formatExerciseDuration } from '@/domain/exercises/exerciseMetricsCalculator';
import type { DailyExerciseSuggestion } from '@/domain/exercises/exerciseSuggestion';
import { collapseMuscleGroupsToSimplified } from '@/domain/exercises/muscleGroups';
import type { ExerciseEntry, MuscleGroup, WeeklyExerciseDayPlan } from '@/domain/types';
import type { QuickFilterKey } from './LogExerciseModal';
import styles from './SuggestionCard.module.css';

export interface SuggestionCardProps {
  suggestion: DailyExerciseSuggestion;
  weekActiveDays: number;
  weeklyDaysGoal: number;
  weekMinutes: number;
  weekEstimatedKcal: number;
  todayPlan: WeeklyExerciseDayPlan | null;
  todayEntries: readonly ExerciseEntry[];
  simplifiedMode: boolean;
  onEditWeeklyGoal: () => void;
  onRegisterSuggested: (
    filter: QuickFilterKey,
    muscles: MuscleGroup[],
    favoriteActivityId: string | null,
  ) => void;
  onStartTodayWorkout: (muscles: MuscleGroup[]) => void;
  onRegisterNeutral: () => void;
  onOpenRoutine: () => void;
}

export function SuggestionCard({
  suggestion,
  weekActiveDays,
  weeklyDaysGoal,
  weekMinutes,
  weekEstimatedKcal,
  todayPlan,
  todayEntries,
  simplifiedMode,
  onEditWeeklyGoal,
  onRegisterSuggested,
  onStartTodayWorkout,
  onRegisterNeutral,
  onOpenRoutine,
}: SuggestionCardProps) {
  const goalPct =
    weeklyDaysGoal > 0 ? Math.min(100, Math.round((weekActiveDays / weeklyDaysGoal) * 100)) : 0;
  const hasTodayEntries = todayEntries.length > 0;

  const isRoutineWorkoutPending = todayPlan?.kind === 'workout' && !hasTodayEntries;
  const resolvedRoutineMuscles: MuscleGroup[] =
    todayPlan?.kind === 'workout'
      ? simplifiedMode
        ? collapseMuscleGroupsToSimplified(todayPlan.muscles)
        : todayPlan.muscles
      : [];

  const handlePrimaryRegister = () => {
    if (isRoutineWorkoutPending) {
      onStartTodayWorkout(resolvedRoutineMuscles);
      return;
    }
    onRegisterSuggested(
      suggestion.recommendedFilter,
      suggestion.recommendedMuscles,
      suggestion.favoriteActivityId,
    );
  };

  const renderFooterRow = () => {
    if (todayPlan?.kind === 'workout') {
      if (hasTodayEntries) {
        return (
          <div className={styles.routineFooter} aria-label="Seu treino de hoje">
            <div className={styles.routineStatusRow}>
              <span className={styles.routineDoneTag}>
                <CheckCircle2 size={14} aria-hidden="true" />
                <strong>Treino de hoje concluído</strong>
              </span>
            </div>
            <button type="button" className={styles.routinePrimaryBtn} onClick={onOpenRoutine}>
              <RoutineCalendarDuotoneIcon size={17} />
              <span>Ver ou ajustar rotina semanal</span>
            </button>
          </div>
        );
      }

      return (
        <div className={styles.routineFooter} aria-label="Seu treino de hoje">
          <div className={styles.routineStatusRow}>
            <span className={styles.routinePendingLabel}>
              <strong>Seu treino de hoje</strong>
              {todayPlan.label ? ` · ${todayPlan.label}` : ''}
            </span>
          </div>
          <button type="button" className={styles.routinePrimaryBtn} onClick={onOpenRoutine}>
            <RoutineCalendarDuotoneIcon size={17} />
            <span>Rotina semanal</span>
          </button>
        </div>
      );
    }

    if (todayPlan?.kind === 'rest') {
      return (
        <div className={styles.routineFooter} aria-label="Seu treino de hoje">
          <div className={styles.routineStatusRow}>
            <span className={styles.routineRestTag}>
              <SleepMoonDuotoneIcon size={15} />
              <strong>Dia de descanso programado</strong>
            </span>
            <button type="button" className={styles.footerTextBtn} onClick={onRegisterNeutral}>
              + Extra
            </button>
          </div>
          <button type="button" className={styles.routinePrimaryBtn} onClick={onOpenRoutine}>
            <RoutineCalendarDuotoneIcon size={17} />
            <span>Rotina semanal</span>
          </button>
        </div>
      );
    }

    return (
      <div className={styles.routineFooter} aria-label="Seu treino de hoje">
        {hasTodayEntries && (
          <div className={styles.routineStatusRow}>
            <span className={styles.routineDoneTag}>
              <CheckCircle2 size={13} aria-hidden="true" />
              <span>Treino registrado hoje</span>
            </span>
          </div>
        )}
        <button type="button" className={styles.routinePrimaryBtn} onClick={onOpenRoutine}>
          <RoutineCalendarDuotoneIcon size={17} />
          <span>Configurar rotina semanal</span>
        </button>
      </div>
    );
  };

  return (
    <section className={styles.card} aria-label="Sugestão do dia e resumo semanal">
      <div className={styles.headerBar}>
        <div className={styles.titleCluster}>
          <h2 className={styles.cardTitle}>Sugestão do dia</h2>
        </div>

        <button
          type="button"
          className={styles.goalBtn}
          onClick={onEditWeeklyGoal}
          aria-label={`Meta semanal: ${weekActiveDays} de ${weeklyDaysGoal} treinos na semana. Toque para ajustar`}
        >
          <SlidersHorizontal size={13} aria-hidden="true" />
          <span>Meta: {weeklyDaysGoal}x/sem</span>
        </button>
      </div>

      <div className={styles.heroBand}>
        <div className={styles.heroGlow} aria-hidden="true" />

        <div className={styles.heroContentCol}>
          <strong className={styles.suggestionHeadline}>{suggestion.headline}</strong>
          <span className={styles.intensityPill}>{suggestion.intensityBadge}</span>
          <p className={styles.suggestionReason}>{suggestion.reason}</p>
          <button type="button" className={styles.ctaBtn} onClick={handlePrimaryRegister}>
            <Plus size={16} aria-hidden="true" />
            <span>Registrar agora</span>
          </button>
        </div>
      </div>

      <div className={styles.progressSection}>
        <div className={styles.goalBarHeader}>
          <span className={styles.goalBarLabel}>
            Meta semanal — {weekActiveDays} de {weeklyDaysGoal}{' '}
            {weeklyDaysGoal === 1 ? 'dia' : 'dias'}
          </span>
        </div>

        <div className={styles.goalTrack} aria-hidden="true">
          <div className={styles.goalFill} style={{ width: `${goalPct}%` }} />
        </div>

        <div className={styles.kpiRow}>
          <div className={styles.kpiItem}>
            <strong className={styles.kpiValue}>
              {weekActiveDays} / {weeklyDaysGoal}
            </strong>
            <span className={styles.kpiLabel}>Treinos (7d)</span>
          </div>

          <div className={styles.kpiItem}>
            <strong className={styles.kpiValue}>{formatExerciseDuration(weekMinutes)}</strong>
            <span className={styles.kpiLabel}>Minutos (7d)</span>
          </div>

          <div className={styles.kpiItem}>
            <strong className={styles.kpiValue}>
              {weekEstimatedKcal > 0 ? `~${weekEstimatedKcal.toLocaleString('pt-BR')}` : '—'}
            </strong>
            <span className={styles.kpiLabel}>Kcal (7d)</span>
          </div>
        </div>

        {renderFooterRow()}
      </div>
    </section>
  );
}
