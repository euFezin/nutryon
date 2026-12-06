import { Link } from 'react-router-dom';
import { BrandLogo } from '@/components/BrandLogo/BrandLogo';
import styles from './Footer.module.css';

export function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.inner}`}>
        <div className={styles.brandBlock}>
          <BrandLogo size="sm" />
          <p className={styles.tagline}>
            Nutrição baseada em dados confiáveis e acompanhamento diário de hábitos.
          </p>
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

        <p className={styles.meta}>Nutryon · v1.0</p>
      </div>
    </footer>
  );
}
