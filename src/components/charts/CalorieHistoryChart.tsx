import { useState } from 'react';
import { Badge } from '@/components/ui';
import type {
  DailyNutritionReportPoint,
  DayRecordQuality,
} from '@/domain/reports/nutritionReport';
import type { ISODateString } from '@/domain/types';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import styles from './CalorieHistoryChart.module.css';

export interface CalorieHistoryChartProps {
  days: DailyNutritionReportPoint[];
  targetCalories: number | null;
  showReadout?: boolean;
  selectedDate?: ISODateString | null;
  onSelectDate?: (date: ISODateString) => void;
}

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
    return { label: 'Dia completo', variant: 'brand' };
  }
  if (quality === 'partial_heuristic') {
    return { label: 'Registro parcial', variant: 'warning' };
  }
  return { label: 'Sem registros', variant: 'neutral' };
}

export function CalorieHistoryChart({
  days,
  targetCalories,
  showReadout = true,
  selectedDate: controlledSelectedDate,
  onSelectDate,
}: CalorieHistoryChartProps) {
  const [internalSelectedDate, setInternalSelectedDate] = useState<ISODateString | null>(null);
  const selectedDate =
    controlledSelectedDate !== undefined ? controlledSelectedDate : internalSelectedDate;
  const setSelectedDate = (date: ISODateString) => {
    setInternalSelectedDate(date);
    onSelectDate?.(date);
  };
  const isCompact = useMediaQuery('(max-width: 640px)');

  if (days.length === 0) {
    return null;
  }

  const chartWidth = isCompact ? 340 : 680;
  const chartHeight = isCompact ? 220 : 260;
  const padLeft = isCompact ? 42 : 54;
  const padRight = isCompact ? 12 : 20;
  const padTop = isCompact ? 26 : 24;
  const padBottom = isCompact ? 30 : 34;

  const plotWidth = chartWidth - padLeft - padRight;
  const plotHeight = chartHeight - padTop - padBottom;

  const maxLogged = Math.max(...days.map((d) => d.totals.kcal), 0);
  const rawMax = Math.max(maxLogged, targetCalories ?? 0, 500);
  const yMax = Math.ceil((rawMax * 1.15) / 250) * 250;

  const getY = (kcal: number): number => {
    return padTop + (1 - kcal / yMax) * plotHeight;
  };

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
    const val = Math.round(ratio * yMax);
    return { value: val, y: getY(val) };
  });

  const step = plotWidth / days.length;
  const minBarWidth = days.length > 35 ? 2 : isCompact ? 5 : 6;
  const barWidth = Math.max(minBarWidth, Math.min(isCompact ? 24 : 34, step * 0.64));

  const xLabelIndices = new Set<number>([0, days.length - 1]);
  if (days.length <= 7) {
    for (let i = 0; i < days.length; i += 1) xLabelIndices.add(i);
  } else if (isCompact) {
    xLabelIndices.add(Math.round((days.length - 1) / 3));
    xLabelIndices.add(Math.round(((days.length - 1) * 2) / 3));
  } else {
    const stride = Math.ceil(days.length / 6);
    for (let i = 0; i < days.length; i += stride) xLabelIndices.add(i);
  }

  const defaultDay =
    [...days].reverse().find((d) => d.quality !== 'empty') ?? days[days.length - 1];
  const inspected = days.find((d) => d.date === selectedDate) ?? defaultDay;
  const inspectedBadge = getQualityBadge(inspected.quality);
  const targetY = targetCalories !== null ? getY(targetCalories) : null;
  const targetLabelY =
    targetY !== null
      ? targetY - 8 < padTop
        ? targetY + 14
        : targetY - 6
      : null;

  return (
    <div className={styles.wrapper}>
      {showReadout && (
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
      )}

      <div className={styles.svgWrap}>
        <svg
          className={styles.svg}
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          role="img"
          aria-label={`Gráfico histórico de calorias diárias nos últimos ${days.length} dias`}
        >
          {yTicks.map((tick) => (
            <g key={tick.value}>
              <line
                x1={padLeft}
                y1={tick.y}
                x2={chartWidth - padRight}
                y2={tick.y}
                className={styles.gridLine}
              />
              <text
                x={padLeft - 7}
                y={tick.y + 4}
                textAnchor="end"
                className={styles.axisText}
              >
                {tick.value}
              </text>
            </g>
          ))}

          {days.map((day, idx) => {
            const slotX = padLeft + step * idx;
            const centerX = slotX + step / 2;
            const x = centerX - barWidth / 2;
            const baseY = padTop + plotHeight;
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
                ? 'dia completo'
                : day.quality === 'partial_heuristic'
                  ? 'registro parcial'
                  : 'sem registros';

            return (
              <g
                key={day.date}
                className={styles.barGroup}
                tabIndex={0}
                role="button"
                aria-label={`${formatFullDate(day.date)}: ${
                  isEmpty ? 'sem registros' : `${Math.round(day.totals.kcal)} kcal`
                } (${statusLabel})`}
                onMouseEnter={() => setSelectedDate(day.date)}
                onFocus={() => setSelectedDate(day.date)}
                onClick={() => setSelectedDate(day.date)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setSelectedDate(day.date);
                  }
                }}
              >
                <rect
                  x={slotX}
                  y={padTop}
                  width={step}
                  height={plotHeight}
                  className={styles.hitArea}
                />
                <rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={barHeight}
                  rx={3}
                  className={`${styles.barShape} ${barClass} ${isSelected ? styles.barSelected : ''}`}
                />
              </g>
            );
          })}

          {targetY !== null && targetLabelY !== null && targetCalories !== null && (
            <g pointerEvents="none">
              <line
                x1={padLeft}
                y1={targetY}
                x2={chartWidth - padRight}
                y2={targetY}
                className={styles.targetLine}
              />
              <text
                x={chartWidth - padRight - 2}
                y={targetLabelY}
                textAnchor="end"
                className={styles.targetLabel}
              >
                Meta: {targetCalories.toLocaleString('pt-BR')} kcal
              </text>
            </g>
          )}

          {Array.from(xLabelIndices)
            .sort((a, b) => a - b)
            .map((idx) => {
              const day = days[idx];
              const centerX = padLeft + step * idx + step / 2;
              return (
                <text
                  key={day.date}
                  x={centerX}
                  y={chartHeight - 10}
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
          Dia completo
        </span>
        <span className={styles.legendItem}>
          <span className={styles.swatchPartial} aria-hidden="true" />
          Registro parcial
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
