import styles from './BrandLogo.module.css';

export interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
}

export function BrandLogo({ size = 'md', showWordmark = true }: BrandLogoProps) {
  return (
    <span className={`${styles.logo} ${styles[size]}`}>
      <img
        src="/brand/nutryon-mark.svg"
        alt="Nutryon"
        className={styles.mark}
      />
      {showWordmark && <span className={styles.wordmark}>Nutryon</span>}
    </span>
  );
}
