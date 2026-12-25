import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import {
  computeActiveFastProgress,
  formatRemainingFirstMealBanner,
  getFastingProtocolMeta,
} from '@/domain/habits/intermittentFasting';
import { triggerHaptic } from '@/shared/haptics';
import styles from './ActiveFastingBanner.module.css';

export interface ActiveFastingBannerProps {
  simplified?: boolean;
}

/**
 * Folha isolada com tick próprio de 1s apenas enquanto houver jejum ativo,
 * evitando re-renders em cascata no DashboardPage ou SimplifiedDashboardView.
 */
export function ActiveFastingBanner({ simplified = false }: ActiveFastingBannerProps) {
  const { fastingState } = useUiPreferences();
  const activeSession = fastingState?.activeSession ?? null;
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!activeSession) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeSession]);

  if (!activeSession) {
    return null;
  }

  const progress = computeActiveFastProgress(
    activeSession.startedAtIso,
    activeSession.targetHours,
    nowMs,
  );
  const protoMeta = getFastingProtocolMeta(activeSession.protocolId);
  const copy = formatRemainingFirstMealBanner(
    progress.remainingMs,
    progress.overtimeMs,
    activeSession.targetHours,
    progress.startsInMs,
  );
  const startClock = new Date(Date.parse(activeSession.startedAtIso)).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const endClock = new Date(progress.estimatedEndMs).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <section
      className={`${styles.section} ${simplified ? styles.sectionSimplified : ''}`}
      aria-label="Jejum intermitente ativo"
    >
      <Link
        to="/jejum"
        className={styles.bannerCard}
        onClick={() => triggerHaptic('light')}
      >
        <div className={styles.textCol}>
          <div className={styles.metaRow}>
            <span className={styles.protocolBadge}>
              {protoMeta.label} · {protoMeta.difficultyTier}
            </span>
            <span className={styles.endClock}>
              {progress.isScheduled ? `Início ${startClock}` : `Previsto ${endClock}`}
            </span>
          </div>
          <strong className={styles.headline}>{copy.headline}</strong>
        </div>

        <div className={styles.progressTrack} aria-hidden="true">
          <div
            className={`${styles.progressFill} ${
              progress.isScheduled ? styles.progressFillScheduled : ''
            }`}
            style={{ width: `${progress.progressPct}%` }}
          />
        </div>
      </Link>
    </section>
  );
}
