import { Link } from 'react-router-dom';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { AccountMenu } from './AccountMenu';
import { resolveStreakFlame } from '@/domain/streak/streakFlame';
import { useCurrentStreak } from '@/hooks/useCurrentStreak';
import type { DailyStreakSummary, PublicUser } from '@/domain/types';
import { triggerHaptic } from '@/shared/haptics';
import styles from './UnifiedStatusPill.module.css';

export interface UnifiedStatusPillProps {
  user: PublicUser | null;
  persistAcrossRestarts: boolean;
  onLogout: () => Promise<void> | void;
  hasPendingSetup?: boolean;
  showProfileGoalsLink?: boolean;
  /** Quando fornecido (ex.: DashboardPage), evita recálculo redundante do streak */
  streakSummary?: DailyStreakSummary | null;
  /** Chave opcional para revalidar o streak quando há mutação na tela atual */
  streakRefreshKey?: string | number | null;
  /** Modo compacto mobile (🔥 N | FL). No desktop do Dashboard exibe texto completo. */
  compact?: boolean;
  /** Permite ocultar o avatar quando a Navbar desktop já exibe o AccountMenu */
  showAccountMenu?: boolean;
}

function formatStreakDays(days: number): string {
  return `${days} ${days === 1 ? 'dia' : 'dias'}`;
}

export function UnifiedStatusPill({
  user,
  persistAcrossRestarts,
  onLogout,
  hasPendingSetup = false,
  showProfileGoalsLink = true,
  streakSummary: externalStreakSummary,
  streakRefreshKey,
  compact = true,
  showAccountMenu = true,
}: UnifiedStatusPillProps) {
  const { selectedStreakFlameTier, purchasedShopItems } = useUiPreferences();
  const streakSummary = useCurrentStreak({
    enabled: Boolean(user),
    overrideSummary: externalStreakSummary,
    refreshKey: streakRefreshKey,
  });

  if (!streakSummary && (!showAccountMenu || !user)) {
    return null;
  }

  const flame = streakSummary
    ? resolveStreakFlame(streakSummary, selectedStreakFlameTier, purchasedShopItems)
    : null;

  return (
    <div className={`${styles.unifiedPill} ${!compact ? styles.unifiedPillExpanded : ''}`}>
      {streakSummary && flame && (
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
            className={styles.streakFireImg}
          />
          {compact ? (
            <strong className={styles.streakCountCompact}>{streakSummary.currentStreak}</strong>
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
      )}

      {showAccountMenu && user && (
        <>
          {streakSummary && <span className={styles.pillDivider} aria-hidden="true" />}
          <AccountMenu
            user={user}
            persistAcrossRestarts={persistAcrossRestarts}
            onLogout={onLogout}
            showProfileGoalsLink={showProfileGoalsLink}
            hasPendingSetup={hasPendingSetup}
            embedded
          />
        </>
      )}
    </div>
  );
}
