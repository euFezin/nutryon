import { memo, useEffect, useMemo, useState } from 'react';
import { ChevronDown, Flame, Pencil, Sparkles, Square, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { FastingHourglassDuotoneIcon } from '@/components/icons/NutryonIcons';
import { Button } from '@/components/ui';
import {
  cancelFastingSessionState,
  computeActiveFastProgress,
  createDefaultFastingState,
  finishFastingSessionState,
  formatFastingClock,
  formatFastingDurationShort,
  getFastingProtocolMeta,
} from '@/domain/habits/intermittentFasting';
import type { ActiveFastingSession, FastingState } from '@/domain/types';
import { triggerHaptic } from '@/shared/haptics';
import styles from './FastingHabitCard.module.css';

export interface FastingHabitCardProps {
  fastingState: FastingState | null;
  simplifiedMode?: boolean;
  onUpdateFastingState: (next: FastingState) => Promise<void>;
}

function formatClockTime(ms: number): string {
  const date = new Date(ms);
  const now = new Date();
  const hhmm = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) return `Hoje às ${hhmm}`;
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const isTomorrow =
    date.getFullYear() === tomorrow.getFullYear() &&
    date.getMonth() === tomorrow.getMonth() &&
    date.getDate() === tomorrow.getDate();
  if (isTomorrow) return `Amanhã às ${hhmm}`;
  return `${date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} às ${hhmm}`;
}

function formatHistoryDate(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '—';
  const date = new Date(ms);
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace(/\.$/, '');
}

const FastingClockPanel = memo(function FastingClockPanel({
  activeSession,
  simplifiedMode = false,
  saving,
  onEdit,
  onFinish,
  onCancel,
}: {
  activeSession: ActiveFastingSession;
  simplifiedMode?: boolean;
  saving: boolean;
  onEdit: () => void;
  onFinish: () => void;
  onCancel: () => void;
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeSession.id, activeSession.startedAtIso, activeSession.targetHours]);

  const progress = useMemo(
    () => computeActiveFastProgress(activeSession.startedAtIso, activeSession.targetHours, nowMs),
    [activeSession.startedAtIso, activeSession.targetHours, nowMs],
  );

  const phaseAccent =
    simplifiedMode &&
    (progress.phase.id === 'stabilization' || progress.phase.id === 'lipolysis')
      ? 'var(--color-brand-primary)'
      : progress.phase.accentColor;

  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const pctRatio = Math.max(0, Math.min(100, progress.progressPct)) / 100;
  const startMs = Date.parse(activeSession.startedAtIso);

  return (
    <div className={styles.activeBody}>
      <div className={styles.timerRow}>
        <div
          className={styles.ringWrap}
          aria-label={
            progress.isScheduled
              ? 'Jejum agendado aguardando início'
              : `Progresso do jejum: ${progress.progressPct}%`
          }
        >
          <svg className={styles.ringSvg} viewBox="0 0 100 100" aria-hidden="true">
            <circle cx={50} cy={50} r={ringRadius} className={styles.ringTrack} />
            <circle
              cx={50}
              cy={50}
              r={ringRadius}
              className={styles.ringProgress}
              stroke={progress.isScheduled ? '#38bdf8' : phaseAccent}
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringCircumference * (1 - pctRatio)}
              transform="rotate(-90 50 50)"
            />
          </svg>
          <div className={styles.ringCenter}>
            <strong className={styles.ringPct}>
              {progress.isScheduled ? 'Ag.' : `${progress.progressPct}%`}
            </strong>
          </div>
        </div>

        <div className={styles.timerStats}>
          <span className={styles.timerEyebrow}>
            {progress.isScheduled ? 'Começa em' : 'Tempo decorrido'}
          </span>
          <strong className={styles.clockText} aria-live="off">
            {progress.isScheduled
              ? formatFastingClock(progress.startsInMs)
              : formatFastingClock(progress.elapsedMs)}
          </strong>
          <span className={styles.remainingText}>
            {progress.isScheduled
              ? `Início em ${formatClockTime(Number.isFinite(startMs) ? startMs : nowMs)}`
              : progress.completedTarget
                ? `Meta atingida · +${formatFastingClock(progress.overtimeMs)} extra`
                : `Faltam ${formatFastingClock(progress.remainingMs)}`}
          </span>
        </div>
      </div>

      <div className={styles.metaStrip}>
        {!progress.isScheduled && (
          <span
            className={styles.phasePill}
            style={{ borderColor: phaseAccent, color: phaseAccent }}
          >
            <Flame size={12} aria-hidden="true" />
            <span>{progress.phase.label}</span>
          </span>
        )}
        <span className={styles.endPrediction}>
          Término previsto: <strong>{formatClockTime(progress.estimatedEndMs)}</strong>
        </span>
      </div>

      <div className={styles.actionRow}>
        <Button
          type="button"
          size="sm"
          className={styles.startBtn}
          disabled={saving}
          onClick={onEdit}
        >
          <Pencil size={14} aria-hidden="true" />
          <span>Editar jejum</span>
        </Button>
        <button
          type="button"
          className={styles.retroBtn}
          disabled={saving}
          onClick={onFinish}
        >
          <Square size={13} aria-hidden="true" />
          <span>Encerrar</span>
        </button>
        <button
          type="button"
          className={styles.cancelBtn}
          disabled={saving}
          onClick={onCancel}
        >
          <X size={14} aria-hidden="true" />
          <span>Cancelar</span>
        </button>
      </div>
    </div>
  );
});

export function FastingHabitCard({
  fastingState,
  simplifiedMode = false,
  onUpdateFastingState,
}: FastingHabitCardProps) {
  const navigate = useNavigate();
  const state = fastingState ?? createDefaultFastingState();
  const activeSession = state.activeSession;

  const [historyOpen, setHistoryOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const activeProtocolMeta = activeSession
    ? getFastingProtocolMeta(activeSession.protocolId)
    : null;

  async function handleFinishFast() {
    if (saving || !activeSession) return;
    setSaving(true);
    try {
      triggerHaptic('success');
      const next = finishFastingSessionState(state, new Date().toISOString());
      await onUpdateFastingState(next);
    } finally {
      setSaving(false);
    }
  }

  async function handleCancelFast() {
    if (saving || !activeSession) return;
    setSaving(true);
    try {
      triggerHaptic('light');
      const next = cancelFastingSessionState(state);
      await onUpdateFastingState(next);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      id="jejum"
      className={`${styles.card} ${simplifiedMode ? styles.cardSimplified : ''}`}
      aria-labelledby="habit-fasting-title"
    >
      <div className={styles.cardTop}>
        <div className={styles.cardTitleGroup}>
          <span className={styles.cardIcon} aria-hidden="true">
            <FastingHourglassDuotoneIcon size={20} />
          </span>
          <h2 id="habit-fasting-title" className={styles.cardTitle}>
            Jejum Intermitente
          </h2>
        </div>

        {activeSession && activeProtocolMeta && (
          <span className={styles.protocolChipStatic}>
            {activeProtocolMeta.label} ({activeSession.targetHours}h) ·{' '}
            {activeProtocolMeta.difficultyTier}
          </span>
        )}
      </div>

      {activeSession ? (
        <FastingClockPanel
          activeSession={activeSession}
          simplifiedMode={simplifiedMode}
          saving={saving}
          onEdit={() => navigate('/jejum/configurar?mode=edit')}
          onFinish={() => void handleFinishFast()}
          onCancel={() => void handleCancelFast()}
        />
      ) : (
        <div className={styles.idleBody}>
          <Button
            type="button"
            size="sm"
            className={styles.startBtnFull}
            onClick={() => navigate('/jejum/configurar')}
          >
            <Sparkles size={15} aria-hidden="true" />
            <span>Descobrir meu protocolo ideal em 3 perguntas</span>
          </Button>
        </div>
      )}

      {state.history.length > 0 && (
        <div className={styles.historyWrap}>
          <button
            type="button"
            className={styles.historyTrigger}
            aria-expanded={historyOpen}
            onClick={() => setHistoryOpen((prev) => !prev)}
          >
            <ChevronDown
              size={15}
              aria-hidden="true"
              className={`${styles.chevron} ${historyOpen ? styles.chevronOpen : ''}`}
            />
            <span>Histórico recente ({state.history.length})</span>
          </button>

          {historyOpen && (
            <ul className={styles.historyList}>
              {state.history.slice(0, 5).map((entry) => (
                <li key={entry.id} className={styles.historyRow}>
                  <div className={styles.historyLeft}>
                    <strong className={styles.historyProto}>
                      {getFastingProtocolMeta(entry.protocolId).label} ({entry.targetHours}h)
                    </strong>
                    <span className={styles.historyDate}>{formatHistoryDate(entry.endedAtIso)}</span>
                  </div>
                  <div className={styles.historyRight}>
                    <strong className={styles.historyDuration}>
                      {formatFastingDurationShort(entry.durationMinutes)}
                    </strong>
                    <span
                      className={`${styles.historyStatus} ${
                        entry.completedTarget ? styles.historyDone : styles.historyPartial
                      }`}
                    >
                      {entry.completedTarget ? 'Meta batida' : 'Encerrado antes'}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
