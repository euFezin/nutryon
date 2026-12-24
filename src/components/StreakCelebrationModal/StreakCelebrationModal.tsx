import type { CSSProperties } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui';
import {
  getStreakFlameTheme,
  type StreakFlameDescriptor,
} from '@/domain/streak/streakFlame';
import { shiftISODate } from '@/domain/tracker/dateUtils';
import type { DailyStreakSummary, ISODateString } from '@/domain/types';
import styles from './StreakCelebrationModal.module.css';

export interface StreakCelebrationModalProps {
  summary: DailyStreakSummary;
  flame: StreakFlameDescriptor;
  streakGoalDays: number;
  onContinue: () => void;
}

const WEEKDAY_INITIALS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'] as const;

function formatStreakCount(days: number): string {
  return days === 1 ? '1 dia seguido' : `${days} dias seguidos`;
}

function getWeekdayInitial(isoDate: ISODateString): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return WEEKDAY_INITIALS[date.getDay()] ?? '';
}

function getDayNumber(isoDate: ISODateString): string {
  return String(Number(isoDate.split('-')[2] ?? '0'));
}

export function StreakCelebrationModal({
  summary,
  flame,
  streakGoalDays,
  onContinue,
}: StreakCelebrationModalProps) {
  const flameTheme = getStreakFlameTheme(flame.tier);
  const backdropStyle = {
    '--celebration-glow-rgb': flameTheme.glowRgb,
    '--celebration-accent': flameTheme.accent,
  } as CSSProperties;
  const remainingToGoal = Math.max(0, streakGoalDays - summary.currentStreak);
  const calendarDays =
    summary.recent7Days && summary.recent7Days.length === 7
      ? summary.recent7Days
      : Array.from({ length: 7 }, (_, index) => {
          const daysAgo = 6 - index;
          const date = shiftISODate(summary.evaluatedDate, -daysAgo);
          const active = daysAgo < summary.currentStreak;
          return { date, active };
        });

  return (
    <div
      className={styles.fullscreenBackdrop}
      style={backdropStyle}
      role="dialog"
      aria-modal="true"
      aria-labelledby="streak-celebration-heading"
      data-streak-celebration="true"
    >
      <div className={styles.spacerTop} />

      <div className={styles.centerStage}>
        <div className={styles.flameHalo}>
          <img src={flame.imagePath} alt="" className={styles.flameImg} aria-hidden="true" />
        </div>

        <div className={styles.textGroup}>
          <span className={styles.eyebrow}>Chama acesa hoje!</span>
          <h2 id="streak-celebration-heading" className={styles.daysHeadline}>
            {formatStreakCount(summary.currentStreak)}
          </h2>
          <p className={styles.subtitle}>
            {remainingToGoal === 0
              ? `Meta de ${streakGoalDays} dias concluída!`
              : `Faltam ${remainingToGoal} ${remainingToGoal === 1 ? 'dia' : 'dias'} para sua meta de ${streakGoalDays} dias.`}
          </p>
        </div>

        <div className={styles.calendarCard} aria-label="Últimos 7 dias de sequência">
          <span className={styles.calendarTitle}>Últimos 7 dias</span>
          <div className={styles.weekGrid}>
            {calendarDays.map((day) => {
              const isTodayCell = day.date === summary.evaluatedDate;
              return (
                <div key={day.date} className={styles.dayCell}>
                  <span className={styles.dayInitial}>{getWeekdayInitial(day.date)}</span>
                  <span
                    data-active={day.active ? 'true' : 'false'}
                    aria-label={`${day.date}: ${day.active ? 'ativo' : 'sem registro'}`}
                    className={`${styles.dayDot} ${
                      day.active ? styles.dayDotActive : ''
                    } ${isTodayCell ? styles.dayDotToday : ''}`}
                  >
                    {day.active ? <Check size={16} strokeWidth={3} aria-hidden="true" /> : getDayNumber(day.date)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className={styles.footerActions}>
        <Button type="button" className={styles.continueBtn} onClick={onContinue}>
          Continuar
        </Button>
      </div>
    </div>
  );
}
