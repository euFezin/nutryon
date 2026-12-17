import { useId, useRef, useState, type FormEvent } from 'react';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, Moon, Scale, Utensils } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { DailyExerciseSummary } from '@/application/ExerciseService';
import type { WeightOverview } from '@/application/WeightTrackingService';
import {
  ExerciseDumbbellIcon,
  FootprintsPairIcon,
  WaterGlassIcon,
} from '@/components/icons/NutryonIcons';
import { UnifiedStatusPill } from '@/components/Navbar/UnifiedStatusPill';
import { Button, Input, Modal } from '@/components/ui';
import { formatExerciseDuration } from '@/domain/exercises/exerciseMetricsCalculator';
import { isValidISODate, shiftISODate } from '@/domain/tracker/dateUtils';
import type { DailyNutritionBalance } from '@/domain/tracker/mealAggregator';
import type {
  DailyHabitRecord,
  DailyStreakSummary,
  ISODateString,
  PublicUser,
  SimplifiedFocusMacro,
  WeightEntry,
} from '@/domain/types';
import styles from './SimplifiedDashboardView.module.css';

export interface SimplifiedDashboardViewProps {
  firstName?: string;
  user: PublicUser | null;
  persistAcrossRestarts: boolean;
  hasPendingSetup: boolean;
  streakSummary: DailyStreakSummary | null;
  onLogout: () => Promise<void> | void;
  selectedDate: ISODateString;
  today: ISODateString;
  onSelectDate: (nextDate: ISODateString) => void;
  loading: boolean;
  balance: DailyNutritionBalance;
  focusMacro: SimplifiedFocusMacro;
  onChangeFocusMacro: (macro: SimplifiedFocusMacro) => Promise<void>;
  onRegisterMeal: () => void;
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

const SLEEP_SHORTCUTS = [6, 7, 8] as const;
const MACRO_OPTIONS: ReadonlyArray<{ key: SimplifiedFocusMacro; label: string }> = [
  { key: 'protein', label: 'Proteína' },
  { key: 'carbs', label: 'Carboidratos' },
  { key: 'fat', label: 'Gorduras' },
];

const integerFormatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const decimalFormatter = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

// Arco de 250 graus aberto na base com amplo respiro vertical acima do número central
const ARC_CX = 120;
const ARC_CY = 122;
const ARC_RADIUS = 96;
const START_DEG = 145;
const SWEEP_DEG = 250;

function formatDayHeading(selectedDate: ISODateString, today: ISODateString): string {
  if (selectedDate === today) return 'Hoje';
  if (selectedDate === shiftISODate(today, -1)) return 'Ontem';
  const [year, month, day] = selectedDate.split('-').map(Number);
  const formatted = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
  }).format(new Date(year, month - 1, day));
  return formatted.replace(/\.$/, '');
}

function formatFullPtBrDate(isoDate: ISODateString): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  }).format(new Date(year, month - 1, day));
}

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, radius: number, startDeg: number, endDeg: number): string {
  const start = polarToCartesian(cx, cy, radius, startDeg);
  const end = polarToCartesian(cx, cy, radius, endDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

function formatWeightDelta(entries: readonly WeightEntry[]): string | null {
  if (entries.length < 2) return null;
  const delta = Math.round((entries[0].weightKg - entries[1].weightKg) * 10) / 10;
  if (delta === 0) return '0,0 kg vs anterior';
  const sign = delta > 0 ? '+' : '-';
  return `${sign}${decimalFormatter.format(Math.abs(delta))} kg vs anterior`;
}

export function SimplifiedDashboardView({
  user,
  persistAcrossRestarts,
  hasPendingSetup,
  streakSummary,
  onLogout,
  selectedDate,
  today,
  onSelectDate,
  loading,
  balance,
  focusMacro,
  onChangeFocusMacro,
  onRegisterMeal,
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
}: SimplifiedDashboardViewProps) {
  const gradId = useId();
  const glowId = useId();
  const dateInputRef = useRef<HTMLInputElement>(null);

  const dayHeadingLabel = formatDayHeading(selectedDate, today);
  const fullSelectedDateLabel = formatFullPtBrDate(selectedDate);
  const isToday = selectedDate === today;

  const [macroPickerOpen, setMacroPickerOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<ActiveQuickModal>(null);
  const [sleepInput, setSleepInput] = useState('');
  const [stepsInput, setStepsInput] = useState('');
  const [weightInput, setWeightInput] = useState('');
  const [weightNotes, setWeightNotes] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const targetCalories = balance.target?.targetCalories ?? null;
  const consumedKcal = balance.consumed.kcal;
  const remainingKcal = balance.remaining?.kcal ?? null;
  const isExceeded = remainingKcal !== null && remainingKcal < 0;

  const arcRatio =
    targetCalories !== null && targetCalories > 0
      ? Math.max(0, Math.min(1, consumedKcal / targetCalories))
      : 0;
  const trackPath = describeArc(ARC_CX, ARC_CY, ARC_RADIUS, START_DEG, START_DEG + SWEEP_DEG);
  const progressEndDeg = START_DEG + SWEEP_DEG * arcRatio;
  const progressPath =
    arcRatio > 0.005
      ? describeArc(ARC_CX, ARC_CY, ARC_RADIUS, START_DEG, progressEndDeg)
      : '';
  const tipPoint = polarToCartesian(
    ARC_CX,
    ARC_CY,
    ARC_RADIUS,
    arcRatio > 0.005 ? progressEndDeg : START_DEG,
  );

  const centerNumber =
    loading
      ? '...'
      : remainingKcal !== null
        ? integerFormatter.format(Math.round(Math.abs(remainingKcal)))
        : integerFormatter.format(Math.round(consumedKcal));
  const centerCaption =
    remainingKcal !== null
      ? isExceeded
        ? 'kcal acima'
        : 'kcal restantes'
      : 'kcal consumidas';

  // Macro focado (Proteína, Carboidratos ou Gorduras)
  const macroMeta = (() => {
    if (focusMacro === 'carbs') {
      return {
        label: 'Carboidratos',
        consumed: balance.consumed.carbsG,
        target: balance.target?.carbsG ?? null,
        barClass: styles.macroFillCarbs,
      };
    }
    if (focusMacro === 'fat') {
      return {
        label: 'Gorduras',
        consumed: balance.consumed.fatG,
        target: balance.target?.fatG ?? null,
        barClass: styles.macroFillFat,
      };
    }
    return {
      label: 'Proteína',
      consumed: balance.consumed.proteinG,
      target: balance.target?.proteinG ?? null,
      barClass: styles.macroFillProtein,
    };
  })();

  const macroPercent =
    macroMeta.target !== null && macroMeta.target > 0
      ? Math.round((macroMeta.consumed / macroMeta.target) * 100)
      : 0;
  const macroWidthPct = Math.max(0, Math.min(100, macroPercent));

  const waterMl = dayHabits?.waterMl ?? 0;
  const steps = dayHabits?.steps ?? 0;
  const sleepHours = dayHabits?.sleepHours ?? null;
  const stepsPct = Math.min(100, Math.round((steps / Math.max(1, stepsTarget)) * 100));
  const sleepPct =
    sleepHours !== null
      ? Math.min(100, Math.round((sleepHours / Math.max(1, sleepTargetHours)) * 100))
      : 0;

  const hasExercises = Boolean(dayExercises && dayExercises.sessionsCount > 0);
  const exerciseDurationLabel = hasExercises
    ? formatExerciseDuration(dayExercises!.totalDurationMinutes)
    : '—';
  const exerciseSubLabel = hasExercises
    ? `${dayExercises!.sessionsCount} ${dayExercises!.sessionsCount === 1 ? 'sessão' : 'sessões'}${
        dayExercises!.sessionsWithEstimate > 0
          ? ` · ~${integerFormatter.format(Math.round(dayExercises!.totalEstimatedKcal))} kcal`
          : ''
      }`
    : 'Toque para registrar';
  const exercisesUrl = `/exercicios?date=${encodeURIComponent(selectedDate)}`;

  const weightEntries = weightOverview?.entries ?? [];
  const currentWeightKg = weightOverview?.summary.currentWeightKg ?? null;
  const weightDeltaLabel = formatWeightDelta(weightEntries);

  function openSleepModal() {
    setSleepInput(sleepHours !== null ? String(sleepHours) : '');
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

  async function handleSubmitSleep(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setModalError(null);
    setSaving(true);
    try {
      const parsed = sleepInput.trim() === '' ? null : Number(sleepInput.replace(',', '.'));
      await onSaveSleep(parsed);
      setActiveModal(null);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Informe um valor de sono válido.');
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickStepsDelta(delta: number) {
    setModalError(null);
    setSaving(true);
    try {
      await onAddSteps(delta);
      setActiveModal(null);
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
    <div className={styles.wrapper}>
      <header className={styles.header}>
        <div className={styles.dateCluster}>
          <button
            type="button"
            className={styles.dateNavBtn}
            aria-label="Dia anterior"
            onClick={() => onSelectDate(shiftISODate(selectedDate, -1))}
          >
            <ChevronLeft size={20} aria-hidden="true" />
          </button>

          <div className={styles.dateTitleWrap}>
            <h1 className={styles.dayHeading} title={fullSelectedDateLabel}>
              {dayHeadingLabel}
            </h1>
            <button
              type="button"
              className={styles.calendarTrigger}
              aria-label={`Selecionar data (${fullSelectedDateLabel})`}
              title={fullSelectedDateLabel}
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
              <Calendar size={16} aria-hidden="true" />
            </button>
            <input
              ref={dateInputRef}
              type="date"
              className={styles.hiddenDateInput}
              aria-label="Escolher data do painel"
              max={today}
              value={selectedDate}
              onChange={(e) => {
                if (isValidISODate(e.target.value) && e.target.value <= today) {
                  onSelectDate(e.target.value);
                }
              }}
            />
          </div>

          <button
            type="button"
            className={styles.dateNavBtn}
            aria-label="Próximo dia"
            disabled={isToday}
            onClick={() => {
              const next = shiftISODate(selectedDate, 1);
              onSelectDate(next > today ? today : next);
            }}
          >
            <ChevronRight size={20} aria-hidden="true" />
          </button>

          {!isToday && (
            <button
              type="button"
              className={styles.todayResetBtn}
              onClick={() => onSelectDate(today)}
            >
              Hoje
            </button>
          )}
        </div>

        <UnifiedStatusPill
          user={user}
          persistAcrossRestarts={persistAcrossRestarts}
          onLogout={onLogout}
          hasPendingSetup={hasPendingSetup}
          streakSummary={streakSummary}
          compact
        />
      </header>

      <section className={styles.heroCard} aria-label="Resumo calórico simplificado">
        <div className={styles.arcSection}>
          <div
            className={styles.arcWrap}
            role="progressbar"
            aria-label={
              targetCalories !== null
                ? `${integerFormatter.format(Math.round(consumedKcal))} de ${integerFormatter.format(targetCalories)} kcal consumidas`
                : 'Meta calórica não configurada'
            }
            aria-valuemin={0}
            aria-valuemax={targetCalories ?? 100}
            aria-valuenow={Math.round(consumedKcal)}
          >
            <svg className={styles.arcSvg} viewBox="0 0 240 226" aria-hidden="true">
              <defs>
                <linearGradient id={gradId} x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#10b981" />
                  <stop offset="55%" stopColor="#22c55e" />
                  <stop offset="100%" stopColor="#34d399" />
                </linearGradient>
                <filter id={glowId} x="-25%" y="-25%" width="150%" height="150%">
                  <feGaussianBlur stdDeviation="4" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              <path d={trackPath} className={styles.arcTrack} />
              {progressPath && (
                <path
                  d={progressPath}
                  className={`${styles.arcProgress} ${isExceeded ? styles.arcExceeded : ''}`}
                  stroke={isExceeded ? undefined : `url(#${gradId})`}
                  filter={`url(#${glowId})`}
                />
              )}
              {targetCalories !== null && (
                <g>
                  <circle
                    cx={tipPoint.x}
                    cy={tipPoint.y}
                    r={10}
                    className={isExceeded ? styles.tipHaloExceeded : styles.tipHalo}
                  />
                  <circle cx={tipPoint.x} cy={tipPoint.y} r={5.5} className={styles.tipCore} />
                </g>
              )}
            </svg>

            <div className={styles.arcCenter}>
              <strong
                className={`${styles.arcNumber} ${isExceeded ? styles.arcNumberExceeded : ''}`}
              >
                {centerNumber}
              </strong>
              <span className={styles.arcCaption}>{centerCaption}</span>
              {targetCalories !== null ? (
                <span className={styles.arcMeta}>
                  Meta: {integerFormatter.format(targetCalories)} kcal
                </span>
              ) : (
                <Link to="/calculadora" className={styles.arcMetaLink}>
                  Definir meta
                </Link>
              )}
            </div>
          </div>
        </div>

        <div className={styles.macroBlock}>
          <div className={styles.macroHeaderRow}>
            <button
              type="button"
              className={styles.macroSwitchTrigger}
              aria-expanded={macroPickerOpen}
              aria-label={`Macro em destaque: ${macroMeta.label}. Toque para trocar`}
              onClick={() => setMacroPickerOpen((open) => !open)}
            >
              <strong className={styles.macroLabel}>{macroMeta.label}:</strong>{' '}
              <strong className={styles.macroConsumed}>
                {Math.round(macroMeta.consumed)}g
              </strong>
              {macroMeta.target !== null && (
                <span className={styles.macroTarget}>
                  {' '}
                  / {integerFormatter.format(macroMeta.target)}g
                </span>
              )}
              <ChevronDown
                size={15}
                aria-hidden="true"
                className={`${styles.macroChevron} ${macroPickerOpen ? styles.macroChevronOpen : ''}`}
              />
            </button>
            <span className={styles.macroPct}>
              {macroMeta.target !== null ? `${macroPercent}%` : '—'}
            </span>
          </div>

          <div className={styles.macroTrack} aria-hidden="true">
            <div
              className={`${styles.macroFill} ${macroMeta.barClass}`}
              style={{ width: `${macroWidthPct}%` }}
            />
          </div>

          {macroPickerOpen && (
            <div
              className={styles.macroSelectorRow}
              role="radiogroup"
              aria-label="Escolher macro em destaque"
            >
              {MACRO_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  role="radio"
                  aria-checked={focusMacro === opt.key}
                  className={`${styles.macroSelectorPill} ${
                    focusMacro === opt.key ? styles.macroSelectorPillActive : ''
                  }`}
                  onClick={() => {
                    void onChangeFocusMacro(opt.key);
                    setMacroPickerOpen(false);
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      <button type="button" className={styles.registerMealBtn} onClick={onRegisterMeal}>
        <Utensils size={20} aria-hidden="true" />
        <span>Registrar Refeição</span>
      </button>

      <section className={styles.habitsSection} aria-labelledby="simplified-habits-heading">
        <h2 id="simplified-habits-heading" className={styles.sectionTitle}>
          Hábitos de Hoje
        </h2>

        <div className={styles.habitsGrid}>
          {/* 1. Água */}
          <div className={styles.habitCard}>
            <span className={`${styles.habitIcon} ${styles.iconWater}`} aria-hidden="true">
              <WaterGlassIcon size={24} />
            </span>
            <div className={styles.habitBody}>
              <p className={styles.habitValueLine}>
                <strong>Água: {integerFormatter.format(waterMl)} ml</strong>{' '}
                <span className={styles.habitSubMuted}>
                  / {integerFormatter.format(waterSuggestionMl)} ml
                </span>
              </p>
            </div>
            <button
              type="button"
              className={styles.waterCupBtn}
              onClick={() => void onQuickAddWater(250)}
            >
              + Copo (250 ml)
            </button>
          </div>

          {/* 2. Passos */}
          <button
            type="button"
            className={`${styles.habitCard} ${styles.habitCardInteractive}`}
            onClick={openStepsModal}
            aria-label={`Passos: ${integerFormatter.format(steps)} de ${integerFormatter.format(stepsTarget)}. Atualizar passos.`}
          >
            <span className={`${styles.habitIcon} ${styles.iconSteps}`} aria-hidden="true">
              <FootprintsPairIcon size={24} />
            </span>
            <div className={styles.habitBody}>
              <p className={styles.habitValueLine}>
                <strong>Passos:</strong>
                <br />
                <strong>{integerFormatter.format(steps)}</strong>
              </p>
              <span className={styles.habitMeta}>
                Meta: {integerFormatter.format(stepsTarget)}
              </span>
            </div>
            <div className={styles.miniProgressTrack} aria-hidden="true">
              <div className={styles.miniProgressFillSteps} style={{ width: `${stepsPct}%` }} />
            </div>
          </button>

          {/* 3. Sono */}
          <button
            type="button"
            className={`${styles.habitCard} ${styles.habitCardInteractive}`}
            onClick={openSleepModal}
            aria-label={`Sono: ${
              sleepHours !== null
                ? `${sleepHours.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} horas`
                : 'sem registro'
            }. Registrar ou editar sono.`}
          >
            <span className={`${styles.habitIcon} ${styles.iconSleep}`} aria-hidden="true">
              <Moon size={23} />
            </span>
            <div className={styles.habitBody}>
              <p className={styles.habitValueLine}>
                <strong>Sono:</strong>
                <br />
                <strong>
                  {sleepHours !== null
                    ? `${sleepHours.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h`
                    : '—'}
                </strong>
              </p>
              <span className={styles.habitMeta}>
                Meta: {sleepTargetHours.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h
              </span>
            </div>
            <div className={styles.miniProgressTrack} aria-hidden="true">
              <div className={styles.miniProgressFillSleep} style={{ width: `${sleepPct}%` }} />
            </div>
          </button>

          {/* 4. Exercícios */}
          <Link
            to={exercisesUrl}
            className={`${styles.habitCard} ${styles.habitCardInteractive}`}
            aria-label={`Exercícios: ${exerciseDurationLabel}. Abrir exercícios.`}
          >
            <span className={`${styles.habitIcon} ${styles.iconExercise}`} aria-hidden="true">
              <ExerciseDumbbellIcon size={24} />
            </span>
            <div className={styles.habitBody}>
              <p className={styles.habitValueLine}>
                <strong>Exercícios:</strong>
                <br />
                <strong>{exerciseDurationLabel}</strong>
              </p>
              <span className={styles.habitMeta}>{exerciseSubLabel}</span>
            </div>
            <div className={styles.miniProgressTrack} aria-hidden="true">
              <div
                className={styles.miniProgressFillExercise}
                style={{ width: hasExercises ? '100%' : '0%' }}
              />
            </div>
          </Link>
        </div>

        {/* 5. Card maior de registro de peso abaixo dos 4 hábitos */}
        <div className={styles.weightWideCard}>
          <div className={styles.weightLeft}>
            <span className={`${styles.habitIcon} ${styles.iconWeight}`} aria-hidden="true">
              <Scale size={24} />
            </span>
            <div className={styles.weightTextBlock}>
              <span className={styles.weightTitle}>Peso corporal</span>
              <strong className={styles.weightValue}>
                {currentWeightKg !== null ? `${decimalFormatter.format(currentWeightKg)} kg` : '—'}
              </strong>
              <span className={styles.weightMeta}>
                {weightDeltaLabel ??
                  (currentWeightKg !== null
                    ? 'Última medição registrada'
                    : 'Nenhuma medição registrada ainda')}
              </span>
            </div>
          </div>

          <button type="button" className={styles.weightActionBtn} onClick={openWeightModal}>
            Registrar peso
          </button>
        </div>
      </section>

      {activeModal === 'sleep' && (
        <Modal
          title="Registrar sono"
          subtitle="Informe quantas horas você dormiu."
          size="sm"
          mobileMode="sheet"
          closeLabel="Fechar registro de sono"
          onClose={() => setActiveModal(null)}
        >
          <form className={styles.modalForm} onSubmit={handleSubmitSleep} noValidate>
            {modalError && (
              <div className={styles.modalError} role="alert">
                {modalError}
              </div>
            )}

            <div className={styles.shortcutRow} role="group" aria-label="Atalhos de horas de sono">
              {SLEEP_SHORTCUTS.map((hours) => (
                <button
                  key={hours}
                  type="button"
                  disabled={saving}
                  className={`${styles.shortcutBtn} ${
                    sleepHours === hours ? styles.shortcutBtnActive : ''
                  }`}
                  onClick={() => void handleQuickSleepShortcut(hours)}
                >
                  {hours}h
                </button>
              ))}
              {sleepHours !== null && (
                <button
                  type="button"
                  disabled={saving}
                  className={styles.shortcutBtn}
                  onClick={() => void handleQuickSleepShortcut(null)}
                >
                  Limpar
                </button>
              )}
            </div>

            <Input
              label="Horas dormidas"
              type="number"
              min={0}
              max={24}
              step="0.5"
              unit="h"
              placeholder="Ex.: 7,5"
              value={sleepInput}
              onChange={(e) => setSleepInput(e.target.value)}
            />

            <div className={styles.modalFooter}>
              <Link to="/habitos" className={styles.fullPageLink}>
                Ver histórico
              </Link>
              <div className={styles.modalButtons}>
                <Button type="button" size="sm" variant="ghost" onClick={() => setActiveModal(null)}>
                  Cancelar
                </Button>
                <Button type="submit" size="sm" disabled={saving}>
                  {saving ? 'Salvando...' : 'Salvar'}
                </Button>
              </div>
            </div>
          </form>
        </Modal>
      )}

      {activeModal === 'steps' && (
        <Modal
          title="Atualizar passos"
          subtitle="Some rapidamente ou defina o total do dia."
          size="sm"
          mobileMode="sheet"
          closeLabel="Fechar registro de passos"
          onClose={() => setActiveModal(null)}
        >
          <form className={styles.modalForm} onSubmit={handleSubmitSteps} noValidate>
            {modalError && (
              <div className={styles.modalError} role="alert">
                {modalError}
              </div>
            )}

            <div className={styles.shortcutRow} role="group" aria-label="Atalhos de passos">
              <button
                type="button"
                disabled={saving}
                className={styles.shortcutBtn}
                onClick={() => void handleQuickStepsDelta(1000)}
              >
                +1.000
              </button>
              <button
                type="button"
                disabled={saving}
                className={styles.shortcutBtn}
                onClick={() => void handleQuickStepsDelta(2500)}
              >
                +2.500
              </button>
            </div>

            <Input
              label="Total de passos"
              type="number"
              min={0}
              max={200000}
              step="100"
              value={stepsInput}
              onChange={(e) => setStepsInput(e.target.value)}
            />

            <div className={styles.modalFooter}>
              <Link to="/habitos" className={styles.fullPageLink}>
                Ver histórico
              </Link>
              <div className={styles.modalButtons}>
                <Button type="button" size="sm" variant="ghost" onClick={() => setActiveModal(null)}>
                  Cancelar
                </Button>
                <Button type="submit" size="sm" disabled={saving}>
                  {saving ? 'Salvando...' : 'Salvar'}
                </Button>
              </div>
            </div>
          </form>
        </Modal>
      )}

      {activeModal === 'weight' && (
        <Modal
          title="Registrar peso"
          subtitle={
            selectedDate === today
              ? 'Medição para hoje.'
              : `Medição para ${selectedDate.split('-').reverse().join('/')}.`
          }
          size="sm"
          mobileMode="sheet"
          closeLabel="Fechar registro de peso"
          onClose={() => setActiveModal(null)}
        >
          <form className={styles.modalForm} onSubmit={handleSubmitWeight} noValidate>
            {modalError && (
              <div className={styles.modalError} role="alert">
                {modalError}
              </div>
            )}

            <Input
              label="Peso"
              type="number"
              min={25}
              max={350}
              step="0.1"
              unit="kg"
              placeholder="Ex.: 74,5"
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              required
            />

            <Input
              label="Observação (opcional)"
              type="text"
              placeholder="Ex.: Em jejum"
              value={weightNotes}
              onChange={(e) => setWeightNotes(e.target.value)}
            />

            <div className={styles.modalFooter}>
              <Link to="/evolucao" className={styles.fullPageLink}>
                Ver evolução
              </Link>
              <div className={styles.modalButtons}>
                <Button type="button" size="sm" variant="ghost" onClick={() => setActiveModal(null)}>
                  Cancelar
                </Button>
                <Button type="submit" size="sm" disabled={saving}>
                  {saving ? 'Salvando...' : 'Salvar'}
                </Button>
              </div>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
