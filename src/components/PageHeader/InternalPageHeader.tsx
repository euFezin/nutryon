import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { useAuth } from '@/app/providers/useAuth';
import { UnifiedStatusPill } from '@/components/Navbar/UnifiedStatusPill';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import styles from './InternalPageHeader.module.css';

export interface InternalPageHeaderProps {
  title: string;
  subtitle?: string;
  justifySubtitle?: boolean;
  capitalizeSubtitle?: boolean;
  rightSlot?: ReactNode;
  streakRefreshKey?: string | number | null;
  hideStatusPill?: boolean;
  onExit?: () => void;
  exitLabel?: string;
}

export function InternalPageHeader({
  title,
  subtitle,
  justifySubtitle = false,
  capitalizeSubtitle = false,
  rightSlot,
  streakRefreshKey,
  hideStatusPill = false,
  onExit,
  exitLabel = 'Fechar',
}: InternalPageHeaderProps) {
  const { user } = useAuth();
  const isMobile = useMediaQuery('(max-width: 767px)');

  return (
    <header className={styles.header}>
      <div className={styles.topRow}>
        <div className={styles.titleBlock}>
          <div className={styles.titleLine}>
            <h1 className={styles.title}>{title}</h1>
            {onExit ? (
              <button
                type="button"
                className={styles.circleExitBtn}
                aria-label={exitLabel}
                onClick={onExit}
              >
                <X size={18} aria-hidden="true" />
              </button>
            ) : (
              isMobile &&
              user &&
              !hideStatusPill && (
                <UnifiedStatusPill user={user} streakRefreshKey={streakRefreshKey} compact />
              )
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
