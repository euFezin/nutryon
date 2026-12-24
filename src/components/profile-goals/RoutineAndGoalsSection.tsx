import { Check } from 'lucide-react';
import { ACTIVITY_LABELS } from '@/domain/metabolic/calculator';
import type { ActivityLevel } from '@/domain/types';
import styles from './ProfileGoals.module.css';

const WEEKLY_TRAINING_OPTIONS = [1, 2, 3, 4, 5, 6, 7] as const;

const SHORT_ACTIVITY_SUBTITLES: Record<ActivityLevel, string> = {
  sedentary: 'Rotina sentada',
  light: '1 a 3 dias/sem',
  moderate: '3 a 5 dias/sem',
  active: '6 a 7 dias/sem',
  very_active: 'Treino diário intenso',
};

export interface RoutineAndGoalsSectionProps {
  activityLevel: ActivityLevel;
  onActivityLevelChange: (value: ActivityLevel) => void;
  weeklyTrainingDays?: number;
  onWeeklyTrainingDaysChange?: (days: number) => void;
}

export function RoutineAndGoalsSection({
  activityLevel,
  onActivityLevelChange,
  weeklyTrainingDays,
  onWeeklyTrainingDaysChange,
}: RoutineAndGoalsSectionProps) {
  const levels = Object.keys(ACTIVITY_LABELS) as ActivityLevel[];

  return (
    <section className={styles.blockCard} aria-labelledby="routine-section-heading">
      <div className={styles.fieldGroup}>
        <h2 id="routine-section-heading" className={styles.blockTitle}>
          Nível de atividade
        </h2>
        <div className={styles.activityList} role="radiogroup" aria-label="Nível de atividade">
          {levels.map((key) => {
            const item = ACTIVITY_LABELS[key];
            const active = activityLevel === key;
            return (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={active}
                className={`${styles.activityBtn} ${active ? styles.activityBtnActive : ''}`}
                onClick={() => onActivityLevelChange(key)}
              >
                <div className={styles.activityText}>
                  <span className={styles.choiceTitle}>{item.label}</span>
                  <span className={styles.choiceDesc}>{SHORT_ACTIVITY_SUBTITLES[key]}</span>
                </div>
                {active && <Check size={16} aria-hidden="true" color="var(--color-brand-primary)" />}
              </button>
            );
          })}
        </div>
      </div>

      {typeof weeklyTrainingDays === 'number' && onWeeklyTrainingDaysChange && (
        <div className={styles.fieldGroup}>
          <span className={styles.fieldLabel}>Meta semanal de treinos</span>
          <div className={styles.frequencyRow} role="group" aria-label="Meta semanal de treinos">
            {WEEKLY_TRAINING_OPTIONS.map((days) => {
              const active = weeklyTrainingDays === days;
              return (
                <button
                  key={days}
                  type="button"
                  aria-pressed={active}
                  className={`${styles.freqPill} ${active ? styles.freqPillActive : ''}`}
                  onClick={() => onWeeklyTrainingDaysChange(days)}
                >
                  {days}x/sem
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
