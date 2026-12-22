import { useId, useMemo, useState, type FormEvent } from 'react';
import { ChevronDown, ChevronRight, Minus, Plus, Search } from 'lucide-react';
import { Button, Input, Modal, Select } from '@/components/ui';
import {
  calculateExerciseKcal,
  EXERCISE_CATEGORIES,
  getExerciseCategoryLabel,
  MUSCLE_GROUPS,
  resolveAdjustedExerciseMet,
} from '@/domain/exercises/exerciseCalculator';
import { resolveEntryMuscleGroups } from '@/domain/exercises/muscleRecovery';
import type {
  CompendiumExerciseItem,
  CustomExercise,
  ExerciseCategory,
  ExerciseEntry,
  ExerciseIntensity,
  MuscleGroup,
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

const QUICK_DURATIONS = [15, 30, 45, 60] as const;

const INTENSITY_CHOICES: ReadonlyArray<{ value: ExerciseIntensity; label: string }> = [
  { value: 'light', label: 'Leve' },
  { value: 'moderate', label: 'Moderada' },
  { value: 'vigorous', label: 'Intensa' },
];

const OTHER_CATEGORY_SET = new Set<ExerciseCategory>([
  'sports',
  'swimming',
  'cardio_dance',
  'daily_activities',
]);

type SelectedActivity =
  | {
      kind: 'compendium';
      id: string;
      code: string;
      name: string;
      category: ExerciseCategory;
      baseIntensity: ExerciseIntensity;
      baseMet: number;
      supportsDistance: boolean;
    }
  | {
      kind: 'custom';
      id: string;
      name: string;
      category: ExerciseCategory;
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
  editingEntry?: ExerciseEntry | null;
  saving: boolean;
  error: string | null;
  onCreateCustomActivity: (payload: CreateCustomActivityPayload) => Promise<CustomExercise | null>;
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

export function LogExerciseModal({
  compendiumCatalog,
  customExercises,
  resolvedWeightKg,
  initialFilter = 'all',
  editingEntry = null,
  saving,
  error,
  onCreateCustomActivity,
  onSave,
  onClose,
}: LogExerciseModalProps) {
  const isEditing = editingEntry !== null;
  const moreOptionsId = useId();

  const allActivities: SelectedActivity[] = useMemo(() => {
    const customMapped: SelectedActivity[] = customExercises.map((item) => ({
      kind: 'custom',
      id: item.id,
      name: item.name,
      category: item.category,
      baseIntensity: item.intensity,
      baseMet: item.defaultMet,
      supportsDistance: item.supportsDistance,
    }));

    const compendiumMapped: SelectedActivity[] = compendiumCatalog.map((item) => ({
      kind: 'compendium',
      id: `comp-${item.compendiumCode}`,
      code: item.compendiumCode,
      name: item.namePtBr,
      category: item.category,
      baseIntensity: item.intensity,
      baseMet: item.met,
      supportsDistance: item.supportsDistance,
    }));

    return [...customMapped, ...compendiumMapped];
  }, [compendiumCatalog, customExercises]);

  const [step, setStep] = useState<'pick' | 'details'>(isEditing ? 'details' : 'pick');
  const [filterKey, setFilterKey] = useState<QuickFilterKey>(initialFilter);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredActivities = useMemo(() => {
    const queryNorm = normalizeQuery(searchQuery);
    return allActivities.filter((item) => {
      if (!matchesQuickFilter(item.category, filterKey)) return false;
      if (!queryNorm) return true;
      return normalizeQuery(`${item.name} ${getExerciseCategoryLabel(item.category)}`).includes(
        queryNorm,
      );
    });
  }, [allActivities, filterKey, searchQuery]);

  const [selectedActivityId, setSelectedActivityId] = useState<string>(() => {
    const initialMatch = allActivities.find((item) => matchesQuickFilter(item.category, initialFilter));
    return initialMatch?.id ?? allActivities[0]?.id ?? '';
  });

  const selectedActivity = useMemo(
    () =>
      allActivities.find((item) => item.id === selectedActivityId) ??
      filteredActivities[0] ??
      null,
    [allActivities, filteredActivities, selectedActivityId],
  );

  const [durationInput, setDurationInput] = useState(
    editingEntry ? String(editingEntry.durationMinutes) : '45',
  );
  const [intensity, setIntensity] = useState<ExerciseIntensity>(
    editingEntry?.intensity ?? selectedActivity?.baseIntensity ?? 'moderate',
  );

  const [moreOpen, setMoreOpen] = useState(false);
  const [distanceInput, setDistanceInput] = useState(
    editingEntry && editingEntry.distanceKm !== null ? String(editingEntry.distanceKm) : '',
  );
  const [manualKcalInput, setManualKcalInput] = useState('');
  const [muscleGroups, setMuscleGroups] = useState<MuscleGroup[]>(
    editingEntry ? resolveEntryMuscleGroups(editingEntry) : [],
  );
  const [notesInput, setNotesInput] = useState(editingEntry?.notes ?? '');

  // Mini-formulário inline para criar atividade personalizada sem jargão técnico
  const [customOpen, setCustomOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] = useState<ExerciseCategory>(
    initialFilter !== 'all' && initialFilter !== 'other' ? initialFilter : 'sports',
  );
  const [customIntensity, setCustomIntensity] = useState<ExerciseIntensity>('moderate');
  const [customSupportsDistance, setCustomSupportsDistance] = useState(false);
  const [customSkipKcal, setCustomSkipKcal] = useState(false);
  const [creatingCustom, setCreatingCustom] = useState(false);

  const parsedDuration = Number(durationInput.replace(',', '.'));
  const parsedManualKcal =
    manualKcalInput.trim() !== '' ? Number(manualKcalInput.replace(',', '.')) : null;

  const estimatedPreviewKcal = useMemo(() => {
    if (
      parsedManualKcal !== null &&
      Number.isFinite(parsedManualKcal) &&
      parsedManualKcal >= 1
    ) {
      return Math.round(parsedManualKcal);
    }
    if (isEditing && editingEntry) {
      const adjusted = resolveAdjustedExerciseMet(
        editingEntry.met,
        editingEntry.intensity,
        intensity,
      );
      return calculateExerciseKcal(adjusted, editingEntry.weightKgUsed, parsedDuration);
    }
    if (!selectedActivity) return null;
    const adjusted = resolveAdjustedExerciseMet(
      selectedActivity.baseMet,
      selectedActivity.baseIntensity,
      intensity,
    );
    return calculateExerciseKcal(adjusted, resolvedWeightKg, parsedDuration);
  }, [
    editingEntry,
    intensity,
    isEditing,
    parsedDuration,
    parsedManualKcal,
    resolvedWeightKg,
    selectedActivity,
  ]);

  function handleSelectActivity(item: SelectedActivity) {
    setSelectedActivityId(item.id);
    setIntensity(item.baseIntensity);
    if (item.category !== 'strength') {
      setMuscleGroups([]);
    }
    setStep('details');
  }

  function toggleMuscleGroup(group: MuscleGroup) {
    setMuscleGroups((prev) =>
      prev.includes(group) ? prev.filter((item) => item !== group) : [...prev, group],
    );
  }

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
        setSearchQuery('');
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

  const activeCategory = editingEntry?.category ?? selectedActivity?.category ?? 'strength';
  const summaryTitle = editingEntry?.name ?? selectedActivity?.name ?? 'Treino';
  const summaryCategoryLabel = getExerciseCategoryLabel(activeCategory);

  return (
    <Modal
      title={isEditing ? 'Editar treino' : 'Registrar treino'}
      subtitle={isEditing ? editingEntry.name : undefined}
      titleId="log-exercise-modal-title"
      closeLabel="Fechar registro de treino"
      size="md"
      mobileMode="fullscreen"
      onClose={() => {
        if (!saving && !creatingCustom) onClose();
      }}
    >
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {error && (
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
                <div className={styles.searchBox}>
                  <Search size={16} aria-hidden="true" className={styles.searchIcon} />
                  <input
                    type="search"
                    aria-label="Buscar treino"
                    className={styles.searchInput}
                    placeholder="Ex.: musculação, corrida, luta, bicicleta..."
                    enterKeyHint="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>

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
                    filteredActivities.map((item) => {
                      const active = selectedActivity?.id === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="option"
                          aria-selected={active}
                          className={`${styles.activityOption} ${
                            active ? styles.activityOptionActive : ''
                          }`}
                          onClick={() => handleSelectActivity(item)}
                        >
                          <div className={styles.activityRowText}>
                            <span className={styles.activityTitle}>{item.name}</span>
                            <span className={styles.activityCat}>
                              {getExerciseCategoryLabel(item.category)}
                            </span>
                          </div>
                          <span
                            className={`${styles.activityIndicator} ${
                              active ? styles.activityIndicatorActive : ''
                            }`}
                            aria-hidden="true"
                          >
                            <ChevronRight size={16} />
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </div>
        ) : (
          <>
            <div className={styles.detailsScroll}>
              {!isEditing && (
                <div className={styles.selectedSummaryBar}>
                  <div className={styles.selectedSummaryText}>
                    <strong className={styles.selectedSummaryName}>{summaryTitle}</strong>
                    <span className={styles.selectedSummaryCat}>{summaryCategoryLabel}</span>
                  </div>
                  <button
                    type="button"
                    className={styles.changeActivityBtn}
                    onClick={() => {
                      setCustomOpen(false);
                      setStep('pick');
                    }}
                  >
                    Trocar
                  </button>
                </div>
              )}

              <div className={styles.sectionBlock}>
                <span className={styles.sectionLabel}>Duração</span>
                <div className={styles.durationChipsGrid} role="group" aria-label="Duração rápida">
                  {QUICK_DURATIONS.map((mins) => {
                    const active = parsedDuration === mins;
                    return (
                      <button
                        key={mins}
                        type="button"
                        aria-pressed={active}
                        className={`${styles.durationChip} ${active ? styles.segBtnActive : ''}`}
                        onClick={() => setDurationInput(String(mins))}
                      >
                        {mins} min
                      </button>
                    );
                  })}
                </div>

                <div className={styles.durationStepperRow}>
                  <button
                    type="button"
                    className={styles.stepperCircleBtn}
                    aria-label="Diminuir duração"
                    onClick={() => {
                      const base = Number.isFinite(parsedDuration) && parsedDuration > 0 ? Math.round(parsedDuration) : 45;
                      setDurationInput(String(Math.max(1, base - 5)));
                    }}
                  >
                    <Minus size={18} aria-hidden="true" />
                  </button>

                  <div className={styles.stepperValueWrap}>
                    <input
                      type="number"
                      aria-label="Duração personalizada"
                      inputMode="numeric"
                      enterKeyHint="done"
                      min={1}
                      max={720}
                      step={1}
                      className={styles.stepperValueInput}
                      value={durationInput}
                      onChange={(e) => setDurationInput(e.target.value)}
                      required
                    />
                    <span className={styles.stepperUnit}>min</span>
                  </div>

                  <button
                    type="button"
                    className={styles.stepperCircleBtn}
                    aria-label="Aumentar duração"
                    onClick={() => {
                      const base = Number.isFinite(parsedDuration) && parsedDuration > 0 ? Math.round(parsedDuration) : 45;
                      setDurationInput(String(Math.min(720, base + 5)));
                    }}
                  >
                    <Plus size={18} aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className={styles.sectionBlock}>
                <span className={styles.sectionLabel}>Intensidade</span>
                <div className={styles.intensityGrid} role="radiogroup" aria-label="Intensidade do treino">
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

              <button
                type="button"
                className={styles.moreToggle}
                aria-expanded={moreOpen}
                aria-controls={moreOptionsId}
                onClick={() => setMoreOpen((prev) => !prev)}
              >
                <span>Mais opções (opcional)</span>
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

            <div className={styles.stickyFooter}>
              <div className={styles.footerEstimate}>
                <span className={styles.footerEstimateLabel}>Gasto estimado</span>
                <strong className={styles.footerEstimateValue}>
                  {estimatedPreviewKcal !== null
                    ? `~${estimatedPreviewKcal.toLocaleString('pt-BR')} kcal`
                    : 'Sem estimativa'}
                </strong>
              </div>

              <Button
                type="submit"
                disabled={saving || (!isEditing && !selectedActivity)}
              >
                {saving ? 'Salvando...' : 'Salvar treino'}
              </Button>
            </div>
          </>
        )}
      </form>
    </Modal>
  );
}
