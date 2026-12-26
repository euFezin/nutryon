import { useEffect, useMemo, useState } from 'react';
import { Check, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ShopService } from '@/application/ShopService';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { useToast } from '@/components/ui';
import {
  confirmFastingCycleBroken,
  confirmFastingCycleCompleted,
  createDefaultFastingState,
  formatFastingCycleBannerCopy,
  getFastingProtocolMeta,
  resolveCurrentFastingCycle,
} from '@/domain/habits/intermittentFasting';
import {
  FASTING_COMPLETED_REWARD_COINS,
  NUTRYCOIN_IMAGE_PATH,
} from '@/domain/shop/streakShop';
import { notifyStreakRefresh } from '@/hooks/useCurrentStreak';
import { notifyNutryCoinsEvaluated } from '@/hooks/useNutryCoins';
import { triggerHaptic } from '@/shared/haptics';
import styles from './ActiveFastingBanner.module.css';

export interface ActiveFastingBannerProps {
  simplified?: boolean;
}

/**
 * Folha isolada com tick próprio apenas enquanto houver ciclo de jejum ativo/pré-início,
 * respeitando as 3 janelas exatas da Dashboard:
 * - Faltando <= 1h para começar ("Seu jejum começa em X")
 * - Durante o jejum (barra + tempo restante)
 * - Janela de refeição aberta (fica até o usuário marcar Cumpri +10 NutryCoins ou Quebrei)
 */
export function ActiveFastingBanner({ simplified = false }: ActiveFastingBannerProps) {
  const { user } = useAuth();
  const repositories = useRepositories();
  const { fastingState, updateUiPreferences } = useUiPreferences();
  const { showToast } = useToast();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [saving, setSaving] = useState(false);

  const shopService = useMemo(() => new ShopService(repositories), [repositories]);
  const hasWatchableFasting = Boolean(
    fastingState?.activeSession || fastingState?.routine?.enabled,
  );

  useEffect(() => {
    if (!hasWatchableFasting) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasWatchableFasting]);

  const cycle = useMemo(
    () => resolveCurrentFastingCycle(fastingState, nowMs),
    [fastingState, nowMs],
  );

  if (!cycle || !cycle.showOnDashboard) {
    return null;
  }

  const protoMeta = getFastingProtocolMeta(cycle.protocolId);
  const copy = formatFastingCycleBannerCopy(cycle);
  const startClock = new Date(cycle.startMs).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const endClock = new Date(cycle.endMs).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });

  async function syncCoinsAfterConfirm() {
    if (!user) return;
    try {
      const nextCoins = await shopService.getAvailableCoinsOnly(user.id);
      notifyNutryCoinsEvaluated(nextCoins, user.id);
    } catch {
      // fallback silencioso
    }
    notifyStreakRefresh();
  }

  async function handleConfirmCompleted() {
    if (saving || !cycle) return;
    setSaving(true);
    try {
      const base = fastingState ?? createDefaultFastingState();
      const next = confirmFastingCycleCompleted(base, cycle);
      await updateUiPreferences({ fastingState: next });
      triggerHaptic('success');
      await syncCoinsAfterConfirm();
      showToast({
        message: `Jejum de ${cycle.targetHours}h cumprido! +${FASTING_COMPLETED_REWARD_COINS} NutryCoins`,
        tone: 'success',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmBroken() {
    if (saving || !cycle) return;
    setSaving(true);
    try {
      const base = fastingState ?? createDefaultFastingState();
      const next = confirmFastingCycleBroken(base, cycle);
      await updateUiPreferences({ fastingState: next });
      triggerHaptic('light');
      showToast({
        message: 'Jejum registrado como quebrado. Amanhã recomeça!',
        tone: 'info',
      });
    } finally {
      setSaving(false);
    }
  }

  if (cycle.phase === 'window_open') {
    return (
      <section
        className={`${styles.section} ${simplified ? styles.sectionSimplified : ''}`}
        aria-label="Janela de refeição aberta"
      >
        <div className={`${styles.bannerCard} ${styles.bannerCardOpen}`}>
          <Link
            to="/jejum"
            className={styles.openHeaderLink}
            onClick={() => triggerHaptic('light')}
          >
            <div className={styles.metaRow}>
              <span className={styles.protocolBadge}>
                {protoMeta.label} · {cycle.source === 'routine' ? 'Rotina' : protoMeta.difficultyTier}
              </span>
              <span className={styles.endClock}>Liberado às {endClock}</span>
            </div>
            <strong className={styles.headline}>{copy.headline}</strong>
            <span className={styles.openSubline}>
              Você cumpriu seu jejum de {cycle.targetHours}h?
            </span>
          </Link>

          <div className={styles.checkinActions}>
            <button
              type="button"
              disabled={saving}
              className={styles.checkinConfirmBtn}
              onClick={() => void handleConfirmCompleted()}
            >
              <Check size={15} aria-hidden="true" />
              <span>Cumpri</span>
              <span className={styles.rewardTag}>
                <img src={NUTRYCOIN_IMAGE_PATH} alt="" width={13} height={13} aria-hidden="true" />
                +{FASTING_COMPLETED_REWARD_COINS}
              </span>
            </button>
            <button
              type="button"
              disabled={saving}
              className={styles.checkinBrokenBtn}
              onClick={() => void handleConfirmBroken()}
            >
              <X size={15} aria-hidden="true" />
              <span>Quebrei</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      className={`${styles.section} ${simplified ? styles.sectionSimplified : ''}`}
      aria-label={cycle.phase === 'pre_fast' ? 'Jejum prestes a começar' : 'Jejum intermitente ativo'}
    >
      <Link
        to="/jejum"
        className={styles.bannerCard}
        onClick={() => triggerHaptic('light')}
      >
        <div className={styles.textCol}>
          <div className={styles.metaRow}>
            <span className={styles.protocolBadge}>
              {protoMeta.label} · {cycle.source === 'routine' ? 'Rotina' : protoMeta.difficultyTier}
            </span>
            <span className={styles.endClock}>
              {cycle.phase === 'pre_fast' ? `Início ${startClock}` : `Libera ${endClock}`}
            </span>
          </div>
          <strong className={styles.headline}>{copy.headline}</strong>
        </div>

        <div className={styles.progressTrack} aria-hidden="true">
          <div
            className={`${styles.progressFill} ${
              cycle.phase === 'pre_fast' ? styles.progressFillScheduled : ''
            }`}
            style={{ width: `${cycle.progressPct}%` }}
          />
        </div>
      </Link>
    </section>
  );
}
