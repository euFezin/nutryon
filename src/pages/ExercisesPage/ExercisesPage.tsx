import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExerciseMetricsService } from '@/application/ExerciseMetricsService';
import {
  ExerciseService,
  ExerciseValidationError,
  type DailyExerciseSummary,
} from '@/application/ExerciseService';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { ExerciseCategoryDuotoneIcon } from '@/components/icons/NutryonIcons';
import { InternalPageHeader } from '@/components/PageHeader/InternalPageHeader';
import { CompactWeeklyScoreCard } from '@/components/scores/CompactWeeklyScoreCard';
import { Modal, useToast } from '@/components/ui';
import { DEFAULT_EXERCISE_WEEKLY_DAYS_GOAL } from '@/domain/exercises/exerciseCalculator';
import { formatExerciseDuration } from '@/domain/exercises/exerciseMetricsCalculator';
import { buildDailyExerciseSuggestion } from '@/domain/exercises/exerciseSuggestion';
import { buildExerciseWeeklyScore, buildWeeklyWindowDates } from '@/domain/scores/weeklyScores';
import { isValidISODate, toLocalISODate } from '@/domain/tracker/dateUtils';
import type {
  CustomExercise,
  ExerciseEntry,
  ExerciseMetricsSummary,
  ISODateString,
  MuscleGroup,
  ResolvedExerciseWeight,
  WeekdayIndex,
  WeeklyExerciseRoutine,
} from '@/domain/types';
import { notifyStreakRefresh } from '@/hooks/useCurrentStreak';
import { triggerHaptic } from '@/shared/haptics';
import { useSearchParams } from 'react-router-dom';
import {
  LogExerciseModal,
  type CreateCustomActivityPayload,
  type LogExerciseSavePayload,
  type QuickFilterKey,
} from './LogExerciseModal';
import { MemoriesCard } from './MemoriesCard';
import { PerformanceCard } from './PerformanceCard';
import { SuggestionCard } from './SuggestionCard';
import {
  WeeklyRoutineModal,
  type RoutineQuickLogPayload,
} from './WeeklyRoutineModal';
import styles from './ExercisesPage.module.css';

const WEEKLY_GOAL_PRESETS = [1, 2, 3, 4, 5, 6, 7] as const;

const SIMPLIFIED_QUICK_TRAINS: ReadonlyArray<{
  key: QuickFilterKey;
  label: string;
}> = [
  { key: 'walking', label: 'Caminhada' },
  { key: 'strength', label: 'Musculação' },
  { key: 'running', label: 'Corrida' },
  { key: 'cycling', label: 'Bicicleta' },
  { key: 'other', label: 'Em casa' },
];

function getWeekdayIndex(isoDate: ISODateString): WeekdayIndex {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d).getDay() as WeekdayIndex;
}

export function ExercisesPage() {
  const { user } = useAuth();
  const {
    isSimplifiedActive,
    favoriteExerciseIds,
    weeklyExerciseRoutine,
    updateUiPreferences,
  } = useUiPreferences();
  const repositories = useRepositories();
  const { showToast } = useToast();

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
  const [logInitialMuscles, setLogInitialMuscles] = useState<MuscleGroup[]>([]);
  const [logInitialActivityId, setLogInitialActivityId] = useState<string | null>(null);
  const [logInitialStep, setLogInitialStep] = useState<'pick' | 'details'>('pick');
  const [logTargetDate, setLogTargetDate] = useState<ISODateString>(selectedDate);
  const [editingEntry, setEditingEntry] = useState<ExerciseEntry | null>(null);
  const [savingLog, setSavingLog] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [routineModalOpen, setRoutineModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const memoriesAnchorRef = useRef<HTMLDivElement | null>(null);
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

  const todayWeekday = getWeekdayIndex(today);
  const todayRoutinePlan = weeklyExerciseRoutine[todayWeekday] ?? null;

  const todayEntries = useMemo(
    () => allEntries.filter((entry) => entry.date === today),
    [allEntries, today],
  );

  const suggestion = useMemo(
    () =>
      buildDailyExerciseSuggestion({
        entries: allEntries,
        customExercises,
        compendiumCatalog,
        favoriteExerciseIds,
        todayIso: today,
        routineDayPlan: todayRoutinePlan,
        simplifiedMode: isSimplifiedActive,
      }),
    [
      allEntries,
      compendiumCatalog,
      customExercises,
      favoriteExerciseIds,
      isSimplifiedActive,
      today,
      todayRoutinePlan,
    ],
  );

  function openNewLogModal(options?: {
    filter?: QuickFilterKey;
    muscles?: MuscleGroup[];
    activityId?: string | null;
    targetDate?: ISODateString;
    initialStep?: 'pick' | 'details';
  }) {
    setEditingEntry(null);
    setLogInitialFilter(options?.filter ?? 'all');
    setLogInitialMuscles(options?.muscles ?? []);
    setLogInitialActivityId(options?.activityId ?? null);
    setLogInitialStep(options?.initialStep ?? 'pick');
    setLogTargetDate(options?.targetDate ?? selectedDate);
    setModalError(null);
    setLogModalOpen(true);
  }

  function openEditLogModal(entry: ExerciseEntry) {
    setEditingEntry(entry);
    setLogInitialFilter('all');
    setLogInitialMuscles([]);
    setLogInitialActivityId(null);
    setLogInitialStep('details');
    setLogTargetDate(entry.date);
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
        notifyStreakRefresh();
        triggerHaptic('success');
        showToast({ message: 'Treino atualizado.', tone: 'success' });
        return;
      }

      if (payload.mode === 'create_compendium' && payload.compendiumCode) {
        const entry = await exerciseService.logCompendiumExercise({
          userId: user.id,
          date: logTargetDate,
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
        notifyStreakRefresh();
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
          date: logTargetDate,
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
        notifyStreakRefresh();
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

  async function handleDeleteEntry(entry: ExerciseEntry) {
    if (!user) return;
    setError(null);
    try {
      await exerciseService.deleteExerciseEntry(user.id, entry.id);
      await loadData();
      notifyStreakRefresh();
      showToast({
        message: `"${entry.name}" removido`,
        tone: 'info',
        action: {
          label: 'Desfazer',
          onClick: async () => {
            await exerciseService.restoreExerciseEntry(user.id, entry);
            await loadData();
            notifyStreakRefresh();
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

  async function handleSaveRoutine(nextRoutine: WeeklyExerciseRoutine) {
    await updateUiPreferences({ weeklyExerciseRoutine: nextRoutine });
    showToast({ message: 'Rotina semanal salva!', tone: 'success' });
  }

  async function handleQuickLogRoutineWorkout(payload: RoutineQuickLogPayload) {
    if (!user) return;
    setError(null);
    try {
      const entry = await exerciseService.logCompendiumExercise({
        userId: user.id,
        date: today,
        compendiumCode: '02054',
        durationMinutes: payload.durationMinutes,
        intensityOverride: payload.intensity,
        muscleGroups: payload.muscles,
        notes: payload.label ? `Rotina: ${payload.label}` : 'Rotina semanal',
      });
      await loadData();
      notifyStreakRefresh();
      triggerHaptic('success');
      showToast({
        message: `Treino "${entry.name}" registrado para hoje!`,
        tone: 'success',
      });
    } catch (err) {
      setError(
        err instanceof ExerciseValidationError
          ? err.message
          : 'Não foi possível registrar o treino pela rotina.',
      );
    }
  }

  const weekActiveDays = week7Metrics?.activeDays ?? 0;
  const weekMinutes = week7Metrics?.totalDurationMinutes ?? 0;
  const weekEstimatedKcal = week7Metrics?.totalEstimatedKcal ?? 0;

  const exerciseWeeklyScore = useMemo(() => {
    const windowDates = buildWeeklyWindowDates(today);
    return buildExerciseWeeklyScore({
      todayIso: today,
      windowDates,
      entries: allEntries,
      weeklyDaysGoal,
      weeklyExerciseRoutine,
    });
  }, [allEntries, today, weeklyDaysGoal, weeklyExerciseRoutine]);

  return (
    <div className="container">
      <div className={styles.wrapper} data-selected-day-count={daySummary?.sessionsCount ?? 0}>
        <InternalPageHeader
          title="Exercícios"
          streakRefreshKey={allEntries.length}
        />

        {!isSimplifiedActive && (
          <CompactWeeklyScoreCard
            variant="exercises"
            score={exerciseWeeklyScore.score}
            tier={exerciseWeeklyScore.tier}
            tierLabel={exerciseWeeklyScore.tierLabel}
            simplified={false}
            subtitle={
              exerciseWeeklyScore.sessionsCount > 0
                ? `${exerciseWeeklyScore.activeDaysCount} de ${exerciseWeeklyScore.weeklyGoalDays} dias · ${formatExerciseDuration(exerciseWeeklyScore.totalMinutes)}`
                : 'Registre seus treinos da semana para ver seu score'
            }
          />
        )}

        {isSimplifiedActive && (
          <section className={styles.quickTrainCard} aria-label="Atalho Treinei hoje">
            <div className={styles.quickTrainHead}>
              <h2 className={styles.quickTrainTitle}>Treinei hoje</h2>
              <span className={styles.quickTrainHint}>1 toque para registrar</span>
            </div>
            <div className={styles.quickTrainRow}>
              {SIMPLIFIED_QUICK_TRAINS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={styles.quickTrainPill}
                  onClick={() =>
                    openNewLogModal({
                      filter: item.key,
                      targetDate: selectedDate,
                    })
                  }
                >
                  <ExerciseCategoryDuotoneIcon category={item.key} size={17} />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {error && (
          <div className={styles.alertError} role="alert">
            {error}
          </div>
        )}

        <div className={styles.cardsGrid}>
          <div className={styles.slotSuggestion}>
            <SuggestionCard
              suggestion={suggestion}
              weekActiveDays={weekActiveDays}
              weeklyDaysGoal={weeklyDaysGoal}
              weekMinutes={weekMinutes}
              weekEstimatedKcal={weekEstimatedKcal}
              todayPlan={todayRoutinePlan}
              todayEntries={todayEntries}
              simplifiedMode={isSimplifiedActive}
              onEditWeeklyGoal={() => setGoalModalOpen(true)}
              onRegisterSuggested={(filter, muscles, activityId) =>
                openNewLogModal({
                  filter,
                  muscles,
                  activityId,
                  targetDate: selectedDate,
                })
              }
              onStartTodayWorkout={(muscles) =>
                openNewLogModal({
                  filter: 'strength',
                  muscles,
                  targetDate: today,
                })
              }
              onRegisterNeutral={() =>
                openNewLogModal({
                  filter: 'all',
                  muscles: [],
                  targetDate: today,
                })
              }
              onOpenRoutine={() => setRoutineModalOpen(true)}
            />
          </div>

          <div className={styles.slotMemories} ref={memoriesAnchorRef}>
            <MemoriesCard
              entries={allEntries}
              today={today}
              selectedDate={selectedDate}
              routine={weeklyExerciseRoutine}
              simplifiedMode={isSimplifiedActive}
              onSelectDate={setSelectedDate}
              onOpenNewLog={() => openNewLogModal({ targetDate: selectedDate })}
              onStartRoutineWorkout={(muscles, targetDate) =>
                openNewLogModal({
                  filter: 'strength',
                  muscles,
                  activityId: 'comp-02054',
                  targetDate,
                  initialStep: 'details',
                })
              }
              onOpenRoutine={() => setRoutineModalOpen(true)}
              onEditEntry={openEditLogModal}
              onDeleteEntry={(item) => void handleDeleteEntry(item)}
            />
          </div>

          <div className={styles.slotPerformance}>
            <PerformanceCard
              entries={allEntries}
              today={today}
              simplifiedMode={isSimplifiedActive}
            />
          </div>
        </div>

        {logModalOpen && (
          <LogExerciseModal
            compendiumCatalog={compendiumCatalog}
            customExercises={customExercises}
            resolvedWeightKg={resolvedWeight.weightKg}
            initialFilter={logInitialFilter}
            initialMuscleGroups={logInitialMuscles}
            initialActivityId={logInitialActivityId}
            initialStep={logInitialStep}
            routine={weeklyExerciseRoutine}
            targetDate={logTargetDate}
            editingEntry={editingEntry}
            saving={savingLog}
            error={modalError}
            onCreateCustomActivity={handleCreateCustomActivity}
            onOpenRoutine={() => {
              setLogModalOpen(false);
              setRoutineModalOpen(true);
            }}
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

        {routineModalOpen && (
          <WeeklyRoutineModal
            routine={weeklyExerciseRoutine}
            initialDay={todayWeekday}
            todayWeekday={todayWeekday}
            simplifiedMode={isSimplifiedActive}
            onSave={handleSaveRoutine}
            onQuickLogWorkout={handleQuickLogRoutineWorkout}
            onClose={() => setRoutineModalOpen(false)}
          />
        )}
      </div>
    </div>
  );
}
