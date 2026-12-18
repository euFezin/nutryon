import { useState } from 'react';
import { CalendarDays, ChevronDown } from 'lucide-react';
import { Card, ProgressBar } from '@/components/ui';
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
  weekMinutes: number;
  sessionsCount: number;
  weekActiveDays: number;
  weeklyDaysGoal: number;
  selectedDate: ISODateString;
  last7DaysStrip: RhythmDayTile[];
  presets: readonly number[];
  onSelectDate: (date: ISODateString) => void;
  onUpdateWeeklyGoal: (days: number) => void | Promise<void>;
}

/**
 * Card "Ritmo dos últimos 7 dias" em estética midnight.
 * Remove o badge de referência OMS e move o ajuste de meta para rodapé expansível.
 */
export function ExerciseRhythmCard({
  weekMinutes,
  sessionsCount,
  weekActiveDays,
  weeklyDaysGoal,
  selectedDate,
  last7DaysStrip,
  presets,
  onSelectDate,
  onUpdateWeeklyGoal,
}: ExerciseRhythmCardProps) {
  const [goalConfigOpen, setGoalConfigOpen] = useState(false);

  return (
    <Card className={styles.weeklyCard}>
      <div className={styles.cardHeader}>
        <div className={styles.titleGroup}>
          <span className={styles.iconBox} aria-hidden="true">
            <CalendarDays size={18} />
          </span>
          <div className={styles.titleWrap}>
            <h2 className={styles.sectionTitle}>Ritmo dos últimos 7 dias</h2>
            <p className={styles.mutedText}>
              {formatExerciseDuration(weekMinutes)} acumulados · {sessionsCount}{' '}
              {sessionsCount === 1 ? 'sessão' : 'sessões'}
            </p>
          </div>
        </div>
      </div>

      <div className={styles.weeklyProgressRow}>
        <div className={styles.weeklyHeadline}>
          <strong className={styles.weeklyBigValue}>
            {weekActiveDays} / {weeklyDaysGoal} dias
          </strong>
          <span className={styles.mutedText}>
            {weekActiveDays >= weeklyDaysGoal
              ? 'Meta semanal de frequência atingida!'
              : `Faltam ${weeklyDaysGoal - weekActiveDays} ${
                  weeklyDaysGoal - weekActiveDays === 1 ? 'dia' : 'dias'
                } para sua meta semanal`}
          </span>
        </div>
        <ProgressBar
          value={weekActiveDays}
          max={weeklyDaysGoal}
          tone="brand"
          label="Progresso semanal de dias de treino"
        />
      </div>

      <div className={styles.weekDaysStrip} role="group" aria-label="Últimos 7 dias">
        {last7DaysStrip.map((day) => {
          const isCurrent = day.date === selectedDate;
          return (
            <button
              key={day.date}
              type="button"
              className={`${styles.dayTile} ${day.hasWorkout ? styles.dayTileActive : ''} ${
                isCurrent ? styles.dayTileSelected : ''
              }`}
              title={
                day.hasWorkout
                  ? `${day.dayMonth}: ${formatExerciseDuration(day.totalMin)}${
                      day.label ? ` · ${day.label}` : ''
                    }`
                  : `${day.dayMonth}: sem treino registrado`
              }
              onClick={() => onSelectDate(day.date)}
            >
              <span className={styles.dayWeekday}>{day.weekday}</span>
              <span className={styles.dayNum}>{day.dayMonth}</span>
              <span className={styles.dayStatus}>
                {day.hasWorkout ? `${day.totalMin}m` : '—'}
              </span>
            </button>
          );
        })}
      </div>

      <footer className={styles.goalFooter}>
        <button
          type="button"
          className={styles.goalToggleBtn}
          aria-expanded={goalConfigOpen}
          aria-controls="rhythm-goal-panel"
          onClick={() => setGoalConfigOpen((prev) => !prev)}
        >
          <span>Meta: {weeklyDaysGoal}x/sem</span>
          <ChevronDown
            size={15}
            aria-hidden="true"
            className={`${styles.goalChevron} ${goalConfigOpen ? styles.goalChevronOpen : ''}`}
          />
        </button>

        {goalConfigOpen && (
          <div
            id="rhythm-goal-panel"
            className={styles.goalConfigBar}
            role="group"
            aria-label="Escolher meta semanal de dias de treino"
          >
            <span className={styles.goalConfigLabel}>Sua meta de dias ativos/semana:</span>
            <div className={styles.goalPills}>
              {presets.map((days) => (
                <button
                  key={days}
                  type="button"
                  className={`${styles.presetPill} ${
                    weeklyDaysGoal === days ? styles.presetPillActive : ''
                  }`}
                  onClick={() => {
                    setGoalConfigOpen(false);
                    void onUpdateWeeklyGoal(days);
                  }}
                >
                  {days}x
                </button>
              ))}
            </div>
          </div>
        )}
      </footer>
    </Card>
  );
}
