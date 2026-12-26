import { useRef } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Plus, RotateCcw } from 'lucide-react';
import { FastingHabitCard } from '@/components/habits/FastingHabitCard';
import {
  FootprintsPairIcon,
  SleepMoonDuotoneIcon,
  WaterDropDuotoneIcon,
  WeightScaleDuotoneIcon,
} from '@/components/icons/NutryonIcons';
import { InternalPageHeader } from '@/components/PageHeader/InternalPageHeader';
import { formatSleepDuration } from '@/domain/habits/habitMetricsCalculator';
import { formatStepsBurnLabel } from '@/domain/habits/stepCalories';
import { isValidISODate, shiftISODate } from '@/domain/tracker/dateUtils';
import {
  formatStepsShortcutLabel,
  formatWaterShortcutLabel,
  type DailyHabitRecord,
  type FastingState,
  type ISODateString,
} from '@/domain/types';
import styles from './SimplifiedHabitsView.module.css';

export interface SimplifiedHabitsViewProps {
  selectedDate: ISODateString;
  today: ISODateString;
  onSelectDate: (nextDate: ISODateString) => void;
  record: DailyHabitRecord | null;
  waterGoalMl: number;
  sleepGoalHours: number;
  stepsGoal: number;
  stepsBurnedKcal: number;
  includeStepsInSummary: boolean;
  waterShortcutsMl: readonly [number, number];
  stepsShortcuts: readonly [number, number];
  fastingState: FastingState | null;
  onUpdateFastingState: (next: FastingState) => Promise<void>;
  canUndoWater: boolean;
  canUndoSteps: boolean;
  canUndoSleep: boolean;
  onAddWater: (deltaMl: number) => Promise<void>;
  onUndoWater: () => Promise<void>;
  onAddSteps: (deltaSteps: number) => Promise<void>;
  onUndoSteps: () => Promise<void>;
  onUndoSleep: () => Promise<void>;
  onToggleIncludeSteps: (next: boolean) => Promise<void>;
  onSetSleepHours: (hours: number | null) => Promise<void>;
  latestWeightKg: number | null;
  latestWeightDateLabel: string | null;
  targetWeightKg: number | null;
  onOpenWeightModal: () => void;
  error: string | null;
}

const SLEEP_PRESETS = [
  { hours: 6, label: '6h' },
  { hours: 7, label: '7h' },
  { hours: 7.5, label: '7h30' },
  { hours: 8, label: '8h' },
  { hours: 9, label: '9h' },
] as const;

const integerFormatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const decimalFormatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

function formatDayHeading(selectedDate: ISODateString, today: ISODateString): string {
  if (selectedDate === today) return 'Hoje';
  if (selectedDate === shiftISODate(today, -1)) return 'Ontem';
  const [year, month, day] = selectedDate.split('-').map(Number);
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' })
    .format(new Date(year, month - 1, day))
    .replace(/\.$/, '');
}

function formatFullPtBrDate(isoDate: ISODateString): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  }).format(new Date(year, month - 1, day));
}

function splitSleepHours(hours: number | null): { wholeHours: number; minutes: number } {
  if (hours === null || !Number.isFinite(hours) || hours <= 0) {
    return { wholeHours: 0, minutes: 0 };
  }
  const totalMinutes = Math.round(hours * 60);
  return {
    wholeHours: Math.floor(totalMinutes / 60),
    minutes: totalMinutes % 60,
  };
}

export function SimplifiedHabitsView({
  selectedDate,
  today,
  onSelectDate,
  record,
  waterGoalMl,
  sleepGoalHours,
  stepsGoal,
  stepsBurnedKcal,
  includeStepsInSummary,
  waterShortcutsMl,
  stepsShortcuts,
  fastingState,
  onUpdateFastingState,
  canUndoWater,
  canUndoSteps,
  canUndoSleep,
  onAddWater,
  onUndoWater,
  onAddSteps,
  onUndoSteps,
  onUndoSleep,
  onToggleIncludeSteps,
  onSetSleepHours,
  latestWeightKg,
  latestWeightDateLabel,
  targetWeightKg,
  onOpenWeightModal,
  error,
}: SimplifiedHabitsViewProps) {
  const dateInputRef = useRef<HTMLInputElement>(null);

  const isToday = selectedDate === today;
  const dayHeading = formatDayHeading(selectedDate, today);
  const fullDateLabel = formatFullPtBrDate(selectedDate);

  const waterMl = record?.waterMl ?? 0;
  const steps = record?.steps ?? 0;
  const sleepHours = record?.sleepHours ?? null;

  const waterPct = Math.min(100, Math.round((waterMl / Math.max(1, waterGoalMl)) * 100));
  const stepsPct = Math.min(100, Math.round((steps / Math.max(1, stepsGoal)) * 100));

  const { wholeHours: sleepWholeHours, minutes: sleepMinutes } = splitSleepHours(sleepHours);
  const sleepMet = sleepHours !== null && sleepHours >= sleepGoalHours;
  const sleepPct =
    sleepHours !== null
      ? Math.min(100, Math.round((sleepHours / Math.max(1, sleepGoalHours)) * 100))
      : 0;

  function handleAdjustSleepHours(deltaHours: number) {
    const baseHours = sleepHours === null ? 7 : sleepWholeHours;
    const baseMinutes = sleepHours === null ? 0 : sleepMinutes;
    const nextHours = Math.max(0, Math.min(24, baseHours + deltaHours));
    const nextMinutes = nextHours === 24 ? 0 : baseMinutes;
    const total = nextHours + nextMinutes / 60;
    void onSetSleepHours(total <= 0 ? null : total);
  }

  function handleAdjustSleepMinutes(deltaMinutes: number) {
    const baseTotal = sleepHours === null ? 7 * 60 : Math.round(sleepHours * 60);
    const nextTotal = Math.max(0, Math.min(24 * 60, baseTotal + deltaMinutes));
    void onSetSleepHours(nextTotal <= 0 ? null : nextTotal / 60);
  }

  return (
    <div className="container">
      <div className={styles.wrapper}>
        <InternalPageHeader title="Hábitos" streakRefreshKey={record?.updatedAt} />

        <div className={styles.subHeaderRow}>
          <nav className={styles.dateNav} aria-label="Selecionar data dos hábitos">
            <button
              type="button"
              className={styles.dateNavBtn}
              aria-label="Dia anterior"
              onClick={() => onSelectDate(shiftISODate(selectedDate, -1))}
            >
              <ChevronLeft size={19} aria-hidden="true" />
            </button>

            <div className={styles.dateTitleWrap}>
              <span className={styles.dateLabel} title={fullDateLabel}>
                {dayHeading}
              </span>
              <button
                type="button"
                className={styles.calendarTrigger}
                aria-label={`Selecionar data (${fullDateLabel})`}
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
                aria-label="Data dos hábitos"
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
              <ChevronRight size={19} aria-hidden="true" />
            </button>
          </nav>
        </div>

        {error && (
          <div className={styles.alertError} role="alert">
            {error}
          </div>
        )}

        {/* 1. Água */}
        <section className={`${styles.card} ${styles.cardWater}`} aria-labelledby="simple-water-heading">
          <div className={styles.cardTop}>
            <div className={styles.cardTitleGroup}>
              <span className={`${styles.iconWrap} ${styles.iconWater}`} aria-hidden="true">
                <WaterDropDuotoneIcon size={21} />
              </span>
              <h2 id="simple-water-heading" className={styles.cardTitle}>
                Água
              </h2>
            </div>
            <span className={styles.goalBadge}>
              Meta: {integerFormatter.format(waterGoalMl)} ml
            </span>
          </div>

          <div className={styles.valueRow}>
            <strong className={styles.bigValue}>
              {integerFormatter.format(waterMl)} <span className={styles.unitMuted}>ml</span>
            </strong>
            <span className={styles.pctText}>{waterPct}% da meta</span>
          </div>

          <div className={styles.track} aria-hidden="true">
            <div className={styles.fillEmerald} style={{ width: `${waterPct}%` }} />
          </div>

          <div className={styles.twoColBtns}>
            <button
              type="button"
              className={styles.primaryActionBtn}
              onClick={() => void onAddWater(waterShortcutsMl[0])}
            >
              {waterShortcutsMl[0] === 250
                ? '+ Copo (250 ml)'
                : waterShortcutsMl[0] === 500
                  ? '+ Garrafa (500 ml)'
                  : waterShortcutsMl[0] === 2000
                    ? '+ Galão (2 L)'
                    : `+ ${formatWaterShortcutLabel(waterShortcutsMl[0])}`}
            </button>
            <button
              type="button"
              className={styles.secondaryActionBtn}
              onClick={() => void onAddWater(waterShortcutsMl[1])}
            >
              {waterShortcutsMl[1] === 250
                ? '+ Copo (250 ml)'
                : waterShortcutsMl[1] === 500
                  ? '+ Garrafa (500 ml)'
                  : waterShortcutsMl[1] === 2000
                    ? '+ Galão (2 L)'
                    : `+ ${formatWaterShortcutLabel(waterShortcutsMl[1])}`}
            </button>
          </div>

          <div className={styles.cardFooterRight}>
            <button
              type="button"
              className={styles.undoBtn}
              disabled={!canUndoWater}
              aria-label="Desfazer último incremento de água"
              onClick={() => void onUndoWater()}
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>Desfazer último</span>
            </button>
          </div>
        </section>

        {/* 2. Passos */}
        <section className={`${styles.card} ${styles.cardSteps}`} aria-labelledby="simple-steps-heading">
          <div className={styles.cardTop}>
            <div className={styles.cardTitleGroup}>
              <span className={`${styles.iconWrap} ${styles.iconSteps}`} aria-hidden="true">
                <FootprintsPairIcon size={21} />
              </span>
              <h2 id="simple-steps-heading" className={styles.cardTitle}>
                Passos
              </h2>
            </div>
            <span className={styles.goalBadge}>
              Meta: {integerFormatter.format(stepsGoal)}
            </span>
          </div>

          <div className={styles.valueRow}>
            <strong className={styles.bigValue}>
              {integerFormatter.format(steps)} <span className={styles.unitMuted}>passos</span>
            </strong>
            <span className={styles.burnBadge}>{formatStepsBurnLabel(stepsBurnedKcal)}</span>
          </div>

          <div className={styles.track} aria-hidden="true">
            <div className={styles.fillEmerald} style={{ width: `${stepsPct}%` }} />
          </div>

          <div className={styles.twoColBtns}>
            <button
              type="button"
              className={styles.primaryActionBtn}
              onClick={() => void onAddSteps(stepsShortcuts[0])}
            >
              + {formatStepsShortcutLabel(stepsShortcuts[0])} passos
            </button>
            <button
              type="button"
              className={styles.secondaryActionBtn}
              onClick={() => void onAddSteps(stepsShortcuts[1])}
            >
              + {formatStepsShortcutLabel(stepsShortcuts[1])} passos
            </button>
          </div>

          <div className={styles.toggleRow}>
            <span className={styles.toggleLabel} id="simple-steps-summary-label">
              Somar gasto ao resumo diário
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={includeStepsInSummary}
              aria-labelledby="simple-steps-summary-label"
              className={`${styles.switchTrack} ${
                includeStepsInSummary ? styles.switchTrackOn : ''
              }`}
              onClick={() => void onToggleIncludeSteps(!includeStepsInSummary)}
            >
              <span className={styles.switchThumb} aria-hidden="true" />
            </button>
          </div>

          <div className={styles.cardFooterRight}>
            <button
              type="button"
              className={styles.undoBtn}
              disabled={!canUndoSteps}
              aria-label="Desfazer último incremento de passos"
              onClick={() => void onUndoSteps()}
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>Desfazer</span>
            </button>
          </div>
        </section>

        {/* 3. Sono */}
        <section className={`${styles.card} ${styles.cardSleep}`} aria-labelledby="simple-sleep-heading">
          <div className={styles.cardTop}>
            <div className={styles.cardTitleGroup}>
              <span className={`${styles.iconWrap} ${styles.iconSleep}`} aria-hidden="true">
                <SleepMoonDuotoneIcon size={21} />
              </span>
              <h2 id="simple-sleep-heading" className={styles.cardTitle}>
                Sono
              </h2>
            </div>
            <span className={styles.goalBadge}>
              Meta: {sleepGoalHours.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}h
            </span>
          </div>

          <div className={styles.valueRow}>
            <strong className={styles.bigValue}>{formatSleepDuration(sleepHours)}</strong>
            <span className={sleepMet ? styles.statusSuccess : styles.pctText}>
              {sleepHours === null
                ? 'Sem registro'
                : sleepMet
                  ? 'Meta atingida · Sono bom'
                  : `${sleepPct}% da meta`}
            </span>
          </div>

          <div className={styles.sleepSteppersGrid} role="group" aria-label="Escolher horas e minutos de sono">
            <div className={styles.sleepStepper}>
              <button
                type="button"
                className={styles.stepperCircleBtn}
                aria-label="Diminuir 1 hora de sono"
                disabled={sleepHours !== null && sleepWholeHours <= 0}
                onClick={() => handleAdjustSleepHours(-1)}
              >
                −
              </button>
              <span className={styles.stepperValue}>
                {sleepHours === null ? '0' : sleepWholeHours} h
              </span>
              <button
                type="button"
                className={styles.stepperCircleBtn}
                aria-label="Aumentar 1 hora de sono"
                disabled={sleepWholeHours >= 24}
                onClick={() => handleAdjustSleepHours(1)}
              >
                +
              </button>
            </div>

            <div className={styles.sleepStepper}>
              <button
                type="button"
                className={styles.stepperCircleBtn}
                aria-label="Diminuir 5 minutos de sono"
                disabled={sleepHours !== null && sleepHours <= 0}
                onClick={() => handleAdjustSleepMinutes(-5)}
              >
                −
              </button>
              <span className={styles.stepperValue}>{sleepMinutes} min</span>
              <button
                type="button"
                className={styles.stepperCircleBtn}
                aria-label="Aumentar 5 minutos de sono"
                disabled={sleepWholeHours >= 24}
                onClick={() => handleAdjustSleepMinutes(5)}
              >
                +
              </button>
            </div>
          </div>

          <div
            className={styles.sleepPresetsRow}
            role="group"
            aria-label="Atalhos rápidos de duração do sono"
          >
            {SLEEP_PRESETS.map((preset) => {
              const isActive =
                sleepHours !== null && Math.abs(sleepHours - preset.hours) < 0.01;
              return (
                <button
                  key={preset.label}
                  type="button"
                  aria-pressed={isActive}
                  aria-label={`Registrar ${preset.label} de sono`}
                  className={`${styles.sleepPresetPill} ${
                    isActive ? styles.sleepPresetPillActive : ''
                  }`}
                  onClick={() => void onSetSleepHours(preset.hours)}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
          <div className={styles.cardFooterRight}>
            <button
              type="button"
              className={styles.undoBtn}
              disabled={!canUndoSleep}
              aria-label="Desfazer última alteração de sono"
              onClick={() => void onUndoSleep()}
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>Desfazer</span>
            </button>
          </div>
        </section>

        {/* 4. Peso Corporal */}
        <section className={`${styles.card} ${styles.cardWeight}`} aria-labelledby="simple-weight-heading">
          <div className={styles.cardTop}>
            <div className={styles.cardTitleGroup}>
              <span className={`${styles.iconWrap} ${styles.iconWeight}`} aria-hidden="true">
                <WeightScaleDuotoneIcon size={21} />
              </span>
              <h2 id="simple-weight-heading" className={styles.cardTitle}>
                Peso Corporal
              </h2>
            </div>
            {targetWeightKg !== null && (
              <span className={styles.goalBadge}>
                Meta: {decimalFormatter.format(targetWeightKg)} kg
              </span>
            )}
          </div>

          <div className={styles.valueRow}>
            <strong className={styles.bigValue}>
              {latestWeightKg !== null ? (
                <>
                  {decimalFormatter.format(latestWeightKg)}{' '}
                  <span className={styles.unitMuted}>kg</span>
                </>
              ) : (
                '—'
              )}
            </strong>
            <span className={styles.pctText}>
              {latestWeightDateLabel
                ? `Último: ${latestWeightDateLabel}`
                : latestWeightKg !== null
                  ? 'Peso do perfil'
                  : 'Nenhuma medição ainda'}
            </span>
          </div>

          <button
            type="button"
            className={styles.weightActionBtn}
            onClick={onOpenWeightModal}
          >
            <Plus size={18} aria-hidden="true" />
            <span>Registrar peso</span>
          </button>
        </section>

        {/* 5. Jejum Intermitente */}
        <FastingHabitCard
          fastingState={fastingState}
          simplifiedMode
          onUpdateFastingState={onUpdateFastingState}
        />
      </div>
    </div>
  );
}
