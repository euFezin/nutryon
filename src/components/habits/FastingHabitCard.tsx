import { memo, useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  Flame,
  Pause,
  Pencil,
  Play,
  SkipForward,
  Sparkles,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ShopService } from '@/application/ShopService';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { FastingHourglassDuotoneIcon } from '@/components/icons/NutryonIcons';
import { Button, useToast } from '@/components/ui';
import {
  confirmFastingCycleBroken,
  confirmFastingCycleCompleted,
  createDefaultFastingState,
  formatFastingClock,
  formatFastingDurationShort,
  formatRoutineWeekdaysSummary,
  getFastingProtocolMeta,
  resolveCurrentFastingCycle,
  skipFastingCycleState,
  toggleFastingRoutineEnabledState,
  type ResolvedFastingCycle,
} from '@/domain/habits/intermittentFasting';
import {
  FASTING_COMPLETED_REWARD_COINS,
  NUTRYCOIN_IMAGE_PATH,
} from '@/domain/shop/streakShop';
import type { FastingState } from '@/domain/types';
import { notifyStreakRefresh } from '@/hooks/useCurrentStreak';
import { notifyNutryCoinsEvaluated } from '@/hooks/useNutryCoins';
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

const FastingCyclePanel = memo(function FastingCyclePanel({
  fastingState,
  simplifiedMode = false,
  saving,
  onEdit,
  onComplete,
  onBreak,
  onSkip,
  onTogglePause,
}: {
  fastingState: FastingState;
  simplifiedMode?: boolean;
  saving: boolean;
  onEdit: () => void;
  onComplete: (cycle: ResolvedFastingCycle) => void;
  onBreak: (cycle: ResolvedFastingCycle) => void;
  onSkip: (cycle: ResolvedFastingCycle) => void;
  onTogglePause: () => void;
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [fastingState.activeSession, fastingState.routine]);

  const cycle = useMemo(
    () => resolveCurrentFastingCycle(fastingState, nowMs),
    [fastingState, nowMs],
  );

  if (!cycle) return null;

  const phaseAccent =
    simplifiedMode &&
    (cycle.phaseMeta.id === 'stabilization' || cycle.phaseMeta.id === 'lipolysis')
      ? 'var(--color-brand-primary)'
      : cycle.phaseMeta.accentColor;

  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const pctRatio = Math.max(0, Math.min(100, cycle.progressPct)) / 100;

  if (cycle.phase === 'window_open') {
    return (
      <div className={styles.activeBody}>
        <div className={styles.windowOpenBox}>
          <div className={styles.windowOpenHead}>
            <strong className={styles.windowOpenTitle}>Janela de refeição aberta</strong>
            <span className={styles.windowOpenSub}>
              Meta de {cycle.targetHours}h encerrada às{' '}
              {new Date(cycle.endMs).toLocaleTimeString('pt-BR', {
                hour: '2-digit',
                minute: '2-digit',
              })}
              . Você cumpriu seu jejum?
            </span>
          </div>

          <div className={styles.windowOpenBtns}>
            <button
              type="button"
              disabled={saving}
              className={styles.confirmCompleteBtn}
              onClick={() => onComplete(cycle)}
            >
              <Check size={15} aria-hidden="true" />
              <span>Cumpri</span>
              <span className={styles.coinRewardPill}>
                <img src={NUTRYCOIN_IMAGE_PATH} alt="" width={13} height={13} aria-hidden="true" />
                +{FASTING_COMPLETED_REWARD_COINS}
              </span>
            </button>
            <button
              type="button"
              disabled={saving}
              className={styles.confirmBrokenBtn}
              onClick={() => onBreak(cycle)}
            >
              <X size={15} aria-hidden="true" />
              <span>Quebrei</span>
            </button>
          </div>
        </div>

        <div className={styles.actionRow}>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className={styles.startBtn}
            disabled={saving}
            onClick={onEdit}
          >
            <Pencil size={14} aria-hidden="true" />
            <span>Editar rotina</span>
          </Button>
          {cycle.source === 'routine' && (
            <button
              type="button"
              className={styles.retroBtn}
              disabled={saving}
              onClick={onTogglePause}
            >
              <Pause size={13} aria-hidden="true" />
              <span>Pausar rotina</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const isWaiting = cycle.phase === 'pre_fast' || cycle.phase === 'scheduled_later';

  return (
    <div className={styles.activeBody}>
      <div className={styles.timerRow}>
        <div
          className={styles.ringWrap}
          aria-label={
            isWaiting
              ? 'Próximo jejum agendado'
              : `Progresso do jejum: ${cycle.progressPct}%`
          }
        >
          <svg className={styles.ringSvg} viewBox="0 0 100 100" aria-hidden="true">
            <circle cx={50} cy={50} r={ringRadius} className={styles.ringTrack} />
            <circle
              cx={50}
              cy={50}
              r={ringRadius}
              className={styles.ringProgress}
              stroke={isWaiting ? '#38bdf8' : phaseAccent}
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringCircumference * (1 - pctRatio)}
              transform="rotate(-90 50 50)"
            />
          </svg>
          <div className={styles.ringCenter}>
            <strong className={styles.ringPct}>
              {isWaiting ? (cycle.phase === 'pre_fast' ? 'Em breve' : 'Rotina') : `${cycle.progressPct}%`}
            </strong>
          </div>
        </div>

        <div className={styles.timerStats}>
          <span className={styles.timerEyebrow}>
            {isWaiting ? 'Começa em' : 'Tempo decorrido'}
          </span>
          <strong className={styles.clockText} aria-live="off">
            {isWaiting ? formatFastingClock(cycle.startsInMs) : formatFastingClock(cycle.elapsedMs)}
          </strong>
          <span className={styles.remainingText}>
            {isWaiting
              ? `Início: ${formatClockTime(cycle.startMs)}`
              : `Faltam ${formatFastingClock(cycle.remainingMs)}`}
          </span>
        </div>
      </div>

      <div className={styles.metaStrip}>
        {!isWaiting ? (
          <span
            className={styles.phasePill}
            style={{ borderColor: phaseAccent, color: phaseAccent }}
          >
            <Flame size={12} aria-hidden="true" />
            <span>{cycle.phaseMeta.label}</span>
          </span>
        ) : cycle.routineWeekdays ? (
          <span className={styles.routineMetaTag}>
            {formatRoutineWeekdaysSummary(cycle.routineWeekdays)}
          </span>
        ) : null}
        <span className={styles.endPrediction}>
          Libera: <strong>{formatClockTime(cycle.endMs)}</strong>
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
          <span>{cycle.source === 'routine' ? 'Editar rotina' : 'Editar jejum'}</span>
        </Button>

        {!isWaiting && (
          <button
            type="button"
            className={styles.cancelBtn}
            disabled={saving}
            onClick={() => onBreak(cycle)}
          >
            <X size={14} aria-hidden="true" />
            <span>Quebrar jejum</span>
          </button>
        )}

        {cycle.source === 'routine' ? (
          isWaiting ? (
            <button
              type="button"
              className={styles.retroBtn}
              disabled={saving}
              onClick={onTogglePause}
            >
              <Pause size={13} aria-hidden="true" />
              <span>Pausar</span>
            </button>
          ) : (
            <button
              type="button"
              className={styles.retroBtn}
              disabled={saving}
              onClick={() => onSkip(cycle)}
            >
              <SkipForward size={13} aria-hidden="true" />
              <span>Pular hoje</span>
            </button>
          )
        ) : (
          <button
            type="button"
            className={styles.retroBtn}
            disabled={saving}
            onClick={() => onSkip(cycle)}
          >
            <X size={13} aria-hidden="true" />
            <span>Cancelar</span>
          </button>
        )}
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
  const { user } = useAuth();
  const repositories = useRepositories();
  const { showToast } = useToast();
  const state = fastingState ?? createDefaultFastingState();
  const shopService = useMemo(() => new ShopService(repositories), [repositories]);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const hasActiveFlow = Boolean(state.activeSession || state.routine?.enabled);
  const pausedRoutine = state.routine && !state.routine.enabled ? state.routine : null;
  const headerProtocolId =
    state.activeSession?.protocolId ?? state.routine?.protocolId ?? null;
  const headerTargetHours =
    state.activeSession?.targetHours ?? state.routine?.targetHours ?? null;
  const headerProtoMeta = headerProtocolId ? getFastingProtocolMeta(headerProtocolId) : null;

  async function syncCoins() {
    if (!user) return;
    try {
      const nextCoins = await shopService.getAvailableCoinsOnly(user.id);
      notifyNutryCoinsEvaluated(nextCoins, user.id);
    } catch {
      // ignora
    }
    notifyStreakRefresh();
  }

  async function handleComplete(cycle: ResolvedFastingCycle) {
    if (saving) return;
    setSaving(true);
    try {
      const next = confirmFastingCycleCompleted(state, cycle);
      await onUpdateFastingState(next);
      triggerHaptic('success');
      await syncCoins();
      showToast({
        message: `Jejum de ${cycle.targetHours}h cumprido! +${FASTING_COMPLETED_REWARD_COINS} NutryCoins`,
        tone: 'success',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleBreak(cycle: ResolvedFastingCycle) {
    if (saving) return;
    setSaving(true);
    try {
      const next = confirmFastingCycleBroken(state, cycle);
      await onUpdateFastingState(next);
      triggerHaptic('light');
      showToast({ message: 'Jejum registrado como quebrado.', tone: 'info' });
    } finally {
      setSaving(false);
    }
  }

  async function handleSkip(cycle: ResolvedFastingCycle) {
    if (saving) return;
    setSaving(true);
    try {
      const next = skipFastingCycleState(state, cycle);
      await onUpdateFastingState(next);
      triggerHaptic('light');
      showToast({
        message:
          cycle.source === 'routine'
            ? 'Ocorrência de hoje pulada. Sua rotina continua ativa para o próximo dia.'
            : 'Jejum cancelado.',
        tone: 'info',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePause(enabled: boolean) {
    if (saving) return;
    setSaving(true);
    try {
      const next = toggleFastingRoutineEnabledState(state, enabled);
      await onUpdateFastingState(next);
      triggerHaptic('light');
      showToast({
        message: enabled ? 'Rotina de jejum retomada!' : 'Rotina de jejum pausada.',
        tone: 'info',
      });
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

        {headerProtoMeta && headerTargetHours && (
          <span className={styles.protocolChipStatic}>
            {headerProtoMeta.label} ({headerTargetHours}h)
            {state.routine ? ` · ${state.routine.startTime}` : ''}
          </span>
        )}
      </div>

      {hasActiveFlow ? (
        <FastingCyclePanel
          fastingState={state}
          simplifiedMode={simplifiedMode}
          saving={saving}
          onEdit={() => navigate('/jejum/configurar?mode=edit')}
          onComplete={(cycle) => void handleComplete(cycle)}
          onBreak={(cycle) => void handleBreak(cycle)}
          onSkip={(cycle) => void handleSkip(cycle)}
          onTogglePause={() => void handleTogglePause(false)}
        />
      ) : pausedRoutine ? (
        <div className={styles.idleBody}>
          <div className={styles.pausedBox}>
            <strong className={styles.pausedTitle}>Rotina pausada</strong>
            <span className={styles.pausedMeta}>
              {getFastingProtocolMeta(pausedRoutine.protocolId).label} ({pausedRoutine.targetHours}h)
              {' · '}Início às {pausedRoutine.startTime} ·{' '}
              {formatRoutineWeekdaysSummary(pausedRoutine.weekdays)}
            </span>
          </div>
          <div className={styles.actionRow}>
            <Button
              type="button"
              size="sm"
              className={styles.startBtn}
              disabled={saving}
              onClick={() => void handleTogglePause(true)}
            >
              <Play size={14} aria-hidden="true" />
              <span>Retomar rotina</span>
            </Button>
            <button
              type="button"
              className={styles.retroBtn}
              disabled={saving}
              onClick={() => navigate('/jejum/configurar?mode=edit')}
            >
              <Pencil size={13} aria-hidden="true" />
              <span>Editar rotina</span>
            </button>
          </div>
        </div>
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
                      {entry.durationMinutes > 0
                        ? formatFastingDurationShort(entry.durationMinutes)
                        : '—'}
                    </strong>
                    <span
                      className={`${styles.historyStatus} ${
                        entry.completedTarget ? styles.historyDone : styles.historyPartial
                      }`}
                    >
                      {entry.completedTarget
                        ? `Cumprido · +${FASTING_COMPLETED_REWARD_COINS}`
                        : 'Quebrado'}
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
