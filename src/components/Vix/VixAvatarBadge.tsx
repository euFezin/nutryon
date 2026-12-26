import type { CSSProperties } from 'react';
import { getAvatarFrameById } from '@/domain/vix/avatarFrameCatalog';
import { getVixAvatarById } from '@/domain/vix/vixCatalog';
import { DEFAULT_AVATAR_FRAME_ID } from '@/domain/types';
import styles from './VixAvatarBadge.module.css';

export interface VixAvatarBadgeProps {
  avatarId?: string | null;
  frameId?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  alt?: string;
  className?: string;
  eager?: boolean;
}

export function VixAvatarBadge({
  avatarId,
  frameId,
  size = 'md',
  alt = '',
  className = '',
  eager = false,
}: VixAvatarBadgeProps) {
  const avatar = getVixAvatarById(avatarId);
  const frame = getAvatarFrameById(frameId);
  const hasActiveFrame = frame.id !== DEFAULT_AVATAR_FRAME_ID;

  const cssVars = {
    '--badge-ring-gradient': frame.ringGradient,
    '--badge-glow': hasActiveFrame ? frame.glowColor : 'transparent',
    '--badge-accent': frame.accentColor,
    '--badge-halo': avatar.haloColor,
  } as CSSProperties;

  return (
    <div
      className={`${styles.root} ${styles[size]} ${hasActiveFrame ? styles.framed : styles.plain} ${className}`}
      style={cssVars}
      aria-hidden={alt ? undefined : 'true'}
    >
      <div className={styles.ring}>
        <div className={styles.inner}>
          <img
            src={avatar.imagePath}
            alt={alt}
            className={styles.img}
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            draggable={false}
          />
        </div>
      </div>

      {hasActiveFrame && frame.ornament === 'crown' && (
        <svg
          className={styles.crownOrnament}
          viewBox="0 0 28 16"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M3 13 5.5 4.5 10.5 8.5 14 2.5 17.5 8.5 22.5 4.5 25 13H3Z"
            fill={frame.accentColor}
            stroke="#0f172a"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </svg>
      )}

      {hasActiveFrame && frame.ornament === 'stars' && (
        <svg
          className={styles.starOrnament}
          viewBox="0 0 18 18"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M9 1.5 10.9 6.6 16 8.5 10.9 10.4 9 15.5 7.1 10.4 2 8.5 7.1 6.6 9 1.5Z"
            fill={frame.accentColor}
            stroke="#0f172a"
            strokeWidth="1"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </div>
  );
}
