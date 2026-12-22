import { Link } from 'react-router-dom';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { NUTRYCOIN_IMAGE_PATH } from '@/domain/shop/streakShop';
import { resolveStreakFlame } from '@/domain/streak/streakFlame';
import type { DailyStreakSummary, PublicUser } from '@/domain/types';
import { useCurrentStreak } from '@/hooks/useCurrentStreak';
import { useNutryCoins } from '@/hooks/useNutryCoins';
import { triggerHaptic } from '@/shared/haptics';
import styles from './UnifiedStatusPill.module.css';

export interface UnifiedStatusPillProps {
  user: PublicUser | null;
  /** Quando fornecido (ex.: DashboardPage), evita recálculo redundante do streak */
  streakSummary?: DailyStreakSummary | null;
  /** Quando fornecido (ex.: DashboardPage), evita releitura redundante das NutryCoins */
  availableCoins?: number | null;
  /** Chave opcional para revalidar streak e saldo de NutryCoins quando há mutação na tela atual */
  streakRefreshKey?: string | number | null;
  /** Modo compacto (🔥 N + 🪙 X). No desktop do Dashboard exibe texto de recorde no streak. */
  compact?: boolean;
}

const integerFormatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });

function formatStreakDays(days: number): string {
  return `${days} ${days === 1 ? 'dia' : 'dias'}`;
}

export function UnifiedStatusPill({
  user,
  streakSummary: externalStreakSummary,
  availableCoins: externalAvailableCoins,
  streakRefreshKey,
  compact = true,
}: UnifiedStatusPillProps) {
  const { selectedStreakFlameTier, purchasedShopItems } = useUiPreferences();
  const streakSummary = useCurrentStreak({
    enabled: Boolean(user),
    overrideSummary: externalStreakSummary,
    refreshKey: streakRefreshKey,
  });
  const availableCoins = useNutryCoins({
    enabled: Boolean(user),
    overrideCoins: externalAvailableCoins,
    refreshKey: streakRefreshKey,
  });

  if (!user) {
    return null;
  }

  const flame = streakSummary
    ? resolveStreakFlame(streakSummary, selectedStreakFlameTier, purchasedShopItems)
    : null;

  return (
    <div className={`${styles.unifiedPill} ${!compact ? styles.unifiedPillExpanded : ''}`}>
      {streakSummary && flame && (
        <>
          <Link
            to="/streaks"
            onClick={() => triggerHaptic('light')}
            className={styles.streakSegment}
            aria-label={`Sequência atual: ${formatStreakDays(
              streakSummary.currentStreak,
            )}. Recorde histórico: ${formatStreakDays(streakSummary.bestStreak)}.`}
            title={`${flame.label} · Sequência atual: ${formatStreakDays(
              streakSummary.currentStreak,
            )} · Recorde: ${formatStreakDays(streakSummary.bestStreak)}`}
          >
            <img
              src={flame.imagePath}
              alt=""
              width={20}
              height={20}
              aria-hidden="true"
              className={styles.segmentImg}
            />
            {compact ? (
              <strong className={styles.segmentCount}>{streakSummary.currentStreak}</strong>
            ) : (
              <>
                <strong className={styles.streakCurrent}>
                  {formatStreakDays(streakSummary.currentStreak)}
                </strong>
                <span className={styles.streakSep} aria-hidden="true">
                  ·
                </span>
                <span className={styles.streakRecord}>
                  Recorde: {formatStreakDays(streakSummary.bestStreak)}
                </span>
              </>
            )}
          </Link>
          <span className={styles.pillDivider} aria-hidden="true" />
        </>
      )}

      <Link
        to="/loja"
        onClick={() => triggerHaptic('light')}
        className={styles.coinSegment}
        aria-label={
          availableCoins !== null
            ? `Lojinha: ${integerFormatter.format(availableCoins)} NutryCoins`
            : 'Abrir Lojinha de NutryCoins'
        }
        title="Abrir Lojinha de NutryCoins"
      >
        <img
          src={NUTRYCOIN_IMAGE_PATH}
          alt=""
          width={20}
          height={20}
          aria-hidden="true"
          className={styles.segmentImg}
        />
        <strong className={styles.segmentCount}>
          {availableCoins !== null ? integerFormatter.format(availableCoins) : '—'}
        </strong>
      </Link>
    </div>
  );
}
