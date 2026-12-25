import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ScoreTierKey } from '@/domain/types';
import { triggerHaptic } from '@/shared/haptics';
import styles from './CompactWeeklyScoreCard.module.css';

export interface CompactWeeklyScoreCardProps {
  variant: 'nutrition' | 'exercises';
  score: number | null;
  tier: ScoreTierKey;
  tierLabel: string;
  subtitle: string;
  loading?: boolean;
  simplified?: boolean;
  to?: string;
}

const TIER_COLORS: Readonly<Record<ScoreTierKey, string>> = {
  excellent: '#10b981',
  very_good: '#22c55e',
  regular: '#f59e0b',
  attention: '#ef4444',
  empty: '#64748b',
};

export function CompactWeeklyScoreCard({
  variant,
  score,
  tier,
  tierLabel,
  subtitle,
  loading = false,
  simplified = false,
  to = '/scores',
}: CompactWeeklyScoreCardProps) {
  const title = variant === 'nutrition' ? 'Score de Nutrição' : 'Score de Exercícios';
  const accent = TIER_COLORS[tier];
  const radius = 15;
  const circumference = 2 * Math.PI * radius;
  const pct = score !== null ? Math.max(0.05, Math.min(1, score / 100)) : 0;

  return (
    <Link
      to={to}
      className={`${styles.card} ${simplified ? styles.cardSimplified : ''}`}
      aria-label={`${title}: ${score !== null ? `${score} de 100` : 'sem dados recentes'} (${tierLabel}). Ver detalhes em Scores`}
      onClick={() => triggerHaptic('light')}
    >
      <div className={styles.leftCluster}>
        <div className={styles.ringWrap} aria-hidden="true">
          <svg className={styles.ringSvg} viewBox="0 0 38 38">
            <circle cx={19} cy={19} r={radius} className={styles.ringTrack} />
            {score !== null && !loading && (
              <circle
                cx={19}
                cy={19}
                r={radius}
                className={styles.ringProgress}
                stroke={accent}
                strokeDasharray={circumference}
                strokeDashoffset={circumference * (1 - pct)}
                transform="rotate(-90 19 19)"
              />
            )}
          </svg>
          <span className={styles.ringNumber}>
            {loading ? '…' : score !== null ? score : '—'}
          </span>
        </div>

        <div className={styles.textCol}>
          <div className={styles.titleRow}>
            <strong className={styles.title}>{title}</strong>
            <span className={styles.tierBadge} style={{ color: accent }}>
              {loading ? 'Calculando...' : tierLabel}
            </span>
          </div>
          <span className={styles.subtitle}>{subtitle}</span>
        </div>
      </div>

      <span className={styles.arrowCircle} aria-hidden="true">
        <ArrowRight size={15} />
      </span>
    </Link>
  );
}
