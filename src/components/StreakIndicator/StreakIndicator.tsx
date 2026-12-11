import styles from './StreakIndicator.module.css';

export interface StreakIndicatorProps {
  currentStreak: number;
  bestStreak: number;
}

function formatDayCount(days: number): string {
  return `${days} ${days === 1 ? 'dia' : 'dias'}`;
}

/**
 * Indicador silencioso de sequência diária (streak) para a região superior do Dashboard.
 * Mantém marcação enxuta e desacoplada para futura reformulação visual.
 */
export function StreakIndicator({ currentStreak, bestStreak }: StreakIndicatorProps) {
  const currentLabel = formatDayCount(currentStreak);
  const bestLabel = formatDayCount(bestStreak);

  return (
    <div
      className={styles.indicator}
      aria-label={`Sequência atual: ${currentLabel}. Recorde histórico: ${bestLabel}.`}
    >
      <span className={styles.icon} aria-hidden="true">
        🔥
      </span>
      <span className={styles.current}>{currentLabel}</span>
      <span className={styles.separator} aria-hidden="true">
        ·
      </span>
      <span className={styles.record}>Recorde: {bestLabel}</span>
    </div>
  );
}
