import { useEffect, useMemo, useState } from 'react';
import { Clock, Flame, Pencil, Square, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import {
  cancelFastingSessionState,
  computeActiveFastProgress,
  computeFeedingWindowSummary,
  createDefaultFastingState,
  finishFastingSessionState,
  formatFastingClock,
  getFastingProtocolMeta,
} from '@/domain/habits/intermittentFasting';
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
  const { fastingState, isSimplifiedActive, updateUiPreferences } = useUiPreferences();

  const state = fastingState ?? createDefaultFastingState();
  const activeSession = state.activeSession;

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!activeSession) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeSession]);

  const progress = useMemo(() => {
    if (!activeSession) return null;
    return computeActiveFastProgress(activeSession.startedAtIso, activeSession.targetHours, nowMs);
  }, [activeSession, nowMs]);

  const feedingWindow = useMemo(() => {
    if (!activeSession) return null;
    return computeFeedingWindowSummary(activeSession.startedAtIso, activeSession.targetHours, nowMs);
  }, [activeSession, nowMs]);

  async function handleFinishFast() {
    if (saving || !activeSession) return;
    setSaving(true);
    try {
      triggerHaptic('success');
      const next = finishFastingSessionState(state, new Date().toISOString());
      await updateUiPreferences({ fastingState: next });
      navigate('/habitos', { replace: true });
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
      await updateUiPreferences({ fastingState: next });
      navigate('/habitos', { replace: true });
    } finally {
      setSaving(false);
    }
  }

  const protoMeta = activeSession ? getFastingProtocolMeta(activeSession.protocolId) : null;
  const phaseAccent =
    progress &&
    isSimplifiedActive &&
    (progress.phase.id === 'stabilization' || progress.phase.id === 'lipolysis')
      ? 'var(--color-brand-primary)'
      : (progress?.phase.accentColor ?? 'var(--color-brand-primary)');
  const ringRadius = 70;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const pctRatio = progress ? Math.max(0, Math.min(100, progress.progressPct)) / 100 : 0;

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
          {activeSession && progress && feedingWindow && protoMeta ? (
            <>
              <section className={styles.planSummaryCard} aria-label="Plano de jejum atual">
                <div className={styles.planTopRow}>
                  <strong className={styles.planMainHeading}>
                    {protoMeta.label} · {protoMeta.difficultyTier} ({activeSession.targetHours}h)
                  </strong>
                  <span className={styles.planStatusPill}>
                    {progress.isScheduled
                      ? 'Agendado'
                      : progress.completedTarget
                        ? 'Meta atingida'
                        : 'Em andamento'}
                  </span>
                </div>

                <div className={styles.planMetaGrid}>
                  <div className={styles.planMetaItem}>
                    <span>Início do jejum</span>
                    <strong>{formatDateTimeDisplay(feedingWindow.fastStartMs)}</strong>
                  </div>
                  <div className={styles.planMetaItem}>
                    <span>Término previsto</span>
                    <strong>{formatDateTimeDisplay(feedingWindow.fastEndMs)}</strong>
                  </div>
                </div>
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
                      stroke={progress.isScheduled ? '#38bdf8' : phaseAccent}
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringCircumference * (1 - pctRatio)}
                      transform="rotate(-90 85 85)"
                    />
                  </svg>
                  <div className={styles.chronoCenter}>
                    <span className={styles.chronoEyebrow}>
                      {progress.isScheduled ? 'Começa em' : 'Tempo decorrido'}
                    </span>
                    <strong className={styles.chronoClock}>
                      {progress.isScheduled
                        ? formatFastingClock(progress.startsInMs)
                        : formatFastingClock(progress.elapsedMs)}
                    </strong>
                    <span className={styles.chronoPct}>
                      {progress.isScheduled ? 'Aguardando início' : `${progress.progressPct}%`}
                    </span>
                  </div>
                </div>

                <span className={styles.chronoSubline}>
                  {progress.isScheduled
                    ? `Primeira refeição prevista em ${formatDateTimeDisplay(feedingWindow.fastEndMs)}`
                    : progress.completedTarget
                      ? `Meta concluída · +${formatFastingClock(progress.overtimeMs)} extra`
                      : `Faltam ${formatFastingClock(progress.remainingMs)} para sua primeira refeição`}
                </span>

                {!progress.isScheduled && (
                  <span
                    className={styles.phaseBadge}
                    style={{
                      borderColor: phaseAccent,
                      color: phaseAccent,
                    }}
                  >
                    <Flame size={14} aria-hidden="true" />
                    <span>{progress.phase.label}</span>
                  </span>
                )}

                <div className={styles.detailActions}>
                  <Link to="/jejum/configurar?mode=edit" className={styles.primaryPillBtn}>
                    <Pencil size={16} aria-hidden="true" />
                    <span>Editar jejum</span>
                  </Link>

                  <div className={styles.detailSecondaryRow}>
                    <button
                      type="button"
                      className={styles.detailActionBtn}
                      disabled={saving}
                      onClick={() => void handleFinishFast()}
                    >
                      <Square size={14} aria-hidden="true" />
                      <span>Encerrar jejum</span>
                    </button>
                    <button
                      type="button"
                      className={`${styles.detailActionBtn} ${styles.detailCancelBtn}`}
                      disabled={saving}
                      onClick={() => void handleCancelFast()}
                    >
                      <X size={14} aria-hidden="true" />
                      <span>Cancelar</span>
                    </button>
                  </div>
                </div>
              </section>
            </>
          ) : (
            <section className={styles.chronoCard}>
              <Clock size={34} aria-hidden="true" />
              <strong className={styles.planMainHeading}>Nenhum jejum ativo no momento</strong>
              <p className={styles.stepSubtitle}>
                Configure seu protocolo em poucas perguntas para acompanhar seu jejum por aqui.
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
