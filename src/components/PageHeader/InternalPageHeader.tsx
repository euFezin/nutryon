import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/app/providers/useAuth';
import { AccountMenu } from '@/components/Navbar/AccountMenu';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useSetupStatus } from '@/hooks/useSetupStatus';
import styles from './InternalPageHeader.module.css';

export interface InternalPageHeaderProps {
  title: string;
  subtitle?: string;
  justifySubtitle?: boolean;
  capitalizeSubtitle?: boolean;
  rightSlot?: ReactNode;
}

export function InternalPageHeader({
  title,
  subtitle,
  justifySubtitle = false,
  capitalizeSubtitle = false,
  rightSlot,
}: InternalPageHeaderProps) {
  const { user, persistAcrossRestarts, logout } = useAuth();
  const navigate = useNavigate();
  const isMobile = useMediaQuery('(max-width: 768px)');
  const { loading: setupLoading, hasActivePlan } = useSetupStatus();
  const hasPendingSetup = Boolean(user) && !setupLoading && !hasActivePlan;

  async function handleLogout() {
    navigate('/', { replace: true });
    await logout();
  }

  return (
    <header className={styles.header}>
      <div className={styles.topRow}>
        <div className={styles.titleBlock}>
          <div className={styles.titleLine}>
            <h1 className={styles.title}>{title}</h1>
            {isMobile && user && (
              <div className={styles.mobileAccountPill}>
                <AccountMenu
                  user={user}
                  persistAcrossRestarts={persistAcrossRestarts}
                  onLogout={handleLogout}
                  showProfileGoalsLink
                  hasPendingSetup={hasPendingSetup}
                  embedded
                />
              </div>
            )}
          </div>

          {subtitle && (
            <p
              className={`${styles.subtitle} ${
                justifySubtitle ? styles.subtitleJustified : ''
              } ${capitalizeSubtitle ? styles.subtitleCapitalize : ''}`}
            >
              {subtitle}
            </p>
          )}
        </div>

        {rightSlot && <div className={styles.rightSlot}>{rightSlot}</div>}
      </div>
    </header>
  );
}
