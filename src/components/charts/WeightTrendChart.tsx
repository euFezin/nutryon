import { useState } from 'react';
import { Button } from '@/components/ui';
import type { ISODateString } from '@/domain/types';
import type { WeightChartPoint } from '@/domain/weight/weightAnalytics';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import styles from './WeightTrendChart.module.css';

export interface WeightTrendChartProps {
  points: WeightChartPoint[];
  targetWeightKg: number | null;
  onEmptyAction?: () => void;
}

function toUtcDay(dateStr: ISODateString): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

function formatShortDate(dateStr: ISODateString): string {
  const [, m, d] = dateStr.split('-');
  return `${d}/${m}`;
}

function formatFullDate(dateStr: ISODateString): string {
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

function formatKg(value: number): string {
  return `${value.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kg`;
}

export function WeightTrendChart({
  points,
  targetWeightKg,
  onEmptyAction,
}: WeightTrendChartProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const isCompact = useMediaQuery('(max-width: 640px)');

  if (points.length === 0) {
    return (
      <div className={styles.empty}>
        <p>Registre sua primeira medição de peso para visualizar o gráfico de evolução.</p>
        {onEmptyAction && (
          <Button type="button" size="sm" variant="secondary" onClick={onEmptyAction}>
            Registrar primeira medição
          </Button>
        )}
      </div>
    );
  }

  const chartWidth = isCompact ? 340 : 680;
  const chartHeight = isCompact ? 220 : 260;
  const padLeft = isCompact ? 42 : 54;
  const padRight = isCompact ? 14 : 24;
  const padTop = isCompact ? 26 : 24;
  const padBottom = isCompact ? 30 : 34;

  const plotWidth = chartWidth - padLeft - padRight;
  const plotHeight = chartHeight - padTop - padBottom;

  const days = points.map((p) => toUtcDay(p.date));
  const minDay = days[0];
  const maxDay = days[days.length - 1];
  const daySpan = maxDay - minDay;

  const numericValues: number[] = [];
  for (const p of points) {
    numericValues.push(p.weightKg);
    if (p.movingAverage7d !== null) numericValues.push(p.movingAverage7d);
  }
  if (targetWeightKg !== null) {
    numericValues.push(targetWeightKg);
  }

  const rawMin = Math.min(...numericValues);
  const rawMax = Math.max(...numericValues);
  const spread = Math.max(2, rawMax - rawMin);
  const yMin = Math.floor((rawMin - spread * 0.15) * 2) / 2;
  const yMax = Math.ceil((rawMax + spread * 0.15) * 2) / 2;
  const yRange = Math.max(1, yMax - yMin);

  const getX = (day: number): number => {
    if (daySpan === 0) {
      return padLeft + plotWidth / 2;
    }
    return padLeft + ((day - minDay) / daySpan) * plotWidth;
  };

  const getY = (kg: number): number => {
    return padTop + (1 - (kg - yMin) / yRange) * plotHeight;
  };

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
    const val = yMin + ratio * yRange;
    return { value: val, y: getY(val) };
  });

  const plotted = points.map((p, idx) => ({
    ...p,
    x: getX(days[idx]),
    y: getY(p.weightKg),
    avgY: p.movingAverage7d !== null ? getY(p.movingAverage7d) : null,
  }));

  const dailyPath = plotted
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  // Constrói segmentos contínuos da média móvel de 7 dias
  const avgSegments: string[] = [];
  let currentSegment: string[] = [];
  for (const p of plotted) {
    if (p.avgY !== null) {
      currentSegment.push(
        `${currentSegment.length === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.avgY.toFixed(1)}`,
      );
    } else if (currentSegment.length > 0) {
      if (currentSegment.length >= 2) {
        avgSegments.push(currentSegment.join(' '));
      }
      currentSegment = [];
    }
  }
  if (currentSegment.length >= 2) {
    avgSegments.push(currentSegment.join(' '));
  }

  // Rótulos de data no eixo X (até 4 pontos bem distribuídos)
  const xLabelIndices = new Set<number>([0, plotted.length - 1]);
  if (plotted.length >= 4) {
    xLabelIndices.add(Math.floor((plotted.length - 1) / 3));
    xLabelIndices.add(Math.floor(((plotted.length - 1) * 2) / 3));
  } else if (plotted.length === 3) {
    xLabelIndices.add(1);
  }

  const inspected =
    plotted.find((p) => p.id === activeId) ?? plotted[plotted.length - 1];

  const targetY = targetWeightKg !== null ? getY(targetWeightKg) : null;
  const targetLabelY =
    targetY !== null
      ? targetY - 8 < padTop
        ? targetY + 14
        : targetY - 6
      : null;

  return (
    <div className={styles.wrapper}>
      <div className={styles.readout} aria-live="polite">
        <div className={styles.readoutPrimary}>
          <span>
            Data: <strong>{formatFullDate(inspected.date)}</strong>
          </span>
          <span>
            Peso: <strong>{formatKg(inspected.weightKg)}</strong>
          </span>
          <span>
            Média 7d:{' '}
            <strong>
              {inspected.movingAverage7d !== null ? formatKg(inspected.movingAverage7d) : '—'}
            </strong>
          </span>
        </div>
        {inspected.notes && <span className={styles.readoutNote}>“{inspected.notes}”</span>}
      </div>

      <div className={styles.svgWrap}>
        <svg
          className={styles.svg}
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          role="img"
          aria-label={`Gráfico de evolução do peso corporal com ${points.length} registros`}
        >
          {yTicks.map((tick) => (
            <g key={tick.value.toFixed(2)}>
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
                {tick.value.toLocaleString('pt-BR', {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}
              </text>
            </g>
          ))}

          {targetY !== null && targetLabelY !== null && targetWeightKg !== null && (
            <g>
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
                Meta: {formatKg(targetWeightKg)}
              </text>
            </g>
          )}

          {plotted.length >= 2 && <path d={dailyPath} className={styles.dailyLine} />}

          {avgSegments.map((segment, idx) => (
            <path key={idx} d={segment} className={styles.avgLine} />
          ))}

          {plotted.map((p) => {
            const isSelected = p.id === inspected.id;
            const dotRadius = isCompact ? (isSelected ? 6.5 : 5) : isSelected ? 6 : 4.5;
            return (
              <g
                key={p.id}
                className={styles.pointGroup}
                tabIndex={0}
                role="button"
                aria-label={`${formatFullDate(p.date)}: ${formatKg(p.weightKg)}${
                  p.movingAverage7d !== null
                    ? `, média móvel de 7 dias ${formatKg(p.movingAverage7d)}`
                    : ''
                }`}
                onMouseEnter={() => setActiveId(p.id)}
                onFocus={() => setActiveId(p.id)}
                onClick={() => setActiveId(p.id)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setActiveId(p.id);
                  }
                }}
              >
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isCompact ? 18 : 14}
                  className={styles.hitArea}
                />
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={dotRadius}
                  className={`${styles.point} ${isSelected ? styles.pointActive : ''}`}
                />
              </g>
            );
          })}

          {Array.from(xLabelIndices)
            .sort((a, b) => a - b)
            .map((idx) => {
              const p = plotted[idx];
              const anchor =
                idx === 0 && daySpan > 0
                  ? 'start'
                  : idx === plotted.length - 1 && daySpan > 0
                    ? 'end'
                    : 'middle';
              return (
                <text
                  key={p.id}
                  x={p.x}
                  y={chartHeight - 10}
                  textAnchor={anchor}
                  className={styles.axisText}
                >
                  {formatShortDate(p.date)}
                </text>
              );
            })}
        </svg>
      </div>

      <div className={styles.legend}>
        <span className={styles.legendItem}>
          <span className={styles.swatchDaily} aria-hidden="true" />
          Peso registrado
        </span>
        <span className={styles.legendItem}>
          <span className={styles.swatchAvg} aria-hidden="true" />
          Média móvel (7 dias)
        </span>
        {targetWeightKg !== null && (
          <span className={styles.legendItem}>
            <span className={styles.swatchTarget} aria-hidden="true" />
            Peso desejado
          </span>
        )}
      </div>
    </div>
  );
}
