import { useEffect, useMemo, useState } from 'react';
import { Check, Clock, Flame, Pause, Pencil, Play, SkipForward, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { ShopService } from '@/application/ShopService';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { useToast } from '@/components/ui';
import {
  confirmFastingCycleBroken,
  confirmFastingCycleCompleted,
  createDefaultFastingState,
  formatFastingClock,
  formatRoutineWeekdaysSummary,
  getFastingProtocolMeta,
  resolveCurrentFastingCycle,
  skipFastingCycleState,
  toggleFastingRoutineEnabledState,
} from '@/domain/habits/intermittentFasting';
import {
  FASTING_COMPLETED_REWARD_COINS,
  NUTRYCOIN_IMAGE_PATH,
} from '@/domain/shop/streakShop';
import { notifyStreakRefresh } from '@/hooks/useCurrentStreak';
import { notifyNutryCoinsEvaluated } from '@/hooks/useNutryCoins';
import { useSafeBack } from '@/hooks/useSafeBack';
import { triggerHaptic } from '@/shared/haptics';
import styles from './FastingPage.module.css';

function formatDateTimeDisplay(ms: number): string {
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
  if (
    date.getFullYear() === tomorrow.getFullYear() &&
    date.getMonth() === tomorrow.getMonth() &&
    date.getDate() === tomorrow.getDate()
  ) {
    return `Amanhã às ${hhmm}`;
  }

  return `${date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} às ${hhmm}`;
}

export function FastingDetailPage() {
  const navigate = useNavigate();
  const handleExit = useSafeBack('/dashboard');
  const { user } = useAuth();
  const repositories = useRepositories();
  const { fastingState, isSimplifiedActive, updateUiPreferences } = useUiPreferences();
  const { showToast } = useToast();

  const shopService = useMemo(() => new ShopService(repositories), [repositories]);
  const state = fastingState ?? createDefaultFastingState();
  const hasWatchable = Boolean(state.activeSession || state.routine?.enabled);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!hasWatchable) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasWatchable]);

  const cycle = useMemo(() => resolveCurrentFastingCycle(state, nowMs), [nowMs, state]);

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

  async function handleConfirmCompleted() {
    if (saving || !cycle) return;
    setSaving(true);
    try {
      const next = confirmFastingCycleCompleted(state, cycle);
      await updateUiPreferences({ fastingState: next });
      triggerHaptic('success');
      await syncCoins();
      showToast({
        message: `Jejum de ${cycle.targetHours}h cumprido! +${FASTING_COMPLETED_REWARD_COINS} NutryCoins`,
        tone: 'success',
      });
      navigate('/dashboard', { replace: true });
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmBroken() {
    if (saving || !cycle) return;
    setSaving(true);
    try {
      const next = confirmFastingCycleBroken(state, cycle);
      await updateUiPreferences({ fastingState: next });
      triggerHaptic('light');
      showToast({ message: 'Jejum registrado como quebrado.', tone: 'info' });
      navigate('/habitos', { replace: true });
    } finally {
      setSaving(false);
    }
  }

  async function handleSkipToday() {
    if (saving || !cycle) return;
    setSaving(true);
    try {
      const next = skipFastingCycleState(state, cycle);
      await updateUiPreferences({ fastingState: next });
      triggerHaptic('light');
      showToast({
        message:
          cycle.source === 'routine'
            ? 'Ocorrência de hoje pulada. Rotina mantida para o próximo dia.'
            : 'Jejum cancelado.',
        tone: 'info',
      });
      navigate('/habitos', { replace: true });
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePause(enabled: boolean) {
    if (saving) return;
    setSaving(true);
    try {
      const next = toggleFastingRoutineEnabledState(state, enabled);
      await updateUiPreferences({ fastingState: next });
      triggerHaptic('light');
      showToast({
        message: enabled ? 'Rotina de jejum retomada!' : 'Rotina de jejum pausada.',
        tone: 'info',
      });
    } finally {
      setSaving(false);
    }
  }

  const protoMeta = cycle ? getFastingProtocolMeta(cycle.protocolId) : null;
  const phaseAccent =
    cycle &&
    isSimplifiedActive &&
    (cycle.phaseMeta.id === 'stabilization' || cycle.phaseMeta.id === 'lipolysis')
      ? 'var(--color-brand-primary)'
      : (cycle?.phaseMeta.accentColor ?? 'var(--color-brand-primary)');
  const ringRadius = 70;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const pctRatio = cycle ? Math.max(0, Math.min(100, cycle.progressPct)) / 100 : 0;
  const isWaiting = cycle ? cycle.phase === 'pre_fast' || cycle.phase === 'scheduled_later' : false;
  const pausedRoutine = state.routine && !state.routine.enabled ? state.routine : null;

  return (
    <div className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.detailHeader}>
          <h1 className={styles.detailTitle}>Jejum Intermitente</h1>
          <button
            type="button"
            className={styles.circleBtn}
            aria-label="Fechar detalhes do jejum"
            onClick={handleExit}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className={styles.detailContent}>
          {cycle && protoMeta ? (
            <>
              <section className={styles.planSummaryCard} aria-label="Plano de jejum atual">
                <div className={styles.planTopRow}>
                  <strong className={styles.planMainHeading}>
                    {protoMeta.label} · {protoMeta.difficultyTier} ({cycle.targetHours}h)
                  </strong>
                  <span className={styles.planStatusPill}>
                    {cycle.phase === 'window_open'
                      ? 'Janela aberta'
                      : isWaiting
                        ? 'Agendado'
                        : 'Em andamento'}
                  </span>
                </div>

                <div className={styles.planMetaGrid}>
                  <div className={styles.planMetaItem}>
                    <span>Início do jejum</span>
                    <strong>{formatDateTimeDisplay(cycle.startMs)}</strong>
                  </div>
                  <div className={styles.planMetaItem}>
                    <span>Liberação prevista</span>
                    <strong>{formatDateTimeDisplay(cycle.endMs)}</strong>
                  </div>
                </div>

                {cycle.routineWeekdays && (
                  <div className={styles.routineFootnote}>
                    Rotina: <strong>{formatRoutineWeekdaysSummary(cycle.routineWeekdays)}</strong>
                  </div>
                )}
              </section>

              <section className={styles.chronoCard} aria-label="Cronômetro do jejum">
                <div className={styles.chronoRingWrap}>
                  <svg className={styles.chronoSvg} viewBox="0 0 170 170" aria-hidden="true">
                    <circle cx={85} cy={85} r={ringRadius} className={styles.chronoTrack} />
                    <circle
                      cx={85}
                      cy={85}
                      r={ringRadius}
                      className={styles.chronoProgress}
                      stroke={isWaiting ? '#38bdf8' : phaseAccent}
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringCircumference * (1 - pctRatio)}
                      transform="rotate(-90 85 85)"
                    />
                  </svg>
                  <div className={styles.chronoCenter}>
                    <span className={styles.chronoEyebrow}>
                      {cycle.phase === 'window_open'
                        ? 'Meta atingida'
                        : isWaiting
                          ? 'Começa em'
                          : 'Tempo decorrido'}
                    </span>
                    <strong className={styles.chronoClock}>
                      {cycle.phase === 'window_open'
                        ? `${cycle.targetHours}h 00m`
                        : isWaiting
                          ? formatFastingClock(cycle.startsInMs)
                          : formatFastingClock(cycle.elapsedMs)}
                    </strong>
                    <span className={styles.chronoPct}>
                      {cycle.phase === 'window_open'
                        ? '100%'
                        : isWaiting
                          ? 'Aguardando início'
                          : `${cycle.progressPct}%`}
                    </span>
                  </div>
                </div>

                <span className={styles.chronoSubline}>
                  {cycle.phase === 'window_open'
                    ? 'Janela de refeição aberta · Você cumpriu seu jejum?'
                    : isWaiting
                      ? `Primeira refeição prevista em ${formatDateTimeDisplay(cycle.endMs)}`
                      : `Faltam ${formatFastingClock(cycle.remainingMs)} para sua primeira refeição`}
                </span>

                {!isWaiting && cycle.phase !== 'window_open' && (
                  <span
                    className={styles.phaseBadge}
                    style={{
                      borderColor: phaseAccent,
                      color: phaseAccent,
                    }}
                  >
                    <Flame size={14} aria-hidden="true" />
                    <span>{cycle.phaseMeta.label}</span>
                  </span>
                )}

                <div className={styles.detailActions}>
                  {cycle.phase === 'window_open' ? (
                    <>
                      <button
                        type="button"
                        className={styles.primaryPillBtn}
                        disabled={saving}
                        onClick={() => void handleConfirmCompleted()}
                      >
                        <Check size={16} aria-hidden="true" />
                        <span>Cumpri meu jejum</span>
                        <span className={styles.rewardPillInline}>
                          <img
                            src={NUTRYCOIN_IMAGE_PATH}
                            alt=""
                            width={14}
                            height={14}
                            aria-hidden="true"
                          />
                          +{FASTING_COMPLETED_REWARD_COINS}
                        </span>
                      </button>

                      <div className={styles.detailSecondaryRow}>
                        <button
                          type="button"
                          className={`${styles.detailActionBtn} ${styles.detailCancelBtn}`}
                          disabled={saving}
                          onClick={() => void handleConfirmBroken()}
                        >
                          <X size={14} aria-hidden="true" />
                          <span>Quebrei antes</span>
                        </button>
                        <Link to="/jejum/configurar?mode=edit" className={styles.detailActionBtn}>
                          <Pencil size={14} aria-hidden="true" />
                          <span>Editar rotina</span>
                        </Link>
                      </div>
                    </>
                  ) : (
                    <>
                      <Link to="/jejum/configurar?mode=edit" className={styles.primaryPillBtn}>
                        <Pencil size={16} aria-hidden="true" />
                        <span>{cycle.source === 'routine' ? 'Editar rotina' : 'Editar jejum'}</span>
                      </Link>

                      <div className={styles.detailSecondaryRow}>
                        {!isWaiting ? (
                          <button
                            type="button"
                            className={`${styles.detailActionBtn} ${styles.detailCancelBtn}`}
                            disabled={saving}
                            onClick={() => void handleConfirmBroken()}
                          >
                            <X size={14} aria-hidden="true" />
                            <span>Quebrar jejum</span>
                          </button>
                        ) : cycle.source === 'routine' ? (
                          <button
                            type="button"
                            className={styles.detailActionBtn}
                            disabled={saving}
                            onClick={() => void handleTogglePause(false)}
                          >
                            <Pause size={14} aria-hidden="true" />
                            <span>Pausar rotina</span>
                          </button>
                        ) : null}

                        <button
                          type="button"
                          className={styles.detailActionBtn}
                          disabled={saving}
                          onClick={() => void handleSkipToday()}
                        >
                          <SkipForward size={14} aria-hidden="true" />
                          <span>{cycle.source === 'routine' ? 'Pular hoje' : 'Cancelar'}</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </section>
            </>
          ) : pausedRoutine ? (
            <section className={styles.chronoCard}>
              <Clock size={34} aria-hidden="true" />
              <strong className={styles.planMainHeading}>Rotina de jejum pausada</strong>
              <p className={styles.stepSubtitle}>
                {getFastingProtocolMeta(pausedRoutine.protocolId).label} ({pausedRoutine.targetHours}h)
                {' · '}Início às {pausedRoutine.startTime} ·{' '}
                {formatRoutineWeekdaysSummary(pausedRoutine.weekdays)}
              </p>
              <button
                type="button"
                className={styles.primaryPillBtn}
                disabled={saving}
                onClick={() => void handleTogglePause(true)}
              >
                <Play size={16} aria-hidden="true" />
                <span>Retomar rotina</span>
              </button>
              <Link to="/jejum/configurar?mode=edit" className={styles.secondaryTextBtn}>
                Editar rotina
              </Link>
            </section>
          ) : (
            <section className={styles.chronoCard}>
              <Clock size={34} aria-hidden="true" />
              <strong className={styles.planMainHeading}>Nenhum jejum ativo no momento</strong>
              <p className={styles.stepSubtitle}>
                Configure sua rotina de jejum em poucas perguntas para acompanhar por aqui.
              </p>
              <Link to="/jejum/configurar" className={styles.primaryPillBtn}>
                <span>Descobrir meu protocolo ideal em 3 perguntas</span>
              </Link>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
