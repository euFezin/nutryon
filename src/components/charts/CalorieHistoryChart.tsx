import { useState } from 'react';
import { Badge } from '@/components/ui';
import type {
  DailyNutritionReportPoint,
  DayRecordQuality,
} from '@/domain/reports/nutritionReport';
import type { ISODateString } from '@/domain/types';
import styles from './CalorieHistoryChart.module.css';

export interface CalorieHistoryChartProps {
  days: DailyNutritionReportPoint[];
  targetCalories: number | null;
}

const CHART_WIDTH = 680;
const CHART_HEIGHT = 260;
const PAD_LEFT = 54;
const PAD_RIGHT = 20;
const PAD_TOP = 24;
const PAD_BOTTOM = 34;

function formatShortDate(dateStr: ISODateString): string {
  const [, m, d] = dateStr.split('-');
  return `${d}/${m}`;
}

function formatFullDate(dateStr: ISODateString): string {
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

function getQualityBadge(quality: DayRecordQuality): {
  label: string;
  variant: 'brand' | 'warning' | 'neutral';
} {
  if (quality === 'apparently_complete') {
    return { label: 'Aparentemente completo (heurística)', variant: 'brand' };
  }
  if (quality === 'partial_heuristic') {
    return { label: 'Registro parcial (heurística)', variant: 'warning' };
  }
  return { label: 'Sem registros', variant: 'neutral' };
}

export function CalorieHistoryChart({ days, targetCalories }: CalorieHistoryChartProps) {
  const [selectedDate, setSelectedDate] = useState<ISODateString | null>(null);

  if (days.length === 0) {
    return null;
  }

  const plotWidth = CHART_WIDTH - PAD_LEFT - PAD_RIGHT;
  const plotHeight = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;

  const maxLogged = Math.max(...days.map((d) => d.totals.kcal), 0);
  const rawMax = Math.max(maxLogged, targetCalories ?? 0, 500);
  const yMax = Math.ceil((rawMax * 1.15) / 250) * 250;

  const getY = (kcal: number): number => {
    return PAD_TOP + (1 - kcal / yMax) * plotHeight;
  };

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
    const val = Math.round(ratio * yMax);
    return { value: val, y: getY(val) };
  });

  const step = plotWidth / days.length;
  const barWidth = Math.max(6, Math.min(34, step * 0.62));

  const xLabelIndices = new Set<number>([0, days.length - 1]);
  if (days.length <= 7) {
    for (let i = 0; i < days.length; i += 1) xLabelIndices.add(i);
  } else {
    const stride = Math.ceil(days.length / 6);
    for (let i = 0; i < days.length; i += stride) xLabelIndices.add(i);
  }

  const defaultDay =
    [...days].reverse().find((d) => d.quality !== 'empty') ?? days[days.length - 1];
  const inspected = days.find((d) => d.date === selectedDate) ?? defaultDay;
  const inspectedBadge = getQualityBadge(inspected.quality);
  const targetY = targetCalories !== null ? getY(targetCalories) : null;

  return (
    <div className={styles.wrapper}>
      <div className={styles.readout} aria-live="polite">
        <div className={styles.readoutPrimary}>
          <span>
            Data: <strong>{formatFullDate(inspected.date)}</strong>
          </span>
          {inspected.quality === 'empty' ? (
            <span>Nenhum alimento registrado nesta data</span>
          ) : (
            <>
              <span>
                Calorias: <strong>{Math.round(inspected.totals.kcal)} kcal</strong>
                {inspected.caloriePctOfTarget !== null
                  ? ` (${inspected.caloriePctOfTarget}% da meta)`
                  : ''}
              </span>
              <span>
                P: <strong>{inspected.totals.proteinG}g</strong> · C:{' '}
                <strong>{inspected.totals.carbsG}g</strong> · G:{' '}
                <strong>{inspected.totals.fatG}g</strong>
              </span>
            </>
          )}
        </div>
        <Badge variant={inspectedBadge.variant}>{inspectedBadge.label}</Badge>
      </div>

      <div className={styles.svgWrap}>
        <svg
          className={styles.svg}
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          role="img"
          aria-label={`Gráfico histórico de calorias diárias nos últimos ${days.length} dias`}
        >
          {yTicks.map((tick) => (
            <g key={tick.value}>
              <line
                x1={PAD_LEFT}
                y1={tick.y}
                x2={CHART_WIDTH - PAD_RIGHT}
                y2={tick.y}
                className={styles.gridLine}
              />
              <text
                x={PAD_LEFT - 8}
                y={tick.y + 4}
                textAnchor="end"
                className={styles.axisText}
              >
                {tick.value}
              </text>
            </g>
          ))}

          {days.map((day, idx) => {
            const centerX = PAD_LEFT + step * idx + step / 2;
            const x = centerX - barWidth / 2;
            const baseY = PAD_TOP + plotHeight;
            const isSelected = day.date === inspected.date;

            const isEmpty = day.quality === 'empty';
            const barHeight = isEmpty
              ? 4
              : Math.max(4, (day.totals.kcal / yMax) * plotHeight);
            const y = baseY - barHeight;

            const barClass =
              day.quality === 'apparently_complete'
                ? styles.barComplete
                : day.quality === 'partial_heuristic'
                  ? styles.barPartial
                  : styles.barEmpty;

            const statusLabel =
              day.quality === 'apparently_complete'
                ? 'registro aparentemente completo pela heurística'
                : day.quality === 'partial_heuristic'
                  ? 'registro potencialmente parcial pela heurística'
                  : 'sem registros';

            return (
              <rect
                key={day.date}
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                rx={3}
                className={`${barClass} ${isSelected ? styles.barSelected : ''}`}
                tabIndex={0}
                role="button"
                aria-label={`${formatFullDate(day.date)}: ${
                  isEmpty ? 'sem registros' : `${Math.round(day.totals.kcal)} kcal`
                } (${statusLabel})`}
                onMouseEnter={() => setSelectedDate(day.date)}
                onFocus={() => setSelectedDate(day.date)}
                onClick={() => setSelectedDate(day.date)}
              />
            );
          })}

          {targetY !== null && targetCalories !== null && (
            <g>
              <line
                x1={PAD_LEFT}
                y1={targetY}
                x2={CHART_WIDTH - PAD_RIGHT}
                y2={targetY}
                className={styles.targetLine}
              />
              <text
                x={CHART_WIDTH - PAD_RIGHT}
                y={Math.max(PAD_TOP + 10, targetY - 6)}
                textAnchor="end"
                className={styles.targetLabel}
              >
                Meta: {targetCalories} kcal
              </text>
            </g>
          )}

          {Array.from(xLabelIndices)
            .sort((a, b) => a - b)
            .map((idx) => {
              const day = days[idx];
              const centerX = PAD_LEFT + step * idx + step / 2;
              return (
                <text
                  key={day.date}
                  x={centerX}
                  y={CHART_HEIGHT - 10}
                  textAnchor="middle"
                  className={styles.axisText}
                >
                  {formatShortDate(day.date)}
                </text>
              );
            })}
        </svg>
      </div>

      <div className={styles.legend}>
        <span className={styles.legendItem}>
          <span className={styles.swatchComplete} aria-hidden="true" />
          Aparentemente completo (heurística)
        </span>
        <span className={styles.legendItem}>
          <span className={styles.swatchPartial} aria-hidden="true" />
          Registro parcial (heurística)
        </span>
        <span className={styles.legendItem}>
          <span className={styles.swatchEmpty} aria-hidden="true" />
          Sem registros
        </span>
        {targetCalories !== null && (
          <span className={styles.legendItem}>
            <span className={styles.swatchTarget} aria-hidden="true" />
            Meta calórica configurada
          </span>
        )}
      </div>
    </div>
  );
}
