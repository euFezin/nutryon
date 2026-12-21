import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Bike,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Flame,
  Footprints,
  Plus,
  Shield,
  Sparkles,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { ExerciseMetricsService } from '@/application/ExerciseMetricsService';
import {
  ExerciseService,
  ExerciseValidationError,
  type DailyExerciseSummary,
} from '@/application/ExerciseService';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { InternalPageHeader } from '@/components/PageHeader/InternalPageHeader';
import { Button, Modal, useToast } from '@/components/ui';
import {
  DEFAULT_EXERCISE_WEEKLY_DAYS_GOAL,
  formatExercisePace,
  formatExerciseSpeedKmh,
  getExerciseCategoryLabel,
} from '@/domain/exercises/exerciseCalculator';
import { formatExerciseDuration } from '@/domain/exercises/exerciseMetricsCalculator';
import {
  formatPtBrDisplayDate,
  isValidISODate,
  shiftISODate,
  toLocalISODate,
} from '@/domain/tracker/dateUtils';
import type {
  CustomExercise,
  ExerciseCategory,
  ExerciseEntry,
  ExerciseMetricsSummary,
  ISODateString,
  ResolvedExerciseWeight,
} from '@/domain/types';
import { ExerciseEntryCard } from './ExerciseEntryCard';
import { ExerciseRhythmCard } from './ExerciseRhythmCard';
import {
  LogExerciseModal,
  type CreateCustomActivityPayload,
  type LogExerciseSavePayload,
  type QuickFilterKey,
} from './LogExerciseModal';
import { MuscleBalanceCard } from './MuscleBalanceCard';
import { triggerHaptic } from '@/shared/haptics';
import styles from './ExercisesPage.module.css';

const WEEKLY_GOAL_PRESETS = [1, 2, 3, 4, 5, 6, 7] as const;

const SHORTCUT_CATEGORIES: ReadonlyArray<{
  key: QuickFilterKey;
  label: string;
  icon: typeof Dumbbell;
}> = [
  { key: 'strength', label: 'Musculação', icon: Dumbbell },
  { key: 'running', label: 'Corrida', icon: Flame },
  { key: 'martial_arts', label: 'Luta', icon: Shield },
  { key: 'walking', label: 'Caminhada', icon: Footprints },
  { key: 'cycling', label: 'Ciclismo', icon: Bike },
  { key: 'other', label: 'Outros', icon: Sparkles },
];

const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;

function getShortWeekday(isoDate: ISODateString): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  return WEEKDAY_SHORT[new Date(y, m - 1, d).getDay()] ?? '';
}

function formatDayMonth(isoDate: ISODateString): string {
  const [, m, d] = isoDate.split('-');
  return `${d}/${m}`;
}

function formatCompactDateLabel(selectedDate: ISODateString, today: ISODateString): string {
  if (selectedDate === today) return 'Hoje';
  if (selectedDate === shiftISODate(today, -1)) return 'Ontem';
  const [year, month, day] = selectedDate.split('-').map(Number);
  const shortDate = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
  })
    .format(new Date(year, month - 1, day))
    .replace(/\.$/, '');
  return shortDate.replace(/\b([a-z])/, (m) => m.toUpperCase());
}

function formatHistoryDateHeading(date: ISODateString, today: ISODateString): string {
  const label = formatCompactDateLabel(date, today);
  if (label === 'Hoje' || label === 'Ontem') {
    return `${label} · ${formatDayMonth(date)}`;
  }
  return `${getShortWeekday(date)} · ${formatDayMonth(date)}`;
}

function getCardioPerformanceBadge(
  category: ExerciseCategory,
  durationMinutes: number,
  distanceKm: number | null,
): string | null {
  if (category === 'running' || category === 'walking') {
    return formatExercisePace(durationMinutes, distanceKm);
  }
  if (category === 'cycling') {
    return formatExerciseSpeedKmh(durationMinutes, distanceKm);
  }
  return null;
}

export function ExercisesPage() {
  const { user } = useAuth();
  const { isSimplifiedActive } = useUiPreferences();
  const repositories = useRepositories();
  const { showToast } = useToast();
  const muscleContentId = useId();

  const exerciseService = useMemo(
    () =>
      new ExerciseService({
        exerciseEntries: repositories.exerciseEntries,
        customExercises: repositories.customExercises,
        weightEntries: repositories.weightEntries,
        profilePlans: repositories.profilePlans,
        preferences: repositories.preferences,
      }),
    [
      repositories.customExercises,
      repositories.exerciseEntries,
      repositories.preferences,
      repositories.profilePlans,
      repositories.weightEntries,
    ],
  );

  const exerciseMetricsService = useMemo(
    () => new ExerciseMetricsService(repositories.exerciseEntries),
    [repositories.exerciseEntries],
  );

  const today = toLocalISODate();
  const [searchParams] = useSearchParams();
  const initialDateParam = searchParams.get('date');
  const [selectedDate, setSelectedDate] = useState<ISODateString>(
    initialDateParam && isValidISODate(initialDateParam) && initialDateParam <= today
      ? initialDateParam
      : today,
  );

  const compendiumCatalog = useMemo(
    () => exerciseService.listCompendiumCatalog(),
    [exerciseService],
  );

  const [daySummary, setDaySummary] = useState<DailyExerciseSummary | null>(null);
  const [allEntries, setAllEntries] = useState<ExerciseEntry[]>([]);
  const [customExercises, setCustomExercises] = useState<CustomExercise[]>([]);
  const [resolvedWeight, setResolvedWeight] = useState<ResolvedExerciseWeight>({
    weightKg: null,
    source: 'missing',
  });
  const [weeklyDaysGoal, setWeeklyDaysGoal] = useState<number>(DEFAULT_EXERCISE_WEEKLY_DAYS_GOAL);
  const [week7Metrics, setWeek7Metrics] = useState<ExerciseMetricsSummary | null>(null);

  const [logModalOpen, setLogModalOpen] = useState(false);
  const [logInitialFilter, setLogInitialFilter] = useState<QuickFilterKey>('all');
  const [editingEntry, setEditingEntry] = useState<ExerciseEntry | null>(null);
  const [savingLog, setSavingLog] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [muscleOpen, setMuscleOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const historyContentId = useId();

  const dateInputRef = useRef<HTMLInputElement | null>(null);
  const loadSeqRef = useRef(0);

  const loadData = useCallback(async () => {
    if (!user) return;
    const seq = ++loadSeqRef.current;
    const [summaryForDate, allUserEntries, customList, weightInfo, goalInfo, last7Summary] =
      await Promise.all([
        exerciseService.listByDate(user.id, selectedDate),
        exerciseService.listAllByUser(user.id),
        exerciseService.listCustomExercises(user.id),
        exerciseService.resolveWeightForDate(user.id, selectedDate),
        exerciseService.getWeeklyDaysGoal(user.id),
        exerciseMetricsService.getSummary(user.id, '7d', today),
      ]);

    if (seq !== loadSeqRef.current) return;

    setDaySummary(summaryForDate);
    setAllEntries(allUserEntries);
    setCustomExercises(customList);
    setResolvedWeight(weightInfo);
    setWeeklyDaysGoal(goalInfo.days);
    setWeek7Metrics(last7Summary);
  }, [exerciseMetricsService, exerciseService, selectedDate, today, user]);

  useEffect(() => {
    setError(null);
    void loadData();
  }, [loadData]);

  const last7DaysStrip = useMemo(() => {
    const entriesByDate = new Map<ISODateString, ExerciseEntry[]>();
    for (const entry of allEntries) {
      const list = entriesByDate.get(entry.date);
      if (list) list.push(entry);
      else entriesByDate.set(entry.date, [entry]);
    }

    return Array.from({ length: 7 }, (_, idx) => {
      const date = shiftISODate(today, -(6 - idx));
      const dayEntries = entriesByDate.get(date) ?? [];
      const totalMin = dayEntries.reduce((sum, item) => sum + item.durationMinutes, 0);
      return {
        date,
        weekday: getShortWeekday(date),
        dayMonth: formatDayMonth(date),
        hasWorkout: dayEntries.length > 0,
        totalMin,
        label: dayEntries[0] ? getExerciseCategoryLabel(dayEntries[0].category) : null,
      };
    });
  }, [allEntries, today]);

  const groupedRecentOtherDays = useMemo(() => {
    const grouped = new Map<ISODateString, ExerciseEntry[]>();
    for (const entry of allEntries) {
      if (entry.date === selectedDate) continue;
      const existing = grouped.get(entry.date);
      if (existing) existing.push(entry);
      else grouped.set(entry.date, [entry]);
    }

    return Array.from(grouped.entries())
      .sort(([dateA], [dateB]) => dateB.localeCompare(dateA))
      .slice(0, 7)
      .map(([date, entries]) => ({
        date,
        entries,
        totalMin: entries.reduce((sum, e) => sum + e.durationMinutes, 0),
        totalKcal: entries.reduce((sum, e) => sum + (e.estimatedKcal ?? 0), 0),
      }));
  }, [allEntries, selectedDate]);

  function openNewLogModal(filter: QuickFilterKey = 'all') {
    setEditingEntry(null);
    setLogInitialFilter(filter);
    setModalError(null);
    setLogModalOpen(true);
  }

  function openEditLogModal(entry: ExerciseEntry) {
    setEditingEntry(entry);
    setModalError(null);
    setLogModalOpen(true);
  }

  async function handleCreateCustomActivity(
    payload: CreateCustomActivityPayload,
  ): Promise<CustomExercise | null> {
    if (!user) return null;
    setModalError(null);
    try {
      const created = await exerciseService.createCustomExercise({
        userId: user.id,
        name: payload.name,
        category: payload.category,
        intensity: payload.intensity,
        defaultMet: null,
        useIntensityReferenceMet: !payload.skipCalorieEstimate,
        supportsDistance: payload.supportsDistance,
      });
      await loadData();
      showToast({ message: `Treino "${created.name}" adicionado à lista.`, tone: 'success' });
      return created;
    } catch (err) {
      setModalError(
        err instanceof ExerciseValidationError
          ? err.message
          : 'Não foi possível criar o treino personalizado.',
      );
      return null;
    }
  }

  async function handleSaveLog(payload: LogExerciseSavePayload) {
    if (!user) return;
    setModalError(null);
    setSavingLog(true);

    try {
      if (payload.mode === 'edit' && payload.entryId) {
        await exerciseService.updateExerciseEntry({
          userId: user.id,
          id: payload.entryId,
          durationMinutes: payload.durationMinutes,
          intensity: payload.intensity,
          distanceKm: payload.distanceKm,
          manualKcalOverride: payload.manualKcalOverride,
          muscleGroups: payload.muscleGroups,
          notes: payload.notes,
        });
        setLogModalOpen(false);
        setEditingEntry(null);
        await loadData();
        triggerHaptic('success');
        showToast({ message: 'Treino atualizado.', tone: 'success' });
        return;
      }

      if (payload.mode === 'create_compendium' && payload.compendiumCode) {
        const entry = await exerciseService.logCompendiumExercise({
          userId: user.id,
          date: selectedDate,
          compendiumCode: payload.compendiumCode,
          durationMinutes: payload.durationMinutes,
          intensityOverride: payload.intensity,
          distanceKm: payload.distanceKm,
          manualKcalOverride: payload.manualKcalOverride,
          muscleGroups: payload.muscleGroups,
          notes: payload.notes,
        });
        setLogModalOpen(false);
        await loadData();
        triggerHaptic('success');
        showToast({
          message: `Treino "${entry.name}" registrado!`,
          tone: 'success',
        });
        return;
      }

      if (payload.mode === 'create_custom' && payload.customExerciseId) {
        const entry = await exerciseService.logCustomExercise({
          userId: user.id,
          date: selectedDate,
          customExerciseId: payload.customExerciseId,
          durationMinutes: payload.durationMinutes,
          intensityOverride: payload.intensity,
          distanceKm: payload.distanceKm,
          manualKcalOverride: payload.manualKcalOverride,
          muscleGroups: payload.muscleGroups,
          notes: payload.notes,
        });
        setLogModalOpen(false);
        await loadData();
        triggerHaptic('success');
        showToast({
          message: `Treino "${entry.name}" registrado!`,
          tone: 'success',
        });
      }
    } catch (err) {
      setModalError(
        err instanceof ExerciseValidationError
          ? err.message
          : 'Não foi possível salvar o treino.',
      );
    } finally {
      setSavingLog(false);
    }
  }

  async function handleDuplicateEntry(entry: ExerciseEntry) {
    if (!user) return;
    setError(null);
    try {
      const duplicated = await exerciseService.duplicateExerciseEntry(user.id, entry.id, selectedDate);
      await loadData();
      showToast({
        message: 'Treino repetido',
        tone: 'success',
        action: {
          label: 'Desfazer',
          onClick: async () => {
            await exerciseService.deleteExerciseEntry(user.id, duplicated.id);
            await loadData();
          },
        },
      });
    } catch (err) {
      setError(
        err instanceof ExerciseValidationError
          ? err.message
          : 'Não foi possível repetir o treino.',
      );
    }
  }

  async function handleDeleteEntry(entry: ExerciseEntry) {
    if (!user) return;
    setError(null);
    try {
      await exerciseService.deleteExerciseEntry(user.id, entry.id);
      await loadData();
      showToast({
        message: `"${entry.name}" removido`,
        tone: 'info',
        action: {
          label: 'Desfazer',
          onClick: async () => {
            await exerciseService.restoreExerciseEntry(user.id, entry);
            await loadData();
          },
        },
      });
    } catch (err) {
      setError(
        err instanceof ExerciseValidationError
          ? err.message
          : 'Não foi possível remover o treino.',
      );
    }
  }

  async function handleUpdateWeeklyGoal(days: number) {
    if (!user) return;
    try {
      const saved = await exerciseService.setWeeklyDaysGoal(user.id, days);
      setWeeklyDaysGoal(saved);
      setGoalModalOpen(false);
      showToast({
        message: `Meta semanal ajustada para ${saved}x por semana.`,
        tone: 'success',
      });
      await loadData();
    } catch (err) {
      setError(
        err instanceof ExerciseValidationError
          ? err.message
          : 'Não foi possível salvar a meta semanal.',
      );
    }
  }

  const weekActiveDays = week7Metrics?.activeDays ?? 0;
  const weekMinutes = week7Metrics?.totalDurationMinutes ?? 0;
  const weekEstimatedKcal = week7Metrics?.totalEstimatedKcal ?? 0;
  const compactDateLabel = formatCompactDateLabel(selectedDate, today);
  const fullDateLabel = formatPtBrDisplayDate(selectedDate);

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <InternalPageHeader
          title="Exercícios"
          streakRefreshKey={allEntries.length}
        />

        <div className={styles.subHeaderRow}>
          <nav className={styles.dateNav} aria-label="Selecionar data dos treinos">
            <button
              type="button"
              className={styles.dateNavBtn}
              aria-label="Dia anterior"
              onClick={() => setSelectedDate((prev) => shiftISODate(prev, -1))}
            >
              <ChevronLeft size={19} aria-hidden="true" />
            </button>

            <div className={styles.dateCenter}>
              <span className={styles.dateLabel} title={fullDateLabel}>
                {compactDateLabel}
              </span>
              <button
                type="button"
                className={styles.calendarBtn}
                aria-label={`Selecionar data (${fullDateLabel})`}
                title={fullDateLabel}
                onClick={() => {
                  const input = dateInputRef.current;
                  if (!input) return;
                  if (typeof input.showPicker === 'function') {
                    input.showPicker();
                  } else {
                    input.focus();
                    input.click();
                  }
                }}
              >
                <Calendar size={15} aria-hidden="true" />
              </button>
              <input
                ref={dateInputRef}
                type="date"
                className={styles.hiddenDateInput}
                aria-label="Data dos treinos"
                max={today}
                value={selectedDate}
                onChange={(e) => {
                  if (isValidISODate(e.target.value) && e.target.value <= today) {
                    setSelectedDate(e.target.value);
                  }
                }}
              />
            </div>

            <button
              type="button"
              className={styles.dateNavBtn}
              aria-label="Próximo dia"
              disabled={selectedDate >= today}
              onClick={() =>
                setSelectedDate((prev) => {
                  const next = shiftISODate(prev, 1);
                  return next <= today ? next : today;
                })
              }
            >
              <ChevronRight size={19} aria-hidden="true" />
            </button>
          </nav>
        </div>

        {error && (
          <div className={styles.alertError} role="alert">
            {error}
          </div>
        )}

        <ExerciseRhythmCard
          weekActiveDays={weekActiveDays}
          weeklyDaysGoal={weeklyDaysGoal}
          weekMinutes={weekMinutes}
          weekEstimatedKcal={weekEstimatedKcal}
          selectedDate={selectedDate}
          last7DaysStrip={last7DaysStrip}
          showDailyMinutes={!isSimplifiedActive}
          onEditWeeklyGoal={() => setGoalModalOpen(true)}
        />

        <section className={styles.actionsBlock} aria-label="Atalhos para registrar treino">
          <div className={styles.primaryCtaRow}>
            <Button type="button" onClick={() => openNewLogModal('all')}>
              <Plus size={16} aria-hidden="true" />
              Registrar treino
            </Button>
          </div>

          <div className={styles.shortcutRow}>
            {SHORTCUT_CATEGORIES.map((shortcut) => {
              const Icon = shortcut.icon;
              return (
                <button
                  key={shortcut.key}
                  type="button"
                  className={styles.shortcutChip}
                  onClick={() => openNewLogModal(shortcut.key)}
                >
                  <Icon size={14} aria-hidden="true" />
                  {shortcut.label}
                </button>
              );
            })}
          </div>
        </section>

        <div className={styles.muscleAccordion}>
          <button
            type="button"
            className={styles.muscleToggle}
            aria-expanded={muscleOpen}
            aria-controls={muscleContentId}
            onClick={() => setMuscleOpen((prev) => !prev)}
          >
            <span>Ver equilíbrio muscular (7 dias)</span>
            <ChevronDown
              size={16}
              aria-hidden="true"
              className={`${styles.muscleChevron} ${muscleOpen ? styles.muscleChevronOpen : ''}`}
            />
          </button>

          {muscleOpen && (
            <div id={muscleContentId} className={styles.muscleBody}>
              <MuscleBalanceCard entries={allEntries} today={today} />
            </div>
          )}
        </div>

        <div className={styles.muscleAccordion}>
          <button
            type="button"
            className={styles.muscleToggle}
            aria-expanded={historyOpen}
            aria-controls={historyContentId}
            onClick={() => setHistoryOpen((prev) => !prev)}
          >
            <span>Ver histórico de treinos</span>
            <ChevronDown
              size={16}
              aria-hidden="true"
              className={`${styles.muscleChevron} ${historyOpen ? styles.muscleChevronOpen : ''}`}
            />
          </button>

          {historyOpen && (
            <div id={historyContentId} className={styles.muscleBody}>
              <section className={styles.historySection} aria-label="Histórico de treinos">
                <div className={styles.dayCard}>
                  <div className={styles.dayHeader}>
                    <h3 className={styles.dayTitle}>
                      {formatHistoryDateHeading(selectedDate, today)}
                    </h3>
                    {daySummary && daySummary.sessionsCount > 0 && (
                      <span className={styles.daySubtotal}>
                        {formatExerciseDuration(daySummary.totalDurationMinutes)}
                        {daySummary.totalEstimatedKcal > 0
                          ? ` · ~${daySummary.totalEstimatedKcal.toLocaleString('pt-BR')} kcal`
                          : ''}
                      </span>
                    )}
                  </div>

                  {!daySummary || daySummary.entries.length === 0 ? (
                    <div className={styles.emptyState}>
                      <span className={styles.emptyIcon} aria-hidden="true">
                        <Dumbbell size={20} />
                      </span>
                      <p className={styles.emptyText}>Nenhum treino registrado neste dia.</p>
                      <Button type="button" size="sm" onClick={() => openNewLogModal('all')}>
                        <Plus size={14} aria-hidden="true" />
                        Adicionar treino
                      </Button>
                    </div>
                  ) : (
                    <div className={styles.entriesList}>
                      {daySummary.entries.map((entry) => (
                        <ExerciseEntryCard
                          key={entry.id}
                          entry={entry}
                          performanceBadge={getCardioPerformanceBadge(
                            entry.category,
                            entry.durationMinutes,
                            entry.distanceKm,
                          )}
                          onEdit={openEditLogModal}
                          onDuplicate={(item) => void handleDuplicateEntry(item)}
                          onDelete={(item) => void handleDeleteEntry(item)}
                        />
                      ))}
                    </div>
                  )}
                </div>

                {groupedRecentOtherDays.map((group) => (
                  <div key={group.date} className={styles.dayCard}>
                    <div className={styles.dayHeader}>
                      <h3 className={styles.dayTitle}>
                        {formatHistoryDateHeading(group.date, today)}
                      </h3>
                      <span className={styles.daySubtotal}>
                        {formatExerciseDuration(group.totalMin)}
                        {group.totalKcal > 0
                          ? ` · ~${group.totalKcal.toLocaleString('pt-BR')} kcal`
                          : ''}
                      </span>
                    </div>
                    <div className={styles.entriesList}>
                      {group.entries.map((entry) => (
                        <ExerciseEntryCard
                          key={entry.id}
                          entry={entry}
                          performanceBadge={getCardioPerformanceBadge(
                            entry.category,
                            entry.durationMinutes,
                            entry.distanceKm,
                          )}
                          onEdit={openEditLogModal}
                          onDuplicate={(item) => void handleDuplicateEntry(item)}
                          onDelete={(item) => void handleDeleteEntry(item)}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </section>
            </div>
          )}
        </div>

        {logModalOpen && (
          <LogExerciseModal
            compendiumCatalog={compendiumCatalog}
            customExercises={customExercises}
            resolvedWeightKg={resolvedWeight.weightKg}
            initialFilter={logInitialFilter}
            editingEntry={editingEntry}
            saving={savingLog}
            error={modalError}
            onCreateCustomActivity={handleCreateCustomActivity}
            onSave={handleSaveLog}
            onClose={() => {
              setLogModalOpen(false);
              setEditingEntry(null);
              setModalError(null);
            }}
          />
        )}

        {goalModalOpen && (
          <Modal
            title="Meta semanal de treinos"
            titleId="weekly-exercise-goal-modal-title"
            closeLabel="Fechar ajuste de meta semanal"
            size="sm"
            mobileMode="sheet"
            onClose={() => setGoalModalOpen(false)}
          >
            <p className={styles.goalModalHint}>
              Quantos dias por semana você pretende treinar?
            </p>
            <div className={styles.goalModalGrid} role="group" aria-label="Escolher dias na semana">
              {WEEKLY_GOAL_PRESETS.map((days) => (
                <button
                  key={days}
                  type="button"
                  aria-pressed={weeklyDaysGoal === days}
                  className={`${styles.goalModalBtn} ${
                    weeklyDaysGoal === days ? styles.goalModalBtnActive : ''
                  }`}
                  onClick={() => void handleUpdateWeeklyGoal(days)}
                >
                  {days}x/sem
                </button>
              ))}
            </div>
          </Modal>
        )}
      </div>
    </div>
  );
}
