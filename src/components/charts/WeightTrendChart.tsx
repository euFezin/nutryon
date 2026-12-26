import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui';
import type { ISODateString } from '@/domain/types';
import type { WeightChartPoint } from '@/domain/weight/weightAnalytics';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import styles from './WeightTrendChart.module.css';

export interface WeightTrendChartProps {
  points: WeightChartPoint[];
  targetWeightKg: number | null;
  onEmptyAction?: () => void;
  /** 'dashboard' oculta a barra de leitura superior, destaca pontos na média móvel e alinha legenda com footerRight. */
  variant?: 'default' | 'dashboard';
  footerRight?: ReactNode;
  showReadout?: boolean;
  selectedPointId?: string | null;
  onSelectPoint?: (id: string) => void;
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
  variant = 'default',
  footerRight,
  showReadout = true,
  selectedPointId: controlledPointId,
  onSelectPoint,
}: WeightTrendChartProps) {
  const [internalActiveId, setInternalActiveId] = useState<string | null>(null);
  const activeId = controlledPointId !== undefined ? controlledPointId : internalActiveId;
  const setActiveId = (id: string) => {
    setInternalActiveId(id);
    onSelectPoint?.(id);
  };
  const isCompact = useMediaQuery('(max-width: 640px)');
  const isDashboard = variant === 'dashboard';

  if (points.length === 0) {
    return (
      <div className={`${styles.empty} ${isDashboard ? styles.emptyDashboard : ''}`}>
        <p>Registre sua primeira medição de peso para visualizar o gráfico de evolução.</p>
        {onEmptyAction && (
          <Button type="button" size="sm" variant="secondary" onClick={onEmptyAction}>
            Registrar primeira medição
          </Button>
        )}
      </div>
    );
  }

  const effectiveTargetKg = isDashboard ? null : targetWeightKg;
  const chartWidth = isCompact ? 340 : 680;
  const chartHeight = isCompact ? 220 : isDashboard ? 310 : 260;
  const padLeft = isCompact ? 42 : 48;
  const padRight = isCompact ? 14 : 20;
  const padTop = isCompact ? 26 : 18;
  const padBottom = isCompact ? 30 : 32;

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
  if (effectiveTargetKg !== null) {
    numericValues.push(effectiveTargetKg);
  }

  const rawMin = Math.min(...numericValues);
  const rawMax = Math.max(...numericValues);
  const spread = Math.max(isDashboard ? 1.5 : 2, rawMax - rawMin);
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

  const tickRatios = isDashboard ? [0, 0.2, 0.4, 0.6, 0.8, 1] : [0, 0.25, 0.5, 0.75, 1];
  const yTicks = tickRatios.map((ratio) => {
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

  // Rótulos de data no eixo X
  const xLabelIndices = new Set<number>([0, plotted.length - 1]);
  if (isDashboard && plotted.length <= 12) {
    for (let i = 0; i < plotted.length; i += 1) {
      xLabelIndices.add(i);
    }
  } else if (isDashboard && plotted.length > 12) {
    const slots = 7;
    for (let s = 1; s < slots; s += 1) {
      xLabelIndices.add(Math.round(((plotted.length - 1) * s) / slots));
    }
  } else if (plotted.length >= 4) {
    xLabelIndices.add(Math.floor((plotted.length - 1) / 3));
    xLabelIndices.add(Math.floor(((plotted.length - 1) * 2) / 3));
  } else if (plotted.length === 3) {
    xLabelIndices.add(1);
  }

  const inspected =
    plotted.find((p) => p.id === activeId) ?? plotted[plotted.length - 1];

  const targetY = effectiveTargetKg !== null ? getY(effectiveTargetKg) : null;
  const targetLabelY =
    targetY !== null
      ? targetY - 8 < padTop
        ? targetY + 14
        : targetY - 6
      : null;

  return (
    <div className={`${styles.wrapper} ${isDashboard ? styles.wrapperDashboard : ''}`}>
      {!isDashboard && showReadout && (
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
      )}

      <div className={`${styles.svgWrap} ${isDashboard ? styles.svgWrapDashboard : ''}`}>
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
                x={padLeft - 8}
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

          {targetY !== null && targetLabelY !== null && effectiveTargetKg !== null && (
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
                Meta: {formatKg(effectiveTargetKg)}
              </text>
            </g>
          )}

          {plotted.length >= 2 && (
            <path
              d={dailyPath}
              className={isDashboard ? styles.dailyLineDashboard : styles.dailyLine}
            />
          )}

          {avgSegments.map((segment, idx) => (
            <path key={idx} d={segment} className={styles.avgLine} />
          ))}

          {isDashboard &&
            plotted.map((p) =>
              p.avgY !== null ? (
                <circle
                  key={`avg-${p.id}`}
                  cx={p.x}
                  cy={p.avgY}
                  r={4.2}
                  className={styles.avgPoint}
                />
              ) : null,
            )}

          {plotted.map((p) => {
            const isSelected = p.id === inspected.id;
            const dotRadius = isDashboard
              ? isSelected
                ? 5
                : 4.2
              : isCompact
                ? isSelected
                  ? 6.5
                  : 5
                : isSelected
                  ? 6
                  : 4.5;
            const tooltipLabel = `${formatFullDate(p.date)}: ${formatKg(p.weightKg)}${
              p.movingAverage7d !== null
                ? `, média móvel de 7 dias ${formatKg(p.movingAverage7d)}`
                : ''
            }`;
            return (
              <g
                key={p.id}
                className={styles.pointGroup}
                tabIndex={0}
                role="button"
                aria-label={tooltipLabel}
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
                <title>{tooltipLabel}</title>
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
                  className={
                    isDashboard
                      ? `${styles.pointDashboard} ${isSelected ? styles.pointDashboardActive : ''}`
                      : `${styles.point} ${isSelected ? styles.pointActive : ''}`
                  }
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
                  y={chartHeight - 8}
                  textAnchor={anchor}
                  className={styles.axisText}
                >
                  {formatShortDate(p.date)}
                </text>
              );
            })}
        </svg>
      </div>

      <div className={`${styles.legend} ${isDashboard ? styles.legendDashboard : ''}`}>
        {points.length === 1 && isDashboard && (
          <p className={styles.singlePointHint}>
            1 pesagem registrada · adicione mais medições para traçar a tendência.
          </p>
        )}
        <span className={styles.legendItem}>
          <span
            className={isDashboard ? styles.swatchDailyDashboard : styles.swatchDaily}
            aria-hidden="true"
          />
          Peso registrado
        </span>
        <span className={styles.legendItem}>
          <span className={styles.swatchAvg} aria-hidden="true" />
          {isDashboard ? 'Média móvel de 7 dias' : 'Média móvel (7 dias)'}
        </span>
        {effectiveTargetKg !== null && (
          <span className={styles.legendItem}>
            <span className={styles.swatchTarget} aria-hidden="true" />
            Peso desejado
          </span>
        )}
        {footerRight && <div className={styles.legendRight}>{footerRight}</div>}
      </div>
    </div>
  );
}
