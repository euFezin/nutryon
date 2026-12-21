import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { BarChart3, ChevronDown, Info, Pencil, Scale, Trash2 } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { ExerciseMetricsService } from '@/application/ExerciseMetricsService';
import { HabitMetricsService } from '@/application/HabitMetricsService';
import { NutritionReportService } from '@/application/NutritionReportService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import {
  WeightTrackingError,
  WeightTrackingService,
  type WeightOverview,
} from '@/application/WeightTrackingService';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { WeightTrendChart } from '@/components/charts/WeightTrendChart';
import { InternalPageHeader } from '@/components/PageHeader/InternalPageHeader';
import { DailyWeeklySummaryModal } from '@/components/SummaryModal/DailyWeeklySummaryModal';
import { Badge, Button, Card, ConfirmInline, Input, ProgressBar, useToast } from '@/components/ui';
import { triggerHaptic } from '@/shared/haptics';
import { shiftISODate, toLocalISODate } from '@/domain/tracker/dateUtils';
import type { ISODateString, PhysicalProfile, WeightEntry } from '@/domain/types';
import { calculateWeightGoalForecast } from '@/domain/weight/weightForecast';
import { scrollToElement } from '@/utils/scrollToElement';
import { HabitMetricsSection } from './HabitMetricsSection';
import { NutritionReportsSection } from './NutritionReportsSection';
import styles from './EvolutionPage.module.css';

type EvolutionTab = 'weight' | 'reports' | 'habits';
type ChartRange = '7d' | '30d' | '90d' | 'all';

const INITIAL_HISTORY_VISIBLE = 5;

function formatShortBrDate(isoDate: ISODateString): string {
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

function formatKg(value: number): string {
  return `${value.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kg`;
}

function formatSignedKg(value: number): string {
  const prefix = value > 0 ? '+' : '';
  return `${prefix}${formatKg(value)}`;
}

export function EvolutionPage() {
  const { user } = useAuth();
  const { isSimplifiedActive } = useUiPreferences();
  const repositories = useRepositories();
  const { showToast } = useToast();
  const [summaryOpen, setSummaryOpen] = useState(false);

  const weightService = useMemo(
    () =>
      new WeightTrackingService(
        repositories.weightEntries,
        repositories.profilePlans,
        repositories.preferences,
      ),
    [repositories.weightEntries, repositories.profilePlans, repositories.preferences],
  );

  const reportService = useMemo(
    () =>
      new NutritionReportService(
        repositories.mealLogs,
        repositories.profilePlans,
        repositories.preferences,
        {
          foodCatalog: repositories.foodCatalog,
          tbcaCatalog: repositories.tbcaCatalog,
          customFoods: repositories.customFoods,
        },
      ),
    [
      repositories.mealLogs,
      repositories.profilePlans,
      repositories.preferences,
      repositories.foodCatalog,
      repositories.tbcaCatalog,
      repositories.customFoods,
    ],
  );

  const habitMetricsService = useMemo(
    () =>
      new HabitMetricsService({
        dailyHabits: repositories.dailyHabits,
        mealLogs: repositories.mealLogs,
        weightEntries: repositories.weightEntries,
        profilePlans: repositories.profilePlans,
        preferences: repositories.preferences,
      }),
    [
      repositories.dailyHabits,
      repositories.mealLogs,
      repositories.weightEntries,
      repositories.profilePlans,
      repositories.preferences,
    ],
  );

  const exerciseMetricsService = useMemo(
    () => new ExerciseMetricsService(repositories.exerciseEntries),
    [repositories.exerciseEntries],
  );

  const profileService = useMemo(
    () => new ProfileNutritionService(repositories.profilePlans),
    [repositories.profilePlans],
  );

  const [searchParams, setSearchParams] = useSearchParams();
  const today = toLocalISODate();
  const [activeTab, setActiveTab] = useState<EvolutionTab>(() => {
    const param = searchParams.get('tab');
    if (param === 'reports' || param === 'nutrition') return 'reports';
    if (param === 'habits') return 'habits';
    return 'weight';
  });

  function handleSelectTab(nextTab: EvolutionTab) {
    setActiveTab(nextTab);
    setSearchParams(nextTab === 'weight' ? {} : { tab: nextTab }, { replace: true });
  }

  const [overview, setOverview] = useState<WeightOverview | null>(null);
  const [profile, setProfile] = useState<PhysicalProfile | null>(null);
  const [range, setRange] = useState<ChartRange>('30d');

  const [entryDate, setEntryDate] = useState<ISODateString>(today);
  const [entryWeight, setEntryWeight] = useState('');
  const [selectedWeightPointId, setSelectedWeightPointId] = useState<string | null>(null);

  const [targetWeightInput, setTargetWeightInput] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [savingEntry, setSavingEntry] = useState(false);
  const [savingGoals, setSavingGoals] = useState(false);
  const [historyExpanded, setHistoryExpanded] = useState(false);
  const [showMethodInfo, setShowMethodInfo] = useState(false);
  const weightFormCardRef = useRef<HTMLDivElement | null>(null);

  const loadOverview = useCallback(async () => {
    if (!user) return;
    const [data, savedProfile] = await Promise.all([
      weightService.getOverview(user.id),
      profileService.getProfile(user.id),
    ]);
    setOverview(data);
    setProfile(savedProfile);
    setTargetWeightInput(
      data.goals.targetWeightKg !== null ? String(data.goals.targetWeightKg) : '',
    );
  }, [profileService, user, weightService]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const filteredSeries = useMemo(() => {
    if (!overview) return [];
    if (range === 'all') return overview.series;
    const daysBack = range === '7d' ? 6 : range === '30d' ? 29 : 89;
    const cutoff = shiftISODate(today, -daysBack);
    return overview.series.filter((point) => point.date >= cutoff);
  }, [overview, range, today]);

  const forecast = useMemo(
    () =>
      calculateWeightGoalForecast(
        overview?.series ?? [],
        overview?.goals.targetWeightKg ?? null,
      ),
    [overview],
  );

  const inspectedWeightPoint = useMemo(() => {
    if (filteredSeries.length === 0) return null;
    return (
      filteredSeries.find((point) => point.id === selectedWeightPointId) ??
      filteredSeries[filteredSeries.length - 1]
    );
  }, [filteredSeries, selectedWeightPointId]);

  const movingAverageByEntryId = useMemo(() => {
    const map = new Map<string, number | null>();
    if (!overview) return map;
    for (const point of overview.series) {
      map.set(point.id, point.movingAverage7d);
    }
    return map;
  }, [overview]);

  async function handleRecordWeight(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setError(null);
    setStatusMessage(null);
    setSavingEntry(true);

    try {
      const parsedWeight = Number(entryWeight.replace(',', '.'));
      await weightService.recordWeight(user.id, {
        date: entryDate,
        weightKg: parsedWeight,
      });
      await loadOverview();
      setStatusMessage(
        `Medição de ${formatKg(Math.round(parsedWeight * 10) / 10)} salva para ${formatShortBrDate(entryDate)}.`,
      );
    } catch (err) {
      setError(err instanceof WeightTrackingError ? err.message : 'Erro ao salvar medição de peso.');
    } finally {
      setSavingEntry(false);
    }
  }

  async function handleSaveGoals(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setError(null);
    setStatusMessage(null);
    setSavingGoals(true);

    try {
      const targetVal =
        targetWeightInput.trim() === ''
          ? null
          : Number(targetWeightInput.replace(',', '.'));

      await weightService.saveGoals(user.id, {
        initialWeightKg: overview?.goals.initialWeightKg ?? null,
        targetWeightKg: targetVal,
      });
      await loadOverview();
      setStatusMessage('Metas de peso atualizadas com sucesso.');
    } catch (err) {
      setError(err instanceof WeightTrackingError ? err.message : 'Erro ao atualizar metas de peso.');
    } finally {
      setSavingGoals(false);
    }
  }

  function handleJumpToWeightForm() {
    scrollToElement(weightFormCardRef.current, 'center');
    const weightInput = weightFormCardRef.current?.querySelector<HTMLInputElement>('input[type="number"]');
    weightInput?.focus({ preventScroll: true });
  }

  async function handleRecordFromProfile() {
    if (!user || !profile) return;
    setError(null);
    setStatusMessage(null);
    setSavingEntry(true);
    try {
      await weightService.recordWeight(user.id, {
        date: today,
        weightKg: profile.weightKg,
        notes: 'Peso inicial do perfil',
      });
      await loadOverview();
      setStatusMessage(
        `Medição de ${formatKg(profile.weightKg)} salva para ${formatShortBrDate(today)}.`,
      );
    } catch (err) {
      setError(err instanceof WeightTrackingError ? err.message : 'Erro ao salvar medição de peso.');
    } finally {
      setSavingEntry(false);
    }
  }

  function handleSelectForEdit(entry: WeightEntry) {
    setEntryDate(entry.date);
    setEntryWeight(String(entry.weightKg));
    setError(null);
    setStatusMessage(`Editando registro de ${formatShortBrDate(entry.date)}.`);
    scrollToElement(weightFormCardRef.current, 'center');
    const weightInput = weightFormCardRef.current?.querySelector<HTMLInputElement>('input[type="number"]');
    weightInput?.focus({ preventScroll: true });
  }

  async function handleDeleteEntry(entryId: string) {
    if (!user) return;
    setError(null);
    setStatusMessage(null);
    try {
      await weightService.deleteEntry(user.id, entryId);
      await loadOverview();
      setStatusMessage('Registro de peso removido.');
      showToast({ message: 'Registro de peso removido.', tone: 'info' });
    } catch (err) {
      setError(err instanceof WeightTrackingError ? err.message : 'Erro ao remover registro.');
    }
  }

  const summary = overview?.summary;

  function renderGoalDifferenceText(): string {
    if (!summary || summary.differenceToGoalKg === null) {
      return 'Defina um peso desejado e registre uma medição.';
    }
    if (summary.differenceToGoalKg === 0) {
      return 'Meta atingida!';
    }
    if (summary.differenceToGoalKg > 0) {
      return `${formatKg(summary.differenceToGoalKg)} acima da meta`;
    }
    return `${formatKg(Math.abs(summary.differenceToGoalKg))} abaixo da meta`;
  }

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <InternalPageHeader title="Evolução" />

        <div className={styles.tabRow}>
          <div className={styles.tabBar} role="tablist" aria-label="Seções de evolução">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'weight'}
              className={`${styles.tabButton} ${
                activeTab === 'weight' ? styles.tabButtonActive : ''
              }`}
              onClick={() => handleSelectTab('weight')}
            >
              Peso Corporal
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'reports'}
              className={`${styles.tabButton} ${
                activeTab === 'reports' ? styles.tabButtonActive : ''
              }`}
              onClick={() => handleSelectTab('reports')}
            >
              Nutrição
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'habits'}
              className={`${styles.tabButton} ${
                activeTab === 'habits' ? styles.tabButtonActive : ''
              }`}
              onClick={() => handleSelectTab('habits')}
            >
              Hábitos
            </button>
          </div>
          <button
            type="button"
            className={styles.summaryTriggerBtn}
            onClick={() => {
              triggerHaptic('light');
              setSummaryOpen(true);
            }}
          >
            <BarChart3 size={15} aria-hidden="true" />
            <span>Resumo</span>
          </button>
        </div>

        {activeTab === 'reports' && user ? (
          <NutritionReportsSection userId={user.id} reportService={reportService} />
        ) : activeTab === 'habits' && user ? (
          <HabitMetricsSection
            userId={user.id}
            metricsService={habitMetricsService}
            exerciseMetricsService={exerciseMetricsService}
          />
        ) : (
          <>
            {error && (
              <div className={styles.alertError} role="alert">
                {error}
              </div>
            )}
            {statusMessage && (
              <div className={styles.alertSuccess} role="status">
                {statusMessage}
              </div>
            )}

            {overview && overview.entries.length === 0 && (
              <Card className={styles.emptyOnboardingCard}>
                <div className={styles.emptyOnboardingTop}>
                  <span className={styles.emptyOnboardingIcon} aria-hidden="true">
                    <Scale size={20} />
                  </span>
                  <div className={styles.emptyOnboardingText}>
                    <h2 className={styles.sectionTitle}>Comece seu acompanhamento de peso</h2>
                    {!isSimplifiedActive && (
                      <p className={styles.emptyHistory}>
                        {profile
                          ? `Você já informou ${formatKg(profile.weightKg)} em Perfil e Metas. Registre esse valor como sua primeira medição hoje ou informe outro peso abaixo.`
                          : 'Registre sua primeira pesagem para acompanhar sua curva de evolução e liberar a média móvel de 7 dias.'}
                      </p>
                    )}
                  </div>
                </div>
                <div className={styles.emptyOnboardingActions}>
                  {profile && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={savingEntry}
                      onClick={() => void handleRecordFromProfile()}
                    >
                      Registrar {formatKg(profile.weightKg)} (do seu perfil) hoje
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant={profile ? 'secondary' : 'primary'}
                    onClick={handleJumpToWeightForm}
                  >
                    {profile ? 'Informar outro peso' : 'Registrar primeira medição'}
                  </Button>
                </div>
              </Card>
            )}

            <Card className={styles.midnightCard}>
              <div className={styles.chartHeader}>
                <h2 className={styles.sectionTitle}>Meu Peso</h2>
                <div className={styles.rangeTabs} role="group" aria-label="Período do gráfico">
                  {(
                    [
                      { id: '7d', label: '7 dias' },
                      { id: '30d', label: '30 dias' },
                      { id: '90d', label: '90 dias' },
                      { id: 'all', label: 'Todo o Período' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`${styles.rangeBtn} ${range === opt.id ? styles.rangeBtnActive : ''}`}
                      onClick={() => setRange(opt.id)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <WeightTrendChart
                points={filteredSeries}
                targetWeightKg={overview?.goals.targetWeightKg ?? null}
                onEmptyAction={handleJumpToWeightForm}
                showReadout={false}
                selectedPointId={selectedWeightPointId}
                onSelectPoint={setSelectedWeightPointId}
              />
            </Card>

            {inspectedWeightPoint && (
              <Card compact className={styles.dayInspectorCard} aria-live="polite">
                <div className={styles.dayInspectorHeader}>
                  <strong className={styles.dayInspectorDate}>
                    {formatShortBrDate(inspectedWeightPoint.date)}
                  </strong>
                  <span className={styles.dayInspectorAvg}>
                    Média 7d:{' '}
                    <strong>
                      {inspectedWeightPoint.movingAverage7d !== null
                        ? formatKg(inspectedWeightPoint.movingAverage7d)
                        : '—'}
                    </strong>
                  </span>
                </div>
                <div className={styles.dayInspectorStats}>
                  <span className={styles.dayInspectorWeight}>
                    Peso registrado: {formatKg(inspectedWeightPoint.weightKg)}
                  </span>
                </div>
              </Card>
            )}

            <section aria-label="Resumo de peso corporal" className={styles.kpiGrid}>
              <Card compact className={`${styles.kpiCard} ${styles.kpiCardEmerald}`}>
                <span className={styles.kpiLabel}>Peso atual</span>
                <strong className={styles.kpiValue}>
                  {summary?.currentWeightKg !== null && summary?.currentWeightKg !== undefined
                    ? formatKg(summary.currentWeightKg)
                    : '—'}
                </strong>
                {!isSimplifiedActive && (
                  <span className={styles.kpiMeta}>
                    {summary?.latestEntry
                      ? formatShortBrDate(summary.latestEntry.date)
                      : 'Sem registros'}
                  </span>
                )}
              </Card>

              <Card compact className={`${styles.kpiCard} ${styles.kpiCardCyan}`}>
                <span className={styles.kpiLabel}>Média móvel (7 dias)</span>
                <strong className={styles.kpiValue}>
                  {summary?.latestMovingAverage7d !== null &&
                  summary?.latestMovingAverage7d !== undefined
                    ? formatKg(summary.latestMovingAverage7d)
                    : '—'}
                </strong>
                {!isSimplifiedActive && (
                  <span className={styles.kpiMeta}>
                    {summary?.hasEnoughForMovingAverage ? 'Tendência real' : 'Mín. 3 pesagens'}
                  </span>
                )}
              </Card>

              <Card compact className={`${styles.kpiCard} ${styles.kpiCardViolet}`}>
                <span className={styles.kpiLabel}>Meta desejada</span>
                <strong className={styles.kpiValue}>
                  {summary?.targetWeightKg !== null && summary?.targetWeightKg !== undefined
                    ? formatKg(summary.targetWeightKg)
                    : 'Não definida'}
                </strong>
                {!isSimplifiedActive && (
                  <span className={styles.kpiMeta}>{renderGoalDifferenceText()}</span>
                )}
                {summary?.progressPercent !== null && summary?.progressPercent !== undefined && (
                  <ProgressBar
                    value={summary.progressPercent}
                    max={100}
                    tone="brand"
                    label="Progresso em direção à meta de peso"
                  />
                )}
              </Card>

              <Card compact className={`${styles.kpiCard} ${styles.kpiCardAmber}`}>
                <span className={styles.kpiLabel}>Variação acumulada</span>
                <strong className={styles.kpiValue}>
                  {summary?.totalChangeKg !== null && summary?.totalChangeKg !== undefined
                    ? formatSignedKg(summary.totalChangeKg)
                    : '—'}
                </strong>
                {!isSimplifiedActive && (
                  <span className={styles.kpiMeta}>
                    {summary?.effectiveInitialWeightKg !== null &&
                    summary?.effectiveInitialWeightKg !== undefined
                      ? `Inicial: ${formatKg(summary.effectiveInitialWeightKg)}`
                      : 'Registre seu peso'}
                  </span>
                )}
              </Card>
            </section>

            {!isSimplifiedActive && (
              <Card compact className={styles.midnightCard}>
                <div className={styles.methodWrap}>
                  <button
                    type="button"
                    className={styles.methodToggle}
                    aria-expanded={showMethodInfo}
                    onClick={() => setShowMethodInfo((prev) => !prev)}
                  >
                    <span className={styles.methodLabel}>
                      <Info size={14} aria-hidden="true" />
                      Sobre oscilações diárias
                    </span>
                    <ChevronDown
                      size={15}
                      aria-hidden="true"
                      className={`${styles.chevron} ${showMethodInfo ? styles.chevronOpen : ''}`}
                    />
                  </button>
                  {showMethodInfo && (
                    <p className={styles.methodText}>
                      Variações de 0,5 kg a 1,5 kg entre dias refletem hidratação, glicogênio e
                      horário da pesagem. Use a <strong>média móvel de 7 dias</strong> para avaliar
                      a tendência.
                    </p>
                  )}
                </div>
              </Card>
            )}

            <div className={styles.formsGrid}>
              <div ref={weightFormCardRef} id="registrar-medicao" className={styles.formAnchor}>
                <Card className={styles.midnightCard}>
                  <h2 className={styles.sectionTitle}>Registro de peso</h2>

                  <form className={styles.entryForm} onSubmit={handleRecordWeight} noValidate>
                    <div className={styles.entryInputsCol}>
                      <div className={styles.formRow}>
                        <Input
                          label="Data da medição"
                          type="date"
                          value={entryDate}
                          onChange={(e) => setEntryDate(e.target.value)}
                          required
                        />
                        <Input
                          label="Peso"
                          type="number"
                          step="0.1"
                          min={30}
                          max={300}
                          unit="kg"
                          placeholder="Insira seu peso..."
                          value={entryWeight}
                          onChange={(e) => setEntryWeight(e.target.value)}
                          required
                        />
                      </div>
                    </div>
                    <div className={styles.entryActionCol}>
                      <Button type="submit" disabled={savingEntry} fullWidth>
                        {savingEntry ? 'Salvando...' : 'Salvar medição'}
                      </Button>
                    </div>
                  </form>
                </Card>
              </div>

              <Card className={styles.midnightCard}>
                <h2 className={styles.sectionTitle}>Meta de peso</h2>

                <div className={styles.goalSplit}>
                  <div className={styles.goalReadoutCol}>
                    <span className={styles.goalCaption}>Sua meta de peso é:</span>
                    <strong className={styles.goalHeroValue}>
                      {summary?.targetWeightKg !== null && summary?.targetWeightKg !== undefined
                        ? `${summary.targetWeightKg.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} Kg`
                        : 'Não definida'}
                    </strong>
                    {!isSimplifiedActive && (
                      <span className={styles.kpiMeta}>{renderGoalDifferenceText()}</span>
                    )}
                  </div>

                  <div className={styles.forecastCol}>
                    <span className={styles.goalCaption}>A previsão é de:</span>
                    <strong
                      className={`${styles.forecastHeroValue} ${
                        forecast.status === 'on_track' || forecast.status === 'already_reached'
                          ? styles.forecastPositive
                          : ''
                      }`}
                    >
                      {forecast.estimatedWeeks !== null && forecast.estimatedWeeks > 0
                        ? `${forecast.estimatedWeeks} ${forecast.estimatedWeeks === 1 ? 'semana' : 'semanas'}`
                        : forecast.status === 'already_reached'
                          ? 'Meta atingida!'
                          : '—'}
                    </strong>
                    {!isSimplifiedActive && (
                      <span className={styles.kpiMeta}>
                        {forecast.status === 'on_track'
                          ? 'até alcançá-la'
                          : forecast.label}
                      </span>
                    )}
                  </div>
                </div>

                <form className={styles.goalsInlineForm} onSubmit={handleSaveGoals} noValidate>
                  <Input
                    label="Peso desejado (meta)"
                    type="number"
                    step="0.1"
                    min={30}
                    max={300}
                    unit="kg"
                    placeholder="Ex.: 72,0"
                    value={targetWeightInput}
                    onChange={(e) => setTargetWeightInput(e.target.value)}
                  />
                  <div className={styles.formActions}>
                    <Button type="submit" size="sm" variant="secondary" disabled={savingGoals}>
                      {savingGoals ? 'Salvando...' : 'Salvar metas de peso'}
                    </Button>
                  </div>
                </form>
              </Card>
            </div>

            <Card className={styles.midnightCard}>
              <div className={styles.historyHeader}>
                <button
                  type="button"
                  className={styles.historyAccordionHeader}
                  aria-expanded={historyExpanded}
                  onClick={() => setHistoryExpanded((prev) => !prev)}
                >
                  <div className={styles.historyAccordionTitle}>
                    <h2 className={styles.sectionTitle}>
                      {historyExpanded
                        ? 'Mostrar apenas os 5 mais recentes'
                        : `Ver histórico completo (${overview?.entries.length ?? 0} ${
                            (overview?.entries.length ?? 0) === 1 ? 'medição' : 'medições'
                          })`}
                    </h2>
                  </div>
                  <ChevronDown
                    size={18}
                    aria-hidden="true"
                    className={`${styles.chevron} ${historyExpanded ? styles.chevronOpen : ''}`}
                  />
                </button>
              </div>

              {!overview || overview.entries.length === 0 ? (
                !isSimplifiedActive && (
                  <p className={styles.emptyHistory}>
                    Nenhuma medição de peso cadastrada ainda. Use o formulário acima para registrar
                    seu primeiro peso.
                  </p>
                )
              ) : (
                <div className={styles.historyList}>
                  {(historyExpanded
                    ? overview.entries
                    : overview.entries.slice(0, INITIAL_HISTORY_VISIBLE)
                  ).map((entry) => {
                    const avg7 = movingAverageByEntryId.get(entry.id) ?? null;
                    return (
                      <div key={entry.id} className={styles.historyRow}>
                        <div className={styles.historyMain}>
                          <div className={styles.historyTop}>
                            <strong className={styles.historyWeight}>{formatKg(entry.weightKg)}</strong>
                            <span className={styles.historyDate}>{formatShortBrDate(entry.date)}</span>
                            {avg7 !== null && <Badge variant="brand">Média 7d: {formatKg(avg7)}</Badge>}
                          </div>
                          {entry.notes && <span className={styles.historyNotes}>{entry.notes}</span>}
                        </div>

                        <div className={styles.historyActions}>
                          <Button
                            size="sm"
                            variant="secondary"
                            aria-label={`Editar peso de ${formatShortBrDate(entry.date)}`}
                            onClick={() => handleSelectForEdit(entry)}
                          >
                            <Pencil size={14} aria-hidden="true" />
                            Editar
                          </Button>
                          <ConfirmInline
                            triggerLabel={`Excluir peso de ${formatShortBrDate(entry.date)}`}
                            triggerContent={<Trash2 size={14} aria-hidden="true" />}
                            onConfirm={() => handleDeleteEntry(entry.id)}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </>
        )}
        {summaryOpen && <DailyWeeklySummaryModal onClose={() => setSummaryOpen(false)} />}
      </div>
    </div>
  );
}
