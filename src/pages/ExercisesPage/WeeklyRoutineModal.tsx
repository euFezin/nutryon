import { useState } from 'react';
import { Minus, Moon, Pencil, Plus, Trash2, Zap } from 'lucide-react';
import { Button, Input, Modal } from '@/components/ui';
import {
  DETAILED_MUSCLE_CLUSTERS,
  MUSCLE_LABELS,
  SIMPLIFIED_MUSCLE_GROUPS,
  collapseMuscleGroupsToSimplified,
  expandMuscleGroupsToDetailed,
  getMuscleDisplayLabel,
} from '@/domain/exercises/muscleGroups';
import type {
  ExerciseIntensity,
  MuscleGroup,
  WeekdayIndex,
  WeeklyExerciseDayPlan,
  WeeklyExerciseRoutine,
} from '@/domain/types';
import styles from './WeeklyRoutineModal.module.css';

const QUICK_DURATION_PRESETS = [30, 45, 60, 75] as const;
const QUICK_INTENSITY_OPTIONS: ReadonlyArray<{ value: ExerciseIntensity; label: string }> = [
  { value: 'light', label: 'Leve' },
  { value: 'moderate', label: 'Moderada' },
  { value: 'vigorous', label: 'Intensa' },
];

const WEEKDAY_ITEMS: ReadonlyArray<{ day: WeekdayIndex; short: string; full: string }> = [
  { day: 1, short: 'Seg', full: 'Segunda-feira' },
  { day: 2, short: 'Ter', full: 'Terça-feira' },
  { day: 3, short: 'Qua', full: 'Quarta-feira' },
  { day: 4, short: 'Qui', full: 'Quinta-feira' },
  { day: 5, short: 'Sex', full: 'Sexta-feira' },
  { day: 6, short: 'Sáb', full: 'Sábado' },
  { day: 0, short: 'Dom', full: 'Domingo' },
] as const;

export interface RoutineQuickLogPayload {
  muscles: MuscleGroup[];
  label?: string;
  durationMinutes: number;
  intensity: ExerciseIntensity;
}

export interface WeeklyRoutineModalProps {
  routine: WeeklyExerciseRoutine;
  initialDay?: WeekdayIndex;
  todayWeekday?: WeekdayIndex;
  simplifiedMode: boolean;
  onSave: (routine: WeeklyExerciseRoutine) => Promise<void> | void;
  onQuickLogWorkout?: (payload: RoutineQuickLogPayload) => Promise<void> | void;
  onClose: () => void;
}

export function WeeklyRoutineModal({
  routine,
  initialDay = 1,
  todayWeekday = initialDay,
  simplifiedMode,
  onSave,
  onQuickLogWorkout,
  onClose,
}: WeeklyRoutineModalProps) {
  const [draft, setDraft] = useState<WeeklyExerciseRoutine>(() => ({ ...routine }));
  const [selectedDay, setSelectedDay] = useState<WeekdayIndex>(initialDay);
  const [editingDayMap, setEditingDayMap] = useState<Partial<Record<WeekdayIndex, boolean>>>({});
  const [saving, setSaving] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickDuration, setQuickDuration] = useState(45);
  const [quickIntensity, setQuickIntensity] = useState<ExerciseIntensity>('moderate');
  const [quickLogging, setQuickLogging] = useState(false);
  const [quickLoggedFeedback, setQuickLoggedFeedback] = useState(false);

  const activePlan: WeeklyExerciseDayPlan | undefined = draft[selectedDay];
  const savedPlanForDay: WeeklyExerciseDayPlan | undefined = routine[selectedDay];
  const isEditingDay =
    editingDayMap[selectedDay] ?? (savedPlanForDay === undefined && activePlan === undefined);
  const hasSummaryCard = Boolean(activePlan) && !isEditingDay;
  const dayMode: 'none' | 'rest' | 'workout' =
    activePlan?.kind === 'rest'
      ? 'rest'
      : activePlan?.kind === 'workout'
        ? 'workout'
        : 'none';

  const selectedMuscles: MuscleGroup[] =
    activePlan?.kind === 'workout'
      ? simplifiedMode
        ? collapseMuscleGroupsToSimplified(activePlan.muscles)
        : expandMuscleGroupsToDetailed(activePlan.muscles)
      : [];

  function setDayMode(mode: 'none' | 'rest' | 'workout') {
    setSavedFeedback(false);
    setDraft((prev) => {
      const next = { ...prev };
      if (mode === 'none') {
        delete next[selectedDay];
        return next;
      }
      if (mode === 'rest') {
        next[selectedDay] = { kind: 'rest' };
        return next;
      }
      const existing = prev[selectedDay];
      if (existing?.kind === 'workout' && existing.muscles.length > 0) {
        return next;
      }
      next[selectedDay] = {
        kind: 'workout',
        muscles: simplifiedMode ? ['chest'] : ['upper_chest', 'lower_chest'],
      };
      return next;
    });
  }

  function toggleMuscle(muscle: MuscleGroup) {
    setSavedFeedback(false);
    setDraft((prev) => {
      const current = prev[selectedDay];
      const baseList: MuscleGroup[] =
        current?.kind === 'workout'
          ? simplifiedMode
            ? collapseMuscleGroupsToSimplified(current.muscles)
            : expandMuscleGroupsToDetailed(current.muscles)
          : [];

      const exists = baseList.includes(muscle);
      const nextMuscles = exists
        ? baseList.filter((m) => m !== muscle)
        : [...baseList, muscle];

      if (nextMuscles.length === 0) {
        const next = { ...prev };
        delete next[selectedDay];
        return next;
      }

      return {
        ...prev,
        [selectedDay]: {
          kind: 'workout',
          muscles: nextMuscles,
          ...(current?.kind === 'workout' && current.label ? { label: current.label } : {}),
        },
      };
    });
  }

  function setDayLabel(label: string) {
    setSavedFeedback(false);
    setDraft((prev) => {
      const current = prev[selectedDay];
      if (current?.kind !== 'workout') return prev;
      return {
        ...prev,
        [selectedDay]: {
          ...current,
          label: label.slice(0, 60),
        },
      };
    });
  }

  async function handleSave() {
    setSaving(true);
    try {
      const cleaned: WeeklyExerciseRoutine = {};
      for (const item of WEEKDAY_ITEMS) {
        const plan = draft[item.day];
        if (!plan) continue;
        if (plan.kind === 'rest') {
          cleaned[item.day] = { kind: 'rest' };
        } else if (plan.muscles.length > 0) {
          const cleanLabel = plan.label?.trim();
          cleaned[item.day] = cleanLabel
            ? { kind: 'workout', muscles: plan.muscles, label: cleanLabel }
            : { kind: 'workout', muscles: plan.muscles };
        }
      }
      await onSave(cleaned);
      setEditingDayMap({});
      setSavedFeedback(true);
    } finally {
      setSaving(false);
    }
  }

  function handleRemoveDayPlan() {
    setSavedFeedback(false);
    setQuickOpen(false);
    setDraft((prev) => {
      const next = { ...prev };
      delete next[selectedDay];
      return next;
    });
    setEditingDayMap((prev) => ({ ...prev, [selectedDay]: false }));
  }

  const activeDayMeta = WEEKDAY_ITEMS.find((d) => d.day === selectedDay) ?? WEEKDAY_ITEMS[0];

  const renderQuickLogCard = () => {
    if (!onQuickLogWorkout || selectedMuscles.length === 0) return null;
    return (
      <div className={styles.quickLogCard}>
        <div className={styles.quickLogHeader}>
          <div>
            <strong className={styles.quickLogTitle}>Atalho de adição rápida</strong>
            <span className={styles.quickLogSub}>
              {selectedDay === todayWeekday
                ? 'Registrar este treino para hoje informando duração e intensidade.'
                : `Plano de ${activeDayMeta.full} · será registrado na data de hoje.`}
            </span>
          </div>
          <button
            type="button"
            className={styles.quickToggleBtn}
            aria-expanded={quickOpen}
            onClick={() => {
              setQuickOpen((prev) => !prev);
              setQuickLoggedFeedback(false);
            }}
          >
            <Zap size={14} aria-hidden="true" />
            <span>{quickOpen ? 'Recolher' : 'Registrar rápido'}</span>
          </button>
        </div>

        {quickOpen && (
          <div className={styles.quickLogBody}>
            <div className={styles.quickField}>
              <span className={styles.groupLabel}>Duração</span>
              <div className={styles.quickDurationRow}>
                <button
                  type="button"
                  className={styles.quickStepBtn}
                  aria-label="Diminuir 5 minutos"
                  onClick={() => setQuickDuration((prev) => Math.max(5, prev - 5))}
                >
                  <Minus size={14} aria-hidden="true" />
                </button>
                <strong className={styles.quickDurationValue}>{quickDuration} min</strong>
                <button
                  type="button"
                  className={styles.quickStepBtn}
                  aria-label="Aumentar 5 minutos"
                  onClick={() => setQuickDuration((prev) => Math.min(360, prev + 5))}
                >
                  <Plus size={14} aria-hidden="true" />
                </button>
                <div className={styles.quickPresets}>
                  {QUICK_DURATION_PRESETS.map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      className={`${styles.quickPresetPill} ${
                        quickDuration === mins ? styles.quickPresetPillActive : ''
                      }`}
                      onClick={() => setQuickDuration(mins)}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className={styles.quickField}>
              <span className={styles.groupLabel}>Intensidade</span>
              <div
                className={styles.quickIntensityRow}
                role="radiogroup"
                aria-label="Intensidade do treino rápido"
              >
                {QUICK_INTENSITY_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={quickIntensity === opt.value}
                    className={`${styles.quickIntensityBtn} ${
                      quickIntensity === opt.value ? styles.quickIntensityBtnActive : ''
                    }`}
                    onClick={() => setQuickIntensity(opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.quickSubmitRow}>
              {quickLoggedFeedback && (
                <span className={styles.savedStatus} role="status">
                  Registrado para hoje!
                </span>
              )}
              <Button
                type="button"
                size="sm"
                disabled={quickLogging}
                onClick={async () => {
                  setQuickLogging(true);
                  setQuickLoggedFeedback(false);
                  try {
                    await onQuickLogWorkout({
                      muscles: selectedMuscles,
                      label: activePlan?.kind === 'workout' ? activePlan.label : undefined,
                      durationMinutes: quickDuration,
                      intensity: quickIntensity,
                    });
                    setQuickLoggedFeedback(true);
                  } finally {
                    setQuickLogging(false);
                  }
                }}
              >
                {quickLogging ? 'Registrando...' : 'Confirmar treino hoje'}
              </Button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <Modal
      title="Rotina semanal recorrente"
      titleId="weekly-routine-modal-title"
      closeLabel="Fechar rotina semanal"
      size="md"
      mobileMode="fullscreen"
      className={styles.routineModal}
      onClose={onClose}
    >
      <div className={styles.container}>
        <div className={styles.weekdayTabs} role="tablist" aria-label="Dias da semana">
          {WEEKDAY_ITEMS.map((item) => {
            const plan = draft[item.day];
            const hasWorkout = plan?.kind === 'workout';
            const isRest = plan?.kind === 'rest';
            const isSelected = selectedDay === item.day;
            return (
              <button
                key={item.day}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`${styles.weekdayTab} ${isSelected ? styles.weekdayTabSelected : ''}`}
                onClick={() => {
                  setSelectedDay(item.day);
                  setSavedFeedback(false);
                  setQuickLoggedFeedback(false);
                }}
              >
                <span>{item.short}</span>
                <span
                  className={`${styles.weekdayDot} ${
                    hasWorkout
                      ? styles.weekdayDotWorkout
                      : isRest
                        ? styles.weekdayDotRest
                        : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>

        <div className={styles.scrollBody}>
          <div className={styles.daySectionHeader}>
            <strong className={styles.dayTitle}>{activeDayMeta.full}</strong>
            {!hasSummaryCard && activePlan && (
              <button
                type="button"
                className={styles.cancelEditLink}
                onClick={() =>
                  setEditingDayMap((prev) => ({ ...prev, [selectedDay]: false }))
                }
              >
                Ver resumo
              </button>
            )}
          </div>

          {hasSummaryCard && activePlan ? (
            <div className={styles.summaryStack}>
              {renderQuickLogCard()}

              <div className={styles.daySummaryCard}>
                <div className={styles.daySummaryTop}>
                  <div className={styles.daySummaryInfo}>
                    {activePlan.kind === 'rest' ? (
                      <>
                        <span className={styles.summaryKindPillRest}>
                          <Moon size={13} aria-hidden="true" />
                          <span>Descanso programado</span>
                        </span>
                        <p className={styles.modeNote}>
                          Este dia aparece como descanso planejado no card de sugestão e em Memórias.
                        </p>
                      </>
                    ) : (
                      <>
                        <span className={styles.summaryEyebrow}>Treino configurado</span>
                        <strong className={styles.summaryWorkoutTitle}>
                          {activePlan.label?.trim() || 'Treino da rotina'}
                        </strong>
                        {selectedMuscles.length > 0 && (
                          <div className={styles.summaryMuscleWrap} aria-label="Músculos do treino">
                            {selectedMuscles.map((muscle) => (
                              <span key={muscle} className={styles.summaryMuscleChip}>
                                {getMuscleDisplayLabel(muscle, simplifiedMode)}
                              </span>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>

                <div className={styles.summaryActionsRow}>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      setEditingDayMap((prev) => ({ ...prev, [selectedDay]: true }))
                    }
                  >
                    <Pencil size={14} aria-hidden="true" />
                    <span>Editar</span>
                  </Button>
                  <button
                    type="button"
                    className={styles.removeDayBtn}
                    onClick={handleRemoveDayPlan}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    <span>Remover</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className={styles.modeGrid} role="group" aria-label="Tipo do dia">
                <button
                  type="button"
                  aria-pressed={dayMode === 'workout'}
                  className={`${styles.modeBtn} ${dayMode === 'workout' ? styles.modeBtnActive : ''}`}
                  onClick={() => {
                    setDayMode('workout');
                    setEditingDayMap((prev) => ({ ...prev, [selectedDay]: true }));
                  }}
                >
                  Treino
                </button>
                <button
                  type="button"
                  aria-pressed={dayMode === 'rest'}
                  className={`${styles.modeBtn} ${dayMode === 'rest' ? styles.modeBtnRest : ''}`}
                  onClick={() => setDayMode('rest')}
                >
                  Descanso
                </button>
                <button
                  type="button"
                  aria-pressed={dayMode === 'none'}
                  className={`${styles.modeBtn} ${dayMode === 'none' ? styles.modeBtnNeutral : ''}`}
                  onClick={() => setDayMode('none')}
                >
                  Sem plano
                </button>
              </div>

              {dayMode === 'workout' && (
                <div className={styles.workoutConfig}>
                  {renderQuickLogCard()}

                  <Input
                    label="Nome da divisão (opcional)"
                    placeholder="Ex.: Push, Costas e Bíceps, Pernas..."
                    maxLength={60}
                    value={activePlan?.kind === 'workout' ? (activePlan.label ?? '') : ''}
                    onChange={(e) => setDayLabel(e.target.value)}
                  />

                  {simplifiedMode ? (
                    <div className={styles.groupBlock}>
                      <span className={styles.groupLabel}>Grupos do treino</span>
                      <div className={styles.chipWrap}>
                        {SIMPLIFIED_MUSCLE_GROUPS.map((group) => {
                          const active = selectedMuscles.includes(group);
                          return (
                            <button
                              key={group}
                              type="button"
                              aria-pressed={active}
                              className={`${styles.chipBtn} ${active ? styles.chipBtnActive : ''}`}
                              onClick={() => toggleMuscle(group)}
                            >
                              {getMuscleDisplayLabel(group, true)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className={styles.clustersStack}>
                      {DETAILED_MUSCLE_CLUSTERS.map((cluster) => (
                        <div key={cluster.region} className={styles.groupBlock}>
                          <span className={styles.groupLabel}>{cluster.label}</span>
                          <div className={styles.chipWrap}>
                            {cluster.subgroups.map((sub) => {
                              const active = selectedMuscles.includes(sub);
                              return (
                                <button
                                  key={sub}
                                  type="button"
                                  aria-pressed={active}
                                  className={`${styles.chipBtn} ${active ? styles.chipBtnActive : ''}`}
                                  onClick={() => toggleMuscle(sub)}
                                >
                                  {MUSCLE_LABELS[sub]}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {dayMode === 'rest' && (
                <p className={styles.modeNote}>
                  Este dia aparecerá como descanso programado no seu card e em Memórias.
                </p>
              )}

              {dayMode === 'none' && (
                <p className={styles.modeNote}>
                  Nenhum treino obrigatório previsto para este dia da semana.
                </p>
              )}
            </>
          )}
        </div>

        <div className={styles.footer}>
          {savedFeedback && (
            <span className={styles.savedStatus} role="status">
              Dia salvo! Selecione outro dia ou feche.
            </span>
          )}
          <div className={styles.footerActions}>
            <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
              Fechar
            </Button>
            <Button type="button" onClick={() => void handleSave()} disabled={saving}>
              {saving ? 'Salvando...' : 'Salvar rotina'}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
