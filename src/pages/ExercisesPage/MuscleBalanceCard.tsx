import { useMemo } from 'react';
import { Activity } from 'lucide-react';
import { Badge, Card } from '@/components/ui';
import { buildMuscleBalanceSummary } from '@/domain/exercises/muscleRecovery';
import type { ExerciseEntry, ISODateString, MuscleRecoveryStatus } from '@/domain/types';
import styles from './MuscleBalanceCard.module.css';

export interface MuscleBalanceCardProps {
  entries: readonly ExerciseEntry[];
  today: ISODateString;
}

const MAX_WEEKLY_BAR_SESSIONS = 3;

function getStatusBadgeVariant(status: MuscleRecoveryStatus): 'warning' | 'brand' | 'neutral' {
  if (status === 'recovering') return 'warning';
  if (status === 'ready') return 'brand';
  return 'neutral';
}

function getStatusShortLabel(status: MuscleRecoveryStatus): string {
  if (status === 'recovering') return 'Em recuperação';
  if (status === 'ready') return 'Pronto';
  return '+7d sem estímulo';
}

export function MuscleBalanceCard({ entries, today }: MuscleBalanceCardProps) {
  const summary = useMemo(
    () => buildMuscleBalanceSummary(entries, today),
    [entries, today],
  );

  return (
    <Card className={styles.card}>
      <div className={styles.header}>
        <div className={styles.titleGroup}>
          <span className={styles.iconBox} aria-hidden="true">
            <Activity size={18} />
          </span>
          <div>
            <h2 className={styles.title}>Equilíbrio Muscular · Últimos 7 dias</h2>
            <p className={styles.subtitle}>
              Frequência semanal e janela referencial de recuperação (48 h) por grupo muscular.
            </p>
          </div>
        </div>

        <div className={styles.summaryPills}>
          <Badge variant={summary.groupsTrainedLast7Days > 0 ? 'brand' : 'neutral'}>
            {summary.groupsTrainedLast7Days}/{summary.totalGroups} grupos estimulados
          </Badge>
        </div>
      </div>

      <div className={styles.grid} role="list" aria-label="Equilíbrio por grupo muscular">
        {summary.items.map((item) => {
          const fillPct = Math.min(
            100,
            Math.round((item.sessionsLast7Days / MAX_WEEKLY_BAR_SESSIONS) * 100),
          );
          return (
            <div key={item.group} className={styles.muscleItem} role="listitem">
              <div className={styles.muscleTop}>
                <strong className={styles.muscleName}>{item.label}</strong>
                <span className={styles.freqTag}>
                  {item.sessionsLast7Days}x<span className={styles.freqWindow}>/7d</span>
                </span>
              </div>

              <div className={styles.barTrack} aria-hidden="true">
                <div
                  className={`${styles.barFill} ${styles[`bar_${item.status}`]}`}
                  style={{ width: `${fillPct}%` }}
                />
              </div>

              <div className={styles.muscleFooter}>
                <span className={styles.statusDetail}>{item.statusLabel}</span>
                <Badge variant={getStatusBadgeVariant(item.status)}>
                  {getStatusShortLabel(item.status)}
                </Badge>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
