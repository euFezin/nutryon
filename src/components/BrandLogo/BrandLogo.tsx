import { useId } from 'react';
import styles from './BrandLogo.module.css';

export interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
}

export function BrandLogo({ size = 'md', showWordmark = true }: BrandLogoProps) {
  const uid = useId().replace(/:/g, '');
  const leftId = `nutryon-left-${uid}`;
  const diagId = `nutryon-diag-${uid}`;
  const rightId = `nutryon-right-${uid}`;
  const dotId = `nutryon-dot-${uid}`;

  return (
    <span className={`${styles.logo} ${styles[size]}`}>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        fill="none"
        role="img"
        aria-label="Nutryon"
        className={styles.mark}
      >
        <defs>
          <linearGradient id={leftId} x1="10" y1="54" x2="26" y2="10" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#06B6D4" />
            <stop offset="55%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#22C55E" />
          </linearGradient>
          <linearGradient id={diagId} x1="18" y1="12" x2="48" y2="54" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#22C55E" />
            <stop offset="55%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#0891B2" />
          </linearGradient>
          <linearGradient id={rightId} x1="40" y1="54" x2="54" y2="18" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#10B981" />
            <stop offset="60%" stopColor="#22C55E" />
            <stop offset="100%" stopColor="#A3E635" />
          </linearGradient>
          <linearGradient id={dotId} x1="44" y1="18" x2="56" y2="6" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#22C55E" />
            <stop offset="100%" stopColor="#BEF264" />
          </linearGradient>
        </defs>

        <rect x="11" y="12" width="11" height="40" rx="5.5" fill={`url(#${leftId})`} />
        <rect x="42" y="22" width="11" height="30" rx="5.5" fill={`url(#${rightId})`} />
        <path d="M22 25L31 39L22 41V25Z" fill="#0F766E" opacity="0.45" />
        <path
          d="M14.2 13.8C16.5 11.4 20.4 11.7 22.3 14.5L51.8 43.9C53.9 46.1 53.7 49.6 51.3 51.5C49.1 53.3 45.8 53 43.9 50.8L14.5 21.4C12.3 19.2 12.2 15.8 14.2 13.8Z"
          fill={`url(#${diagId})`}
        />
        <circle cx="47.5" cy="12.5" r="5.5" fill={`url(#${dotId})`} />
      </svg>
      {showWordmark && <span className={styles.wordmark}>Nutryon</span>}
    </span>
  );
}
