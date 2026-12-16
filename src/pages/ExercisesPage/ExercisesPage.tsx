import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  CalendarDays,
  Dumbbell,
  History,
  Info,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { ExerciseMetricsService } from '@/application/ExerciseMetricsService';
import {
  ExerciseService,
  ExerciseValidationError,
  type DailyExerciseSummary,
} from '@/application/ExerciseService';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { InternalPageHeader } from '@/components/PageHeader/InternalPageHeader';
import {
  Badge,
  Button,
  Card,
  ConfirmInline,
  DateNavigator,
  Input,
  Modal,
  ProgressBar,
  Select,
  useToast,
} from '@/components/ui';
import {
  CUSTOM_INTENSITY_REFERENCE_MET,
  DEFAULT_EXERCISE_WEEKLY_DAYS_GOAL,
  EXERCISE_CATEGORIES,
  EXERCISE_ESTIMATE_DISCLAIMER,
  MUSCLE_GROUPS,
  calculateExerciseKcal,
  formatExercisePace,
  formatExerciseSpeedKmh,
  getExerciseCategoryLabel,
  getMuscleGroupLabel,
} from '@/domain/exercises/exerciseCalculator';
import { formatExerciseDuration } from '@/domain/exercises/exerciseMetricsCalculator';
import { resolveEntryMuscleGroups } from '@/domain/exercises/muscleRecovery';
import {
  formatPtBrDisplayDate,
  isValidISODate,
  shiftISODate,
  toLocalISODate,
} from '@/domain/tracker/dateUtils';
import type {
  CompendiumExerciseItem,
  CustomExercise,
  ExerciseCategory,
  ExerciseEntry,
  ExerciseIntensity,
  ExerciseMetricsPeriod,
  ExerciseMetricsSummary,
  ISODateString,
  MuscleGroup,
  ResolvedExerciseWeight,
} from '@/domain/types';
import { ExerciseMetricsCard } from '@/pages/EvolutionPage/ExerciseMetricsCard';
import { scrollToElement } from '@/utils/scrollToElement';
import { MuscleBalanceCard } from './MuscleBalanceCard';
import styles from './ExercisesPage.module.css';

type CatalogTab = 'compendium' | 'custom';
type CustomMetMode = 'intensity_reference' | 'manual_met' | 'none';

const QUICK_DURATIONS = [30, 45, 60, 75] as const;
const WEEKLY_GOAL_PRESETS = [2, 3, 4, 5, 6, 7] as const;

const QUICK_CATEGORY_CHIPS: Array<{ value: ExerciseCategory | 'all'; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: 'strength', label: 'Musculação' },
  { value: 'running', label: 'Corrida' },
  { value: 'walking', label: 'Caminhada' },
  { value: 'cycling', label: 'Ciclismo' },
  { value: 'martial_arts', label: 'Lutas' },
  { value: 'sports', label: 'Esportes' },
  { value: 'cardio_dance', label: 'Cardio/HIIT' },
];

const PERIOD_OPTIONS: Array<{ value: ExerciseMetricsPeriod; label: string }> = [
  { value: '7d', label: '7 dias' },
  { value: '30d', label: '30 dias' },
  { value: '90d', label: '90 dias' },
];

const INTENSITY_OPTIONS: Array<{ value: ExerciseIntensity; label: string }> = [
  { value: 'light', label: 'Leve' },
  { value: 'moderate', label: 'Moderada' },
  { value: 'vigorous', label: 'Vigorosa' },
];

const INTENSITY_LABELS: Record<ExerciseIntensity, string> = {
  light: 'Leve',
  moderate: 'Moderada',
  vigorous: 'Vigorosa',
};

const WEIGHT_SOURCE_LABELS: Record<ResolvedExerciseWeight['source'], string> = {
  weight_log: 'última pesagem',
  profile: 'perfil físico',
  manual: 'peso manual pontual',
  missing: 'sem peso cadastrado',
};

const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;

function getShortWeekday(isoDate: ISODateString): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  return WEEKDAY_SHORT[new Date(y, m - 1, d).getDay()] ?? '';
}

function formatShortBrDate(isoDate: ISODateString): string {
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

function formatDayMonth(isoDate: ISODateString): string {
  const [, m, d] = isoDate.split('-');
  return `${d}/${m}`;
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
      repositories.exerciseEntries,
      repositories.customExercises,
      repositories.weightEntries,
      repositories.profilePlans,
      repositories.preferences,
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
  const [catalogTab, setCatalogTab] = useState<CatalogTab>('compendium');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ExerciseCategory | 'all'>('all');
  const [metricsPeriod, setMetricsPeriod] = useState<ExerciseMetricsPeriod>('7d');

  const [daySummary, setDaySummary] = useState<DailyExerciseSummary | null>(null);
  const [allEntries, setAllEntries] = useState<ExerciseEntry[]>([]);
  const [recentWorkouts, setRecentWorkouts] = useState<ExerciseEntry[]>([]);
  const [customExercises, setCustomExercises] = useState<CustomExercise[]>([]);
  const [resolvedWeight, setResolvedWeight] = useState<ResolvedExerciseWeight>({
    weightKg: null,
    source: 'missing',
  });
  const [weeklyDaysGoal, setWeeklyDaysGoal] = useState<number>(DEFAULT_EXERCISE_WEEKLY_DAYS_GOAL);
  const [goalConfigOpen, setGoalConfigOpen] = useState(false);

  const [week7Metrics, setWeek7Metrics] = useState<ExerciseMetricsSummary | null>(null);
  const [periodMetrics, setPeriodMetrics] = useState<ExerciseMetricsSummary | null>(null);
  const [loadingMetrics, setLoadingMetrics] = useState(true);

  const [selectedCompendiumCode, setSelectedCompendiumCode] = useState<string>('02054');
  const [selectedCustomId, setSelectedCustomId] = useState<string>('');

  const [durationInput, setDurationInput] = useState('45');
  const [distanceInput, setDistanceInput] = useState('');
  const [manualWeightInput, setManualWeightInput] = useState('');
  const [selectedMuscleGroups, setSelectedMuscleGroups] = useState<MuscleGroup[]>([]);
  const [notesInput, setNotesInput] = useState('');

  // Formulário de atividade personalizada
  const [customFormOpen, setCustomFormOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] = useState<ExerciseCategory>('sports');
  const [customIntensity, setCustomIntensity] = useState<ExerciseIntensity>('moderate');
  const [customMetMode, setCustomMetMode] = useState<CustomMetMode>('intensity_reference');
  const [customMetInput, setCustomMetInput] = useState('');
  const [customSupportsDistance, setCustomSupportsDistance] = useState(false);
  const [savingCustom, setSavingCustom] = useState(false);

  // Edição de sessão
  const [editingEntry, setEditingEntry] = useState<ExerciseEntry | null>(null);
  const [editDurationInput, setEditDurationInput] = useState('');
  const [editDistanceInput, setEditDistanceInput] = useState('');
  const [editMuscleGroups, setEditMuscleGroups] = useState<MuscleGroup[]>([]);
  const [editNotesInput, setEditNotesInput] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const [savingLog, setSavingLog] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const logFormRef = useRef<HTMLDivElement | null>(null);
  const loadSeqRef = useRef(0);

  const loadData = useCallback(async () => {
    if (!user) return;
    const seq = ++loadSeqRef.current;
    setLoadingMetrics(true);
    try {
      const [
        summaryForDate,
        allUserEntries,
        recentList,
        customList,
        weightInfo,
        goalInfo,
        last7Summary,
        selectedPeriodSummary,
      ] = await Promise.all([
        exerciseService.listByDate(user.id, selectedDate),
        exerciseService.listAllByUser(user.id),
        exerciseService.listRecentDistinctWorkouts(user.id, 5),
        exerciseService.listCustomExercises(user.id),
        exerciseService.resolveWeightForDate(user.id, selectedDate),
        exerciseService.getWeeklyDaysGoal(user.id),
        exerciseMetricsService.getSummary(user.id, '7d', today),
        exerciseMetricsService.getSummary(user.id, metricsPeriod, today),
      ]);

      if (seq !== loadSeqRef.current) return;

      setDaySummary(summaryForDate);
      setAllEntries(allUserEntries);
      setRecentWorkouts(recentList);
      setCustomExercises(customList);
      setResolvedWeight(weightInfo);
      setWeeklyDaysGoal(goalInfo.days);
      setWeek7Metrics(last7Summary);
      setPeriodMetrics(selectedPeriodSummary);
      setSelectedCustomId((prev) => {
        if (prev && customList.some((c) => c.id === prev)) return prev;
        return customList[0]?.id ?? '';
      });
    } finally {
      if (seq === loadSeqRef.current) {
        setLoadingMetrics(false);
      }
    }
  }, [exerciseMetricsService, exerciseService, metricsPeriod, selectedDate, today, user]);

  useEffect(() => {
    setError(null);
    void loadData();
  }, [loadData]);

  // Mini-calendário dos últimos 7 dias (terminando hoje)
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
      const firstFocus = dayEntries.find((item) => item.notes.trim().length > 0)?.notes.trim();
      return {
        date,
        weekday: getShortWeekday(date),
        dayMonth: formatDayMonth(date),
        hasWorkout: dayEntries.length > 0,
        sessionsCount: dayEntries.length,
        totalMin,
        label: firstFocus ?? (dayEntries[0] ? getExerciseCategoryLabel(dayEntries[0].category) : null),
      };
    });
  }, [allEntries, today]);

  // Histórico recente agrupado por data (até 14 datas com registros)
  const recentDatesHistory = useMemo(() => {
    const grouped = new Map<
      ISODateString,
      { date: ISODateString; sessions: number; minutes: number; kcal: number; names: string[] }
    >();

    for (const entry of allEntries) {
      const cur = grouped.get(entry.date) ?? {
        date: entry.date,
        sessions: 0,
        minutes: 0,
        kcal: 0,
        names: [],
      };
      cur.sessions += 1;
      cur.minutes += entry.durationMinutes;
      if (entry.estimatedKcal !== null) cur.kcal += entry.estimatedKcal;
      if (cur.names.length < 2) {
        cur.names.push(entry.notes ? `${entry.name} (${entry.notes})` : entry.name);
      }
      grouped.set(entry.date, cur);
    }

    return Array.from(grouped.values())
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 12);
  }, [allEntries]);

  const filteredCompendium = useMemo(
    () =>
      exerciseService.searchCompendium({
        query: searchQuery,
        category: categoryFilter,
      }),
    [categoryFilter, exerciseService, searchQuery],
  );

  const selectedCompendium: CompendiumExerciseItem | null = useMemo(() => {
    const inFiltered = filteredCompendium.find(
      (item) => item.compendiumCode === selectedCompendiumCode,
    );
    if (inFiltered) return inFiltered;
    return filteredCompendium[0] ?? null;
  }, [filteredCompendium, selectedCompendiumCode]);

  const selectedCustom: CustomExercise | null = useMemo(
    () => customExercises.find((item) => item.id === selectedCustomId) ?? null,
    [customExercises, selectedCustomId],
  );

  const activeSelection = useMemo(() => {
    if (catalogTab === 'compendium') {
      return selectedCompendium
        ? {
            source: 'compendium_2024' as const,
            name: selectedCompendium.namePtBr,
            category: selectedCompendium.category,
            intensity: selectedCompendium.intensity,
            met: selectedCompendium.met,
            supportsDistance: selectedCompendium.supportsDistance,
            code: selectedCompendium.compendiumCode,
          }
        : null;
    }
    return selectedCustom
      ? {
          source: 'custom' as const,
          name: selectedCustom.name,
          category: selectedCustom.category,
          intensity: selectedCustom.intensity,
          met: selectedCustom.defaultMet,
          supportsDistance: selectedCustom.supportsDistance,
          code: null,
        }
      : null;
  }, [catalogTab, selectedCompendium, selectedCustom]);

  const parsedDuration = Number(durationInput.replace(',', '.'));
  const parsedDistance =
    distanceInput.trim() === '' ? null : Number(distanceInput.replace(',', '.'));
  const parsedManualWeight =
    manualWeightInput.trim() === '' ? null : Number(manualWeightInput.replace(',', '.'));
  const previewWeightKg =
    parsedManualWeight !== null && Number.isFinite(parsedManualWeight) && parsedManualWeight >= 30
      ? parsedManualWeight
      : resolvedWeight.weightKg;
  const previewWeightSource: ResolvedExerciseWeight['source'] =
    parsedManualWeight !== null && Number.isFinite(parsedManualWeight) && parsedManualWeight >= 30
      ? 'manual'
      : resolvedWeight.source;

  const previewKcal = useMemo(() => {
    if (!activeSelection) return null;
    return calculateExerciseKcal(activeSelection.met, previewWeightKg, parsedDuration);
  }, [activeSelection, parsedDuration, previewWeightKg]);

  const previewPerformance = useMemo(() => {
    if (!activeSelection || !activeSelection.supportsDistance) return null;
    return getCardioPerformanceBadge(activeSelection.category, parsedDuration, parsedDistance);
  }, [activeSelection, parsedDistance, parsedDuration]);

  function toggleMuscleGroup(group: MuscleGroup) {
    setSelectedMuscleGroups((prev) =>
      prev.includes(group) ? prev.filter((item) => item !== group) : [...prev, group],
    );
  }

  function toggleEditMuscleGroup(group: MuscleGroup) {
    setEditMuscleGroups((prev) =>
      prev.includes(group) ? prev.filter((item) => item !== group) : [...prev, group],
    );
  }

  function handlePrefillRecent(entry: ExerciseEntry) {
    if (entry.source === 'compendium_2024' && entry.compendiumCode) {
      setCatalogTab('compendium');
      setCategoryFilter('all');
      setSearchQuery('');
      setSelectedCompendiumCode(entry.compendiumCode);
    } else if (
      entry.source === 'custom' &&
      entry.customExerciseId &&
      customExercises.some((c) => c.id === entry.customExerciseId)
    ) {
      setCatalogTab('custom');
      setSelectedCustomId(entry.customExerciseId);
    }

    setDurationInput(String(entry.durationMinutes));
    setDistanceInput(entry.distanceKm !== null ? String(entry.distanceKm) : '');
    setSelectedMuscleGroups(resolveEntryMuscleGroups(entry));
    setNotesInput(entry.notes);
    scrollToElement(logFormRef.current, 'center');
    showToast({
      message: `Treino "${entry.name}" pré-preenchido para registro rápido.`,
      tone: 'info',
    });
  }

  async function handleUpdateWeeklyGoal(days: number) {
    if (!user) return;
    try {
      const saved = await exerciseService.setWeeklyDaysGoal(user.id, days);
      setWeeklyDaysGoal(saved);
      setGoalConfigOpen(false);
      showToast({
        message: `Meta semanal ajustada para ${saved} ${saved === 1 ? 'dia' : 'dias'} por semana.`,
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

  async function handleLogExercise(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setError(null);

    if (!activeSelection) {
      setError('Selecione uma atividade antes de registrar.');
      return;
    }

    const duration = Number(durationInput.replace(',', '.'));
    const distance =
      activeSelection.supportsDistance && distanceInput.trim() !== ''
        ? Number(distanceInput.replace(',', '.'))
        : null;
    const manualWeight =
      manualWeightInput.trim() !== '' ? Number(manualWeightInput.replace(',', '.')) : null;

    const muscleGroupsPayload =
      activeSelection.category === 'strength' && selectedMuscleGroups.length > 0
        ? selectedMuscleGroups
        : undefined;

    setSavingLog(true);
    try {
      if (catalogTab === 'compendium' && selectedCompendium) {
        const entry = await exerciseService.logCompendiumExercise({
          userId: user.id,
          date: selectedDate,
          compendiumCode: selectedCompendium.compendiumCode,
          durationMinutes: duration,
          distanceKm: distance,
          manualWeightKg: manualWeight,
          muscleGroups: muscleGroupsPayload,
          notes: notesInput,
        });
        await loadData();
        setDistanceInput('');
        setSelectedMuscleGroups([]);
        setNotesInput('');
        showToast({
          message:
            entry.estimatedKcal !== null
              ? `${entry.name} registrado (~${entry.estimatedKcal} kcal estimadas).`
              : `${entry.name} registrado (${entry.durationMinutes} min).`,
          tone: 'success',
        });
      } else if (catalogTab === 'custom' && selectedCustom) {
        const entry = await exerciseService.logCustomExercise({
          userId: user.id,
          date: selectedDate,
          customExerciseId: selectedCustom.id,
          durationMinutes: duration,
          distanceKm: distance,
          manualWeightKg: manualWeight,
          muscleGroups: muscleGroupsPayload,
          notes: notesInput,
        });
        await loadData();
        setDistanceInput('');
        setSelectedMuscleGroups([]);
        setNotesInput('');
        showToast({
          message:
            entry.estimatedKcal !== null
              ? `${entry.name} registrado (~${entry.estimatedKcal} kcal estimadas).`
              : `${entry.name} registrado (${entry.durationMinutes} min).`,
          tone: 'success',
        });
      }
    } catch (err) {
      setError(
        err instanceof ExerciseValidationError
          ? err.message
          : 'Não foi possível registrar o exercício.',
      );
    } finally {
      setSavingLog(false);
    }
  }

  async function handleCreateCustomExercise(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setError(null);
    setSavingCustom(true);

    try {
      const manualMet =
        customMetMode === 'manual_met' && customMetInput.trim() !== ''
          ? Number(customMetInput.replace(',', '.'))
          : null;

      const created = await exerciseService.createCustomExercise({
        userId: user.id,
        name: customName,
        category: customCategory,
        intensity: customIntensity,
        defaultMet: customMetMode === 'manual_met' ? manualMet : null,
        useIntensityReferenceMet: customMetMode === 'intensity_reference',
        supportsDistance: customSupportsDistance,
      });

      await loadData();
      setSelectedCustomId(created.id);
      setCatalogTab('custom');
      setCustomFormOpen(false);
      setCustomName('');
      setCustomMetInput('');
      setCustomSupportsDistance(false);
      showToast({
        message: `Atividade personalizada "${created.name}" criada.`,
        tone: 'success',
      });
    } catch (err) {
      setError(
        err instanceof ExerciseValidationError
          ? err.message
          : 'Não foi possível criar a atividade personalizada.',
      );
    } finally {
      setSavingCustom(false);
    }
  }

  async function handleDeleteCustomExercise(customId: string, name: string) {
    if (!user) return;
    setError(null);
    try {
      await exerciseService.deleteCustomExercise(user.id, customId);
      await loadData();
      showToast({ message: `Atividade "${name}" removida.`, tone: 'info' });
    } catch (err) {
      setError(
        err instanceof ExerciseValidationError
          ? err.message
          : 'Não foi possível remover a atividade personalizada.',
      );
    }
  }

  function openEditModal(entry: ExerciseEntry) {
    setEditingEntry(entry);
    setEditDurationInput(String(entry.durationMinutes));
    setEditDistanceInput(entry.distanceKm !== null ? String(entry.distanceKm) : '');
    setEditMuscleGroups(resolveEntryMuscleGroups(entry));
    setEditNotesInput(entry.notes);
    setError(null);
  }

  async function handleSaveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !editingEntry) return;
    setSavingEdit(true);
    setError(null);

    try {
      const duration = Number(editDurationInput.replace(',', '.'));
      const distance =
        editDistanceInput.trim() === '' ? null : Number(editDistanceInput.replace(',', '.'));

      await exerciseService.updateExerciseEntry({
        userId: user.id,
        id: editingEntry.id,
        durationMinutes: duration,
        distanceKm: distance,
        muscleGroups: editingEntry.category === 'strength' ? editMuscleGroups : undefined,
        notes: editNotesInput,
      });

      setEditingEntry(null);
      await loadData();
      showToast({ message: 'Registro de exercício atualizado.', tone: 'success' });
    } catch (err) {
      setError(
        err instanceof ExerciseValidationError
          ? err.message
          : 'Não foi possível atualizar o registro.',
      );
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeleteEntry(entry: ExerciseEntry) {
    if (!user) return;
    setError(null);
    try {
      await exerciseService.deleteExerciseEntry(user.id, entry.id);
      await loadData();
      showToast({ message: `Exercício "${entry.name}" removido do dia.`, tone: 'info' });
    } catch (err) {
      setError(
        err instanceof ExerciseValidationError
          ? err.message
          : 'Não foi possível remover o registro.',
      );
    }
  }

  const categoryFilterOptions = useMemo(
    () => [
      { value: 'all', label: 'Todas as categorias (9)' },
      ...EXERCISE_CATEGORIES.map((cat) => ({ value: cat.key, label: cat.label })),
    ],
    [],
  );

  const categorySelectOptions = useMemo(
    () => EXERCISE_CATEGORIES.map((cat) => ({ value: cat.key, label: cat.label })),
    [],
  );

  const weekActiveDays = week7Metrics?.activeDays ?? 0;
  const weekMinutes = week7Metrics?.totalDurationMinutes ?? 0;

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <InternalPageHeader
          title="Exercícios"
          subtitle={formatPtBrDisplayDate(selectedDate)}
          capitalizeSubtitle
          rightSlot={
            <DateNavigator
              value={selectedDate}
              today={today}
              onChange={setSelectedDate}
              navAriaLabel="Selecionar data dos exercícios"
              inputAriaLabel="Data dos exercícios"
            />
          }
        />

        {error && (
          <div className={styles.alertError} role="alert">
            {error}
          </div>
        )}

        {/* Faixa superior: Ritmo Semanal (meta configurável) + Resumo do Dia */}
        <section className={styles.topGrid} aria-label="Ritmo semanal e resumo diário de exercícios">
          <Card className={styles.weeklyCard}>
            <div className={styles.cardHeader}>
              <div className={styles.titleGroup}>
                <span className={styles.iconBox} aria-hidden="true">
                  <CalendarDays size={18} />
                </span>
                <div>
                  <h2 className={styles.sectionTitle}>Ritmo dos últimos 7 dias</h2>
                  <p className={styles.mutedText}>
                    {formatExerciseDuration(weekMinutes)} acumulados ·{' '}
                    {week7Metrics?.sessionsCount ?? 0}{' '}
                    {(week7Metrics?.sessionsCount ?? 0) === 1 ? 'sessão' : 'sessões'}
                  </p>
                </div>
              </div>

              <div className={styles.weeklyBadges}>
                <Badge variant={weekMinutes >= 150 ? 'brand' : 'neutral'}>
                  Ref. OMS: ≥ 150 min/sem
                </Badge>
                <button
                  type="button"
                  className={styles.goalToggleBtn}
                  aria-expanded={goalConfigOpen}
                  onClick={() => setGoalConfigOpen((prev) => !prev)}
                >
                  <SlidersHorizontal size={13} aria-hidden="true" />
                  Meta: {weeklyDaysGoal}x/sem
                </button>
              </div>
            </div>

            {goalConfigOpen && (
              <div className={styles.goalConfigBar} role="group" aria-label="Escolher meta semanal de dias de treino">
                <span className={styles.goalConfigLabel}>Sua meta de dias ativos/semana:</span>
                <div className={styles.goalPills}>
                  {WEEKLY_GOAL_PRESETS.map((days) => (
                    <button
                      key={days}
                      type="button"
                      className={`${styles.presetPill} ${
                        weeklyDaysGoal === days ? styles.presetPillActive : ''
                      }`}
                      onClick={() => void handleUpdateWeeklyGoal(days)}
                    >
                      {days}x
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className={styles.weeklyProgressRow}>
              <div className={styles.weeklyHeadline}>
                <strong className={styles.weeklyBigValue}>
                  {weekActiveDays} / {weeklyDaysGoal} dias
                </strong>
                <span className={styles.mutedText}>
                  {weekActiveDays >= weeklyDaysGoal
                    ? 'Meta semanal de frequência atingida!'
                    : `Faltam ${weeklyDaysGoal - weekActiveDays} ${
                        weeklyDaysGoal - weekActiveDays === 1 ? 'dia' : 'dias'
                      } para sua meta semanal`}
                </span>
              </div>
              <ProgressBar
                value={weekActiveDays}
                max={weeklyDaysGoal}
                tone="brand"
                label="Progresso semanal de dias de treino"
              />
            </div>

            <div className={styles.weekDaysStrip} role="group" aria-label="Últimos 7 dias">
              {last7DaysStrip.map((day) => {
                const isCurrent = day.date === selectedDate;
                return (
                  <button
                    key={day.date}
                    type="button"
                    className={`${styles.dayTile} ${day.hasWorkout ? styles.dayTileActive : ''} ${
                      isCurrent ? styles.dayTileSelected : ''
                    }`}
                    title={
                      day.hasWorkout
                        ? `${day.dayMonth}: ${formatExerciseDuration(day.totalMin)}${
                            day.label ? ` · ${day.label}` : ''
                          }`
                        : `${day.dayMonth}: sem treino registrado`
                    }
                    onClick={() => setSelectedDate(day.date)}
                  >
                    <span className={styles.dayWeekday}>{day.weekday}</span>
                    <span className={styles.dayNum}>{day.dayMonth}</span>
                    <span className={styles.dayStatus}>
                      {day.hasWorkout ? `${day.totalMin}m` : '—'}
                    </span>
                  </button>
                );
              })}
            </div>
          </Card>

          <Card className={styles.dayCard}>
            <div className={styles.cardHeader}>
              <div className={styles.titleGroup}>
                <span className={styles.iconBox} aria-hidden="true">
                  <Dumbbell size={18} />
                </span>
                <div>
                  <h2 className={styles.sectionTitle}>Resumo do dia</h2>
                  <p className={styles.mutedText}>
                    Estimativa informativa — não altera sua meta alimentar.
                  </p>
                </div>
              </div>
            </div>

            <div className={styles.dayStatsGrid}>
              <div className={styles.statBox}>
                <span className={styles.statLabel}>Sessões</span>
                <strong className={styles.statValue}>{daySummary?.sessionsCount ?? 0}</strong>
              </div>
              <div className={styles.statBox}>
                <span className={styles.statLabel}>Tempo total</span>
                <strong className={styles.statValue}>
                  {formatExerciseDuration(daySummary?.totalDurationMinutes ?? 0)}
                </strong>
              </div>
              <div className={styles.statBox}>
                <span className={styles.statLabel}>Gasto estimado (info)</span>
                <strong className={styles.statValue}>
                  {daySummary && daySummary.sessionsWithEstimate > 0
                    ? `~${daySummary.totalEstimatedKcal.toLocaleString('pt-BR')} kcal`
                    : '—'}
                </strong>
              </div>
              <div className={styles.statBox}>
                <span className={styles.statLabel}>Distância</span>
                <strong className={styles.statValue}>
                  {daySummary && daySummary.totalDistanceKm > 0
                    ? `${daySummary.totalDistanceKm.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} km`
                    : '—'}
                </strong>
              </div>
            </div>
          </Card>
        </section>

        {/* Faixa de atalho 1-clique: Repetir treino recente */}
        {recentWorkouts.length > 0 && (
          <Card compact className={styles.recentStripCard}>
            <div className={styles.recentStripHeader}>
              <span className={styles.recentStripTitle}>
                <RotateCcw size={14} aria-hidden="true" />
                Repetir treino recente (1 clique)
              </span>
              <span className={styles.recentStripHint}>
                Pré-preenche atividade, duração, distância e foco no formulário
              </span>
            </div>
            <div className={styles.recentChipsRow}>
              {recentWorkouts.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={styles.recentChip}
                  onClick={() => handlePrefillRecent(item)}
                >
                  <strong>{item.name}</strong>
                  <span>
                    {item.durationMinutes} min
                    {item.notes ? ` · ${item.notes}` : ''}
                  </span>
                </button>
              ))}
            </div>
          </Card>
        )}

        {/* Workspace principal: Catálogo (esquerda) + Formulário adaptativo (direita) */}
        <div className={styles.workspaceGrid}>
          <Card className={styles.catalogCard}>
            <div className={styles.catalogTop}>
              <div className={styles.subTabs} role="tablist" aria-label="Origem da atividade">
                <button
                  type="button"
                  role="tab"
                  aria-selected={catalogTab === 'compendium'}
                  className={`${styles.subTabBtn} ${
                    catalogTab === 'compendium' ? styles.subTabBtnActive : ''
                  }`}
                  onClick={() => setCatalogTab('compendium')}
                >
                  Catálogo base (75)
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={catalogTab === 'custom'}
                  className={`${styles.subTabBtn} ${
                    catalogTab === 'custom' ? styles.subTabBtnActive : ''
                  }`}
                  onClick={() => setCatalogTab('custom')}
                >
                  Meus exercícios ({customExercises.length})
                </button>
              </div>
            </div>

            {catalogTab === 'compendium' ? (
              <>
                <div className={styles.quickCategoryRow} role="group" aria-label="Atalhos de modalidade">
                  {QUICK_CATEGORY_CHIPS.map((chip) => (
                    <button
                      key={chip.value}
                      type="button"
                      className={`${styles.presetPill} ${
                        categoryFilter === chip.value ? styles.presetPillActive : ''
                      }`}
                      onClick={() => setCategoryFilter(chip.value)}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>

                <div className={styles.filtersRow}>
                  <div className={styles.searchWrap}>
                    <Input
                      label="Pesquisar atividade"
                      placeholder="Ex.: musculação, corrida, natação, 02054..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                  <div className={styles.categoryWrap}>
                    <Select
                      label="Categoria"
                      options={categoryFilterOptions}
                      value={categoryFilter}
                      onChange={(e) =>
                        setCategoryFilter(e.target.value as ExerciseCategory | 'all')
                      }
                    />
                  </div>
                </div>

                <div
                  className={styles.activityList}
                  role="listbox"
                  aria-label="Atividades do catálogo"
                >
                  {filteredCompendium.length === 0 ? (
                    <p className={styles.emptyListText}>
                      <Search size={15} aria-hidden="true" /> Nenhuma atividade encontrada para o
                      filtro atual.
                    </p>
                  ) : (
                    filteredCompendium.map((item) => {
                      const isSelected =
                        selectedCompendium?.compendiumCode === item.compendiumCode;
                      const kcal30 = calculateExerciseKcal(item.met, previewWeightKg, 30);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          className={`${styles.activityRow} ${
                            isSelected ? styles.activityRowSelected : ''
                          }`}
                          onClick={() => setSelectedCompendiumCode(item.compendiumCode)}
                        >
                          <div className={styles.activityRowMain}>
                            <strong className={styles.activityName}>{item.namePtBr}</strong>
                            <span className={styles.activityMeta}>
                              {getExerciseCategoryLabel(item.category)} · Código{' '}
                              {item.compendiumCode}
                              {kcal30 !== null ? ` · ~${kcal30} kcal / 30 min` : ''}
                            </span>
                          </div>
                          <Badge variant={isSelected ? 'brand' : 'neutral'}>
                            {item.met.toLocaleString('pt-BR', { minimumFractionDigits: 1 })} MET
                          </Badge>
                        </button>
                      );
                    })
                  )}
                </div>
              </>
            ) : (
              <div className={styles.customPane}>
                <div className={styles.customHeaderRow}>
                  <span className={styles.mutedText}>
                    Atividades próprias ficam isoladas na sua conta sem alterar o catálogo base.
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => setCustomFormOpen((open) => !open)}
                  >
                    <Plus size={14} aria-hidden="true" />
                    {customFormOpen ? 'Fechar formulário' : 'Nova atividade'}
                  </Button>
                </div>

                {customFormOpen && (
                  <form
                    className={styles.customForm}
                    onSubmit={handleCreateCustomExercise}
                    noValidate
                  >
                    <Input
                      label="Nome da atividade"
                      placeholder="Ex.: Beach Tennis, Crossfit, Futevôlei"
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      required
                    />

                    <div className={styles.twoCol}>
                      <Select
                        label="Categoria"
                        options={categorySelectOptions}
                        value={customCategory}
                        onChange={(e) => setCustomCategory(e.target.value as ExerciseCategory)}
                      />
                      <Select
                        label="Intensidade referencial"
                        options={INTENSITY_OPTIONS}
                        value={customIntensity}
                        onChange={(e) => setCustomIntensity(e.target.value as ExerciseIntensity)}
                      />
                    </div>

                    <Select
                      label="Estimativa de MET"
                      options={[
                        {
                          value: 'intensity_reference',
                          label: `Usar referência da intensidade (${CUSTOM_INTENSITY_REFERENCE_MET[customIntensity].toLocaleString('pt-BR', { minimumFractionDigits: 1 })} MET)`,
                        },
                        { value: 'manual_met', label: 'Informar MET manualmente' },
                        { value: 'none', label: 'Sem estimativa calórica (apenas tempo)' },
                      ]}
                      value={customMetMode}
                      onChange={(e) => setCustomMetMode(e.target.value as CustomMetMode)}
                    />

                    {customMetMode === 'manual_met' && (
                      <Input
                        label="Valor MET (0,9 a 25)"
                        type="number"
                        min={0.9}
                        max={25}
                        step="0.1"
                        placeholder="Ex.: 6.5"
                        value={customMetInput}
                        onChange={(e) => setCustomMetInput(e.target.value)}
                      />
                    )}

                    <label className={styles.checkboxRow}>
                      <input
                        type="checkbox"
                        checked={customSupportsDistance}
                        onChange={(e) => setCustomSupportsDistance(e.target.checked)}
                      />
                      <span>Habilitar campo opcional de distância (km)</span>
                    </label>

                    <div className={styles.formActions}>
                      <Button type="submit" size="sm" disabled={savingCustom}>
                        {savingCustom ? 'Salvando...' : 'Salvar atividade personalizada'}
                      </Button>
                    </div>
                  </form>
                )}

                {customExercises.length === 0 ? (
                  <p className={styles.emptyListText}>
                    Você ainda não cadastrou atividades personalizadas. Clique em &ldquo;Nova
                    atividade&rdquo; acima para criar uma.
                  </p>
                ) : (
                  <div
                    className={styles.activityList}
                    role="listbox"
                    aria-label="Atividades personalizadas"
                  >
                    {customExercises.map((item) => {
                      const isSelected = selectedCustom?.id === item.id;
                      return (
                        <div
                          key={item.id}
                          className={`${styles.customItemRow} ${
                            isSelected ? styles.activityRowSelected : ''
                          }`}
                        >
                          <button
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            className={styles.customSelectBtn}
                            onClick={() => setSelectedCustomId(item.id)}
                          >
                            <strong className={styles.activityName}>{item.name}</strong>
                            <span className={styles.activityMeta}>
                              {getExerciseCategoryLabel(item.category)} ·{' '}
                              {INTENSITY_LABELS[item.intensity]} ·{' '}
                              {item.defaultMet !== null
                                ? `${item.defaultMet.toLocaleString('pt-BR', { minimumFractionDigits: 1 })} MET`
                                : 'Sem MET'}
                            </span>
                          </button>
                          <ConfirmInline
                            triggerLabel={`Excluir atividade personalizada ${item.name}`}
                            triggerContent={<Trash2 size={14} aria-hidden="true" />}
                            onConfirm={() => void handleDeleteCustomExercise(item.id, item.name)}
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </Card>

          <div ref={logFormRef}>
            <Card className={styles.logCard}>
              <h2 className={styles.sectionTitle}>Registrar sessão</h2>

              {!activeSelection ? (
                <p className={styles.mutedText}>
                  Escolha uma atividade no catálogo ao lado ou crie uma atividade personalizada.
                </p>
              ) : (
                <form className={styles.logForm} onSubmit={handleLogExercise} noValidate>
                  <div className={styles.selectedHeader}>
                    <strong className={styles.selectedName}>{activeSelection.name}</strong>
                    <p className={styles.activityMeta}>
                      {getExerciseCategoryLabel(activeSelection.category)}
                      {activeSelection.code
                        ? ` · Código #${activeSelection.code}`
                        : ' · Personalizado'}
                      {activeSelection.met !== null
                        ? ` · ${activeSelection.met.toLocaleString('pt-BR', { minimumFractionDigits: 1 })} MET`
                        : ' · Sem MET'}
                    </p>
                  </div>

                  <div className={styles.quickDurationRow}>
                    {QUICK_DURATIONS.map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        className={`${styles.presetPill} ${
                          Number(durationInput) === mins ? styles.presetPillActive : ''
                        }`}
                        onClick={() => setDurationInput(String(mins))}
                      >
                        {mins} min
                      </button>
                    ))}
                  </div>

                  <div className={styles.twoCol}>
                    <Input
                      label="Duração (obrigatória)"
                      type="number"
                      min={1}
                      max={720}
                      step={1}
                      unit="min"
                      value={durationInput}
                      onChange={(e) => setDurationInput(e.target.value)}
                      required
                    />
                    {activeSelection.supportsDistance && (
                      <Input
                        label="Distância (opcional)"
                        type="number"
                        min={0.05}
                        max={300}
                        step="0.1"
                        unit="km"
                        placeholder="Ex.: 5.0"
                        value={distanceInput}
                        onChange={(e) => setDistanceInput(e.target.value)}
                      />
                    )}
                  </div>

                  {previewPerformance && (
                    <div className={styles.performanceChip}>
                      <span>
                        {activeSelection.category === 'cycling'
                          ? 'Velocidade média calculada:'
                          : 'Pace médio calculado:'}
                      </span>
                      <strong>{previewPerformance}</strong>
                    </div>
                  )}

                  {activeSelection.category === 'strength' && (
                    <div className={styles.focusTagsBlock}>
                      <span className={styles.focusTagsLabel}>
                        Grupos musculares trabalhados (opcional — selecione um ou mais):
                      </span>
                      <div
                        className={styles.focusTagsRow}
                        role="group"
                        aria-label="Selecionar grupos musculares"
                      >
                        {MUSCLE_GROUPS.map((item) => {
                          const isActive = selectedMuscleGroups.includes(item.key);
                          return (
                            <button
                              key={item.key}
                              type="button"
                              aria-pressed={isActive}
                              className={`${styles.presetPill} ${
                                isActive ? styles.presetPillActive : ''
                              }`}
                              onClick={() => toggleMuscleGroup(item.key)}
                            >
                              {item.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {resolvedWeight.source === 'missing' && (
                    <div className={styles.missingWeightBox} role="note">
                      <div className={styles.missingWeightText}>
                        <Info size={15} aria-hidden="true" />
                        <span>
                          Sem peso corporal cadastrado. Você pode registrar o tempo normalmente sem
                          estimativa calórica, informar um peso pontual abaixo ou{' '}
                          <Link to="/evolucao" className={styles.inlineLink}>
                            cadastrar seu peso em Evolução
                          </Link>
                          .
                        </span>
                      </div>
                      <Input
                        label="Peso pontual para esta estimativa (opcional)"
                        type="number"
                        min={30}
                        max={300}
                        step="0.1"
                        unit="kg"
                        placeholder="Ex.: 74.5"
                        value={manualWeightInput}
                        onChange={(e) => setManualWeightInput(e.target.value)}
                      />
                    </div>
                  )}

                  <Input
                    label="Observações / foco (opcional)"
                    placeholder={
                      activeSelection.category === 'strength'
                        ? 'Ex.: Peito / Tríceps, treino A, carga progressiva...'
                        : 'Ex.: ritmo confortável, parque, esteira...'
                    }
                    maxLength={300}
                    value={notesInput}
                    onChange={(e) => setNotesInput(e.target.value)}
                  />

                  <div className={styles.previewBox}>
                    <div className={styles.previewMain}>
                      <span className={styles.statLabel}>Gasto estimado (informativo)</span>
                      <strong className={styles.previewKcal}>
                        {previewKcal !== null
                          ? `~${previewKcal.toLocaleString('pt-BR')} kcal`
                          : 'Sem estimativa calórica'}
                      </strong>
                    </div>
                    <span className={styles.previewMeta}>
                      {previewWeightKg !== null
                        ? `Peso usado: ${previewWeightKg.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} kg (${WEIGHT_SOURCE_LABELS[previewWeightSource]})`
                        : 'Sem peso cadastrado — o treino será salvo normalmente sem kcal estimada.'}
                    </span>
                  </div>

                  <Button type="submit" disabled={savingLog}>
                    {savingLog ? 'Registrando...' : 'Registrar exercício'}
                  </Button>

                  <p className={styles.disclaimerText}>{EXERCISE_ESTIMATE_DISCLAIMER}</p>
                </form>
              )}
            </Card>
          </div>
        </div>

        {/* Atividades registradas na data selecionada */}
        <Card>
          <div className={styles.listHeader}>
            <div>
              <h2 className={styles.sectionTitle}>
                Atividades registradas em {formatShortBrDate(selectedDate)}
              </h2>
              <p className={styles.mutedText}>
                Você pode registrar múltiplas sessões no mesmo dia.
              </p>
            </div>
          </div>

          {!daySummary || daySummary.entries.length === 0 ? (
            <p className={styles.emptyEntries}>
              Nenhum exercício registrado para esta data. Escolha uma atividade acima para começar.
            </p>
          ) : (
            <div className={styles.entriesList}>
              {daySummary.entries.map((entry) => {
                const perf = getCardioPerformanceBadge(
                  entry.category,
                  entry.durationMinutes,
                  entry.distanceKm,
                );
                return (
                  <div key={entry.id} className={styles.entryRow}>
                    <div className={styles.entryInfo}>
                      <div className={styles.entryTitleRow}>
                        <strong className={styles.entryName}>{entry.name}</strong>
                        <Badge variant="neutral">{getExerciseCategoryLabel(entry.category)}</Badge>
                        {entry.source === 'custom' ? (
                          <Badge variant="neutral">Personalizado</Badge>
                        ) : entry.compendiumCode ? (
                          <Badge variant="neutral">#{entry.compendiumCode}</Badge>
                        ) : null}
                      </div>
                      <div className={styles.entryMetrics}>
                        <span>{formatExerciseDuration(entry.durationMinutes)}</span>
                        {entry.distanceKm !== null && (
                          <span>
                            {entry.distanceKm.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}{' '}
                            km
                          </span>
                        )}
                        {perf && <span>{perf}</span>}
                        <span>
                          {entry.estimatedKcal !== null
                            ? `~${entry.estimatedKcal.toLocaleString('pt-BR')} kcal (informativo)`
                            : 'Sem estimativa calórica'}
                        </span>
                        {entry.met !== null && (
                          <span>
                            {entry.met.toLocaleString('pt-BR', { minimumFractionDigits: 1 })} MET
                          </span>
                        )}
                      </div>
                      {(() => {
                        const resolvedGroups = resolveEntryMuscleGroups(entry);
                        if (resolvedGroups.length === 0) return null;
                        return (
                          <div className={styles.entryMuscleChips} aria-label="Grupos musculares">
                            {resolvedGroups.map((group) => (
                              <Badge key={group} variant="brand">
                                {getMuscleGroupLabel(group)}
                              </Badge>
                            ))}
                          </div>
                        );
                      })()}
                      {entry.notes && <p className={styles.entryNotes}>{entry.notes}</p>}
                    </div>

                    <div className={styles.entryActions}>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        aria-label={`Editar exercício ${entry.name}`}
                        onClick={() => openEditModal(entry)}
                      >
                        <Pencil size={14} aria-hidden="true" />
                        Editar
                      </Button>
                      <ConfirmInline
                        triggerLabel={`Excluir exercício ${entry.name}`}
                        triggerContent={<Trash2 size={14} aria-hidden="true" />}
                        onConfirm={() => void handleDeleteEntry(entry)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Equilíbrio Muscular e Recuperação (Últimos 7 dias) */}
        <MuscleBalanceCard entries={allEntries} today={today} />

        {/* Consistência e Modalidades (7 / 30 / 90 dias) na própria tela */}
        <section className={styles.metricsSection} aria-label="Métricas históricas de exercícios">
          <div className={styles.metricsControlsBar}>
            <h2 className={styles.sectionTitle}>Visão consolidada e modalidades</h2>
            <div
              className={styles.periodGroup}
              role="group"
              aria-label="Período das métricas de exercícios"
            >
              {PERIOD_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`${styles.presetPill} ${
                    metricsPeriod === opt.value ? styles.presetPillActive : ''
                  }`}
                  aria-pressed={metricsPeriod === opt.value}
                  onClick={() => setMetricsPeriod(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <ExerciseMetricsCard summary={periodMetrics} loading={loadingMetrics} />
        </section>

        {/* Histórico recente por data */}
        {recentDatesHistory.length > 0 && (
          <Card>
            <div className={styles.listHeader}>
              <div className={styles.titleGroup}>
                <span className={styles.iconBox} aria-hidden="true">
                  <History size={17} />
                </span>
                <div>
                  <h2 className={styles.sectionTitle}>Histórico recente por data</h2>
                  <p className={styles.mutedText}>
                    Clique em uma data para consultar ou editar os treinos daquele dia.
                  </p>
                </div>
              </div>
            </div>

            <div className={styles.historyList}>
              {recentDatesHistory.map((day) => (
                <button
                  key={day.date}
                  type="button"
                  className={`${styles.historyRow} ${
                    day.date === selectedDate ? styles.historyRowActive : ''
                  }`}
                  onClick={() => setSelectedDate(day.date)}
                >
                  <div className={styles.historyRowLeft}>
                    <strong className={styles.historyDate}>{formatShortBrDate(day.date)}</strong>
                    <span className={styles.historyActivities}>{day.names.join(' · ')}</span>
                  </div>
                  <div className={styles.historyMetrics}>
                    <span>
                      {day.sessions} {day.sessions === 1 ? 'sessão' : 'sessões'}
                    </span>
                    <span>{formatExerciseDuration(day.minutes)}</span>
                    {day.kcal > 0 && <span>~{day.kcal.toLocaleString('pt-BR')} kcal</span>}
                  </div>
                </button>
              ))}
            </div>
          </Card>
        )}

        {editingEntry && (
          <Modal
            title="Editar registro de exercício"
            subtitle={editingEntry.name}
            titleId="edit-exercise-entry-title"
            closeLabel="Fechar edição de exercício"
            size="sm"
            mobileMode="sheet"
            onClose={() => {
              if (!savingEdit) setEditingEntry(null);
            }}
          >
            <form className={styles.editModalForm} onSubmit={handleSaveEdit} noValidate>
              <Input
                label="Duração"
                type="number"
                min={1}
                max={720}
                step={1}
                unit="min"
                value={editDurationInput}
                onChange={(e) => setEditDurationInput(e.target.value)}
                required
              />
              <Input
                label="Distância (opcional)"
                type="number"
                min={0.05}
                max={300}
                step="0.1"
                unit="km"
                value={editDistanceInput}
                onChange={(e) => setEditDistanceInput(e.target.value)}
              />
              {editingEntry.category === 'strength' && (
                <div className={styles.focusTagsBlock}>
                  <span className={styles.focusTagsLabel}>Grupos musculares trabalhados:</span>
                  <div
                    className={styles.focusTagsRow}
                    role="group"
                    aria-label="Editar grupos musculares"
                  >
                    {MUSCLE_GROUPS.map((item) => {
                      const isActive = editMuscleGroups.includes(item.key);
                      return (
                        <button
                          key={item.key}
                          type="button"
                          aria-pressed={isActive}
                          className={`${styles.presetPill} ${
                            isActive ? styles.presetPillActive : ''
                          }`}
                          onClick={() => toggleEditMuscleGroup(item.key)}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <Input
                label="Observações (opcional)"
                maxLength={300}
                value={editNotesInput}
                onChange={(e) => setEditNotesInput(e.target.value)}
              />
              <div className={styles.editModalFooter}>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={savingEdit}
                  onClick={() => setEditingEntry(null)}
                >
                  Cancelar
                </Button>
                <Button type="submit" disabled={savingEdit}>
                  {savingEdit ? 'Salvando...' : 'Salvar alterações'}
                </Button>
              </div>
            </form>
          </Modal>
        )}
      </div>
    </div>
  );
}
