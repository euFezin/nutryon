import { useState, type FormEvent } from 'react';
import { Moon, Scale } from 'lucide-react';
import { Link } from 'react-router-dom';
import { FootprintsPairIcon } from '@/components/icons/NutryonIcons';
import { Button, Input, Modal } from '@/components/ui';
import { formatSleepDuration } from '@/domain/habits/habitMetricsCalculator';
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
  subtitle = 'Selecione um atalho ou informe horas e minutos.',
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
      title="Registrar sono"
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

        <div className={styles.contextStrip}>
          <div className={styles.contextLeft}>
            <span className={`${styles.iconBadge} ${styles.iconSleep}`} aria-hidden="true">
              <Moon size={19} />
            </span>
            <div className={styles.contextText}>
              <span className={styles.contextCaption}>Registro atual</span>
              <strong className={styles.contextValue}>
                {sleepHours !== null ? formatSleepDuration(sleepHours) : 'Sem registro'}
              </strong>
            </div>
          </div>
          <span className={styles.goalPill}>
            Meta: {sleepTargetHours.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}h
          </span>
        </div>

        <span className={styles.sectionLabel}>Atalhos rápidos</span>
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
                onClick={() => void onSaveSleep(preset.hours)}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <span className={styles.sectionLabel}>Duração exata</span>
        <div className={styles.sleepDualGrid}>
          <Input
            label="Horas"
            type="number"
            min={0}
            max={24}
            step={1}
            unit="h"
            placeholder="7"
            value={hoursInput}
            onChange={(e) => {
              setLocalError(null);
              setHoursInput(e.target.value);
            }}
          />
          <Input
            label="Minutos"
            type="number"
            min={0}
            max={59}
            step={5}
            unit="min"
            placeholder="30"
            value={minutesInput}
            onChange={(e) => {
              setLocalError(null);
              setMinutesInput(e.target.value);
            }}
          />
        </div>

        <div className={styles.footer}>
          <Link to="/habitos#sono" className={styles.footerLink}>
            Abrir página de Hábitos →
          </Link>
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
  onStepsInputChange,
  onQuickDelta,
  onSubmit,
  onClose,
  saving,
  error,
  subtitle = 'Some rapidamente ou defina o total do dia.',
}: QuickStepsModalProps) {
  return (
    <Modal
      title="Atualizar passos"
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

        <div className={styles.contextStrip}>
          <div className={styles.contextLeft}>
            <span className={`${styles.iconBadge} ${styles.iconSteps}`} aria-hidden="true">
              <FootprintsPairIcon size={20} />
            </span>
            <div className={styles.contextText}>
              <span className={styles.contextCaption}>Total atual</span>
              <strong className={styles.contextValue}>
                {integerFormatter.format(steps)} passos
              </strong>
            </div>
          </div>
          <span className={styles.goalPill}>Meta: {integerFormatter.format(stepsTarget)}</span>
        </div>

        <span className={styles.sectionLabel}>Somar passos</span>
        <div className={styles.stepsShortcutGrid} role="group" aria-label="Atalhos de passos">
          <button
            type="button"
            disabled={saving}
            className={styles.stepShortcutBtn}
            onClick={() => void onQuickDelta(1000)}
          >
            +1.000
          </button>
          <button
            type="button"
            disabled={saving}
            className={styles.stepShortcutBtn}
            onClick={() => void onQuickDelta(2500)}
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
          placeholder="Ex.: 8000"
          value={stepsInput}
          onChange={(e) => onStepsInputChange(e.target.value)}
        />

        <div className={styles.footer}>
          <Link to="/habitos#passos" className={styles.footerLink}>
            Abrir página de Hábitos →
          </Link>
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
  weightNotes: string;
  onWeightInputChange: (value: string) => void;
  onWeightNotesChange: (value: string) => void;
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
  weightNotes,
  onWeightInputChange,
  onWeightNotesChange,
  onSubmit,
  onClose,
  saving,
  error,
  subtitle = 'Registre sua medição corporal.',
}: QuickWeightModalProps) {
  return (
    <Modal
      title="Registrar peso"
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

        <div className={styles.contextStrip}>
          <div className={styles.contextLeft}>
            <span className={`${styles.iconBadge} ${styles.iconWeight}`} aria-hidden="true">
              <Scale size={19} />
            </span>
            <div className={styles.contextText}>
              <span className={styles.contextCaption}>Último peso</span>
              <strong className={styles.contextValue}>
                {currentWeightKg !== null
                  ? `${decimalFormatter.format(currentWeightKg)} kg`
                  : 'Sem medição'}
              </strong>
            </div>
          </div>
          {targetWeightKg !== null && (
            <span className={styles.goalPill}>
              Meta: {decimalFormatter.format(targetWeightKg)} kg
            </span>
          )}
        </div>

        <div className={styles.inputsStack}>
          <Input
            label="Peso"
            type="number"
            min={25}
            max={350}
            step="0.1"
            unit="kg"
            placeholder="Ex.: 76,4"
            value={weightInput}
            onChange={(e) => onWeightInputChange(e.target.value)}
            required
          />

          <Input
            label="Observação (opcional)"
            type="text"
            maxLength={240}
            placeholder="Ex.: Pesagem em jejum"
            value={weightNotes}
            onChange={(e) => onWeightNotesChange(e.target.value)}
          />
        </div>

        <div className={styles.footer}>
          <Link to="/evolucao" className={styles.footerLink}>
            Ver evolução completa →
          </Link>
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
