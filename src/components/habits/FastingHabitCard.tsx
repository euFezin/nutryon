import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Clock, Flame, Play, Settings2, Square, X } from 'lucide-react';
import { Button, Modal } from '@/components/ui';
import {
  FASTING_PROTOCOLS,
  cancelFastingSessionState,
  computeActiveFastProgress,
  createDefaultFastingState,
  finishFastingSessionState,
  formatFastingClock,
  formatFastingDurationShort,
  getFastingProtocolMeta,
  resolveProtocolTargetHours,
  startFastingSessionState,
} from '@/domain/habits/intermittentFasting';
import type { FastingProtocolId, FastingState } from '@/domain/types';
import { triggerHaptic } from '@/shared/haptics';
import styles from './FastingHabitCard.module.css';

export interface FastingHabitCardProps {
  fastingState: FastingState | null;
  simplifiedMode?: boolean;
  onUpdateFastingState: (next: FastingState) => Promise<void>;
}

const START_OFFSET_PRESETS = [
  { label: 'Agora', minutesAgo: 0 },
  { label: 'Há 30 min', minutesAgo: 30 },
  { label: 'Há 1h', minutesAgo: 60 },
  { label: 'Há 2h', minutesAgo: 120 },
  { label: 'Há 4h', minutesAgo: 240 },
] as const;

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

function toLocalDateTimeInput(dateMs: number): string {
  const d = new Date(dateMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function FastingHabitCard({
  fastingState,
  simplifiedMode = false,
  onUpdateFastingState,
}: FastingHabitCardProps) {
  const state = fastingState ?? createDefaultFastingState();
  const activeSession = state.activeSession;

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [setupOpen, setSetupOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [draftProtocol, setDraftProtocol] = useState<FastingProtocolId>(state.selectedProtocolId);
  const [draftCustomHours, setDraftCustomHours] = useState<number>(state.customTargetHours || 16);
  const [draftStartInput, setDraftStartInput] = useState<string>(() => toLocalDateTimeInput(Date.now()));

  useEffect(() => {
    if (!activeSession) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeSession]);

  const activeProtocolMeta = getFastingProtocolMeta(
    activeSession ? activeSession.protocolId : state.selectedProtocolId,
  );
  const idleTargetHours = resolveProtocolTargetHours(
    state.selectedProtocolId,
    state.customTargetHours,
  );

  const progress = useMemo(() => {
    if (!activeSession) return null;
    return computeActiveFastProgress(activeSession.startedAtIso, activeSession.targetHours, nowMs);
  }, [activeSession, nowMs]);

  function openSetupModal() {
    setDraftProtocol(state.selectedProtocolId);
    setDraftCustomHours(state.customTargetHours || 16);
    setDraftStartInput(toLocalDateTimeInput(Date.now()));
    setSetupOpen(true);
  }

  async function handleQuickStart() {
    if (saving) return;
    setSaving(true);
    try {
      triggerHaptic('success');
      const next = startFastingSessionState(state, {
        protocolId: state.selectedProtocolId,
        customTargetHours: state.customTargetHours,
      });
      await onUpdateFastingState(next);
    } finally {
      setSaving(false);
    }
  }

  async function handleStartFromSetup() {
    if (saving) return;
    setSaving(true);
    try {
      const parsedStart = Date.parse(draftStartInput);
      const safeStartIso =
        Number.isFinite(parsedStart) && parsedStart <= Date.now()
          ? new Date(parsedStart).toISOString()
          : new Date().toISOString();

      triggerHaptic('success');
      const next = startFastingSessionState(state, {
        protocolId: draftProtocol,
        customTargetHours: draftCustomHours,
        startedAtIso: safeStartIso,
      });
      await onUpdateFastingState(next);
      setSetupOpen(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveProtocolOnly() {
    if (saving) return;
    setSaving(true);
    try {
      const clampedCustom = Math.round(Math.min(48, Math.max(8, draftCustomHours || 16)));
      await onUpdateFastingState({
        ...state,
        selectedProtocolId: draftProtocol,
        customTargetHours: clampedCustom,
      });
      setSetupOpen(false);
    } finally {
      setSaving(false);
    }
  }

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

  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const pctRatio = progress ? Math.max(0, Math.min(100, progress.progressPct)) / 100 : 0;

  return (
    <section
      className={`${styles.card} ${simplifiedMode ? styles.cardSimplified : ''}`}
      aria-labelledby="habit-fasting-title"
    >
      <div className={styles.cardTop}>
        <div className={styles.cardTitleGroup}>
          <span className={styles.cardIcon} aria-hidden="true">
            <Clock size={19} />
          </span>
          <h2 id="habit-fasting-title" className={styles.cardTitle}>
            Jejum Intermitente
          </h2>
        </div>

        <button
          type="button"
          className={styles.protocolChipBtn}
          onClick={openSetupModal}
          disabled={saving || Boolean(activeSession)}
          aria-label={`Protocolo ${activeProtocolMeta.label} (${activeSession ? activeSession.targetHours : idleTargetHours} horas)`}
        >
          <Settings2 size={13} aria-hidden="true" />
          <span>
            {activeProtocolMeta.label} ({activeSession ? activeSession.targetHours : idleTargetHours}h)
          </span>
        </button>
      </div>

      {activeSession && progress ? (
        <div className={styles.activeBody}>
          <div className={styles.timerRow}>
            <div className={styles.ringWrap} aria-label={`Progresso do jejum: ${progress.progressPct}%`}>
              <svg className={styles.ringSvg} viewBox="0 0 100 100" aria-hidden="true">
                <circle cx={50} cy={50} r={ringRadius} className={styles.ringTrack} />
                <circle
                  cx={50}
                  cy={50}
                  r={ringRadius}
                  className={styles.ringProgress}
                  stroke={progress.phase.accentColor}
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringCircumference * (1 - pctRatio)}
                  transform="rotate(-90 50 50)"
                />
              </svg>
              <div className={styles.ringCenter}>
                <strong className={styles.ringPct}>{progress.progressPct}%</strong>
              </div>
            </div>

            <div className={styles.timerStats}>
              <span className={styles.timerEyebrow}>Tempo decorrido</span>
              <strong className={styles.clockText} aria-live="off">
                {formatFastingClock(progress.elapsedMs)}
              </strong>
              <span className={styles.remainingText}>
                {progress.completedTarget
                  ? `Meta atingida · +${formatFastingClock(progress.overtimeMs)} extra`
                  : `Faltam ${formatFastingClock(progress.remainingMs)}`}
              </span>
            </div>
          </div>

          <div className={styles.metaStrip}>
            <span
              className={styles.phasePill}
              style={{ borderColor: progress.phase.accentColor, color: progress.phase.accentColor }}
            >
              <Flame size={12} aria-hidden="true" />
              <span>{progress.phase.label}</span>
            </span>
            <span className={styles.endPrediction}>
              Término previsto: <strong>{formatClockTime(progress.estimatedEndMs)}</strong>
            </span>
          </div>

          <div className={styles.actionRow}>
            <Button
              type="button"
              size="sm"
              className={styles.finishBtn}
              disabled={saving}
              onClick={() => void handleFinishFast()}
            >
              <Square size={14} aria-hidden="true" />
              <span>Encerrar jejum</span>
            </Button>
            <button
              type="button"
              className={styles.cancelBtn}
              disabled={saving}
              onClick={() => void handleCancelFast()}
            >
              <X size={14} aria-hidden="true" />
              <span>Cancelar</span>
            </button>
          </div>
        </div>
      ) : (
        <div className={styles.idleBody}>
          <div className={styles.protocolQuickRow} role="group" aria-label="Protocolos rápidos de jejum">
            {FASTING_PROTOCOLS.map((proto) => {
              const selected = state.selectedProtocolId === proto.id;
              return (
                <button
                  key={proto.id}
                  type="button"
                  aria-pressed={selected}
                  disabled={saving}
                  className={`${styles.protoPill} ${selected ? styles.protoPillActive : ''}`}
                  onClick={() => {
                    if (proto.id === 'custom') {
                      setDraftProtocol('custom');
                      setDraftCustomHours(state.customTargetHours || 16);
                      setDraftStartInput(toLocalDateTimeInput(Date.now()));
                      setSetupOpen(true);
                      return;
                    }
                    void onUpdateFastingState({
                      ...state,
                      selectedProtocolId: proto.id,
                    });
                  }}
                >
                  {proto.label}
                </button>
              );
            })}
          </div>

          <p className={styles.idleHint}>{activeProtocolMeta.windowSummary}</p>

          <div className={styles.actionRow}>
            <Button
              type="button"
              size="sm"
              className={styles.startBtn}
              disabled={saving}
              onClick={() => void handleQuickStart()}
            >
              <Play size={14} aria-hidden="true" />
              <span>Iniciar jejum ({idleTargetHours}h)</span>
            </Button>

            <button
              type="button"
              className={styles.retroBtn}
              disabled={saving}
              onClick={openSetupModal}
            >
              Definir horário de início
            </button>
          </div>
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

      {setupOpen && (
        <Modal
          title="Configurar jejum"
          titleId="fasting-setup-modal-title"
          closeLabel="Fechar configuração de jejum"
          size="sm"
          mobileMode="sheet"
          onClose={() => setSetupOpen(false)}
        >
          <div className={styles.modalBody}>
            <div className={styles.modalField}>
              <span className={styles.modalLabel}>Protocolo</span>
              <div className={styles.modalProtoGrid}>
                {FASTING_PROTOCOLS.map((proto) => {
                  const selected = draftProtocol === proto.id;
                  return (
                    <button
                      key={proto.id}
                      type="button"
                      aria-pressed={selected}
                      className={`${styles.modalProtoBtn} ${selected ? styles.modalProtoBtnActive : ''}`}
                      onClick={() => setDraftProtocol(proto.id)}
                    >
                      <strong>{proto.label}</strong>
                      <span>{proto.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {draftProtocol === 'custom' && (
              <div className={styles.modalField}>
                <label className={styles.modalLabel} htmlFor="custom-fast-hours">
                  Duração personalizada (horas)
                </label>
                <input
                  id="custom-fast-hours"
                  type="number"
                  min={8}
                  max={48}
                  step={1}
                  className={styles.modalInput}
                  value={draftCustomHours}
                  onChange={(e) => setDraftCustomHours(Number(e.target.value) || 16)}
                />
              </div>
            )}

            {!activeSession && (
              <div className={styles.modalField}>
                <label className={styles.modalLabel} htmlFor="fast-start-input">
                  Horário de início
                </label>
                <div className={styles.offsetRow}>
                  {START_OFFSET_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      className={styles.offsetBtn}
                      onClick={() =>
                        setDraftStartInput(toLocalDateTimeInput(Date.now() - preset.minutesAgo * 60_000))
                      }
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <input
                  id="fast-start-input"
                  type="datetime-local"
                  max={toLocalDateTimeInput(Date.now())}
                  className={styles.modalInput}
                  value={draftStartInput}
                  onChange={(e) => setDraftStartInput(e.target.value)}
                />
              </div>
            )}

            <div className={styles.modalActions}>
              <Button type="button" variant="ghost" onClick={() => void handleSaveProtocolOnly()} disabled={saving}>
                Salvar protocolo
              </Button>
              {!activeSession && (
                <Button type="button" onClick={() => void handleStartFromSetup()} disabled={saving}>
                  Iniciar jejum
                </Button>
              )}
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
