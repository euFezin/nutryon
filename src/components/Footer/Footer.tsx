import { Link } from 'react-router-dom';
import { useAuth } from '@/app/providers/useAuth';
import { BrandLogo } from '@/components/BrandLogo/BrandLogo';
import { APP_VERSION } from '@/shared/appVersion';
import styles from './Footer.module.css';

export function Footer() {
  const { user } = useAuth();
  const isCompact = Boolean(user);

  return (
    <footer className={`${styles.footer} ${isCompact ? styles.footerCompact : ''}`}>
      <div className={`container ${styles.inner}`}>
        <div className={styles.brandBlock}>
          <BrandLogo size="sm" />
          {!isCompact && (
            <p className={styles.tagline}>
              Nutrição baseada em dados confiáveis e acompanhamento diário de hábitos.
            </p>
          )}
        </div>

        <nav className={styles.links} aria-label="Links institucionais">
          <Link to="/sobre" className={styles.link}>
            Sobre o Nutryon
          </Link>
          <Link to="/termos" className={styles.link}>
            Termos de Uso
          </Link>
          <Link to="/privacidade" className={styles.link}>
            Privacidade
          </Link>
        </nav>

        <p className={styles.meta}>Nutryon · v{APP_VERSION}</p>
      </div>
    </footer>
  );
}
