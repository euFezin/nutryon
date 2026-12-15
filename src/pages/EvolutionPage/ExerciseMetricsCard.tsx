import { Dumbbell } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, buttonClassName, Card, ProgressBar } from '@/components/ui';
import { EXERCISE_ESTIMATE_DISCLAIMER } from '@/domain/exercises/exerciseCalculator';
import { formatExerciseDuration } from '@/domain/exercises/exerciseMetricsCalculator';
import type { ExerciseMetricsSummary } from '@/domain/types';
import styles from './ExerciseMetricsCard.module.css';

export interface ExerciseMetricsCardProps {
  summary: ExerciseMetricsSummary | null;
  loading: boolean;
}

export function ExerciseMetricsCard({ summary, loading }: ExerciseMetricsCardProps) {
  if (loading && !summary) {
    return (
      <Card>
        <p className={styles.loadingText}>Calculando métricas de exercícios...</p>
      </Card>
    );
  }

  if (!summary) return null;

  return (
    <Card>
      <div className={styles.header}>
        <div className={styles.titleWrap}>
          <span className={styles.iconBox} aria-hidden="true">
            <Dumbbell size={17} />
          </span>
          <div>
            <h2 className={styles.title}>Exercícios ({summary.totalDays} dias)</h2>
            <p className={styles.subtitle}>
              Tempo acumulado, frequência semanal, distribuição por modalidade e gasto estimado
              independente da meta alimentar.
            </p>
          </div>
        </div>
        <Badge variant="neutral">Informativo · Compendium 2024</Badge>
      </div>

      {!summary.hasAnyExerciseData ? (
        <div className={styles.emptyState}>
          <p className={styles.emptyText}>
            Nenhum exercício registrado nos últimos {summary.totalDays} dias. Registre seus treinos
            ou atividades cotidianas para acompanhar tempo, frequência e modalidades.
          </p>
          <Link
            to="/exercicios"
            className={buttonClassName({ size: 'sm', variant: 'secondary' })}
          >
            Registrar exercício
          </Link>
        </div>
      ) : (
        <div className={styles.content}>
          <div className={styles.kpiGrid}>
            <div className={styles.kpiBox}>
              <span className={styles.kpiLabel}>Tempo total</span>
              <strong className={styles.kpiValue}>
                {formatExerciseDuration(summary.totalDurationMinutes)}
              </strong>
              <span className={styles.kpiMeta}>
                {summary.sessionsCount}{' '}
                {summary.sessionsCount === 1 ? 'sessão' : 'sessões'} em {summary.activeDays}{' '}
                {summary.activeDays === 1 ? 'dia ativo' : 'dias ativos'}
              </span>
            </div>

            <div className={styles.kpiBox}>
              <span className={styles.kpiLabel}>Frequência semanal</span>
              <strong className={styles.kpiValue}>
                {summary.averageSessionsPerWeek.toLocaleString('pt-BR', {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}{' '}
                / sem
              </strong>
              <span className={styles.kpiMeta}>
                {summary.averageActiveDaysPerWeek.toLocaleString('pt-BR', {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}{' '}
                dias ativos/sem ({Math.round(summary.consistencyRatePct)}% do período)
              </span>
            </div>

            <div className={styles.kpiBox}>
              <span className={styles.kpiLabel}>Gasto estimado acumulado</span>
              <strong className={styles.kpiValue}>
                {summary.sessionsWithEstimate > 0
                  ? `~${summary.totalEstimatedKcal.toLocaleString('pt-BR')} kcal`
                  : '—'}
              </strong>
              <span className={styles.kpiMeta}>
                {summary.sessionsWithoutEstimate > 0
                  ? `${summary.sessionsWithoutEstimate} ${
                      summary.sessionsWithoutEstimate === 1 ? 'sessão sem estimativa' : 'sessões sem estimativa'
                    } · não soma à meta alimentar`
                  : 'Informativo · não soma à meta alimentar'}
              </span>
            </div>

            <div className={styles.kpiBox}>
              <span className={styles.kpiLabel}>
                {summary.totalDistanceKm > 0 ? 'Distância acumulada' : 'Média por sessão'}
              </span>
              <strong className={styles.kpiValue}>
                {summary.totalDistanceKm > 0
                  ? `${summary.totalDistanceKm.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} km`
                  : formatExerciseDuration(summary.averageDurationPerSessionMinutes)}
              </strong>
              <span className={styles.kpiMeta}>
                {summary.totalDistanceKm > 0
                  ? `Média de ${formatExerciseDuration(summary.averageDurationPerSessionMinutes)} por sessão`
                  : `Média de ${formatExerciseDuration(summary.averageDurationPerActiveDayMinutes)} por dia ativo`}
              </span>
            </div>
          </div>

          <div className={styles.distributionSection}>
            <h3 className={styles.distributionTitle}>Distribuição por modalidade</h3>
            <div className={styles.distributionList}>
              {summary.categoryDistribution.map((cat) => (
                <div key={cat.category} className={styles.distributionRow}>
                  <div className={styles.distributionHeader}>
                    <strong className={styles.categoryLabel}>{cat.label}</strong>
                    <span className={styles.categoryStats}>
                      {formatExerciseDuration(cat.totalDurationMinutes)} · {cat.sessionsCount}{' '}
                      {cat.sessionsCount === 1 ? 'sessão' : 'sessões'} ({Math.round(cat.durationSharePct)}%)
                    </span>
                  </div>
                  <ProgressBar
                    value={cat.durationSharePct}
                    max={100}
                    tone="brand"
                    label={`Participação de ${cat.label}`}
                  />
                </div>
              ))}
            </div>
          </div>

          <p className={styles.disclaimer}>{EXERCISE_ESTIMATE_DISCLAIMER}</p>
        </div>
      )}
    </Card>
  );
}
