import { useState } from 'react';
import type { HabitDailyChartPoint, ISODateString } from '@/domain/types';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import styles from './HabitTrendChart.module.css';

export interface HabitTrendChartProps {
  points: HabitDailyChartPoint[];
  waterGoalMl: number;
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

export function HabitTrendChart({
  points,
  waterGoalMl,
  showReadout = true,
  selectedDate: controlledSelectedDate,
  onSelectDate,
}: HabitTrendChartProps) {
  const [internalSelectedDate, setInternalSelectedDate] = useState<ISODateString | null>(null);
  const selectedDate =
    controlledSelectedDate !== undefined ? controlledSelectedDate : internalSelectedDate;
  const setSelectedDate = (date: ISODateString) => {
    setInternalSelectedDate(date);
    onSelectDate?.(date);
  };
  const isCompact = useMediaQuery('(max-width: 640px)');

  if (points.length === 0) {
    return null;
  }

  const chartWidth = isCompact ? 340 : 680;
  const chartHeight = isCompact ? 200 : 240;
  const padLeft = isCompact ? 42 : 52;
  const padRight = isCompact ? 14 : 20;
  const padTop = 20;
  const padBottom = 30;

  const plotWidth = chartWidth - padLeft - padRight;
  const plotHeight = chartHeight - padTop - padBottom;

  const maxWater = Math.max(...points.map((p) => p.waterMl), waterGoalMl, 1000);
  const yMax = Math.ceil((maxWater * 1.15) / 500) * 500;

  const getX = (idx: number): number => {
    if (points.length <= 1) return padLeft + plotWidth / 2;
    return padLeft + (idx / (points.length - 1)) * plotWidth;
  };

  const getY = (ml: number): number => {
    return padTop + (1 - ml / yMax) * plotHeight;
  };

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
    const val = Math.round(ratio * yMax);
    return { value: val, y: getY(val) };
  });

  const goalY = getY(waterGoalMl);
  const linePath = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(idx).toFixed(1)} ${getY(p.waterMl).toFixed(1)}`)
    .join(' ');

  const areaPath =
    points.length > 1
      ? `${linePath} L ${getX(points.length - 1).toFixed(1)} ${(padTop + plotHeight).toFixed(1)} L ${getX(0).toFixed(1)} ${(padTop + plotHeight).toFixed(1)} Z`
      : '';

  const xLabelIndices = new Set<number>([0, points.length - 1]);
  if (points.length <= 7) {
    for (let i = 0; i < points.length; i += 1) xLabelIndices.add(i);
  } else {
    const stride = Math.ceil(points.length / (isCompact ? 4 : 6));
    for (let i = 0; i < points.length; i += stride) xLabelIndices.add(i);
  }

  const defaultPoint =
    [...points].reverse().find((p) => p.loggedCount > 0) ?? points[points.length - 1];
  const inspected = points.find((p) => p.date === selectedDate) ?? defaultPoint;

  return (
    <div className={styles.wrapper}>
      {showReadout && (
        <div className={styles.readout}>
          <div className={styles.readoutPrimary}>
            <span>
              <strong>{formatFullDate(inspected.date)}</strong>
            </span>
            <span>
              Água: <strong>{inspected.waterMl.toLocaleString('pt-BR')} ml</strong>
            </span>
            <span>
              Passos: <strong>{inspected.steps.toLocaleString('pt-BR')}</strong>
            </span>
            <span>
              Metas batidas: <strong>{inspected.goalsMetCount}/3</strong>
            </span>
          </div>
        </div>
      )}

      <div className={styles.svgWrap}>
        <svg
          className={styles.svg}
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          role="img"
          aria-label={`Gráfico de evolução de hidratação e hábitos com ${points.length} dias`}
        >
          <defs>
            <linearGradient id="habitWaterAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-brand-primary)" stopOpacity={0.28} />
              <stop offset="100%" stopColor="var(--color-brand-primary)" stopOpacity={0} />
            </linearGradient>
          </defs>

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
                x={padLeft - 8}
                y={tick.y + 4}
                textAnchor="end"
                className={styles.axisText}
              >
                {tick.value >= 1000 ? `${(tick.value / 1000).toFixed(1)}L` : `${tick.value}`}
              </text>
            </g>
          ))}

          <line
            x1={padLeft}
            y1={goalY}
            x2={chartWidth - padRight}
            y2={goalY}
            className={styles.goalLine}
          />

          {areaPath && <path d={areaPath} fill="url(#habitWaterAreaGrad)" />}
          <path d={linePath} fill="none" className={styles.trendLine} />

          {points.map((point, idx) => {
            const cx = getX(idx);
            const cy = getY(point.waterMl);
            const isSelected = point.date === inspected.date;
            return (
              <g key={point.date} className={styles.pointGroup}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={isSelected ? 5 : points.length > 35 ? 2.5 : 3.5}
                  className={`${styles.pointDot} ${isSelected ? styles.pointDotActive : ''}`}
                />
                <circle
                  cx={cx}
                  cy={cy}
                  r={12}
                  className={styles.hitArea}
                  onClick={() => setSelectedDate(point.date)}
                />
              </g>
            );
          })}

          {points.map((point, idx) => {
            if (!xLabelIndices.has(idx)) return null;
            return (
              <text
                key={`x-${point.date}`}
                x={getX(idx)}
                y={chartHeight - 8}
                textAnchor="middle"
                className={styles.axisText}
              >
                {formatShortDate(point.date)}
              </text>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
