import { Clock, Flame, Plus, SlidersHorizontal, Sparkles, Trophy } from 'lucide-react';
import { Button } from '@/components/ui';
import type { DailyExerciseSuggestion } from '@/domain/exercises/exerciseSuggestion';
import { formatExerciseDuration } from '@/domain/exercises/exerciseMetricsCalculator';
import type { MuscleGroup } from '@/domain/types';
import type { QuickFilterKey } from './LogExerciseModal';
import styles from './SuggestionCard.module.css';

export interface SuggestionCardProps {
  suggestion: DailyExerciseSuggestion;
  weekActiveDays: number;
  weeklyDaysGoal: number;
  weekMinutes: number;
  weekEstimatedKcal: number;
  todayEstimatedKcal: number;
  simplifiedMode: boolean;
  onEditWeeklyGoal: () => void;
  onRegisterSuggested: (
    filter: QuickFilterKey,
    muscles: MuscleGroup[],
    favoriteActivityId: string | null,
  ) => void;
}

export function SuggestionCard({
  suggestion,
  weekActiveDays,
  weeklyDaysGoal,
  weekMinutes,
  weekEstimatedKcal,
  todayEstimatedKcal,
  simplifiedMode,
  onEditWeeklyGoal,
  onRegisterSuggested,
}: SuggestionCardProps) {
  const goalPct =
    weeklyDaysGoal > 0 ? Math.min(100, Math.round((weekActiveDays / weeklyDaysGoal) * 100)) : 0;

  return (
    <section className={styles.card} aria-label="Sugestão e resumo semanal">
      <div className={styles.topRow}>
        <div className={styles.titleCluster}>
          <span className={styles.badgeIcon} aria-hidden="true">
            <Sparkles size={15} />
          </span>
          <h2 className={styles.cardTitle}>Sugestão</h2>
        </div>

        <button
          type="button"
          className={styles.goalBtn}
          onClick={onEditWeeklyGoal}
          aria-label={`Meta semanal: ${weekActiveDays} de ${weeklyDaysGoal} treinos na semana. Toque para ajustar`}
        >
          <SlidersHorizontal size={13} aria-hidden="true" />
          <span>Meta: {weeklyDaysGoal}x/sem</span>
        </button>
      </div>

      <div className={styles.suggestionBox}>
        <strong className={styles.suggestionHeadline}>{suggestion.headline}</strong>
        <p className={styles.suggestionReason}>{suggestion.reason}</p>
        {!simplifiedMode && todayEstimatedKcal > 0 && (
          <p className={styles.calorieBridge}>
            Gasto registrado hoje:{' '}
            <strong>~{todayEstimatedKcal.toLocaleString('pt-BR')} kcal</strong> no resumo diário.
          </p>
        )}
      </div>

      <div className={styles.goalBarWrap}>
        <div className={styles.goalBarHeader}>
          <span className={styles.goalBarLabel}>Meta semanal</span>
          <strong className={styles.goalBarCount}>
            {weekActiveDays} de {weeklyDaysGoal} {weeklyDaysGoal === 1 ? 'dia' : 'dias'}
          </strong>
        </div>
        <div className={styles.goalTrack} aria-hidden="true">
          <div className={styles.goalFill} style={{ width: `${goalPct}%` }} />
        </div>
      </div>

      <div className={styles.kpiRow}>
        <div className={styles.kpiTile}>
          <span className={styles.kpiLabel}>
            <Trophy size={13} aria-hidden="true" color="#38bdf8" />
            Treinos (7d)
          </span>
          <strong className={styles.kpiValue}>
            {weekActiveDays}/{weeklyDaysGoal}
          </strong>
        </div>

        <div className={styles.kpiTile}>
          <span className={styles.kpiLabel}>
            <Clock size={13} aria-hidden="true" color="var(--color-brand-primary)" />
            Minutos (7d)
          </span>
          <strong className={styles.kpiValue}>{formatExerciseDuration(weekMinutes)}</strong>
        </div>

        <div className={styles.kpiTile}>
          <span className={styles.kpiLabel}>
            <Flame size={13} aria-hidden="true" color="#fb923c" />
            Kcal (7d)
          </span>
          <strong className={styles.kpiValue}>
            {weekEstimatedKcal > 0 ? `~${weekEstimatedKcal.toLocaleString('pt-BR')}` : '—'}
          </strong>
        </div>
      </div>

      <div className={styles.ctaRow}>
        <Button
          type="button"
          className={styles.ctaBtn}
          onClick={() =>
            onRegisterSuggested(
              suggestion.recommendedFilter,
              suggestion.recommendedMuscles,
              suggestion.favoriteActivityId,
            )
          }
        >
          <Plus size={16} aria-hidden="true" />
          Registrar exercício
        </Button>
      </div>
    </section>
  );
}
