import { useId } from 'react';
import styles from './CalorieArcGauge.module.css';

export interface CalorieArcGaugeProps {
  consumedKcal: number;
  targetKcal: number | null;
  remainingKcal: number | null;
  exceeded: boolean;
}

const integerFormatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });

const CX = 90;
const CY = 92;
const RADIUS = 72;
const START_ANGLE_DEG = 150;
const SWEEP_DEG = 240;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

const START_PT = polarToCartesian(CX, CY, RADIUS, START_ANGLE_DEG);
const END_PT = polarToCartesian(CX, CY, RADIUS, START_ANGLE_DEG + SWEEP_DEG);
const ARC_PATH = `M ${START_PT.x.toFixed(2)} ${START_PT.y.toFixed(2)} A ${RADIUS} ${RADIUS} 0 1 1 ${END_PT.x.toFixed(2)} ${END_PT.y.toFixed(2)}`;
const ARC_LENGTH = 2 * Math.PI * RADIUS * (SWEEP_DEG / 360);

export function CalorieArcGauge({
  consumedKcal,
  targetKcal,
  remainingKcal,
  exceeded,
}: CalorieArcGaugeProps) {
  const gradientId = useId();
  const hasTarget = targetKcal !== null && targetKcal > 0;
  const ratio = hasTarget ? Math.max(0, Math.min(1, consumedKcal / targetKcal)) : 0;
  const dashOffset = ARC_LENGTH * (1 - ratio);

  const centerNumber =
    hasTarget && remainingKcal !== null
      ? integerFormatter.format(Math.round(Math.abs(remainingKcal)))
      : integerFormatter.format(Math.round(consumedKcal));

  const centerLabel = !hasTarget ? 'kcal consumidas' : exceeded ? 'Excedente' : 'Restantes';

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
      <svg className={styles.svg} viewBox="0 0 180 148" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="100%" x2="100%" y2="0%">
            {exceeded ? (
              <>
                <stop offset="0%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#EF4444" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#10B981" />
                <stop offset="55%" stopColor="#22C55E" />
                <stop offset="100%" stopColor="#4ADE80" />
              </>
            )}
          </linearGradient>
        </defs>

        <path d={ARC_PATH} className={styles.track} />
        {hasTarget && ratio > 0 && (
          <path
            d={ARC_PATH}
            className={styles.progress}
            stroke={`url(#${gradientId})`}
            strokeDasharray={ARC_LENGTH}
            strokeDashoffset={dashOffset}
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
