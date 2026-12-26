import { memo, useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Flame,
  Minus,
  Plus,
  Search,
  Star,
  X,
} from 'lucide-react';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import {
  ExerciseCategoryDuotoneIcon,
  RoutineCalendarDuotoneIcon,
} from '@/components/icons/NutryonIcons';
import { Button, Input, Modal, Select } from '@/components/ui';
import { useModalBackHistory } from '@/hooks/useModalBackHistory';
import {
  estimateExerciseDetailMetrics,
  EXERCISE_CATEGORIES,
  getDeduplicatedPickerExercises,
  getExerciseCategoryLabel,
  getExerciseIntensityLabel,
  MUSCLE_GROUPS,
  resolveAdjustedExerciseMet,
} from '@/domain/exercises/exerciseCalculator';
import {
  collapseMuscleGroupsToSimplified,
  DETAILED_MUSCLE_CLUSTERS,
  expandMuscleGroupsToDetailed,
  getMuscleDisplayLabel,
  MUSCLE_LABELS,
} from '@/domain/exercises/muscleGroups';
import {
  estimateRecoveryImpactLabels,
  resolveEntryMuscleGroups,
} from '@/domain/exercises/muscleRecovery';
import { toLocalISODate } from '@/domain/tracker/dateUtils';
import type {
  CompendiumExerciseItem,
  CustomExercise,
  ExerciseCategory,
  ExerciseEntry,
  ExerciseIntensity,
  ISODateString,
  MuscleGroup,
  WeekdayIndex,
  WeeklyExerciseRoutine,
} from '@/domain/types';
import styles from './LogExerciseModal.module.css';

export type QuickFilterKey =
  | 'all'
  | 'strength'
  | 'running'
  | 'martial_arts'
  | 'walking'
  | 'cycling'
  | 'other';

const QUICK_FILTER_LABELS: ReadonlyArray<{ key: QuickFilterKey; label: string }> = [
  { key: 'all', label: 'Todos' },
  { key: 'strength', label: 'Musculação' },
  { key: 'running', label: 'Corrida' },
  { key: 'martial_arts', label: 'Luta' },
  { key: 'walking', label: 'Caminhada' },
  { key: 'cycling', label: 'Ciclismo' },
  { key: 'other', label: 'Outros' },
];

const INTENSITY_CHOICES: ReadonlyArray<{ value: ExerciseIntensity; label: string }> = [
  { value: 'light', label: 'Leve' },
  { value: 'moderate', label: 'Moderada' },
  { value: 'vigorous', label: 'Intensa' },
];

const INTENSITY_THEME: Readonly<
  Record<
    ExerciseIntensity,
    { glowRgb: string; accent: string; btnBg: string; btnColor: string; btnShadow: string }
  >
> = {
  light: {
    glowRgb: '56, 189, 248',
    accent: '#38bdf8',
    btnBg: 'linear-gradient(135deg, #38bdf8 0%, #0284c7 100%)',
    btnColor: '#082f49',
    btnShadow: 'rgba(56, 189, 248, 0.28)',
  },
  moderate: {
    glowRgb: '34, 197, 94',
    accent: '#22c55e',
    btnBg: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)',
    btnColor: '#052e16',
    btnShadow: 'rgba(34, 197, 94, 0.28)',
  },
  vigorous: {
    glowRgb: '249, 115, 22',
    accent: '#f97316',
    btnBg: 'linear-gradient(135deg, #fb923c 0%, #ea580c 100%)',
    btnColor: '#431407',
    btnShadow: 'rgba(249, 115, 22, 0.3)',
  },
};

const OTHER_CATEGORY_SET = new Set<ExerciseCategory>([
  'sports',
  'swimming',
  'cardio_dance',
  'daily_activities',
]);

const VISIBLE_ACTIVITY_BATCH = 35;
const EXERCISE_SEARCH_DEBOUNCE_MS = 160;

type SelectedActivity =
  | {
      kind: 'compendium';
      id: string;
      code: string;
      name: string;
      category: ExerciseCategory;
      categoryLabel: string;
      searchNormalized: string;
      baseIntensity: ExerciseIntensity;
      baseMet: number;
      supportsDistance: boolean;
    }
  | {
      kind: 'custom';
      id: string;
      name: string;
      category: ExerciseCategory;
      categoryLabel: string;
      searchNormalized: string;
      baseIntensity: ExerciseIntensity;
      baseMet: number | null;
      supportsDistance: boolean;
    };

export interface LogExerciseSavePayload {
  mode: 'create_compendium' | 'create_custom' | 'edit';
  compendiumCode?: string;
  customExerciseId?: string;
  entryId?: string;
  durationMinutes: number;
  intensity: ExerciseIntensity;
  distanceKm: number | null;
  manualKcalOverride: number | null;
  muscleGroups: MuscleGroup[];
  notes: string;
}

export interface CreateCustomActivityPayload {
  name: string;
  category: ExerciseCategory;
  intensity: ExerciseIntensity;
  supportsDistance: boolean;
  skipCalorieEstimate: boolean;
}

export interface LogExerciseModalProps {
  compendiumCatalog: readonly CompendiumExerciseItem[];
  customExercises: readonly CustomExercise[];
  resolvedWeightKg: number | null;
  initialFilter?: QuickFilterKey;
  initialMuscleGroups?: MuscleGroup[];
  initialActivityId?: string | null;
  initialStep?: 'pick' | 'details';
  routine?: WeeklyExerciseRoutine;
  targetDate?: ISODateString;
  editingEntry?: ExerciseEntry | null;
  saving: boolean;
  error: string | null;
  onCreateCustomActivity: (payload: CreateCustomActivityPayload) => Promise<CustomExercise | null>;
  onOpenRoutine?: () => void;
  onSave: (payload: LogExerciseSavePayload) => Promise<void>;
  onClose: () => void;
}

function matchesQuickFilter(category: ExerciseCategory, filter: QuickFilterKey): boolean {
  if (filter === 'all') return true;
  if (filter === 'other') return OTHER_CATEGORY_SET.has(category);
  return category === filter;
}

function normalizeQuery(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

interface ExerciseSearchFieldProps {
  syncVersion: number;
  syncedValue: string;
  liveValueRef: { current: string };
  onDebouncedChange: (value: string) => void;
}

const ExerciseSearchField = memo(function ExerciseSearchField({
  syncVersion,
  syncedValue,
  liveValueRef,
  onDebouncedChange,
}: ExerciseSearchFieldProps) {
  const [localValue, setLocalValue] = useState(() => liveValueRef.current || syncedValue);
  const lastSyncVersionRef = useRef(syncVersion);

  useEffect(() => {
    if (lastSyncVersionRef.current !== syncVersion) {
      lastSyncVersionRef.current = syncVersion;
      setLocalValue(syncedValue);
      liveValueRef.current = syncedValue;
    }
  }, [liveValueRef, syncVersion, syncedValue]);

  useEffect(() => {
    if (localValue.trim() === '') {
      onDebouncedChange('');
      return;
    }
    const timer = window.setTimeout(() => {
      onDebouncedChange(localValue);
    }, EXERCISE_SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [localValue, onDebouncedChange]);

  return (
    <div className={styles.searchBox}>
      <Search size={16} aria-hidden="true" className={styles.searchIcon} />
      <input
        type="search"
        aria-label="Buscar treino"
        className={styles.searchInput}
        placeholder="Ex.: musculação, corrida, luta, bicicleta..."
        enterKeyHint="search"
        value={localValue}
        onChange={(e) => {
          const nextVal = e.target.value;
          liveValueRef.current = nextVal;
          setLocalValue(nextVal);
        }}
      />
    </div>
  );
});

interface ExercisePickerOptionProps {
  item: SelectedActivity;
  active: boolean;
  onSelect: (item: SelectedActivity) => void;
}

const ExercisePickerOption = memo(function ExercisePickerOption({
  item,
  active,
  onSelect,
}: ExercisePickerOptionProps) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={active}
      className={`${styles.activityOption} ${active ? styles.activityOptionActive : ''}`}
      onClick={() => onSelect(item)}
    >
      <ExerciseCategoryDuotoneIcon category={item.category} size={20} />
      <div className={styles.activityRowText}>
        <span className={styles.activityTitle}>{item.name}</span>
        <span className={styles.activityCat}>{item.categoryLabel}</span>
      </div>
      <span
        className={`${styles.activityIndicator} ${active ? styles.activityIndicatorActive : ''}`}
        aria-hidden="true"
      >
        <ChevronRight size={16} />
      </span>
    </button>
  );
});

export function LogExerciseModal({
  compendiumCatalog,
  customExercises,
  resolvedWeightKg,
  initialFilter = 'all',
  initialMuscleGroups = [],
  initialActivityId = null,
  initialStep = 'pick',
  routine,
  targetDate,
  editingEntry = null,
  saving,
  error,
  onCreateCustomActivity,
  onOpenRoutine,
  onSave,
  onClose,
}: LogExerciseModalProps) {
  const isEditing = editingEntry !== null;
  const moreOptionsId = useId();
  const { isSimplifiedActive, favoriteExerciseIds, birthDate, updateUiPreferences } = useUiPreferences();

  const allActivities: SelectedActivity[] = useMemo(() => {
    const customMapped: SelectedActivity[] = customExercises.map((item) => {
      const categoryLabel = getExerciseCategoryLabel(item.category);
      return {
        kind: 'custom',
        id: item.id,
        name: item.name,
        category: item.category,
        categoryLabel,
        searchNormalized: normalizeQuery(`${item.name} ${categoryLabel}`),
        baseIntensity: item.intensity,
        baseMet: item.defaultMet,
        supportsDistance: item.supportsDistance,
      };
    });

    const pickerCatalog = getDeduplicatedPickerExercises(compendiumCatalog);
    const compendiumMapped: SelectedActivity[] = pickerCatalog.map((item) => {
      const categoryLabel = getExerciseCategoryLabel(item.category);
      return {
        kind: 'compendium',
        id: `comp-${item.compendiumCode}`,
        code: item.compendiumCode,
        name: item.namePtBr,
        category: item.category,
        categoryLabel,
        searchNormalized: normalizeQuery(`${item.namePtBr} ${categoryLabel}`),
        baseIntensity: item.intensity,
        baseMet: item.met,
        supportsDistance: item.supportsDistance,
      };
    });

    return [...customMapped, ...compendiumMapped];
  }, [compendiumCatalog, customExercises]);

  const [step, setStep] = useState<'pick' | 'details'>(
    isEditing || initialStep === 'details' ? 'details' : 'pick',
  );
  const [filterKey, setFilterKey] = useState<QuickFilterKey>(initialFilter);
  const [searchSyncState, setSearchSyncState] = useState({ version: 0, value: '' });
  const liveSearchRef = useRef('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(VISIBLE_ACTIVITY_BATCH);

  const handleDebouncedSearchChange = useCallback((nextValue: string) => {
    setDebouncedSearchQuery((prev) => (prev === nextValue ? prev : nextValue));
  }, []);

  useEffect(() => {
    setVisibleLimit(VISIBLE_ACTIVITY_BATCH);
  }, [filterKey, debouncedSearchQuery]);

  const filteredActivities = useMemo(() => {
    if (isEditing || step !== 'pick') {
      return [];
    }
    const queryNorm = normalizeQuery(debouncedSearchQuery);
    return allActivities.filter((item) => {
      if (!matchesQuickFilter(item.category, filterKey)) return false;
      if (!queryNorm) return true;
      return item.searchNormalized.includes(queryNorm);
    });
  }, [allActivities, debouncedSearchQuery, filterKey, isEditing, step]);

  const visibleActivities = useMemo(
    () => filteredActivities.slice(0, visibleLimit),
    [filteredActivities, visibleLimit],
  );

  const [selectedActivityId, setSelectedActivityId] = useState<string>(() => {
    if (initialActivityId && allActivities.some((item) => item.id === initialActivityId)) {
      return initialActivityId;
    }
    const initialMatch = allActivities.find((item) => matchesQuickFilter(item.category, initialFilter));
    return initialMatch?.id ?? allActivities[0]?.id ?? '';
  });

  const selectedActivity = useMemo(
    () =>
      allActivities.find((item) => item.id === selectedActivityId) ??
      filteredActivities[0] ??
      allActivities[0] ??
      null,
    [allActivities, filteredActivities, selectedActivityId],
  );

  const [durationInput, setDurationInput] = useState(
    editingEntry ? String(editingEntry.durationMinutes) : '45',
  );
  const [intensity, setIntensity] = useState<ExerciseIntensity>(
    editingEntry?.intensity ?? selectedActivity?.baseIntensity ?? 'moderate',
  );

  const resolvedInitialMuscles = useMemo(() => {
    if (editingEntry) {
      const existing = resolveEntryMuscleGroups(editingEntry);
      return isSimplifiedActive
        ? collapseMuscleGroupsToSimplified(existing)
        : expandMuscleGroupsToDetailed(existing);
    }
    if (initialMuscleGroups.length > 0) {
      return isSimplifiedActive
        ? collapseMuscleGroupsToSimplified(initialMuscleGroups)
        : expandMuscleGroupsToDetailed(initialMuscleGroups);
    }
    return [];
  }, [editingEntry, initialMuscleGroups, isSimplifiedActive]);

  const [moreOpen, setMoreOpen] = useState(false);
  const [distanceInput, setDistanceInput] = useState(
    editingEntry && editingEntry.distanceKm !== null ? String(editingEntry.distanceKm) : '',
  );
  const [manualKcalInput, setManualKcalInput] = useState('');
  const [muscleGroups, setMuscleGroups] = useState<MuscleGroup[]>(resolvedInitialMuscles);
  const [notesInput, setNotesInput] = useState(editingEntry?.notes ?? '');

  // Mini-formulário inline para criar atividade personalizada sem jargão técnico
  const [customOpen, setCustomOpen] = useState(false);

  useModalBackHistory({
    active: !isEditing && step === 'pick' && customOpen,
    onBack: () => setCustomOpen(false),
  });

  useModalBackHistory({
    active: !isEditing && step === 'details',
    onBack: () => {
      setCustomOpen(false);
      setStep('pick');
    },
  });
  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] = useState<ExerciseCategory>(
    initialFilter !== 'all' && initialFilter !== 'other' ? initialFilter : 'sports',
  );
  const [customIntensity, setCustomIntensity] = useState<ExerciseIntensity>('moderate');
  const [customSupportsDistance, setCustomSupportsDistance] = useState(false);
  const [customSkipKcal, setCustomSkipKcal] = useState(false);
  const [creatingCustom, setCreatingCustom] = useState(false);

  const isDetailsView = isEditing || step === 'details';

  const parsedDuration = Number(durationInput.replace(',', '.'));
  const parsedManualKcal =
    manualKcalInput.trim() !== '' ? Number(manualKcalInput.replace(',', '.')) : null;

  const activeCategory = editingEntry?.category ?? selectedActivity?.category ?? 'strength';
  const activeWeightKg = isEditing && editingEntry ? editingEntry.weightKgUsed : resolvedWeightKg;
  const activeMet = useMemo(() => {
    if (!isDetailsView) return null;
    if (isEditing && editingEntry) {
      return resolveAdjustedExerciseMet(editingEntry.met, editingEntry.intensity, intensity);
    }
    if (!selectedActivity) return null;
    return resolveAdjustedExerciseMet(
      selectedActivity.baseMet,
      selectedActivity.baseIntensity,
      intensity,
    );
  }, [editingEntry, intensity, isDetailsView, isEditing, selectedActivity]);

  const parsedDistanceNum =
    distanceInput.trim() !== '' && Number.isFinite(Number(distanceInput.replace(',', '.')))
      ? Number(distanceInput.replace(',', '.'))
      : null;

  const detailMetrics = useMemo(() => {
    if (!isDetailsView) {
      return {
        kcal: null,
        kcalPerMin: null,
        effortScore: 5,
        estimatedHrLabel: '—',
        goalImpactPct: null,
        categoryTypeLabel: 'Treino',
      };
    }
    return estimateExerciseDetailMetrics({
      met: activeMet,
      weightKg: activeWeightKg,
      durationMinutes: parsedDuration,
      intensity,
      category: activeCategory,
      manualKcalOverride:
        parsedManualKcal !== null && Number.isFinite(parsedManualKcal) && parsedManualKcal >= 1
          ? parsedManualKcal
          : null,
      birthDate,
    });
  }, [
    activeCategory,
    activeMet,
    activeWeightKg,
    birthDate,
    intensity,
    isDetailsView,
    parsedDuration,
    parsedManualKcal,
  ]);

  const estimatedPreviewKcal = detailMetrics.kcal;

  const favoriteTargetId = isEditing && editingEntry
    ? editingEntry.compendiumCode
      ? `comp-${editingEntry.compendiumCode}`
      : (editingEntry.customExerciseId ?? editingEntry.id)
    : (selectedActivity?.id ?? null);

  const isFavoriteExercise = Boolean(
    favoriteTargetId && favoriteExerciseIds.includes(favoriteTargetId),
  );

  async function handleToggleFavoriteExercise() {
    if (!favoriteTargetId) return;
    const next = isFavoriteExercise
      ? favoriteExerciseIds.filter((id) => id !== favoriteTargetId)
      : [favoriteTargetId, ...favoriteExerciseIds];
    await updateUiPreferences({ favoriteExerciseIds: next });
  }

  const targetWeekday = useMemo<WeekdayIndex>(() => {
    const iso = targetDate ?? toLocalISODate();
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d).getDay() as WeekdayIndex;
  }, [targetDate]);

  const routineDays = useMemo(() => {
    if (!routine) return [];
    const weekdayLabels: Readonly<Record<WeekdayIndex, string>> = {
      0: 'Dom',
      1: 'Seg',
      2: 'Ter',
      3: 'Qua',
      4: 'Qui',
      5: 'Sex',
      6: 'Sáb',
    };
    const ordered: WeekdayIndex[] = [1, 2, 3, 4, 5, 6, 0];
    const items: Array<{
      day: WeekdayIndex;
      shortDay: string;
      label?: string;
      muscles: MuscleGroup[];
    }> = [];
    for (const day of ordered) {
      const plan = routine[day];
      if (plan?.kind === 'workout' && plan.muscles.length > 0) {
        const resolved = isSimplifiedActive
          ? collapseMuscleGroupsToSimplified(plan.muscles)
          : expandMuscleGroupsToDetailed(plan.muscles);
        items.push({
          day,
          shortDay: weekdayLabels[day],
          label: plan.label,
          muscles: resolved,
        });
      }
    }
    return items;
  }, [isSimplifiedActive, routine]);

  const targetRoutineWorkout = useMemo(
    () => routineDays.find((item) => item.day === targetWeekday) ?? null,
    [routineDays, targetWeekday],
  );

  const handleLaunchRoutineDetails = useCallback(
    (muscles: MuscleGroup[], label?: string) => {
      const strengthActivity =
        allActivities.find((item) => item.id === 'comp-02054') ??
        allActivities.find((item) => item.category === 'strength') ??
        allActivities[0];
      if (strengthActivity) {
        setSelectedActivityId(strengthActivity.id);
        setIntensity(strengthActivity.baseIntensity);
      }
      setMuscleGroups(muscles);
      if (label?.trim()) {
        setNotesInput((prev) => (prev.trim() ? prev : `Rotina: ${label.trim()}`));
      }
      setCustomOpen(false);
      setStep('details');
    },
    [allActivities],
  );

  const handleSelectActivity = useCallback((item: SelectedActivity) => {
    setSelectedActivityId(item.id);
    setIntensity(item.baseIntensity);
    if (item.category !== 'strength') {
      setMuscleGroups([]);
    }
    setStep('details');
  }, []);

  const toggleMuscleGroup = useCallback((group: MuscleGroup) => {
    setMuscleGroups((prev) =>
      prev.includes(group) ? prev.filter((item) => item !== group) : [...prev, group],
    );
  }, []);

  const recoveryImpactLabels = useMemo(
    () => (!isDetailsView || isSimplifiedActive ? [] : estimateRecoveryImpactLabels(muscleGroups)),
    [isDetailsView, isSimplifiedActive, muscleGroups],
  );

  async function handleCreateCustom() {
    if (!customName.trim()) return;
    setCreatingCustom(true);
    try {
      const created = await onCreateCustomActivity({
        name: customName,
        category: customCategory,
        intensity: customIntensity,
        supportsDistance: customSupportsDistance,
        skipCalorieEstimate: customSkipKcal,
      });
      if (created) {
        setSelectedActivityId(created.id);
        setIntensity(created.intensity);
        if (created.category !== 'strength') {
          setMuscleGroups([]);
        }
        setFilterKey('all');
        liveSearchRef.current = '';
        setSearchSyncState((prev) => ({ version: prev.version + 1, value: '' }));
        setDebouncedSearchQuery('');
        setCustomName('');
        setCustomOpen(false);
        setStep('details');
      }
    } finally {
      setCreatingCustom(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const duration = Number(durationInput.replace(',', '.'));
    const distance =
      distanceInput.trim() === '' ? null : Number(distanceInput.replace(',', '.'));
    const manualKcal =
      manualKcalInput.trim() === '' ? null : Number(manualKcalInput.replace(',', '.'));

    if (isEditing && editingEntry) {
      await onSave({
        mode: 'edit',
        entryId: editingEntry.id,
        durationMinutes: duration,
        intensity,
        distanceKm: distance,
        manualKcalOverride: manualKcal,
        muscleGroups: editingEntry.category === 'strength' ? muscleGroups : [],
        notes: notesInput,
      });
      return;
    }

    if (!selectedActivity) return;

    if (selectedActivity.kind === 'compendium') {
      await onSave({
        mode: 'create_compendium',
        compendiumCode: selectedActivity.code,
        durationMinutes: duration,
        intensity,
        distanceKm: selectedActivity.supportsDistance ? distance : null,
        manualKcalOverride: manualKcal,
        muscleGroups: selectedActivity.category === 'strength' ? muscleGroups : [],
        notes: notesInput,
      });
      return;
    }

    await onSave({
      mode: 'create_custom',
      customExerciseId: selectedActivity.id,
      durationMinutes: duration,
      intensity,
      distanceKm: selectedActivity.supportsDistance ? distance : null,
      manualKcalOverride: manualKcal,
      muscleGroups: selectedActivity.category === 'strength' ? muscleGroups : [],
      notes: notesInput,
    });
  }

  const summaryTitle = editingEntry?.name ?? selectedActivity?.name ?? 'Treino';
  const isOfficialSource = isEditing
    ? editingEntry?.source === 'compendium_2024'
    : selectedActivity?.kind === 'compendium';
  const intensityTheme =
    isSimplifiedActive && intensity === 'moderate'
      ? {
          glowRgb: '249, 115, 22',
          accent: '#f97316',
          btnBg: 'linear-gradient(135deg, #fb923c 0%, #ea580c 100%)',
          btnColor: '#ffffff',
          btnShadow: 'rgba(249, 115, 22, 0.3)',
        }
      : INTENSITY_THEME[intensity];

  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringProgress =
    estimatedPreviewKcal !== null
      ? Math.max(0.12, Math.min(1, estimatedPreviewKcal / 600))
      : 0.25;
  const formattedDuration =
    Number.isFinite(parsedDuration) && parsedDuration > 0 ? Math.round(parsedDuration) : 0;

  return (
    <Modal
      title={isEditing ? 'Editar treino' : 'Registrar treino'}
      subtitle={isEditing ? editingEntry.name : undefined}
      titleId="log-exercise-modal-title"
      closeLabel="Fechar registro de treino"
      size="md"
      mobileMode="fullscreen"
      hideHeader={isDetailsView}
      onClose={() => {
        if (!saving && !creatingCustom) onClose();
      }}
    >
      <form
        className={`${styles.form} ${isDetailsView ? styles.formImmersive : ''}`}
        style={
          isDetailsView
            ? ({
                '--ex-glow-rgb': intensityTheme.glowRgb,
                '--ex-accent': intensityTheme.accent,
                '--ex-btn-bg': intensityTheme.btnBg,
                '--ex-btn-color': intensityTheme.btnColor,
                '--ex-btn-shadow': intensityTheme.btnShadow,
              } as CSSProperties)
            : undefined
        }
        onSubmit={handleSubmit}
        noValidate
      >
        {!isDetailsView && error && (
          <div className={styles.alertError} role="alert">
            {error}
          </div>
        )}

        {!isEditing && step === 'pick' ? (
          <div className={styles.pickStage}>
            <div className={styles.pickHeaderRow}>
              <h3 className={styles.pickHeading}>Qual foi o treino?</h3>
              <button
                type="button"
                className={styles.linkBtn}
                onClick={() => setCustomOpen((prev) => !prev)}
              >
                <Plus size={14} aria-hidden="true" />
                {customOpen ? 'Voltar para a lista' : 'Criar novo'}
              </button>
            </div>

            {customOpen ? (
              <div className={styles.customScrollBody}>
                <div className={styles.customBox}>
                  <Input
                    label="Nome do treino"
                    placeholder="Ex.: Beach Tennis, Crossfit, Futevôlei"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                  />
                  <Select
                    label="Categoria"
                    options={EXERCISE_CATEGORIES.map((c) => ({ value: c.key, label: c.label }))}
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value as ExerciseCategory)}
                  />
                  <div className={styles.sectionBlock}>
                    <span className={styles.sectionLabel}>Intensidade habitual</span>
                    <div className={styles.intensityGrid}>
                      {INTENSITY_CHOICES.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          aria-pressed={customIntensity === opt.value}
                          className={`${styles.segBtn} ${
                            customIntensity === opt.value ? styles.segBtnActive : ''
                          }`}
                          onClick={() => setCustomIntensity(opt.value)}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className={styles.checkboxRow}>
                    <input
                      type="checkbox"
                      checked={customSupportsDistance}
                      onChange={(e) => setCustomSupportsDistance(e.target.checked)}
                    />
                    <span>Informar distância em km neste treino</span>
                  </label>
                  <label className={styles.checkboxRow}>
                    <input
                      type="checkbox"
                      checked={customSkipKcal}
                      onChange={(e) => setCustomSkipKcal(e.target.checked)}
                    />
                    <span>Registrar apenas duração (sem estimativa de calorias)</span>
                  </label>
                  <div className={styles.customActionsRow}>
                    <Button
                      type="button"
                      size="sm"
                      disabled={creatingCustom || !customName.trim()}
                      onClick={() => void handleCreateCustom()}
                    >
                      {creatingCustom ? 'Criando...' : 'Usar este treino'}
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                {routine && (
                  <div className={styles.routineShortcutCard} aria-label="Registrar treino da rotina">
                    {targetRoutineWorkout ? (
                      <button
                        type="button"
                        className={styles.routineShortcutBtn}
                        onClick={() =>
                          handleLaunchRoutineDetails(
                            targetRoutineWorkout.muscles,
                            targetRoutineWorkout.label,
                          )
                        }
                      >
                        <span className={styles.routineShortcutIcon} aria-hidden="true">
                          <RoutineCalendarDuotoneIcon size={17} />
                        </span>
                        <span className={styles.routineShortcutText}>
                          <strong>Registrar treino da rotina</strong>
                          <span>
                            {targetRoutineWorkout.label?.trim()
                              ? `${targetRoutineWorkout.label.trim()} · ${targetRoutineWorkout.muscles
                                  .slice(0, 2)
                                  .map((m) => getMuscleDisplayLabel(m, isSimplifiedActive))
                                  .join(', ')}${targetRoutineWorkout.muscles.length > 2 ? ` +${targetRoutineWorkout.muscles.length - 2}` : ''}`
                              : targetRoutineWorkout.muscles
                                  .slice(0, 3)
                                  .map((m) => getMuscleDisplayLabel(m, isSimplifiedActive))
                                  .join(', ')}
                          </span>
                        </span>
                        <ChevronRight
                          size={16}
                          className={styles.routineShortcutArrow}
                          aria-hidden="true"
                        />
                      </button>
                    ) : routineDays.length > 0 ? (
                      <div className={styles.routineShortcutFallback}>
                        <div className={styles.routineShortcutHeader}>
                          <RoutineCalendarDuotoneIcon size={16} className={styles.routineShortcutAccent} />
                          <strong>Registrar treino da rotina</strong>
                        </div>
                        <div className={styles.routineDayPillsRow}>
                          {routineDays.map((item) => (
                            <button
                              key={item.day}
                              type="button"
                              className={styles.routineDayPill}
                              onClick={() => handleLaunchRoutineDetails(item.muscles, item.label)}
                            >
                              {item.shortDay}
                              {item.label?.trim() ? ` · ${item.label.trim()}` : ''}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      onOpenRoutine && (
                        <button
                          type="button"
                          className={styles.routineShortcutBtn}
                          onClick={onOpenRoutine}
                        >
                          <span className={styles.routineShortcutIcon} aria-hidden="true">
                            <RoutineCalendarDuotoneIcon size={17} />
                          </span>
                          <span className={styles.routineShortcutText}>
                            <strong>Registrar treino da rotina</strong>
                            <span>Configurar rotina semanal</span>
                          </span>
                          <ChevronRight
                            size={16}
                            className={styles.routineShortcutArrow}
                            aria-hidden="true"
                          />
                        </button>
                      )
                    )}
                  </div>
                )}

                <ExerciseSearchField
                  syncVersion={searchSyncState.version}
                  syncedValue={searchSyncState.value}
                  liveValueRef={liveSearchRef}
                  onDebouncedChange={handleDebouncedSearchChange}
                />

                <div className={styles.categoryStrip} role="group" aria-label="Filtrar por categoria">
                  {QUICK_FILTER_LABELS.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      aria-pressed={filterKey === item.key}
                      className={`${styles.chipPill} ${
                        filterKey === item.key ? styles.chipPillActive : ''
                      }`}
                      onClick={() => setFilterKey(item.key)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className={styles.activityList} role="listbox" aria-label="Lista de treinos">
                  {filteredActivities.length === 0 ? (
                    <p className={styles.emptyText}>
                      Nenhum treino encontrado. Você pode tocar em &ldquo;Criar novo&rdquo; acima.
                    </p>
                  ) : (
                    <>
                      {visibleActivities.map((item) => (
                        <ExercisePickerOption
                          key={item.id}
                          item={item}
                          active={selectedActivity?.id === item.id}
                          onSelect={handleSelectActivity}
                        />
                      ))}
                      {visibleActivities.length < filteredActivities.length && (
                        <div className={styles.loadMoreRow}>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => setVisibleLimit((prev) => prev + VISIBLE_ACTIVITY_BATCH)}
                          >
                            Mostrar mais ({filteredActivities.length - visibleActivities.length} restantes)
                          </Button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        ) : (
          <div className={styles.detailsStage}>
            <div className={styles.exerciseHeroGlow} aria-hidden="true" />
            <div className={styles.detailsScroll}>
              <div className={styles.exerciseHero}>
                <div className={styles.heroTopBar}>
                  {!isEditing ? (
                    <button
                      type="button"
                      className={styles.heroCircleBtn}
                      aria-label="Trocar"
                      onClick={() => {
                        setCustomOpen(false);
                        setStep('pick');
                      }}
                    >
                      <ArrowLeft size={18} aria-hidden="true" />
                    </button>
                  ) : (
                    <span className={styles.heroSpacer} aria-hidden="true" />
                  )}

                  <button
                    type="button"
                    className={styles.heroCircleBtn}
                    aria-label="Fechar registro de treino"
                    onClick={() => {
                      if (!saving && !creatingCustom) onClose();
                    }}
                  >
                    <X size={18} aria-hidden="true" />
                  </button>
                </div>

                <div className={styles.kcalRingWrap}>
                  <svg className={styles.kcalRingSvg} viewBox="0 0 116 116" aria-hidden="true">
                    <circle cx={58} cy={58} r={ringRadius} className={styles.kcalRingTrack} />
                    <circle
                      cx={58}
                      cy={58}
                      r={ringRadius}
                      className={styles.kcalRingProgress}
                      stroke={intensityTheme.accent}
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringCircumference * (1 - ringProgress)}
                      transform="rotate(-90 58 58)"
                    />
                  </svg>
                  <div className={styles.kcalRingCenter}>
                    <strong className={styles.kcalRingNumber}>
                      {estimatedPreviewKcal !== null
                        ? estimatedPreviewKcal.toLocaleString('pt-BR')
                        : '—'}
                    </strong>
                    <span className={styles.kcalRingUnit}>kcal</span>
                  </div>
                </div>

                <strong className={styles.heroIntensityTitle}>
                  {getExerciseIntensityLabel(intensity)}
                </strong>

                {!isSimplifiedActive && activeMet !== null && (
                  <div className={styles.heroMetaPills}>
                    <span className={styles.heroMetaPill}>
                      {activeMet.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MET
                    </span>
                  </div>
                )}
              </div>

              <div className={styles.detailsBodyPad}>
                {error && (
                  <div className={styles.alertError} role="alert">
                    {error}
                  </div>
                )}

                <div className={styles.exerciseTitleHeader}>
                  <div className={styles.exerciseTitleRow}>
                    <div className={styles.exerciseTitleWithBadge}>
                      <h3 className={styles.exerciseTitle}>{summaryTitle}</h3>
                      {isOfficialSource && (
                        <img
                          src="/assets/badges/verified-seal.png"
                          alt="Verificado"
                          title="Verificado"
                          className={styles.verifiedSealImg}
                          draggable={false}
                        />
                      )}
                    </div>
                    {favoriteTargetId && (
                      <button
                        type="button"
                        className={`${styles.favoriteStarBtn} ${
                          isFavoriteExercise ? styles.favoriteStarBtnActive : ''
                        }`}
                        aria-pressed={isFavoriteExercise}
                        aria-label={
                          isFavoriteExercise
                            ? `Remover ${summaryTitle} dos favoritos`
                            : `Favoritar ${summaryTitle}`
                        }
                        onClick={() => void handleToggleFavoriteExercise()}
                      >
                        <Star
                          size={18}
                          fill={isFavoriteExercise ? 'currentColor' : 'none'}
                          aria-hidden="true"
                        />
                      </button>
                    )}
                  </div>
                </div>

                <div className={styles.sectionBlock}>
                  <span className={styles.sectionHeading}>Duração e Intensidade</span>

                  <div className={styles.durationFocusBlock}>
                    <div className={styles.durationCenteredStepper}>
                      <button
                        type="button"
                        className={styles.durationBigCircleBtn}
                        aria-label="Diminuir duração"
                        onClick={() => {
                          const base =
                            Number.isFinite(parsedDuration) && parsedDuration > 0
                              ? Math.round(parsedDuration)
                              : 45;
                          setDurationInput(String(Math.max(1, base - 5)));
                        }}
                      >
                        <Minus size={17} aria-hidden="true" />
                      </button>

                      <div className={styles.durationCenteredInputWrap}>
                        <input
                          type="number"
                          aria-label="Duração personalizada"
                          inputMode="numeric"
                          enterKeyHint="done"
                          min={1}
                          max={720}
                          step={1}
                          className={styles.durationCenteredInput}
                          value={durationInput}
                          onChange={(e) => setDurationInput(e.target.value)}
                          required
                        />
                        <span className={styles.durationCenteredUnit}>min</span>
                      </div>

                      <button
                        type="button"
                        className={styles.durationBigCircleBtn}
                        aria-label="Aumentar duração"
                        onClick={() => {
                          const base =
                            Number.isFinite(parsedDuration) && parsedDuration > 0
                              ? Math.round(parsedDuration)
                              : 45;
                          setDurationInput(String(Math.min(720, base + 5)));
                        }}
                      >
                        <Plus size={17} aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className={styles.controlInlineRow}>
                    <span className={styles.controlInlineLabel}>Intensidade</span>
                    <div
                      className={styles.intensityPillGroup}
                      role="radiogroup"
                      aria-label="Intensidade do treino"
                    >
                      {INTENSITY_CHOICES.map((opt) => {
                        const active = intensity === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            className={`${styles.segBtn} ${active ? styles.segBtnActive : ''}`}
                            onClick={() => setIntensity(opt.value)}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className={styles.metricsHeroCard}>
                  <div className={styles.metricsRateCol}>
                    <Flame size={20} aria-hidden="true" className={styles.metricsFlameIcon} />
                    <strong className={styles.metricsRateValue}>
                      {detailMetrics.kcalPerMin !== null
                        ? detailMetrics.kcalPerMin.toLocaleString('pt-BR', {
                            minimumFractionDigits: 1,
                            maximumFractionDigits: 1,
                          })
                        : '—'}
                    </strong>
                    <span className={styles.metricsRateUnit}>kcal/min</span>
                    <span className={styles.metricsRateLabel}>Gasto por minuto</span>
                  </div>

                  <div className={styles.metricsBarsCol}>
                    {[
                      {
                        label: 'Duração total',
                        value: `${formattedDuration} min`,
                        pct: Math.min(100, Math.round((formattedDuration / 90) * 100)),
                        fillClass: styles.barCyan,
                      },
                      ...(parsedDistanceNum !== null && parsedDistanceNum > 0
                        ? [
                            {
                              label: 'Distância estimada',
                              value: `${parsedDistanceNum.toLocaleString('pt-BR', {
                                maximumFractionDigits: 1,
                              })} km`,
                              pct: Math.min(100, Math.round((parsedDistanceNum / 15) * 100)),
                              fillClass: styles.barAmber,
                            },
                          ]
                        : []),
                      {
                        label: 'Nível de esforço',
                        value: `${detailMetrics.effortScore} / 10`,
                        pct: detailMetrics.effortScore * 10,
                        fillClass: styles.barGreen,
                      },
                      ...(activeMet !== null && !isSimplifiedActive
                        ? [
                            {
                              label: 'Fator MET',
                              value: `${activeMet.toLocaleString('pt-BR', {
                                maximumFractionDigits: 1,
                              })} MET`,
                              pct: Math.min(100, Math.round((activeMet / 12) * 100)),
                              fillClass: styles.barCyan,
                            },
                          ]
                        : []),
                    ].map((bar) => (
                      <div key={bar.label} className={styles.metricBarItem}>
                        <div className={styles.metricBarTop}>
                          <span className={styles.metricBarLabel}>{bar.label}</span>
                          <strong className={styles.metricBarValue}>{bar.value}</strong>
                        </div>
                        <div className={styles.metricBarTrack}>
                          <div
                            className={`${styles.metricBarFill} ${bar.fillClass}`}
                            style={{ width: `${bar.pct}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {!isSimplifiedActive && (
                  <div className={styles.subMetricsGrid}>
                    <div className={styles.subMetricCard}>
                      <span className={styles.subMetricLabel}>Batimento Est.</span>
                      <strong className={styles.subMetricValue}>{detailMetrics.estimatedHrLabel}</strong>
                    </div>
                    <div className={styles.subMetricCard}>
                      <span className={styles.subMetricLabel}>Impacto</span>
                      <strong className={styles.subMetricValue}>
                        {detailMetrics.goalImpactPct !== null
                          ? `${detailMetrics.goalImpactPct}% da meta`
                          : '—'}
                      </strong>
                    </div>
                    <div className={styles.subMetricCard}>
                      <span className={styles.subMetricLabel}>Tipo</span>
                      <strong className={styles.subMetricValue}>
                        {detailMetrics.categoryTypeLabel}
                      </strong>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  className={styles.moreToggle}
                  aria-expanded={moreOpen}
                  aria-controls={moreOptionsId}
                  onClick={() => setMoreOpen((prev) => !prev)}
                >
                  <span>
                    Mais opções (opcional)
                    {activeCategory === 'strength' && muscleGroups.length > 0 && !moreOpen
                      ? ` · ${muscleGroups.length} selecionado(s)`
                      : ''}
                  </span>
                  <ChevronDown
                    size={16}
                    aria-hidden="true"
                    className={`${styles.moreChevron} ${moreOpen ? styles.moreChevronOpen : ''}`}
                  />
                </button>

                {moreOpen && (
                  <div id={moreOptionsId} className={styles.moreBody}>
                    {activeCategory === 'strength' && (
                      <div className={styles.sectionBlock}>
                        <span className={styles.sectionLabel}>Grupos musculares trabalhados</span>
                        {isSimplifiedActive ? (
                          <div className={styles.muscleWrap} role="group" aria-label="Grupos musculares">
                            {MUSCLE_GROUPS.map((group) => {
                              const active = muscleGroups.includes(group.key);
                              return (
                                <button
                                  key={group.key}
                                  type="button"
                                  aria-pressed={active}
                                  className={`${styles.chipPill} ${active ? styles.chipPillActive : ''}`}
                                  onClick={() => toggleMuscleGroup(group.key)}
                                >
                                  {group.label}
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <>
                            <div className={styles.muscleClustersStack} role="group" aria-label="Grupos musculares">
                              {DETAILED_MUSCLE_CLUSTERS.map((cluster) => (
                                <div key={cluster.region} className={styles.muscleCluster}>
                                  <span className={styles.muscleClusterTitle}>{cluster.label}</span>
                                  <div className={styles.muscleWrap}>
                                    {cluster.subgroups.map((sub) => {
                                      const active = muscleGroups.includes(sub);
                                      return (
                                        <button
                                          key={sub}
                                          type="button"
                                          aria-pressed={active}
                                          className={`${styles.chipPill} ${active ? styles.chipPillActive : ''}`}
                                          onClick={() => toggleMuscleGroup(sub)}
                                        >
                                          {MUSCLE_LABELS[sub]}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              ))}
                            </div>

                            {recoveryImpactLabels.length > 0 && (
                              <p className={styles.fatigueNotice} role="status">
                                <strong>Impacto na recuperação:</strong>{' '}
                                {recoveryImpactLabels.join(', ')}{' '}
                                {recoveryImpactLabels.length === 1 ? 'entrará' : 'entrarão'} em fadiga recente (&lt; 24h).
                              </p>
                            )}
                          </>
                        )}
                      </div>
                    )}

                    {(Boolean(editingEntry && editingEntry.distanceKm !== null) ||
                      selectedActivity?.supportsDistance) && (
                      <Input
                        label="Distância percorrida"
                        type="number"
                        inputMode="decimal"
                        min={0.05}
                        max={300}
                        step="0.1"
                        unit="km"
                        placeholder="Ex.: 5,5"
                        value={distanceInput}
                        onChange={(e) => setDistanceInput(e.target.value)}
                      />
                    )}

                    <Input
                      label="Calorias manuais (opcional)"
                      type="number"
                      inputMode="numeric"
                      enterKeyHint="done"
                      min={1}
                      max={10000}
                      step={1}
                      unit="kcal"
                      placeholder="Substituir estimativa automática"
                      value={manualKcalInput}
                      onChange={(e) => setManualKcalInput(e.target.value)}
                    />

                    <Input
                      label="Observações"
                      maxLength={300}
                      placeholder="Ex.: treino A, ritmo leve, carga progressiva..."
                      value={notesInput}
                      onChange={(e) => setNotesInput(e.target.value)}
                    />
                  </div>
                )}
              </div>
            </div>

            <div className={styles.immersiveFooter}>
              <button
                type="submit"
                className={styles.primaryCtaBtn}
                disabled={saving || (!isEditing && !selectedActivity)}
              >
                <strong className={styles.primaryCtaTitle}>
                  {saving
                    ? 'Salvando...'
                    : isEditing
                      ? 'Salvar alterações'
                      : 'Registrar exercício'}
                </strong>
              </button>
            </div>
          </div>
        )}
      </form>
    </Modal>
  );
}
