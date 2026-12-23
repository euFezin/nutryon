import { useMemo, useState } from 'react';
import { Activity, ChevronDown, Clock, Flame } from 'lucide-react';
import { Badge } from '@/components/ui';
import { formatExerciseDuration } from '@/domain/exercises/exerciseMetricsCalculator';
import {
  buildMusclePerformanceSummary,
  type DetailedMusclePerformanceItem,
  type SimplifiedMusclePerformanceItem,
} from '@/domain/exercises/muscleRecovery';
import type { ExerciseEntry, ISODateString, MuscleRecoveryStatus } from '@/domain/types';
import styles from './PerformanceCard.module.css';

export interface PerformanceCardProps {
  entries: readonly ExerciseEntry[];
  today: ISODateString;
  simplifiedMode: boolean;
}

type PerformanceViewTab = 'activity' | 'recovery';

const MAX_BAR_SESSIONS = 3;
const COMPACT_SUBGROUP_LIMIT = 6;
const DEFAULT_PRIORITY_GROUPS = new Set([
  'upper_chest',
  'upper_back',
  'anterior_deltoids',
  'biceps',
  'abs',
  'quadriceps',
]);

function getRecoveryPriority(status: MuscleRecoveryStatus): number {
  if (status === 'fatigued') return 0;
  if (status === 'recovering') return 1;
  if (status === 'ready') return 2;
  return 3;
}

function buildRadarCoordinates(
  values: readonly number[],
  cx: number,
  cy: number,
  maxRadius: number,
): Array<{ x: number; y: number; lx: number; ly: number }> {
  const count = values.length;
  return values.map((val, idx) => {
    const angle = (-Math.PI / 2) + (idx * 2 * Math.PI) / count;
    const ratio = Math.max(0.06, Math.min(1, val / 100));
    const r = ratio * maxRadius;
    const labelRadius = maxRadius + 22;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
      lx: cx + labelRadius * Math.cos(angle),
      ly: cy + labelRadius * Math.sin(angle),
    };
  });
}

function buildPolygonRingPoints(count: number, cx: number, cy: number, radius: number): string {
  return Array.from({ length: count }, (_, idx) => {
    const angle = (-Math.PI / 2) + (idx * 2 * Math.PI) / count;
    const x = cx + radius * Math.cos(angle);
    const y = cy + radius * Math.sin(angle);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
}

function getRecoveryBadgeLabel(status: MuscleRecoveryStatus): string {
  if (status === 'fatigued') return 'Fadiga';
  if (status === 'recovering') return 'Recuperando';
  if (status === 'ready') return 'Recuperado';
  return 'Sem reg.';
}

function getDetailedBarClass(item: DetailedMusclePerformanceItem, tab: PerformanceViewTab): string {
  if (tab === 'recovery') {
    if (item.recoveryStatus === 'fatigued') return styles.fillOrange;
    if (item.recoveryStatus === 'recovering') return styles.fillAmber;
    if (item.recoveryStatus === 'ready') return styles.fillGreen;
    return styles.fillMuted;
  }
  if (item.activityIntensity === 'vigorous') return styles.fillOrange;
  if (item.activityIntensity === 'moderate') return styles.fillGreen;
  if (item.activityIntensity === 'light') return styles.fillCyan;
  return styles.fillMuted;
}

function getSimplifiedBarClass(item: SimplifiedMusclePerformanceItem): string {
  if (item.activityIntensity === 'vigorous') return styles.fillOrange;
  if (item.activityIntensity === 'moderate') return styles.fillGreen;
  if (item.activityIntensity === 'light') return styles.fillCyan;
  return styles.fillMuted;
}

export function PerformanceCard({ entries, today, simplifiedMode }: PerformanceCardProps) {
  const [tab, setTab] = useState<PerformanceViewTab>('activity');
  const [showAllSubgroups, setShowAllSubgroups] = useState(false);

  const summary = useMemo(
    () => buildMusclePerformanceSummary(entries, today),
    [entries, today],
  );

  const effectiveTab: PerformanceViewTab = simplifiedMode ? 'activity' : tab;

  const visibleDetailedItems = useMemo(() => {
    if (showAllSubgroups || summary.detailedItems.length <= COMPACT_SUBGROUP_LIMIT) {
      return summary.detailedItems;
    }

    const prioritized = [...summary.detailedItems].sort((a, b) => {
      if (effectiveTab === 'recovery') {
        const diff = getRecoveryPriority(a.recoveryStatus) - getRecoveryPriority(b.recoveryStatus);
        if (diff !== 0) return diff;
      }
      if (b.sessionsLast7Days !== a.sessionsLast7Days) {
        return b.sessionsLast7Days - a.sessionsLast7Days;
      }
      const aDefault = DEFAULT_PRIORITY_GROUPS.has(a.group) ? 0 : 1;
      const bDefault = DEFAULT_PRIORITY_GROUPS.has(b.group) ? 0 : 1;
      return aDefault - bDefault;
    });

    return prioritized.slice(0, COMPACT_SUBGROUP_LIMIT);
  }, [effectiveTab, showAllSubgroups, summary.detailedItems]);
  const onlyCardioOrEmpty =
    !summary.hasMuscularData7d &&
    (!summary.hasAnyMuscularHistory || effectiveTab === 'activity') &&
    summary.cardioSummary7d.sessionsCount > 0;

  const radarValues = useMemo(
    () =>
      summary.legacyItems.map((item) =>
        effectiveTab === 'activity' ? item.activityScore : item.recoveryScore,
      ),
    [effectiveTab, summary.legacyItems],
  );

  const cx = 130;
  const cy = 112;
  const maxRadius = 74;
  const radarCoords = useMemo(
    () => buildRadarCoordinates(radarValues, cx, cy, maxRadius),
    [radarValues],
  );
  const polygonPoints = radarCoords
    .map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
    .join(' ');

  return (
    <section className={styles.card} aria-label="Performance muscular e cardiovascular">
      <div className={styles.headerRow}>
        <div className={styles.titleCluster}>
          <span className={styles.headerIcon} aria-hidden="true">
            <Activity size={15} />
          </span>
          <h2 className={styles.title}>Performance</h2>
        </div>

        <Badge variant="neutral">
          {simplifiedMode
            ? `${summary.simplifiedTrainedLast7Days}/${summary.totalSimplifiedGroups} grupos`
            : `${summary.detailedTrainedLast7Days}/${summary.totalDetailedGroups} grupos`}
        </Badge>
      </div>

      {!simplifiedMode && (
        <div className={styles.segmentedBar} role="tablist" aria-label="Visão de performance">
          <button
            type="button"
            role="tab"
            aria-selected={effectiveTab === 'activity'}
            className={`${styles.segTab} ${effectiveTab === 'activity' ? styles.segTabActive : ''}`}
            onClick={() => setTab('activity')}
          >
            Atividade
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={effectiveTab === 'recovery'}
            className={`${styles.segTab} ${effectiveTab === 'recovery' ? styles.segTabRecoveryActive : ''}`}
            onClick={() => setTab('recovery')}
          >
            Recuperação
          </button>
        </div>
      )}

      {onlyCardioOrEmpty ? (
        <div className={styles.cardioSummaryBox}>
          <p className={styles.cardioSummaryLead}>
            Seus últimos 7 dias focaram em atividades cardiovasculares/funcionais sem seleção muscular.
          </p>
          <div className={styles.cardioMiniGrid}>
            <div className={styles.cardioMiniTile}>
              <span className={styles.cardioMiniLabel}>
                <Clock size={13} aria-hidden="true" color="#38bdf8" />
                Minutos (7d)
              </span>
              <strong className={styles.cardioMiniValue}>
                {formatExerciseDuration(summary.cardioSummary7d.totalMinutes)}
              </strong>
            </div>
            <div className={styles.cardioMiniTile}>
              <span className={styles.cardioMiniLabel}>
                <Flame size={13} aria-hidden="true" color="#fb923c" />
                Kcal (7d)
              </span>
              <strong className={styles.cardioMiniValue}>
                {summary.cardioSummary7d.totalKcal > 0
                  ? `~${summary.cardioSummary7d.totalKcal.toLocaleString('pt-BR')}`
                  : '—'}
              </strong>
            </div>
          </div>
        </div>
      ) : simplifiedMode ? (
        <div className={styles.barsList} role="list" aria-label="Atividade por grupo muscular">
          {summary.simplifiedItems.map((item) => {
            const pct = Math.min(100, Math.round((item.sessionsLast7Days / MAX_BAR_SESSIONS) * 100));
            return (
              <div key={item.group} className={styles.barRow} role="listitem">
                <div className={styles.barMeta}>
                  <strong className={styles.barLabel}>{item.label}</strong>
                  <span className={styles.barCount}>{item.sessionsLast7Days}x/7d</span>
                </div>
                <div className={styles.barTrack} aria-hidden="true">
                  <div
                    className={`${styles.barFill} ${getSimplifiedBarClass(item)}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <>
          {summary.hasMuscularData7d || (effectiveTab === 'recovery' && summary.hasAnyMuscularHistory) ? (
            <div className={styles.radarWrap}>
              <svg
                viewBox="0 0 260 224"
                className={styles.radarSvg}
                role="img"
                aria-label={
                  effectiveTab === 'activity'
                    ? 'Gráfico radar de atividade muscular nos últimos 7 dias'
                    : 'Gráfico radar de recuperação muscular'
                }
              >
                {[0.33, 0.66, 1].map((scale) => (
                  <polygon
                    key={scale}
                    points={buildPolygonRingPoints(6, cx, cy, maxRadius * scale)}
                    className={styles.radarGridRing}
                  />
                ))}

                {radarCoords.map((_, idx) => {
                  const angle = (-Math.PI / 2) + (idx * 2 * Math.PI) / 6;
                  const ex = cx + maxRadius * Math.cos(angle);
                  const ey = cy + maxRadius * Math.sin(angle);
                  return (
                    <line
                      key={summary.legacyItems[idx].group}
                      x1={cx}
                      y1={cy}
                      x2={ex}
                      y2={ey}
                      className={styles.radarAxis}
                    />
                  );
                })}

                <polygon
                  points={polygonPoints}
                  className={
                    effectiveTab === 'activity'
                      ? styles.radarAreaActivity
                      : styles.radarAreaRecovery
                  }
                />

                {radarCoords.map((pt, idx) => (
                  <g key={summary.legacyItems[idx].group}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={3.5}
                      className={
                        effectiveTab === 'activity'
                          ? styles.radarDotActivity
                          : styles.radarDotRecovery
                      }
                    />
                    <text
                      x={pt.lx}
                      y={pt.ly}
                      textAnchor="middle"
                      dominantBaseline="central"
                      className={styles.radarAxisLabel}
                    >
                      {summary.legacyItems[idx].label}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          ) : (
            <p className={styles.emptyRadarNote}>
              Registre um treino muscular com grupos selecionados para iluminar o gráfico radar.
            </p>
          )}

          <div
            id="performance-subgroups-list"
            className={styles.subgroupsGrid}
            role="list"
            aria-label={
              showAllSubgroups
                ? `${summary.detailedItems.length} grupos musculares`
                : 'Principais grupos musculares'
            }
          >
            {visibleDetailedItems.map((item) => {
              const fillPct =
                effectiveTab === 'activity'
                  ? Math.min(100, Math.round((item.sessionsLast7Days / MAX_BAR_SESSIONS) * 100))
                  : item.recoveryStatus === 'ready'
                    ? 100
                    : item.recoveryStatus === 'recovering'
                      ? 60
                      : item.recoveryStatus === 'fatigued'
                        ? 30
                        : 0;
              return (
                <div key={item.group} className={styles.subgroupRow} role="listitem">
                  <div className={styles.subgroupTop}>
                    <span className={styles.subgroupName}>{item.label}</span>
                    <span className={styles.subgroupValue}>
                      {effectiveTab === 'activity'
                        ? `${item.sessionsLast7Days}x`
                        : getRecoveryBadgeLabel(item.recoveryStatus)}
                    </span>
                  </div>
                  <div className={styles.barTrack} aria-hidden="true">
                    <div
                      className={`${styles.barFill} ${getDetailedBarClass(item, effectiveTab)}`}
                      style={{ width: `${fillPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {summary.detailedItems.length > COMPACT_SUBGROUP_LIMIT && (
            <button
              type="button"
              className={styles.expandSubgroupsBtn}
              aria-expanded={showAllSubgroups}
              aria-controls="performance-subgroups-list"
              onClick={() => setShowAllSubgroups((prev) => !prev)}
            >
              <span>
                {showAllSubgroups
                  ? 'Mostrar resumo'
                  : `Ver todos os ${summary.detailedItems.length} grupos`}
              </span>
              <ChevronDown
                size={14}
                aria-hidden="true"
                className={showAllSubgroups ? styles.chevronOpen : ''}
              />
            </button>
          )}
        </>
      )}
    </section>
  );
}
