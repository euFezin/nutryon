import { useEffect, useState } from 'react';
import { SummarySnapshotService, type SummarySnapshot } from '@/application/SummarySnapshotService';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { Button, Modal } from '@/components/ui';
import { formatSleepDuration } from '@/domain/habits/habitMetricsCalculator';
import { formatPtBrDisplayDate } from '@/domain/tracker/dateUtils';
import { useLocalDate } from '@/hooks/useLocalDate';
import type { ISODateString } from '@/domain/types';
import { triggerHaptic } from '@/shared/haptics';
import styles from './DailyWeeklySummaryModal.module.css';

export type SummaryModalPeriod = 'today' | 'week';

export interface DailyWeeklySummaryModalProps {
  initialPeriod?: SummaryModalPeriod;
  referenceDate?: ISODateString;
  onClose: () => void;
}

const intFormatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const decFormatter = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function DailyWeeklySummaryModal({
  initialPeriod = 'today',
  referenceDate,
  onClose,
}: DailyWeeklySummaryModalProps) {
  const { user } = useAuth();
  const repositories = useRepositories();
  const localToday = useLocalDate();
  const targetDate = referenceDate ?? localToday;

  const [period, setPeriod] = useState<SummaryModalPeriod>(initialPeriod);
  const [snapshot, setSnapshot] = useState<SummarySnapshot | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const service = new SummarySnapshotService({
      mealLogs: repositories.mealLogs,
      dailyHabits: repositories.dailyHabits,
      exerciseEntries: repositories.exerciseEntries,
      weightEntries: repositories.weightEntries,
      profilePlans: repositories.profilePlans,
      preferences: repositories.preferences,
    });

    async function load() {
      setLoading(true);
      try {
        const result = await service.loadSnapshot(user!.id, targetDate);
        if (active) {
          setSnapshot(result);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [repositories, targetDate, user]);

  function handleSwitchPeriod(next: SummaryModalPeriod) {
    triggerHaptic('light');
    setPeriod(next);
  }

  return (
    <Modal title="Resumo" subtitle="Balanço prático do seu progresso" size="md" onClose={onClose}>
      <div className={styles.wrap}>
        <div className={styles.tabs} role="tablist" aria-label="Período do resumo">
          <button
            type="button"
            role="tab"
            aria-selected={period === 'today'}
            className={`${styles.tabBtn} ${period === 'today' ? styles.tabBtnActive : ''}`}
            onClick={() => handleSwitchPeriod('today')}
          >
            Hoje
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={period === 'week'}
            className={`${styles.tabBtn} ${period === 'week' ? styles.tabBtnActive : ''}`}
            onClick={() => handleSwitchPeriod('week')}
          >
            Semana
          </button>
        </div>

        {loading || !snapshot ? (
          <p className={styles.loadingText}>Carregando resumo...</p>
        ) : period === 'today' ? (
          <>
            <p className={styles.periodLabel}>
              Referência: {formatPtBrDisplayDate(snapshot.daily.date)}
            </p>
            <div className={styles.cardsGrid}>
              <div className={styles.metricCard}>
                <span className={styles.metricLabel}>Calorias hoje</span>
                <strong className={styles.metricValue}>
                  {intFormatter.format(snapshot.daily.consumedKcal)} kcal
                </strong>
                <span className={styles.metricSub}>
                  {snapshot.daily.targetKcal !== null
                    ? `Meta: ${intFormatter.format(snapshot.daily.targetKcal)} kcal`
                    : `${snapshot.daily.mealsLoggedCount} refeições`}
                </span>
              </div>

              <div className={styles.metricCard}>
                <span className={styles.metricLabel}>Proteína</span>
                <strong className={styles.metricValue}>
                  {decFormatter.format(snapshot.daily.proteinG)} g
                </strong>
                <span className={styles.metricSub}>
                  {snapshot.daily.proteinGoalG !== null
                    ? `Meta: ${intFormatter.format(snapshot.daily.proteinGoalG)} g`
                    : `C: ${intFormatter.format(snapshot.daily.carbsG)}g · G: ${intFormatter.format(snapshot.daily.fatG)}g`}
                </span>
              </div>

              <div className={styles.metricCard}>
                <span className={styles.metricLabel}>Água</span>
                <strong className={styles.metricValue}>
                  {intFormatter.format(snapshot.daily.waterMl)} ml
                </strong>
                <span className={styles.metricSub}>
                  Meta: {intFormatter.format(snapshot.daily.waterGoalMl)} ml
                </span>
              </div>

              <div className={styles.metricCard}>
                <span className={styles.metricLabel}>Movimento &amp; Sono</span>
                <strong className={styles.metricValue}>
                  {snapshot.daily.exerciseMinutes > 0
                    ? `${snapshot.daily.exerciseMinutes} min`
                    : snapshot.daily.steps > 0
                      ? `${intFormatter.format(snapshot.daily.steps)} passos`
                      : 'Sem treino hoje'}
                </strong>
                <span className={styles.metricSub}>
                  Sono:{' '}
                  {snapshot.daily.sleepHours > 0
                    ? formatSleepDuration(snapshot.daily.sleepHours)
                    : '—'}
                </span>
              </div>
            </div>

            <div className={styles.highlightsCard}>
              <h3 className={styles.highlightsTitle}>Destaques do dia</h3>
              {snapshot.daily.highlights.length > 0 ? (
                <ul className={styles.highlightsList}>
                  {snapshot.daily.highlights.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className={styles.emptyHighlights}>
                  Registre sua primeira refeição ou hábito hoje para começar seu resumo.
                </p>
              )}
            </div>
          </>
        ) : (
          <>
            <p className={styles.periodLabel}>
              Últimos 7 dias ({formatPtBrDisplayDate(snapshot.weekly.startDate)} –{' '}
              {formatPtBrDisplayDate(snapshot.weekly.endDate)})
            </p>
            <div className={styles.cardsGrid}>
              <div className={styles.metricCard}>
                <span className={styles.metricLabel}>Dias ativos na semana</span>
                <strong className={styles.metricValue}>{snapshot.weekly.activeDaysCount} / 7</strong>
                <span className={styles.metricSub}>
                  Sequência atual: {snapshot.weekly.currentStreak}d
                </span>
              </div>

              <div className={styles.metricCard}>
                <span className={styles.metricLabel}>Média calórica</span>
                <strong className={styles.metricValue}>
                  {snapshot.weekly.averageDailyKcal !== null
                    ? `${intFormatter.format(snapshot.weekly.averageDailyKcal)} kcal`
                    : '—'}
                </strong>
                <span className={styles.metricSub}>
                  {snapshot.weekly.loggedMealDaysCount}{' '}
                  {snapshot.weekly.loggedMealDaysCount === 1 ? 'dia registrado' : 'dias registrados'}
                </span>
              </div>

              <div className={styles.metricCard}>
                <span className={styles.metricLabel}>Treinos na semana</span>
                <strong className={styles.metricValue}>
                  {snapshot.weekly.exerciseDaysCount} / {snapshot.weekly.exerciseWeeklyDaysGoal} dias
                </strong>
                <span className={styles.metricSub}>
                  Total: {snapshot.weekly.exerciseTotalMinutes} min
                </span>
              </div>

              <div className={styles.metricCard}>
                <span className={styles.metricLabel}>Água &amp; Peso</span>
                <strong className={styles.metricValue}>
                  {snapshot.weekly.waterGoalHitDays} / 7 metas de água
                </strong>
                <span className={styles.metricSub}>
                  {snapshot.weekly.weightDeltaKg !== null
                    ? `Peso na semana: ${snapshot.weekly.weightDeltaKg > 0 ? '+' : ''}${decFormatter.format(snapshot.weekly.weightDeltaKg)} kg`
                    : snapshot.weekly.latestWeightKg !== null
                      ? `Último peso: ${decFormatter.format(snapshot.weekly.latestWeightKg)} kg`
                      : 'Sem pesagens na semana'}
                </span>
              </div>
            </div>
          </>
        )}

        <div className={styles.actionsRow}>
          <Button type="button" onClick={onClose}>
            Fechar
          </Button>
        </div>
      </div>
    </Modal>
  );
}
