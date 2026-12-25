import { useState, type FormEvent } from 'react';
import { Moon, Scale } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import type { DailyExerciseSummary } from '@/application/ExerciseService';
import type { WeightOverview } from '@/application/WeightTrackingService';
import { WeightTrendChart } from '@/components/charts/WeightTrendChart';
import {
  ExerciseDumbbellIcon,
  FootprintsPairIcon,
  WaterGlassIcon,
} from '@/components/icons/NutryonIcons';
import {
  QuickSleepModal,
  QuickStepsModal,
  QuickWeightModal,
} from '@/components/habits/QuickHabitModals';
import { Button, ProgressBar } from '@/components/ui';
import { formatExerciseDuration } from '@/domain/exercises/exerciseMetricsCalculator';
import {
  formatWaterShortcutLabel,
  type DailyHabitRecord,
  type ISODateString,
  type WeightEntry,
} from '@/domain/types';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import styles from './DashboardHabitsBodySection.module.css';

export interface DashboardHabitsBodySectionProps {
  selectedDate: ISODateString;
  today: ISODateString;
  dayHabits: DailyHabitRecord | null;
  dayExercises: DailyExerciseSummary | null;
  waterSuggestionMl: number;
  sleepTargetHours: number;
  stepsTarget: number;
  weightOverview: WeightOverview | null;
  onQuickAddWater: (deltaMl: number) => Promise<void>;
  onSaveSleep: (hours: number | null) => Promise<void>;
  onSaveSteps: (steps: number) => Promise<void>;
  onAddSteps: (delta: number) => Promise<void>;
  onSaveWeight: (weightKg: number, notes: string) => Promise<void>;
}

type ActiveQuickModal = 'sleep' | 'steps' | 'weight' | null;

const integerFormatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const decimalFormatter = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

function formatCompactWeightDelta(entries: readonly WeightEntry[]): string | null {
  if (entries.length < 2) return null;
  const delta = Math.round((entries[0].weightKg - entries[1].weightKg) * 10) / 10;
  if (delta === 0) return '0,0 kg';
  const sign = delta > 0 ? '+' : '-';
  return `${sign}${decimalFormatter.format(Math.abs(delta))} kg`;
}

function formatDashboardSleep(hours: number | null): string {
  if (hours === null || !Number.isFinite(hours) || hours <= 0) return '—';
  const totalMinutes = Math.round(hours * 60);
  const wholeHours = Math.floor(totalMinutes / 60);
  const remainingMinutes = totalMinutes % 60;
  if (remainingMinutes === 0) return `${wholeHours} h`;
  return `${wholeHours}h ${String(remainingMinutes).padStart(2, '0')}min`;
}

function formatWeightFooterLabel(entry: WeightEntry, today: ISODateString): string {
  const formatted = `${decimalFormatter.format(entry.weightKg)} kg`;
  if (entry.date === today) {
    return `${formatted} hoje`;
  }
  const [, month, day] = entry.date.split('-');
  return `${formatted} · ${day}/${month}`;
}

export function DashboardHabitsBodySection({
  selectedDate,
  today,
  dayHabits,
  dayExercises,
  waterSuggestionMl,
  sleepTargetHours,
  stepsTarget,
  weightOverview,
  onQuickAddWater,
  onSaveSleep,
  onSaveSteps,
  onAddSteps,
  onSaveWeight,
}: DashboardHabitsBodySectionProps) {
  const isCompactViewport = useMediaQuery('(max-width: 1023px)');
  const { waterQuickShortcutsMl } = useUiPreferences();

  const [activeModal, setActiveModal] = useState<ActiveQuickModal>(null);
  const [stepsInput, setStepsInput] = useState('');
  const [weightInput, setWeightInput] = useState('');
  const [weightNotes, setWeightNotes] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const isToday = selectedDate === today;
  const waterMl = dayHabits?.waterMl ?? 0;
  const sleepHours = dayHabits?.sleepHours ?? null;
  const steps = dayHabits?.steps ?? 0;

  const weightEntries = weightOverview?.entries ?? [];
  const currentWeightKg = weightOverview?.summary.currentWeightKg ?? null;
  const compactWeightDelta = formatCompactWeightDelta(weightEntries);
  const recentChartPoints = (weightOverview?.series ?? []).slice(-21);
  const latestWeightEntry = weightEntries[0] ?? null;

  const exercisesUrl = `/exercicios?date=${encodeURIComponent(selectedDate)}`;
  const habitsUrl = `/habitos?date=${encodeURIComponent(selectedDate)}`;
  const hasExercises = Boolean(dayExercises && dayExercises.sessionsCount > 0);
  const exerciseDurationLabel =
    dayExercises && dayExercises.sessionsCount > 0
      ? formatExerciseDuration(dayExercises.totalDurationMinutes)
      : '—';
  const exerciseMetaLabel =
    dayExercises && dayExercises.sessionsCount > 0
      ? `${dayExercises.sessionsCount} ${
          dayExercises.sessionsCount === 1 ? 'sessão' : 'sessões'
        }${
          dayExercises.sessionsWithEstimate > 0
            ? ` · ~${integerFormatter.format(Math.round(dayExercises.totalEstimatedKcal))} kcal est.`
            : ''
        }`
      : isToday
        ? 'Nenhum registro ainda hoje'
        : 'Nenhum exercício nesta data';

  function openSleepModal() {
    setModalError(null);
    setActiveModal('sleep');
  }

  function openStepsModal() {
    setStepsInput(String(steps));
    setModalError(null);
    setActiveModal('steps');
  }

  function openWeightModal() {
    setWeightInput(currentWeightKg !== null ? String(currentWeightKg) : '');
    setWeightNotes('');
    setModalError(null);
    setActiveModal('weight');
  }

  async function handleQuickSleepShortcut(hours: number | null) {
    setModalError(null);
    setSaving(true);
    try {
      await onSaveSleep(hours);
      setActiveModal(null);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Erro ao salvar sono.');
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickStepsDelta(delta: number) {
    setModalError(null);
    setSaving(true);
    try {
      await onAddSteps(delta);
      setStepsInput(String(steps + delta));
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Erro ao atualizar passos.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmitSteps(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setModalError(null);
    setSaving(true);
    try {
      const parsed = Number(stepsInput.replace(',', '.'));
      await onSaveSteps(parsed);
      setActiveModal(null);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Informe um número válido de passos.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmitWeight(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setModalError(null);
    setSaving(true);
    try {
      const parsed = Number(weightInput.replace(',', '.'));
      await onSaveWeight(parsed, weightNotes);
      setActiveModal(null);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Informe um peso válido.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-label="Hábitos e corpo" className={styles.section}>
      {isCompactViewport ? (
        <div className={styles.mobileStack}>
          <div className={styles.mobileBlock}>
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>Exercícios</h2>
              <Link
                to={exercisesUrl}
                className={styles.headerLink}
                aria-label="Abrir página completa de Exercícios"
              >
                Ver tudo
              </Link>
            </div>

            <div className={styles.exerciseMobileCard}>
              <div className={styles.exerciseMobileInfo}>
                <div className={styles.waterTitleRow}>
                  <span className={styles.exerciseIcon} aria-hidden="true">
                    <ExerciseDumbbellIcon size={17} />
                  </span>
                  <strong className={styles.waterValue}>{exerciseDurationLabel}</strong>
                </div>
                <span className={styles.exerciseMobileMeta}>{exerciseMetaLabel}</span>
              </div>

              <Link
                to={exercisesUrl}
                className={styles.mobilePillLink}
                aria-label="Registrar exercício"
              >
                {hasExercises ? 'Ver / +' : 'Registrar'}
              </Link>
            </div>
          </div>

          <div className={styles.mobileBlock}>
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>Água</h2>
              <Link
                to={habitsUrl}
                className={styles.headerLink}
                aria-label="Abrir página completa de Hábitos"
              >
                Ver tudo
              </Link>
            </div>

            <div className={styles.waterCard}>
              <div className={styles.waterTop}>
                <div className={styles.waterTitleRow}>
                  <span className={styles.waterIcon} aria-hidden="true">
                    <WaterGlassIcon size={17} />
                  </span>
                  <strong className={styles.waterValue}>
                    {integerFormatter.format(waterMl)} ml
                  </strong>
                  <span className={styles.waterTarget}>
                    / {integerFormatter.format(waterSuggestionMl)} ml
                  </span>
                </div>

                <div className={styles.waterActions}>
                  <Button size="sm" onClick={() => void onQuickAddWater(waterQuickShortcutsMl[0])}>
                    +{formatWaterShortcutLabel(waterQuickShortcutsMl[0])}
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void onQuickAddWater(waterQuickShortcutsMl[1])}
                  >
                    +{formatWaterShortcutLabel(waterQuickShortcutsMl[1])}
                  </Button>
                </div>
              </div>

              <ProgressBar
                value={waterMl}
                max={waterSuggestionMl}
                tone="carbs"
                label="Água consumida"
              />
            </div>
          </div>

          <div className={styles.metricsGrid}>
            <button
              type="button"
              className={styles.metricTile}
              aria-label={`Sono: ${
                sleepHours !== null
                  ? `${sleepHours.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} horas`
                  : 'sem registro'
              }. Registrar ou editar sono.`}
              onClick={openSleepModal}
            >
              <span className={styles.tileTop}>
                <Moon size={15} className={styles.tileIcon} aria-hidden="true" />
                <span className={styles.tileLabel}>Sono</span>
              </span>
              <strong className={styles.tileValue}>
                {formatDashboardSleep(sleepHours)}
              </strong>
            </button>

            <button
              type="button"
              className={styles.metricTile}
              aria-label={`Passos: ${steps.toLocaleString('pt-BR')}. Atualizar passos.`}
              onClick={openStepsModal}
            >
              <span className={styles.tileTop}>
                <FootprintsPairIcon size={16} className={styles.tileIcon} aria-hidden="true" />
                <span className={styles.tileLabel}>Passos</span>
              </span>
              <strong className={styles.tileValue}>{steps.toLocaleString('pt-BR')}</strong>
            </button>

            <button
              type="button"
              className={styles.metricTile}
              aria-label={`Peso atual: ${
                currentWeightKg !== null
                  ? `${decimalFormatter.format(currentWeightKg)} kg`
                  : 'sem registro'
              }. Registrar ou atualizar peso.`}
              onClick={openWeightModal}
            >
              <span className={styles.tileTop}>
                <Scale size={15} className={styles.tileIcon} aria-hidden="true" />
                <span className={styles.tileLabel}>Peso</span>
              </span>
              <span className={styles.tileValueRow}>
                <strong className={styles.tileValue}>
                  {currentWeightKg !== null
                    ? `${decimalFormatter.format(currentWeightKg)} kg`
                    : '—'}
                </strong>
                {compactWeightDelta && (
                  <span className={styles.tileDelta}>{compactWeightDelta}</span>
                )}
              </span>
            </button>
          </div>
        </div>
      ) : (
        <div className={styles.desktopLowerBand}>
          <div className={styles.weightEvolutionCard}>
            <div className={styles.weightHeader}>
              <div className={styles.weightHeadingGroup}>
                <h2 className={styles.weightTitle}>Evolução de peso</h2>
                <p className={styles.weightSubtitle}>
                  Acompanhamento corporal com média móvel de 7 dias e meta desejada.
                </p>
              </div>
              <button
                type="button"
                className={styles.pillPrimaryBtn}
                onClick={openWeightModal}
              >
                Registrar peso
              </button>
            </div>

            <WeightTrendChart
              variant="dashboard"
              points={recentChartPoints}
              targetWeightKg={weightOverview?.summary.targetWeightKg ?? null}
              onEmptyAction={openWeightModal}
              footerRight={
                latestWeightEntry ? (
                  <Link
                    to="/evolucao"
                    className={styles.weightFooterLink}
                    title="Abrir página completa de Evolução"
                  >
                    {formatWeightFooterLabel(latestWeightEntry, today)}
                  </Link>
                ) : (
                  <Link to="/evolucao" className={styles.weightFooterMutedLink}>
                    Ver evolução →
                  </Link>
                )
              }
            />
          </div>

          <div className={styles.desktopHabitsStack}>
            <div className={styles.stackCard}>
              <div className={styles.stackCardLeft}>
                <span className={styles.stackCardTitle}>
                  {isToday ? 'Exercícios hoje' : 'Exercícios'}
                </span>
                <strong className={styles.stackCardValue}>{exerciseDurationLabel}</strong>
                <span className={styles.stackCardMeta}>{exerciseMetaLabel}</span>
              </div>
              <div className={styles.stackCardActions}>
                <Link to={exercisesUrl} className={styles.pillOutlineBtn}>
                  Registrar exercício
                </Link>
              </div>
            </div>

            <div className={styles.stackCard}>
              <div className={styles.stackCardLeft}>
                <span className={styles.stackCardTitle}>{isToday ? 'Água hoje' : 'Água'}</span>
                <strong className={styles.stackCardValue}>
                  {integerFormatter.format(waterMl)} ml
                </strong>
                <span className={styles.stackCardMeta}>
                  Referência configurável: {integerFormatter.format(waterSuggestionMl)} ml
                </span>
                <div className={styles.stackProgressWrap}>
                  <ProgressBar
                    value={waterMl}
                    max={waterSuggestionMl}
                    tone="carbs"
                    label="Água consumida"
                  />
                </div>
              </div>
              <div className={styles.stackCardActions}>
                <button
                  type="button"
                  className={styles.pillOutlineBtn}
                  onClick={() => void onQuickAddWater(waterQuickShortcutsMl[0])}
                >
                  +{formatWaterShortcutLabel(waterQuickShortcutsMl[0])}
                </button>
                <button
                  type="button"
                  className={styles.pillOutlineBtn}
                  onClick={() => void onQuickAddWater(waterQuickShortcutsMl[1])}
                >
                  +{formatWaterShortcutLabel(waterQuickShortcutsMl[1])}
                </button>
              </div>
            </div>

            <div className={styles.stackCard}>
              <div className={styles.stackCardLeft}>
                <span className={styles.stackCardTitle}>{isToday ? 'Sono hoje' : 'Sono'}</span>
                <strong className={styles.stackCardValue}>
                  {formatDashboardSleep(sleepHours)}
                </strong>
                <span className={styles.stackCardMeta}>
                  Meta diária: {sleepTargetHours.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h
                  {sleepHours !== null ? '' : isToday ? ' · Sem registro hoje' : ' · Sem registro'}
                </span>
                <div className={styles.stackProgressWrap}>
                  <ProgressBar
                    value={sleepHours ?? 0}
                    max={sleepTargetHours}
                    inactive={sleepHours === null}
                    tone="brand"
                    label="Sono registrado frente à meta diária"
                  />
                </div>
              </div>
              <div className={styles.stackCardActions}>
                <button
                  type="button"
                  className={styles.pillOutlineBtn}
                  onClick={openSleepModal}
                >
                  Registrar sono
                </button>
              </div>
            </div>

            <div className={styles.stackCard}>
              <div className={styles.stackCardLeft}>
                <span className={styles.stackCardTitle}>
                  {isToday ? 'Passos hoje' : 'Passos'}
                </span>
                <strong className={styles.stackCardValue}>
                  {steps > 0 ? steps.toLocaleString('pt-BR') : '—'}
                </strong>
                <span className={styles.stackCardMeta}>
                  Meta diária: {integerFormatter.format(stepsTarget)} passos
                  {steps > 0 ? '' : isToday ? ' · Sem registro hoje' : ' · Sem registro'}
                </span>
                <div className={styles.stackProgressWrap}>
                  <ProgressBar
                    value={steps}
                    max={stepsTarget}
                    inactive={steps === 0}
                    tone="brand"
                    label="Passos registrados frente à meta diária"
                  />
                </div>
              </div>
              <div className={styles.stackCardActions}>
                <button
                  type="button"
                  className={styles.pillOutlineBtn}
                  onClick={openStepsModal}
                >
                  Atualizar passos
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeModal === 'sleep' && (
        <QuickSleepModal
          sleepHours={sleepHours}
          sleepTargetHours={sleepTargetHours}
          onSaveSleep={handleQuickSleepShortcut}
          onClose={() => setActiveModal(null)}
          saving={saving}
          error={modalError}
        />
      )}

      {activeModal === 'steps' && (
        <QuickStepsModal
          steps={steps}
          stepsTarget={stepsTarget}
          stepsInput={stepsInput}
          onStepsInputChange={setStepsInput}
          onQuickDelta={handleQuickStepsDelta}
          onSubmit={handleSubmitSteps}
          onClose={() => setActiveModal(null)}
          saving={saving}
          error={modalError}
        />
      )}

      {activeModal === 'weight' && (
        <QuickWeightModal
          currentWeightKg={currentWeightKg}
          targetWeightKg={weightOverview?.summary.targetWeightKg ?? null}
          weightInput={weightInput}
          weightNotes={weightNotes}
          onWeightInputChange={setWeightInput}
          onWeightNotesChange={setWeightNotes}
          onSubmit={handleSubmitWeight}
          onClose={() => setActiveModal(null)}
          saving={saving}
          error={modalError}
          subtitle={
            isToday
              ? 'Medição para hoje.'
              : `Medição para ${selectedDate.split('-').reverse().join('/')}.`
          }
        />
      )}
    </section>
  );
}
