import styles from './ProgressBar.module.css';

export interface ProgressBarProps {
  value: number;
  max?: number;
  tone?: 'brand' | 'protein' | 'carbs' | 'fat' | 'danger';
  label: string;
  /** Quando verdadeiro (ex.: sem meta nutricional ativa), mantém a barra neutra em 0% sem sugerir 100%. */
  inactive?: boolean;
}

export function ProgressBar({
  value,
  max = 100,
  tone = 'brand',
  label,
  inactive = false,
}: ProgressBarProps) {
  const safeMax = max > 0 ? max : 100;
  const clampedPercent = inactive ? 0 : Math.max(0, Math.min(100, (value / safeMax) * 100));

  return (
    <div
      className={`${styles.track} ${inactive ? styles.trackInactive : ''}`}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={inactive ? 100 : safeMax}
      aria-valuenow={inactive ? 0 : Math.round(value)}
      aria-valuetext={inactive ? 'Sem meta definida' : undefined}
    >
      <div className={`${styles.fill} ${styles[tone]}`} style={{ width: `${clampedPercent}%` }} />
    </div>
  );
}
