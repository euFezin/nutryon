import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ChevronDown, Info, Pencil, Plus, Scale, Trash2 } from 'lucide-react';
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
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { WeightTrendChart } from '@/components/charts/WeightTrendChart';
import { InternalPageHeader } from '@/components/PageHeader/InternalPageHeader';
import { Badge, Button, Card, ConfirmInline, Input, ProgressBar, useToast } from '@/components/ui';
import { shiftISODate, toLocalISODate } from '@/domain/tracker/dateUtils';
import type { ISODateString, PhysicalProfile, WeightEntry } from '@/domain/types';
import { scrollToElement } from '@/utils/scrollToElement';
import { HabitMetricsSection } from './HabitMetricsSection';
import { NutritionReportsSection } from './NutritionReportsSection';
import styles from './EvolutionPage.module.css';

type EvolutionTab = 'weight' | 'reports' | 'habits';
type ChartRange = '30d' | '90d' | 'all';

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
  const repositories = useRepositories();
  const { showToast } = useToast();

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
    if (param === 'reports' || param === 'habits') return param;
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
  const [entryNotes, setEntryNotes] = useState('');

  const [initialWeightInput, setInitialWeightInput] = useState('');
  const [targetWeightInput, setTargetWeightInput] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [savingEntry, setSavingEntry] = useState(false);
  const [savingGoals, setSavingGoals] = useState(false);
  const [historyExpanded, setHistoryExpanded] = useState(false);
  const weightFormCardRef = useRef<HTMLDivElement | null>(null);

  const loadOverview = useCallback(async () => {
    if (!user) return;
    const [data, savedProfile] = await Promise.all([
      weightService.getOverview(user.id),
      profileService.getProfile(user.id),
    ]);
    setOverview(data);
    setProfile(savedProfile);
    setInitialWeightInput(
      data.goals.initialWeightKg !== null ? String(data.goals.initialWeightKg) : '',
    );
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
    const daysBack = range === '30d' ? 29 : 89;
    const cutoff = shiftISODate(today, -daysBack);
    return overview.series.filter((point) => point.date >= cutoff);
  }, [overview, range, today]);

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
        notes: entryNotes,
      });
      await loadOverview();
      setEntryNotes('');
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
      const initialVal =
        initialWeightInput.trim() === ''
          ? null
          : Number(initialWeightInput.replace(',', '.'));
      const targetVal =
        targetWeightInput.trim() === ''
          ? null
          : Number(targetWeightInput.replace(',', '.'));

      await weightService.saveGoals(user.id, {
        initialWeightKg: initialVal,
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
    setEntryNotes(entry.notes ?? '');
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
        <InternalPageHeader
          title="Evolução"
          subtitle={
            activeTab === 'weight'
              ? 'Registre suas medições por data, acompanhe sua tendência com a média móvel de 7 dias e compare sua evolução com a meta desejada.'
              : activeTab === 'reports'
                ? 'Consulte resumos semanais e mensais, médias diárias de calorias e macronutrientes e a comparação frente às suas metas configuradas.'
                : 'Acompanhe médias, totais e aderência de hidratação, sono e passos em janelas de 7, 30 e 90 dias, cruzados com calorias e peso.'
          }
          justifySubtitle
        />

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
              Peso corporal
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
              Relatórios nutricionais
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
              Hábitos e exercícios
            </button>
          </div>

          {activeTab === 'weight' && (
            <Button
              type="button"
              size="sm"
              className={styles.mobileQuickJump}
              onClick={handleJumpToWeightForm}
            >
              <Plus size={15} aria-hidden="true" />
              Nova medição
            </Button>
          )}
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
                <p className={styles.emptyHistory}>
                  {profile
                    ? `Você já informou ${formatKg(profile.weightKg)} em Perfil e Metas. Você pode registrar esse valor como sua primeira medição de hoje ou digitar um novo peso abaixo.`
                    : 'Registre sua primeira pesagem para acompanhar sua curva de evolução e liberar a média móvel de 7 dias.'}
                </p>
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

        <section aria-label="Resumo de peso corporal" className={styles.kpiGrid}>
          <Card compact className={styles.kpiCard}>
            <span className={styles.kpiLabel}>Peso atual</span>
            <strong className={styles.kpiValue}>
              {summary?.currentWeightKg !== null && summary?.currentWeightKg !== undefined
                ? formatKg(summary.currentWeightKg)
                : '—'}
            </strong>
            <span className={styles.kpiMeta}>
              {summary?.latestEntry
                ? `Última medição em ${formatShortBrDate(summary.latestEntry.date)}`
                : 'Nenhuma medição registrada ainda'}
            </span>
          </Card>

          <Card compact className={styles.kpiCard}>
            <span className={styles.kpiLabel}>Média móvel (7 dias)</span>
            <strong className={styles.kpiValue}>
              {summary?.latestMovingAverage7d !== null &&
              summary?.latestMovingAverage7d !== undefined
                ? formatKg(summary.latestMovingAverage7d)
                : '—'}
            </strong>
            <span className={styles.kpiMeta}>
              {summary?.hasEnoughForMovingAverage
                ? 'Tendência dos últimos 7 dias'
                : 'Requer ao menos 3 pesagens em 7 dias'}
            </span>
          </Card>

          <Card compact className={styles.kpiCard}>
            <span className={styles.kpiLabel}>Meta desejada</span>
            <strong className={styles.kpiValue}>
              {summary?.targetWeightKg !== null && summary?.targetWeightKg !== undefined
                ? formatKg(summary.targetWeightKg)
                : 'Não definida'}
            </strong>
            <span className={styles.kpiMeta}>{renderGoalDifferenceText()}</span>
            {summary?.progressPercent !== null && summary?.progressPercent !== undefined && (
              <ProgressBar
                value={summary.progressPercent}
                max={100}
                tone="brand"
                label="Progresso em direção à meta de peso"
              />
            )}
          </Card>

          <Card compact className={styles.kpiCard}>
            <span className={styles.kpiLabel}>Variação acumulada</span>
            <strong className={styles.kpiValue}>
              {summary?.totalChangeKg !== null && summary?.totalChangeKg !== undefined
                ? formatSignedKg(summary.totalChangeKg)
                : '—'}
            </strong>
            <span className={styles.kpiMeta}>
              {summary?.effectiveInitialWeightKg !== null &&
              summary?.effectiveInitialWeightKg !== undefined
                ? `Peso inicial de referência: ${formatKg(summary.effectiveInitialWeightKg)}`
                : 'Defina ou registre seu peso inicial'}
            </span>
          </Card>
        </section>

        <div className={styles.callout}>
          <Info size={18} className={styles.calloutIcon} aria-hidden="true" />
          <p>
            <strong>Oscilações diárias são naturais:</strong> variações de 0,5 kg a 1,5 kg de um
            dia para outro costumam refletir hidratação, ingestão de sódio, estoques de glicogênio e
            horário da pesagem — não ganho ou perda imediata de gordura. Use a{' '}
            <strong>média móvel de 7 dias</strong> para avaliar sua tendência real.
          </p>
        </div>

        <Card>
          <div className={styles.chartHeader}>
            <h2 className={styles.sectionTitle}>Gráfico de evolução</h2>
            <div className={styles.rangeTabs} role="group" aria-label="Período do gráfico">
              {(
                [
                  { id: '30d', label: '30 dias' },
                  { id: '90d', label: '90 dias' },
                  { id: 'all', label: 'Todo o período' },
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
          />
        </Card>

        <div className={styles.formsGrid}>
          <div ref={weightFormCardRef} id="registrar-medicao" className={styles.formAnchor}>
          <Card>
            <h2 className={styles.sectionTitle}>Registrar medição</h2>
            <form className={styles.form} onSubmit={handleRecordWeight} noValidate>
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
                  placeholder="Ex.: 76,4"
                  value={entryWeight}
                  onChange={(e) => setEntryWeight(e.target.value)}
                  required
                />
              </div>

              <Input
                label="Observação (opcional)"
                type="text"
                maxLength={240}
                placeholder="Ex.: Pesagem em jejum pela manhã"
                value={entryNotes}
                onChange={(e) => setEntryNotes(e.target.value)}
              />

              <div className={styles.formActions}>
                <Button type="submit" disabled={savingEntry}>
                  {savingEntry ? 'Salvando...' : 'Salvar medição'}
                </Button>
              </div>
            </form>
          </Card>
          </div>

          <Card>
            <h2 className={styles.sectionTitle}>Peso inicial e meta</h2>
            <form className={styles.form} onSubmit={handleSaveGoals} noValidate>
              <div className={styles.formRow}>
                <Input
                  label="Peso inicial"
                  type="number"
                  step="0.1"
                  min={30}
                  max={300}
                  unit="kg"
                  placeholder="Automático (1ª medição)"
                  value={initialWeightInput}
                  onChange={(e) => setInitialWeightInput(e.target.value)}
                  hint="Deixe vazio para usar automaticamente seu primeiro registro."
                />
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
              </div>

              <div className={styles.formActions}>
                <Button type="submit" variant="secondary" disabled={savingGoals}>
                  {savingGoals ? 'Salvando...' : 'Salvar metas de peso'}
                </Button>
              </div>
            </form>
          </Card>
        </div>

        <Card>
          <div className={styles.historyHeader}>
            <h2 className={styles.sectionTitle}>Histórico de registros</h2>
            <span className={styles.kpiMeta}>
              {overview?.entries.length ?? 0}{' '}
              {(overview?.entries.length ?? 0) === 1 ? 'medição' : 'medições'}
            </span>
          </div>

          {!overview || overview.entries.length === 0 ? (
            <p className={styles.emptyHistory}>
              Nenhuma medição de peso cadastrada ainda. Use o formulário acima para registrar seu
              primeiro peso.
            </p>
          ) : (
            <>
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

              {overview.entries.length > INITIAL_HISTORY_VISIBLE && (
                <div className={styles.historyExpandWrap}>
                  <button
                    type="button"
                    className={styles.historyExpandToggle}
                    aria-expanded={historyExpanded}
                    onClick={() => setHistoryExpanded((prev) => !prev)}
                  >
                    <span>
                      {historyExpanded
                        ? 'Mostrar apenas os 5 mais recentes'
                        : `Ver histórico completo (${overview.entries.length} medições)`}
                    </span>
                    <ChevronDown
                      size={16}
                      aria-hidden="true"
                      className={`${styles.historyExpandChevron} ${
                        historyExpanded ? styles.historyExpandChevronOpen : ''
                      }`}
                    />
                  </button>
                </div>
              )}
            </>
          )}
        </Card>
          </>
        )}
      </div>
    </div>
  );
}
