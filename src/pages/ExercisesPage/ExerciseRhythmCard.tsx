import { Clock, Flame, SlidersHorizontal } from 'lucide-react';
import { formatExerciseDuration } from '@/domain/exercises/exerciseMetricsCalculator';
import type { ISODateString } from '@/domain/types';
import styles from './ExerciseRhythmCard.module.css';

export interface RhythmDayTile {
  date: ISODateString;
  weekday: string;
  dayMonth: string;
  hasWorkout: boolean;
  totalMin: number;
  label: string | null;
}

export interface ExerciseRhythmCardProps {
  weekActiveDays: number;
  weeklyDaysGoal: number;
  weekMinutes: number;
  weekEstimatedKcal: number;
  selectedDate: ISODateString;
  last7DaysStrip: RhythmDayTile[];
  showDailyMinutes?: boolean;
  onEditWeeklyGoal: () => void;
}

/**
 * Card resumo semanal tocável de `/exercicios`:
 * exibe progresso semanal de treinos, strip dos 7 dias (com minutos no modo padrão e dots no simplificado),
 * duração acumulada e gasto estimado. Tocar no card abre o ajuste rápido da meta semanal.
 */
export function ExerciseRhythmCard({
  weekActiveDays,
  weeklyDaysGoal,
  weekMinutes,
  weekEstimatedKcal,
  selectedDate,
  last7DaysStrip,
  showDailyMinutes = true,
  onEditWeeklyGoal,
}: ExerciseRhythmCardProps) {
  return (
    <button
      type="button"
      className={styles.rhythmButton}
      onClick={onEditWeeklyGoal}
      aria-label={`Resumo semanal: ${weekActiveDays} de ${weeklyDaysGoal} treinos na semana. Toque para ajustar meta semanal`}
    >
      <div className={styles.topRow}>
        <div className={styles.headlineBlock}>
          <span className={styles.eyebrow}>Sua semana</span>
          <strong className={styles.headline}>
            {weekActiveDays} de {weeklyDaysGoal} {weeklyDaysGoal === 1 ? 'treino' : 'treinos'} na
            semana
          </strong>
        </div>

        <span className={styles.goalChip}>
          <SlidersHorizontal size={13} aria-hidden="true" />
          Meta: {weeklyDaysGoal}x
        </span>
      </div>

      {showDailyMinutes ? (
        <div className={styles.daysStripGrid} aria-hidden="true">
          {last7DaysStrip.map((day) => {
            const isCurrent = day.date === selectedDate;
            return (
              <div
                key={day.date}
                className={`${styles.dayTile} ${day.hasWorkout ? styles.dayTileActive : ''} ${
                  isCurrent ? styles.dayTileSelected : ''
                }`}
              >
                <span className={styles.dayWeekday}>{day.weekday}</span>
                <span className={styles.dayDateNum}>{day.dayMonth}</span>
                <strong className={styles.dayMinutes}>
                  {day.hasWorkout ? `${day.totalMin}m` : '—'}
                </strong>
              </div>
            );
          })}
        </div>
      ) : (
        <div className={styles.daysDotsRow} aria-hidden="true">
          {last7DaysStrip.map((day) => {
            const isCurrent = day.date === selectedDate;
            const shortLetter = day.weekday.slice(0, 1).toUpperCase();
            return (
              <div
                key={day.date}
                className={`${styles.dayCell} ${day.hasWorkout ? styles.dayCellActive : ''} ${
                  isCurrent ? styles.dayCellSelected : ''
                }`}
              >
                <span className={styles.dayInitial}>{shortLetter}</span>
                <span
                  className={`${styles.dayDot} ${day.hasWorkout ? styles.dayDotActive : ''}`}
                />
              </div>
            );
          })}
        </div>
      )}

      <div className={styles.metricsFooter}>
        <span className={styles.metricItem}>
          <Clock size={14} aria-hidden="true" color="var(--color-brand-primary)" />
          Tempo total:{' '}
          <strong className={styles.metricStrong}>{formatExerciseDuration(weekMinutes)}</strong>
        </span>

        <span className={styles.metricItem}>
          <Flame size={14} aria-hidden="true" color="#fb923c" />
          Gasto estimado:{' '}
          <strong className={styles.metricStrong}>
            {weekEstimatedKcal > 0
              ? `~${weekEstimatedKcal.toLocaleString('pt-BR')} kcal`
              : '—'}
          </strong>
        </span>
      </div>
    </button>
  );
}
