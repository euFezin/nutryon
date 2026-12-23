import { useId } from 'react';
import styles from './CalorieArcGauge.module.css';

export interface CalorieArcGaugeProps {
  consumedKcal: number;
  targetKcal: number | null;
  remainingKcal: number | null;
  exceeded: boolean;
}

const integerFormatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });

const SIZE = 176;
const CX = SIZE / 2;
const CY = SIZE / 2;
const RADIUS = 72;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function CalorieArcGauge({
  consumedKcal,
  targetKcal,
  remainingKcal,
  exceeded,
}: CalorieArcGaugeProps) {
  const gradientId = useId();
  const hasTarget = targetKcal !== null && targetKcal > 0;
  const ratio = hasTarget ? Math.max(0, Math.min(1, consumedKcal / targetKcal)) : 0;
  const dashOffset = CIRCUMFERENCE * (1 - ratio);

  const centerNumber =
    hasTarget && remainingKcal !== null
      ? integerFormatter.format(Math.round(Math.abs(remainingKcal)))
      : integerFormatter.format(Math.round(consumedKcal));

  const centerLabel = !hasTarget
    ? 'kcal consumidas'
    : exceeded
      ? 'Excedidas'
      : 'Restantes';

  const ariaValueText = !hasTarget
    ? 'Sem meta definida'
    : exceeded
      ? `${centerNumber} kcal acima da meta diária de ${integerFormatter.format(targetKcal)} kcal.`
      : `${centerNumber} kcal restantes da meta diária de ${integerFormatter.format(targetKcal)} kcal.`;

  return (
    <div
      className={styles.wrap}
      role="progressbar"
      aria-label="Calorias consumidas"
      aria-valuemin={0}
      aria-valuemax={hasTarget ? Math.round(targetKcal) : 100}
      aria-valuenow={hasTarget ? Math.round(consumedKcal) : 0}
      aria-valuetext={ariaValueText}
    >
      <svg className={styles.svg} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            {exceeded ? (
              <>
                <stop offset="0%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#EF4444" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="var(--color-brand-primary, #22c55e)" />
                <stop offset="100%" stopColor="var(--color-brand-primary-hover, #16a34a)" />
              </>
            )}
          </linearGradient>
        </defs>

        <circle cx={CX} cy={CY} r={RADIUS} className={styles.track} />
        {hasTarget && ratio > 0 && (
          <circle
            cx={CX}
            cy={CY}
            r={RADIUS}
            className={styles.progress}
            stroke={`url(#${gradientId})`}
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
            transform={`rotate(-90 ${CX} ${CY})`}
          />
        )}
      </svg>

      <div className={styles.centerText}>
        <strong className={`${styles.value} ${exceeded ? styles.valueExceeded : ''}`}>
          {centerNumber}
        </strong>
        <span className={styles.label}>{centerLabel}</span>
      </div>
    </div>
  );
}
