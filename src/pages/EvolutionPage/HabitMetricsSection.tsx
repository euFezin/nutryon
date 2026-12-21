import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  ChevronDown,
  Droplets,
  Footprints,
  Moon,
  SlidersHorizontal,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { ExerciseMetricsService } from '@/application/ExerciseMetricsService';
import {
  HabitMetricsError,
  HabitMetricsService,
} from '@/application/HabitMetricsService';
import { HabitTrendChart } from '@/components/charts/HabitTrendChart';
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
  { value: 'all', label: 'Todo o Período' },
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
  const { isSimplifiedActive } = useUiPreferences();
  const [period, setPeriod] = useState<HabitMetricsPeriod>('7d');
  const [selectedChartDate, setSelectedChartDate] = useState<ISODateString | null>(null);
  const [summary, setSummary] = useState<HabitMetricsSummary | null>(null);
  const [exerciseSummary, setExerciseSummary] = useState<ExerciseMetricsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [goalsOpen, setGoalsOpen] = useState(false);
  const [historyExpanded, setHistoryExpanded] = useState(false);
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

  const inspectedHabitPoint = useMemo(() => {
    const pts = summary?.dailyPoints ?? [];
    if (pts.length === 0) return null;
    const defaultPoint = [...pts].reverse().find((p) => p.loggedCount > 0) ?? pts[pts.length - 1];
    return pts.find((p) => p.date === selectedChartDate) ?? defaultPoint;
  }, [selectedChartDate, summary]);

  return (
    <div className={styles.section}>
      {error && (
        <div className={styles.alertError} role="alert">
          {error}
        </div>
      )}

      <Card className={styles.midnightCard}>
        <div className={styles.controlsHeader}>
          <h2 className={styles.sectionTitle}>Meus Hábitos</h2>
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
        </div>

        {loading && !summary ? (
          <p className={styles.loadingText}>Calculando métricas de hábitos...</p>
        ) : summary ? (
          !summary.hasAnyHabitData ? (
            <div className={styles.emptyState}>
              <h3 className={styles.emptyTitle}>
                Nenhum hábito registrado nos últimos {summary.totalDays} dias
              </h3>
              {!isSimplifiedActive && (
                <p className={styles.emptyDescription}>
                  Registre seu consumo de água, horas de sono ou passos diários para acompanhar
                  médias, totais acumulados e aderência às suas metas neste período.
                </p>
              )}
              <Link
                to="/habitos"
                className={buttonClassName({ size: 'sm', variant: 'primary' })}
              >
                Registrar hábitos de hoje
              </Link>
            </div>
          ) : (
            <HabitTrendChart
              points={summary.dailyPoints ?? []}
              waterGoalMl={summary.hydration.goalMl}
              showReadout={false}
              selectedDate={selectedChartDate}
              onSelectDate={setSelectedChartDate}
            />
          )
        ) : null}
      </Card>

      {summary && summary.hasAnyHabitData && inspectedHabitPoint && (
        <Card compact className={styles.dayInspectorCard} aria-live="polite">
          <div className={styles.dayInspectorHeader}>
            <strong className={styles.dayInspectorDate}>
              {formatShortBrDate(inspectedHabitPoint.date)}
            </strong>
            <span className={styles.dayInspectorGoals}>
              Metas batidas: <strong>{inspectedHabitPoint.goalsMetCount}/3</strong>
            </span>
          </div>
          <div className={styles.dayInspectorStats}>
            <span className={styles.dayInspectorWater}>
              Água: {inspectedHabitPoint.waterMl.toLocaleString('pt-BR')} ml
            </span>
            <span className={styles.dayInspectorSteps}>
              Passos: <strong>{inspectedHabitPoint.steps.toLocaleString('pt-BR')}</strong>
            </span>
          </div>
        </Card>
      )}

      {summary && summary.hasAnyHabitData && (
        <div className={styles.cardsGrid}>
          <Card compact className={`${styles.metricCard} ${styles.metricCardWater}`}>
            <div className={styles.metricCardHeader}>
              <span className={styles.metricTitle}>
                <Droplets size={15} className={styles.iconWater} aria-hidden="true" />
                Hidratação
              </span>
              <Badge variant="neutral">
                {summary.hydration.goalSource === 'custom'
                  ? `Meta: ${summary.hydration.goalMl} ml`
                  : `Ref.: ${summary.hydration.goalMl} ml`}
              </Badge>
            </div>
            <strong className={styles.primaryValue}>
              {summary.hydration.averageMl !== null
                ? `${summary.hydration.averageMl.toLocaleString('pt-BR')} ml`
                : '—'}
            </strong>
            <ProgressBar
              value={summary.hydration.goalHitRatePct ?? 0}
              max={100}
              tone="carbs"
              label="Atingimento da meta de hidratação"
            />
            {!isSimplifiedActive && (
              <span className={styles.kpiMeta}>
                Total: {formatTotalWater(summary.hydration.totalMl)} · {summary.hydration.loggedDays}
                /{summary.totalDays} dias
              </span>
            )}
          </Card>

          <Card compact className={`${styles.metricCard} ${styles.metricCardSleep}`}>
            <div className={styles.metricCardHeader}>
              <span className={styles.metricTitle}>
                <Moon size={15} className={styles.iconSleep} aria-hidden="true" />
                Sono
              </span>
              <Badge variant="neutral">
                {summary.sleep.goalSource === 'custom'
                  ? `Meta: ${summary.sleep.goalHours} h`
                  : `Ref.: ${summary.sleep.goalHours} h`}
              </Badge>
            </div>
            <strong className={styles.primaryValue}>
              {formatSleepDuration(summary.sleep.averageHours)}
            </strong>
            <ProgressBar
              value={summary.sleep.goalHitRatePct ?? 0}
              max={100}
              tone="brand"
              label="Atingimento da meta de sono"
            />
            {!isSimplifiedActive && (
              <span className={styles.kpiMeta}>
                {summary.sleep.loggedDays}/{summary.totalDays} dias · Meta em{' '}
                {formatPct(summary.sleep.goalHitRatePct)}
              </span>
            )}
          </Card>

          <Card compact className={`${styles.metricCard} ${styles.metricCardSteps}`}>
            <div className={styles.metricCardHeader}>
              <span className={styles.metricTitle}>
                <Footprints size={15} className={styles.iconSteps} aria-hidden="true" />
                Passos
              </span>
              <Badge variant="neutral">
                {summary.steps.goalSource === 'custom'
                  ? `Meta: ${summary.steps.goalSteps.toLocaleString('pt-BR')}`
                  : `Ref.: ${summary.steps.goalSteps.toLocaleString('pt-BR')}`}
              </Badge>
            </div>
            <strong className={styles.primaryValue}>
              {summary.steps.averageSteps !== null
                ? summary.steps.averageSteps.toLocaleString('pt-BR')
                : '—'}
            </strong>
            <ProgressBar
              value={summary.steps.goalHitRatePct ?? 0}
              max={100}
              tone="protein"
              label="Atingimento da meta de passos"
            />
            {!isSimplifiedActive && (
              <span className={styles.kpiMeta}>
                Total: {summary.steps.totalSteps.toLocaleString('pt-BR')} ·{' '}
                {summary.steps.loggedDays}/{summary.totalDays} dias
              </span>
            )}
          </Card>
        </div>
      )}

      {summary && (
        <Card className={styles.midnightCard}>
          <div className={styles.goalHeaderRow}>
            <h2 className={styles.sectionTitle}>Registro e Meta</h2>
            <div className={styles.goalQuickLinks}>
              <Link to="/habitos" className={buttonClassName({ size: 'sm' })}>
                Registrar hábitos
              </Link>
              <Link
                to="/exercicios"
                className={buttonClassName({ size: 'sm', variant: 'secondary' })}
              >
                Registrar exercício
              </Link>
            </div>
          </div>

          <div className={styles.goalSplit}>
            <div className={styles.goalReadoutCol}>
              <span className={styles.goalCaption}>Cruzamento de rotina ({summary.totalDays} dias):</span>
              <strong className={styles.goalHeroValue}>
                {summary.routineCorrelation.averageDailyKcal !== null
                  ? `${Math.round(summary.routineCorrelation.averageDailyKcal).toLocaleString('pt-BR')} kcal`
                  : '—'}
              </strong>
              {!isSimplifiedActive && (
                <span className={styles.kpiMeta}>
                  {summary.routineCorrelation.weightDeltaKg !== null
                    ? `Peso: ${formatSignedKg(summary.routineCorrelation.weightDeltaKg)}`
                    : 'Registre ao menos 2 pesagens no período'}
                  {summary.routineCorrelation.calorieDeltaVsTarget !== null
                    ? ` · ${formatSignedKcal(summary.routineCorrelation.calorieDeltaVsTarget)} vs. meta`
                    : ''}
                </span>
              )}
            </div>

            <div className={styles.forecastCol}>
              <span className={styles.goalCaption}>Aderência aos hábitos:</span>
              <strong className={styles.forecastHeroValue}>
                {formatPct(summary.routineCorrelation.overallGoalHitRatePct)}
              </strong>
              {!isSimplifiedActive && (
                <span className={styles.kpiMeta}>
                  {summary.routineCorrelation.habitActiveDays} de {summary.totalDays} dias ativos
                </span>
              )}
            </div>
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
                {!isSimplifiedActive && (
                  <p className={styles.goalsHint}>
                    Deixe em branco para usar as referências padrão ({DEFAULT_HABIT_GOALS.sleepHours}{' '}
                    h de sono e {DEFAULT_HABIT_GOALS.steps.toLocaleString('pt-BR')} passos).
                  </p>
                )}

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
      )}

      {summary && (summary.hasAnyHabitData || exerciseSummary?.hasAnyExerciseData) && (
        <Card className={styles.midnightCard}>
          <button
            type="button"
            className={styles.historyAccordionHeader}
            aria-expanded={historyExpanded}
            onClick={() => setHistoryExpanded((prev) => !prev)}
          >
            <span className={styles.historyAccordionTitle}>
              <Activity size={17} className={styles.correlationIcon} aria-hidden="true" />
              <h2 className={styles.sectionTitle}>Ver histórico completo</h2>
            </span>
            <ChevronDown
              size={18}
              aria-hidden="true"
              className={`${styles.chevron} ${historyExpanded ? styles.chevronOpen : ''}`}
            />
          </button>

          {historyExpanded && (
            <div className={styles.historyExpandedBody}>
              {summary.hasAnyHabitData && summary.weeklyBuckets.length > 0 && (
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

              {exerciseMetricsService && (
                <ExerciseMetricsCard summary={exerciseSummary} loading={loading} />
              )}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
