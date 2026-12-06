import styles from './ProgressBar.module.css';

export interface ProgressBarProps {
  value: number;
  max?: number;
  tone?: 'brand' | 'protein' | 'carbs' | 'fat' | 'danger';
  label: string;
}

export function ProgressBar({ value, max = 100, tone = 'brand', label }: ProgressBarProps) {
  const safeMax = max > 0 ? max : 100;
  const clampedPercent = Math.max(0, Math.min(100, (value / safeMax) * 100));

  return (
    <div
      className={styles.track}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={Math.round(value)}
    >
      <div className={`${styles.fill} ${styles[tone]}`} style={{ width: `${clampedPercent}%` }} />
    </div>
  );
}
