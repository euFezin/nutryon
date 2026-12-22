import { CalendarCog, CheckCircle2, Dumbbell, Moon, Play, Plus } from 'lucide-react';
import { Button } from '@/components/ui';
import {
  collapseMuscleGroupsToLegacy,
  getMuscleDisplayLabel,
} from '@/domain/exercises/muscleGroups';
import { formatExerciseDuration } from '@/domain/exercises/exerciseMetricsCalculator';
import type { ExerciseEntry, MuscleGroup, WeeklyExerciseDayPlan } from '@/domain/types';
import styles from './TodayWorkoutCard.module.css';

export interface TodayWorkoutCardProps {
  todayPlan: WeeklyExerciseDayPlan | null;
  todayEntries: readonly ExerciseEntry[];
  simplifiedMode: boolean;
  onStartTodayWorkout: (muscles: MuscleGroup[]) => void;
  onRegisterNeutral: () => void;
  onOpenRoutine: () => void;
  onInspectTodayEntries: () => void;
}

export function TodayWorkoutCard({
  todayPlan,
  todayEntries,
  simplifiedMode,
  onStartTodayWorkout,
  onRegisterNeutral,
  onOpenRoutine,
  onInspectTodayEntries,
}: TodayWorkoutCardProps) {
  const hasTodayEntries = todayEntries.length > 0;
  const totalMinutes = todayEntries.reduce((sum, item) => sum + item.durationMinutes, 0);
  const totalKcal = todayEntries.reduce((sum, item) => sum + (item.estimatedKcal ?? 0), 0);

  if (todayPlan?.kind === 'workout') {
    const resolvedMuscles: MuscleGroup[] = simplifiedMode
      ? collapseMuscleGroupsToLegacy(todayPlan.muscles)
      : todayPlan.muscles;

    if (hasTodayEntries) {
      return (
        <section className={styles.card} aria-label="Seu treino de hoje">
          <div className={styles.headerRow}>
            <div className={styles.titleCluster}>
              <span className={`${styles.iconBox} ${styles.iconDone}`} aria-hidden="true">
                <CheckCircle2 size={16} />
              </span>
              <div className={styles.titleStack}>
                <h2 className={styles.title}>Treino de hoje concluído</h2>
                <span className={styles.subtitle}>
                  {formatExerciseDuration(totalMinutes)}
                  {totalKcal > 0 ? ` · ~${totalKcal.toLocaleString('pt-BR')} kcal` : ''}
                </span>
              </div>
            </div>

            <button
              type="button"
              className={styles.routineLinkBtn}
              onClick={onOpenRoutine}
            >
              <CalendarCog size={14} aria-hidden="true" />
              Rotina
            </button>
          </div>

          <div className={styles.chipRow}>
            {resolvedMuscles.map((muscle) => (
              <span key={muscle} className={styles.muscleChipDone}>
                {getMuscleDisplayLabel(muscle)}
              </span>
            ))}
          </div>

          <div className={styles.actionsRow}>
            <Button type="button" size="sm" variant="secondary" onClick={onInspectTodayEntries}>
              Ver ou editar
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => onStartTodayWorkout(resolvedMuscles)}
            >
              <Plus size={14} aria-hidden="true" />
              Adicionar outro
            </Button>
          </div>
        </section>
      );
    }

    return (
      <section className={styles.card} aria-label="Seu treino de hoje">
        <div className={styles.headerRow}>
          <div className={styles.titleCluster}>
            <span className={styles.iconBox} aria-hidden="true">
              <Dumbbell size={16} />
            </span>
            <div className={styles.titleStack}>
              <h2 className={styles.title}>Seu treino de hoje</h2>
              {todayPlan.label && <span className={styles.subtitle}>{todayPlan.label}</span>}
            </div>
          </div>

          <button
            type="button"
            className={styles.routineLinkBtn}
            onClick={onOpenRoutine}
          >
            <CalendarCog size={14} aria-hidden="true" />
            Rotina
          </button>
        </div>

        <div className={styles.chipRow} aria-label="Grupos previstos para hoje">
          {resolvedMuscles.map((muscle) => (
            <span key={muscle} className={styles.muscleChip}>
              {getMuscleDisplayLabel(muscle)}
            </span>
          ))}
        </div>

        <div className={styles.actionsRow}>
          <Button type="button" onClick={() => onStartTodayWorkout(resolvedMuscles)}>
            <Play size={14} aria-hidden="true" />
            Registrar agora
          </Button>
        </div>
      </section>
    );
  }

  if (todayPlan?.kind === 'rest') {
    return (
      <section className={styles.card} aria-label="Seu treino de hoje">
        <div className={styles.headerRow}>
          <div className={styles.titleCluster}>
            <span className={`${styles.iconBox} ${styles.iconRest}`} aria-hidden="true">
              <Moon size={16} />
            </span>
            <div className={styles.titleStack}>
              <h2 className={styles.title}>Dia de descanso programado</h2>
              <span className={styles.subtitle}>
                Recuperação planejada na sua rotina semanal.
              </span>
            </div>
          </div>

          <button
            type="button"
            className={styles.routineLinkBtn}
            onClick={onOpenRoutine}
          >
            <CalendarCog size={14} aria-hidden="true" />
            Rotina
          </button>
        </div>

        <div className={styles.actionsRow}>
          <Button type="button" size="sm" variant="secondary" onClick={onRegisterNeutral}>
            <Plus size={14} aria-hidden="true" />
            Registrar atividade extra
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section className={styles.card} aria-label="Seu treino de hoje">
      <div className={styles.headerRow}>
        <div className={styles.titleCluster}>
          <span className={styles.iconBox} aria-hidden="true">
            <Dumbbell size={16} />
          </span>
          <div className={styles.titleStack}>
            <h2 className={styles.title}>Seu treino de hoje</h2>
            <span className={styles.subtitle}>
              {hasTodayEntries
                ? `${todayEntries.length} ${todayEntries.length === 1 ? 'atividade registrada' : 'atividades registradas'} (${formatExerciseDuration(totalMinutes)}).`
                : 'Registre qualquer atividade no seu ritmo ou configure sua semana.'}
            </span>
          </div>
        </div>
      </div>

      <div className={styles.actionsRow}>
        <Button type="button" size="sm" variant="secondary" onClick={onRegisterNeutral}>
          <Plus size={14} aria-hidden="true" />
          Registrar atividade
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onOpenRoutine}>
          <CalendarCog size={14} aria-hidden="true" />
          Configurar rotina semanal
        </Button>
      </div>
    </section>
  );
}
