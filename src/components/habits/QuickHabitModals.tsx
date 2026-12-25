import { useState, type FormEvent } from 'react';
import { Minus, Plus } from 'lucide-react';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { Button, Modal } from '@/components/ui';
import { formatStepsShortcutLabel } from '@/domain/types';
import { triggerHaptic } from '@/shared/haptics';
import styles from './QuickHabitModals.module.css';

const SLEEP_SHORTCUTS = [
  { hours: 6, label: '6h' },
  { hours: 7, label: '7h' },
  { hours: 7.5, label: '7h30' },
  { hours: 8, label: '8h' },
  { hours: 9, label: '9h' },
] as const;

const integerFormatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const decimalFormatter = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

function splitSleepToInputs(hours: number | null): { hoursStr: string; minutesStr: string } {
  if (hours === null || !Number.isFinite(hours) || hours <= 0) {
    return { hoursStr: '', minutesStr: '' };
  }
  const totalMinutes = Math.round(hours * 60);
  const wholeHours = Math.floor(totalMinutes / 60);
  const remainingMinutes = totalMinutes % 60;
  return {
    hoursStr: String(wholeHours),
    minutesStr: String(remainingMinutes),
  };
}

function parseLocalizedNumber(raw: string): number {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized) return Number.NaN;
  return Number(normalized);
}

export interface QuickSleepModalProps {
  sleepHours: number | null;
  sleepTargetHours: number;
  onSaveSleep: (hours: number | null) => Promise<void>;
  onClose: () => void;
  saving: boolean;
  error: string | null;
  subtitle?: string;
}

export function QuickSleepModal({
  sleepHours,
  sleepTargetHours,
  onSaveSleep,
  onClose,
  saving,
  error,
  subtitle,
}: QuickSleepModalProps) {
  const initial = splitSleepToInputs(sleepHours);
  const [hoursInput, setHoursInput] = useState(initial.hoursStr);
  const [minutesInput, setMinutesInput] = useState(initial.minutesStr);
  const [localError, setLocalError] = useState<string | null>(null);

  const displayedError = localError ?? error;

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError(null);
    const trimmedHours = hoursInput.trim();
    const trimmedMinutes = minutesInput.trim();
    if (trimmedHours === '' && trimmedMinutes === '') {
      void onSaveSleep(null);
      return;
    }

    const parsedHours = trimmedHours === '' ? 0 : Number(trimmedHours);
    const parsedMinutes = trimmedMinutes === '' ? 0 : Number(trimmedMinutes);

    if (
      !Number.isInteger(parsedHours) ||
      !Number.isInteger(parsedMinutes) ||
      parsedHours < 0 ||
      parsedHours > 24 ||
      parsedMinutes < 0 ||
      parsedMinutes > 59 ||
      (parsedHours === 24 && parsedMinutes > 0)
    ) {
      setLocalError('Informe horas inteiras entre 0 e 24 e minutos entre 0 e 59.');
      return;
    }

    const decimalHours = parsedHours + parsedMinutes / 60;
    void onSaveSleep(decimalHours <= 0 ? null : decimalHours);
  }

  return (
    <Modal
      title="Sono"
      subtitle={subtitle}
      size="sm"
      mobileMode="sheet"
      closeLabel="Fechar registro de sono"
      onClose={onClose}
    >
      <form className={styles.form} onSubmit={handleFormSubmit} noValidate>
        {displayedError && (
          <div className={styles.errorBox} role="alert">
            {displayedError}
          </div>
        )}

        <div className={styles.heroCenterBlock}>
          <span className={styles.heroGoalCaption}>
            Meta: {sleepTargetHours.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}h
          </span>

          <div className={styles.sleepHeroRow}>
            <div className={styles.heroNumberUnitPair}>
              <input
                type="number"
                aria-label="Horas"
                inputMode="numeric"
                min={0}
                max={24}
                step={1}
                placeholder="7"
                className={styles.sleepHeroInput}
                value={hoursInput}
                onChange={(e) => {
                  setLocalError(null);
                  setHoursInput(e.target.value);
                }}
              />
              <span className={styles.heroUnit}>h</span>
            </div>

            <div className={styles.heroNumberUnitPair}>
              <input
                type="number"
                aria-label="Minutos"
                inputMode="numeric"
                min={0}
                max={59}
                step={5}
                placeholder="00"
                className={styles.sleepHeroInput}
                value={minutesInput}
                onChange={(e) => {
                  setLocalError(null);
                  setMinutesInput(e.target.value);
                }}
              />
              <span className={styles.heroUnit}>min</span>
            </div>
          </div>
        </div>

        <div className={styles.sleepPresetGrid} role="group" aria-label="Atalhos de sono">
          {SLEEP_SHORTCUTS.map((preset) => {
            const isActive =
              sleepHours !== null && Math.abs(sleepHours - preset.hours) < 0.01;
            return (
              <button
                key={preset.label}
                type="button"
                disabled={saving}
                className={`${styles.presetPill} ${isActive ? styles.presetPillActive : ''}`}
                onClick={() => {
                  triggerHaptic('light');
                  void onSaveSleep(preset.hours);
                }}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className={styles.footer}>
          <div className={styles.footerActions}>
            {sleepHours !== null && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={saving}
                onClick={() => void onSaveSleep(null)}
              >
                Limpar
              </Button>
            )}
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? 'Salvando...' : 'Salvar'}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

export interface QuickStepsModalProps {
  steps: number;
  stepsTarget: number;
  stepsInput: string;
  stepsShortcuts?: readonly [number, number];
  onStepsInputChange: (value: string) => void;
  onQuickDelta: (delta: number) => Promise<void>;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
  saving: boolean;
  error: string | null;
  subtitle?: string;
}

export function QuickStepsModal({
  steps,
  stepsTarget,
  stepsInput,
  stepsShortcuts,
  onStepsInputChange,
  onQuickDelta,
  onSubmit,
  onClose,
  saving,
  error,
  subtitle,
}: QuickStepsModalProps) {
  const { stepsQuickShortcuts } = useUiPreferences();
  const resolvedShortcuts = stepsShortcuts ?? stepsQuickShortcuts;
  function stepBy(delta: number) {
    triggerHaptic('light');
    const parsed = parseLocalizedNumber(stepsInput);
    const base = Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : Math.max(0, steps);
    const next = Math.max(0, Math.min(200000, base + delta));
    onStepsInputChange(String(next));
  }

  return (
    <Modal
      title="Passos"
      subtitle={subtitle}
      size="sm"
      mobileMode="sheet"
      closeLabel="Fechar atualização de passos"
      onClose={onClose}
    >
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        {error && (
          <div className={styles.errorBox} role="alert">
            {error}
          </div>
        )}

        <div className={styles.heroCenterBlock}>
          <span className={styles.heroGoalCaption}>
            Meta: {integerFormatter.format(stepsTarget)}
          </span>

          <div className={styles.heroStepperRow}>
            <button
              type="button"
              className={styles.stepperCircleBtn}
              aria-label="Diminuir 500 passos"
              disabled={saving}
              onClick={() => stepBy(-500)}
            >
              <Minus size={18} aria-hidden="true" />
            </button>

            <div className={styles.heroValueColumn}>
              <input
                type="number"
                aria-label="Total de passos"
                inputMode="numeric"
                min={0}
                max={200000}
                step={100}
                placeholder="0"
                className={styles.stepsHeroInput}
                value={stepsInput}
                onChange={(e) => onStepsInputChange(e.target.value)}
              />
              <span className={styles.heroReadoutSub}>{integerFormatter.format(steps)} passos</span>
            </div>

            <button
              type="button"
              className={styles.stepperCircleBtn}
              aria-label="Aumentar 500 passos"
              disabled={saving}
              onClick={() => stepBy(500)}
            >
              <Plus size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className={styles.stepsShortcutGrid} role="group" aria-label="Atalhos de passos">
          <button
            type="button"
            disabled={saving}
            className={styles.stepShortcutBtn}
            onClick={() => {
              triggerHaptic('light');
              void onQuickDelta(resolvedShortcuts[0]);
            }}
          >
            +{formatStepsShortcutLabel(resolvedShortcuts[0])}
          </button>
          <button
            type="button"
            disabled={saving}
            className={styles.stepShortcutBtn}
            onClick={() => {
              triggerHaptic('light');
              void onQuickDelta(resolvedShortcuts[1]);
            }}
          >
            +{formatStepsShortcutLabel(resolvedShortcuts[1])}
          </button>
        </div>

        <div className={styles.footer}>
          <div className={styles.footerActions}>
            <Button type="button" size="sm" variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? 'Salvando...' : 'Salvar'}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

export interface QuickWeightModalProps {
  currentWeightKg: number | null;
  targetWeightKg?: number | null;
  weightInput: string;
  weightNotes?: string;
  onWeightInputChange: (value: string) => void;
  onWeightNotesChange?: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
  saving: boolean;
  error: string | null;
  subtitle?: string;
}

export function QuickWeightModal({
  currentWeightKg,
  targetWeightKg = null,
  weightInput,
  onWeightInputChange,
  onSubmit,
  onClose,
  saving,
  error,
  subtitle,
}: QuickWeightModalProps) {
  function stepWeightBy(delta: number) {
    triggerHaptic('light');
    const parsed = parseLocalizedNumber(weightInput);
    const fallback = currentWeightKg ?? targetWeightKg ?? 70;
    const base = Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
    const next = Math.max(25, Math.min(350, Math.round((base + delta) * 10) / 10));
    onWeightInputChange(next.toFixed(1));
  }

  return (
    <Modal
      title="Peso"
      subtitle={subtitle}
      size="sm"
      mobileMode="sheet"
      closeLabel="Fechar registro de peso"
      onClose={onClose}
    >
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        {error && (
          <div className={styles.errorBox} role="alert">
            {error}
          </div>
        )}

        <div className={styles.heroCenterBlock}>
          {targetWeightKg !== null && (
            <span className={styles.heroGoalCaption}>
              Meta: {decimalFormatter.format(targetWeightKg)} kg
            </span>
          )}

          <div className={styles.heroStepperRow}>
            <button
              type="button"
              className={styles.stepperCircleBtn}
              aria-label="Diminuir 0,1 kg"
              disabled={saving}
              onClick={() => stepWeightBy(-0.1)}
            >
              <Minus size={18} aria-hidden="true" />
            </button>

            <div className={styles.heroNumberUnitPair}>
              <input
                type="number"
                aria-label="Peso"
                inputMode="decimal"
                min={25}
                max={350}
                step="0.1"
                placeholder="70,0"
                className={styles.weightHeroInput}
                value={weightInput}
                onChange={(e) => onWeightInputChange(e.target.value)}
                required
              />
              <span className={styles.heroUnit}>kg</span>
            </div>

            <button
              type="button"
              className={styles.stepperCircleBtn}
              aria-label="Aumentar 0,1 kg"
              disabled={saving}
              onClick={() => stepWeightBy(0.1)}
            >
              <Plus size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className={styles.footer}>
          <div className={styles.footerActions}>
            <Button type="button" size="sm" variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? 'Salvando...' : 'Salvar medição'}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
