import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Activity,
  ChevronDown,
  Droplets,
  Footprints,
  Moon,
  SlidersHorizontal,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ExerciseMetricsService } from '@/application/ExerciseMetricsService';
import {
  HabitMetricsError,
  HabitMetricsService,
} from '@/application/HabitMetricsService';
import {
  Badge,
  Button,
  buttonClassName,
  Card,
  Input,
  ProgressBar,
  useToast,
} from '@/components/ui';
import {
  DEFAULT_HABIT_GOALS,
  formatSleepDuration,
} from '@/domain/habits/habitMetricsCalculator';
import type {
  ExerciseMetricsSummary,
  HabitMetricsPeriod,
  HabitMetricsSummary,
  ISODateString,
} from '@/domain/types';
import { ExerciseMetricsCard } from './ExerciseMetricsCard';
import styles from './HabitMetricsSection.module.css';

export interface HabitMetricsSectionProps {
  userId: string;
  metricsService: HabitMetricsService;
  exerciseMetricsService?: ExerciseMetricsService;
}

const PERIOD_OPTIONS: Array<{ value: HabitMetricsPeriod; label: string }> = [
  { value: '7d', label: '7 dias' },
  { value: '30d', label: '30 dias' },
  { value: '90d', label: '90 dias' },
];

function formatShortBrDate(isoDate: ISODateString): string {
  const [, m, d] = isoDate.split('-');
  if (!m || !d) return isoDate;
  return `${d}/${m}`;
}

function formatTotalWater(totalMl: number): string {
  if (totalMl >= 1000) {
    const liters = totalMl / 1000;
    return `${liters.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} L`;
  }
  return `${totalMl.toLocaleString('pt-BR')} ml`;
}

function formatPct(value: number | null): string {
  if (value === null) return '—';
  return `${Math.round(value)}%`;
}

function formatSignedKg(value: number): string {
  const prefix = value > 0 ? '+' : '';
  return `${prefix}${value.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} kg`;
}

function formatSignedKcal(value: number): string {
  const prefix = value > 0 ? '+' : '';
  return `${prefix}${Math.round(value).toLocaleString('pt-BR')} kcal`;
}

export function HabitMetricsSection({
  userId,
  metricsService,
  exerciseMetricsService,
}: HabitMetricsSectionProps) {
  const { showToast } = useToast();
  const [period, setPeriod] = useState<HabitMetricsPeriod>('7d');
  const [summary, setSummary] = useState<HabitMetricsSummary | null>(null);
  const [exerciseSummary, setExerciseSummary] = useState<ExerciseMetricsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [goalsOpen, setGoalsOpen] = useState(false);
  const [sleepGoalInput, setSleepGoalInput] = useState('');
  const [stepsGoalInput, setStepsGoalInput] = useState('');
  const [goalsError, setGoalsError] = useState<string | null>(null);
  const [savingGoals, setSavingGoals] = useState(false);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [data, exData] = await Promise.all([
        metricsService.getSummary(userId, period),
        exerciseMetricsService ? exerciseMetricsService.getSummary(userId, period) : Promise.resolve(null),
      ]);
      setSummary(data);
      setExerciseSummary(exData);
      setSleepGoalInput(
        data.sleep.goalSource === 'custom' ? String(data.sleep.goalHours) : '',
      );
      setStepsGoalInput(
        data.steps.goalSource === 'custom' ? String(data.steps.goalSteps) : '',
      );
    } catch (err) {
      setError(
        err instanceof HabitMetricsError
          ? err.message
          : 'Não foi possível carregar as métricas de hábitos.',
      );
    } finally {
      setLoading(false);
    }
  }, [exerciseMetricsService, metricsService, period, userId]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  async function handleSaveGoals(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setGoalsError(null);
    setSavingGoals(true);

    try {
      const parsedSleep =
        sleepGoalInput.trim() === ''
          ? null
          : Number(sleepGoalInput.replace(',', '.'));
      const parsedSteps =
        stepsGoalInput.trim() === '' ? null : Number(stepsGoalInput.replace(',', '.'));

      await metricsService.saveReferenceGoals(userId, {
        sleepTargetHours: parsedSleep,
        stepsTarget: parsedSteps,
      });

      await loadSummary();
      setGoalsOpen(false);
      showToast({
        message: 'Metas de referência de sono e passos atualizadas.',
        tone: 'success',
      });
    } catch (err) {
      setGoalsError(
        err instanceof HabitMetricsError
          ? err.message
          : 'Não foi possível salvar as metas de referência.',
      );
    } finally {
      setSavingGoals(false);
    }
  }

  async function handleResetDefaultGoals() {
    setGoalsError(null);
    setSavingGoals(true);
    try {
      await metricsService.saveReferenceGoals(userId, {
        sleepTargetHours: null,
        stepsTarget: null,
      });
      await loadSummary();
      setGoalsOpen(false);
      showToast({
        message: 'Metas restauradas para as referências padrão (7 h e 8.000 passos).',
        tone: 'info',
      });
    } catch (err) {
      setGoalsError(
        err instanceof HabitMetricsError
          ? err.message
          : 'Não foi possível restaurar as metas padrão.',
      );
    } finally {
      setSavingGoals(false);
    }
  }

  return (
    <div className={styles.section}>
      <Card>
        <div className={styles.controlsBar}>
          <div className={styles.periodGroup} role="group" aria-label="Período das métricas de hábitos">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`${styles.periodBtn} ${
                  period === opt.value ? styles.periodBtnActive : ''
                }`}
                aria-pressed={period === opt.value}
                onClick={() => setPeriod(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {summary && (
            <span className={styles.dateRangeLabel}>
              Janela: {formatShortBrDate(summary.startDate)} a {formatShortBrDate(summary.endDate)}{' '}
              ({summary.totalDays} dias)
            </span>
          )}
        </div>

        <div className={styles.goalsBox}>
          <button
            type="button"
            className={styles.goalsToggle}
            aria-expanded={goalsOpen}
            aria-controls="habit-reference-goals-form"
            onClick={() => setGoalsOpen((prev) => !prev)}
          >
            <span className={styles.goalsToggleTitle}>
              <SlidersHorizontal size={15} aria-hidden="true" />
              Ajustar metas de referência (sono e passos)
            </span>
            <ChevronDown
              size={16}
              aria-hidden="true"
              className={`${styles.chevron} ${goalsOpen ? styles.chevronOpen : ''}`}
            />
          </button>

          {goalsOpen && (
            <form
              id="habit-reference-goals-form"
              className={styles.goalsForm}
              onSubmit={handleSaveGoals}
              noValidate
            >
              <p className={styles.goalsHint}>
                Deixe em branco para usar as referências padrão configuráveis ({DEFAULT_HABIT_GOALS.sleepHours} h
                de sono e {DEFAULT_HABIT_GOALS.steps.toLocaleString('pt-BR')} passos). A referência
                de água é gerenciada na tela de Hábitos.
              </p>

              {goalsError && (
                <div className={styles.alertError} role="alert">
                  {goalsError}
                </div>
              )}

              <div className={styles.goalsInputsRow}>
                <Input
                  label="Meta de sono (horas/dia)"
                  type="number"
                  min={4}
                  max={14}
                  step="0.5"
                  unit="h"
                  placeholder={`Padrão: ${DEFAULT_HABIT_GOALS.sleepHours}`}
                  value={sleepGoalInput}
                  onChange={(e) => setSleepGoalInput(e.target.value)}
                />
                <Input
                  label="Meta de passos (por dia)"
                  type="number"
                  min={1000}
                  max={100000}
                  step={500}
                  placeholder={`Padrão: ${DEFAULT_HABIT_GOALS.steps}`}
                  value={stepsGoalInput}
                  onChange={(e) => setStepsGoalInput(e.target.value)}
                />
              </div>

              <div className={styles.goalsActions}>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={savingGoals}
                  onClick={() => void handleResetDefaultGoals()}
                >
                  Restaurar padrão
                </Button>
                <Button type="submit" size="sm" disabled={savingGoals}>
                  {savingGoals ? 'Salvando...' : 'Salvar referências'}
                </Button>
              </div>
            </form>
          )}
        </div>
      </Card>

      {error && (
        <div className={styles.alertError} role="alert">
          {error}
        </div>
      )}

      {loading && !summary ? (
        <Card>
          <p className={styles.loadingText}>Calculando métricas de hábitos...</p>
        </Card>
      ) : summary ? (
        <>
          {!summary.hasAnyHabitData ? (
            <Card>
              <div className={styles.emptyState}>
                <h2 className={styles.emptyTitle}>
                  Nenhum hábito registrado nos últimos {summary.totalDays} dias
                </h2>
                <p className={styles.emptyDescription}>
                  Registre seu consumo de água, horas de sono ou passos diários para acompanhar
                  médias, totais acumulados e aderência às suas metas neste período.
                </p>
                <Link
                  to="/habitos"
                  className={buttonClassName({ size: 'sm', variant: 'primary' })}
                >
                  Registrar hábitos de hoje
                </Link>
              </div>
            </Card>
          ) : (
            <div className={styles.cardsGrid}>
              {/* Hidratação */}
              <Card>
                <div className={styles.metricCardHeader}>
                  <span className={styles.metricTitle}>
                    <span className={styles.iconWater} aria-hidden="true">
                      <Droplets size={16} />
                    </span>
                    Hidratação
                  </span>
                  <Badge variant="neutral">
                    {summary.hydration.goalSource === 'custom'
                      ? `Meta: ${summary.hydration.goalMl} ml`
                      : `Ref.: ${summary.hydration.goalMl} ml`}
                  </Badge>
                </div>

                <div className={styles.primaryStat}>
                  <strong className={styles.primaryValue}>
                    {summary.hydration.averageMl !== null
                      ? `${summary.hydration.averageMl.toLocaleString('pt-BR')} ml`
                      : '—'}
                  </strong>
                  <span className={styles.primaryCaption}>média nos dias registrados</span>
                </div>

                <ProgressBar
                  value={summary.hydration.goalHitRatePct ?? 0}
                  max={100}
                  tone="carbs"
                  label="Atingimento da meta de hidratação"
                />

                <dl className={styles.statsList}>
                  <div className={styles.statRow}>
                    <dt>Total acumulado</dt>
                    <dd>{formatTotalWater(summary.hydration.totalMl)}</dd>
                  </div>
                  <div className={styles.statRow}>
                    <dt>Dias registrados</dt>
                    <dd>
                      {summary.hydration.loggedDays} de {summary.totalDays}
                    </dd>
                  </div>
                  <div className={styles.statRow}>
                    <dt>Meta atingida</dt>
                    <dd>
                      {summary.hydration.daysMeetingGoal} de {summary.hydration.loggedDays} (
                      {formatPct(summary.hydration.goalHitRatePct)})
                    </dd>
                  </div>
                </dl>
              </Card>

              {/* Sono */}
              <Card>
                <div className={styles.metricCardHeader}>
                  <span className={styles.metricTitle}>
                    <span className={styles.iconSleep} aria-hidden="true">
                      <Moon size={16} />
                    </span>
                    Sono
                  </span>
                  <Badge variant="neutral">
                    {summary.sleep.goalSource === 'custom'
                      ? `Meta: ${summary.sleep.goalHours} h`
                      : `Ref. padrão: ${summary.sleep.goalHours} h`}
                  </Badge>
                </div>

                <div className={styles.primaryStat}>
                  <strong className={styles.primaryValue}>
                    {formatSleepDuration(summary.sleep.averageHours)}
                  </strong>
                  <span className={styles.primaryCaption}>média nos dias registrados</span>
                </div>

                <ProgressBar
                  value={summary.sleep.goalHitRatePct ?? 0}
                  max={100}
                  tone="brand"
                  label="Atingimento da meta de sono"
                />

                <dl className={styles.statsList}>
                  <div className={styles.statRow}>
                    <dt>Dias registrados</dt>
                    <dd>
                      {summary.sleep.loggedDays} de {summary.totalDays}
                    </dd>
                  </div>
                  <div className={styles.statRow}>
                    <dt>Consistência de registro</dt>
                    <dd>{formatPct(summary.sleep.consistencyRatePct)}</dd>
                  </div>
                  <div className={styles.statRow}>
                    <dt>Meta atingida</dt>
                    <dd>
                      {summary.sleep.daysMeetingGoal} de {summary.sleep.loggedDays} (
                      {formatPct(summary.sleep.goalHitRatePct)})
                    </dd>
                  </div>
                </dl>
              </Card>

              {/* Passos */}
              <Card>
                <div className={styles.metricCardHeader}>
                  <span className={styles.metricTitle}>
                    <span className={styles.iconSteps} aria-hidden="true">
                      <Footprints size={16} />
                    </span>
                    Passos
                  </span>
                  <Badge variant="neutral">
                    {summary.steps.goalSource === 'custom'
                      ? `Meta: ${summary.steps.goalSteps.toLocaleString('pt-BR')}`
                      : `Ref. padrão: ${summary.steps.goalSteps.toLocaleString('pt-BR')}`}
                  </Badge>
                </div>

                <div className={styles.primaryStat}>
                  <strong className={styles.primaryValue}>
                    {summary.steps.averageSteps !== null
                      ? summary.steps.averageSteps.toLocaleString('pt-BR')
                      : '—'}
                  </strong>
                  <span className={styles.primaryCaption}>passos/dia nos dias registrados</span>
                </div>

                <ProgressBar
                  value={summary.steps.goalHitRatePct ?? 0}
                  max={100}
                  tone="protein"
                  label="Atingimento da meta de passos"
                />

                <dl className={styles.statsList}>
                  <div className={styles.statRow}>
                    <dt>Total acumulado</dt>
                    <dd>{summary.steps.totalSteps.toLocaleString('pt-BR')} passos</dd>
                  </div>
                  <div className={styles.statRow}>
                    <dt>Dias registrados</dt>
                    <dd>
                      {summary.steps.loggedDays} de {summary.totalDays}
                    </dd>
                  </div>
                  <div className={styles.statRow}>
                    <dt>Meta atingida</dt>
                    <dd>
                      {summary.steps.daysMeetingGoal} de {summary.steps.loggedDays} (
                      {formatPct(summary.steps.goalHitRatePct)})
                    </dd>
                  </div>
                </dl>
              </Card>
            </div>
          )}

          {/* Cruzamento de rotina: calorias, peso e aderência */}
          <Card>
            <div className={styles.correlationHeader}>
              <div className={styles.correlationTitleWrap}>
                <Activity size={18} aria-hidden="true" className={styles.correlationIcon} />
                <div>
                  <h2 className={styles.sectionTitle}>Cruzamento de rotina ({summary.totalDays} dias)</h2>
                  <p className={styles.sectionSubtitle}>
                    Relação entre ingestão calórica média, variação de peso corporal e aderência aos
                    hábitos no mesmo período.
                  </p>
                </div>
              </div>
            </div>

            <div className={styles.correlationGrid}>
              <div className={styles.correlationBox}>
                <span className={styles.correlationLabel}>Média calórica diária</span>
                <strong className={styles.correlationValue}>
                  {summary.routineCorrelation.averageDailyKcal !== null
                    ? `${Math.round(summary.routineCorrelation.averageDailyKcal).toLocaleString('pt-BR')} kcal`
                    : '—'}
                </strong>
                <span className={styles.correlationMeta}>
                  {summary.routineCorrelation.loggedMealDays === 0
                    ? 'Sem registros alimentares na janela'
                    : summary.routineCorrelation.calorieDeltaVsTarget !== null
                      ? `${formatSignedKcal(summary.routineCorrelation.calorieDeltaVsTarget)} vs. meta (${summary.routineCorrelation.loggedMealDays} dias)`
                      : `${summary.routineCorrelation.loggedMealDays} ${
                          summary.routineCorrelation.loggedMealDays === 1 ? 'dia' : 'dias'
                        } com refeições · sem meta ativa`}
                </span>
              </div>

              <div className={styles.correlationBox}>
                <span className={styles.correlationLabel}>Variação de peso no período</span>
                <strong className={styles.correlationValue}>
                  {summary.routineCorrelation.weightDeltaKg !== null
                    ? formatSignedKg(summary.routineCorrelation.weightDeltaKg)
                    : '—'}
                </strong>
                <span className={styles.correlationMeta}>
                  {summary.routineCorrelation.weightDeltaKg !== null &&
                  summary.routineCorrelation.weightStartKg !== null &&
                  summary.routineCorrelation.weightEndKg !== null
                    ? `${summary.routineCorrelation.weightStartKg.toLocaleString('pt-BR', {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                      })} kg → ${summary.routineCorrelation.weightEndKg.toLocaleString('pt-BR', {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                      })} kg (${summary.routineCorrelation.weighInsCount} pesagens)`
                    : 'Registre ao menos 2 pesagens no período'}
                </span>
              </div>

              <div className={styles.correlationBox}>
                <span className={styles.correlationLabel}>Aderência aos hábitos</span>
                <strong className={styles.correlationValue}>
                  {formatPct(summary.routineCorrelation.overallGoalHitRatePct)}
                </strong>
                <span className={styles.correlationMeta}>
                  {summary.routineCorrelation.habitActiveDays} de {summary.totalDays} dias com algum
                  hábito registrado
                </span>
              </div>
            </div>

            {summary.hasAnyHabitData && summary.weeklyBuckets.length > 1 && (
              <div className={styles.weeklySection}>
                <h3 className={styles.weeklyTitle}>Evolução por blocos semanais</h3>
                <div className={styles.weeklyList}>
                  {summary.weeklyBuckets
                    .filter(
                      (b) =>
                        b.habitLoggedDays > 0 || b.avgKcal !== null || b.endWeightKg !== null,
                    )
                    .map((bucket) => (
                      <div key={bucket.startDate} className={styles.weeklyRow}>
                        <span className={styles.weeklyRange}>
                          {formatShortBrDate(bucket.startDate)} – {formatShortBrDate(bucket.endDate)}
                        </span>
                        <div className={styles.weeklyMetrics}>
                          <span>
                            Água:{' '}
                            {bucket.avgWaterMl !== null
                              ? `${bucket.avgWaterMl.toLocaleString('pt-BR')} ml`
                              : '—'}
                          </span>
                          <span>Sono: {formatSleepDuration(bucket.avgSleepHours)}</span>
                          <span>
                            Passos:{' '}
                            {bucket.avgSteps !== null
                              ? bucket.avgSteps.toLocaleString('pt-BR')
                              : '—'}
                          </span>
                          <span>
                            Calorias:{' '}
                            {bucket.avgKcal !== null
                              ? `${Math.round(bucket.avgKcal).toLocaleString('pt-BR')} kcal`
                              : '—'}
                          </span>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </Card>

          {exerciseMetricsService && (
            <ExerciseMetricsCard summary={exerciseSummary} loading={loading} />
          )}
        </>
      ) : null}
    </div>
  );
}
