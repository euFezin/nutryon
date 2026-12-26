import { useEffect, useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '@/app/providers/useAuth';
import { isAuthInternalRoute } from '@/app/routing/authInternalRoutes';
import { BrandLogo } from '@/components/BrandLogo/BrandLogo';
import {
  EvolutionNavIcon,
  ExerciseDumbbellIcon,
  HabitsHeartCheckIcon,
  HomeNavIcon,
  MealsPlateIcon,
  ProfileNavIcon,
} from '@/components/icons/NutryonIcons';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { UnifiedStatusPill } from './UnifiedStatusPill';
import styles from './Navbar.module.css';

const PRIMARY_AUTH_LINKS = [
  { to: '/dashboard', label: 'Painel', icon: HomeNavIcon },
  { to: '/rastreador', label: 'Refeições', icon: MealsPlateIcon },
  { to: '/habitos', label: 'Hábitos', icon: HabitsHeartCheckIcon },
  { to: '/exercicios', label: 'Exercícios', icon: ExerciseDumbbellIcon },
  { to: '/evolucao', label: 'Evolução', icon: EvolutionNavIcon },
  { to: '/perfil', label: 'Perfil', icon: ProfileNavIcon },
] as const;

export function Navbar() {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  const isMobile = useMediaQuery('(max-width: 767px)');
  const isCompactNav = useMediaQuery('(max-width: 1023px)');

  const [menuOpen, setMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  const [prevNavContext, setPrevNavContext] = useState({
    pathname: location.pathname,
    isMobile,
    isCompactNav,
  });
  if (
    prevNavContext.pathname !== location.pathname ||
    prevNavContext.isMobile !== isMobile ||
    prevNavContext.isCompactNav !== isCompactNav
  ) {
    setPrevNavContext({ pathname: location.pathname, isMobile, isCompactNav });
    if (menuOpen) {
      setMenuOpen(false);
    }
  }

  useEffect(() => {
    if (!menuOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    }

    function handlePointerDown(event: MouseEvent) {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [menuOpen]);

  const showGuestMobileMenu = !user && isMobile;
  const showMenuToggle = !isLoading && showGuestMobileMenu;

  // No mobile (<= 767px) das rotas internas autenticadas, o cabeçalho limpo em 1 linha
  // substitui a barra superior antiga (sem logo redundante nem borda verde).
  if (!isLoading && user && isMobile && isAuthInternalRoute(location.pathname)) {
    return null;
  }

  return (
    <header className={styles.header} ref={headerRef}>
      <div className={`container ${styles.inner}`}>
        <Link
          to={user ? '/dashboard' : '/'}
          className={styles.brandLink}
          onClick={() => setMenuOpen(false)}
        >
          <BrandLogo size={isCompactNav ? 'sm' : 'md'} />
        </Link>

        {isLoading ? (
          <div className={styles.loadingSlot} aria-hidden="true" />
        ) : user ? (
          <div className={styles.desktopNavGroup}>
            {!isMobile && (
              <nav
                id="primary-navigation"
                aria-label="Navegação principal"
                className={styles.nav}
              >
                {PRIMARY_AUTH_LINKS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) =>
                        `${styles.navLink} ${isActive ? styles.active : ''}`
                      }
                    >
                      <Icon size={isCompactNav ? 16 : 17} aria-hidden="true" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </nav>
            )}

            <UnifiedStatusPill user={user} compact />
          </div>
        ) : (
          <>
            {!isMobile && (
              <nav
                id="primary-navigation"
                aria-label="Navegação principal"
                className={styles.nav}
              >
                <NavLink
                  to="/"
                  end
                  className={({ isActive }) =>
                    `${styles.navLink} ${isActive ? styles.active : ''}`
                  }
                >
                  Início
                </NavLink>
                <NavLink
                  to="/sobre"
                  className={({ isActive }) =>
                    `${styles.navLink} ${isActive ? styles.active : ''}`
                  }
                >
                  Sobre
                </NavLink>
                <NavLink
                  to="/login"
                  className={({ isActive }) =>
                    `${styles.navLink} ${isActive ? styles.active : ''}`
                  }
                >
                  Entrar
                </NavLink>
                <Link to="/onboarding" className={styles.ctaLink}>
                  Criar conta
                </Link>
              </nav>
            )}

            {showMenuToggle && (
              <button
                ref={menuButtonRef}
                type="button"
                className={styles.menuButton}
                aria-expanded={menuOpen}
                aria-controls="primary-navigation"
                aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
                onClick={() => setMenuOpen((prev) => !prev)}
              >
                {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
              </button>
            )}

            {showGuestMobileMenu && menuOpen && (
              <nav
                id="primary-navigation"
                aria-label="Navegação principal"
                className={styles.drawer}
              >
                <div className={styles.guestDrawerLinks}>
                  <NavLink
                    to="/"
                    end
                    className={({ isActive }) =>
                      `${styles.drawerLink} ${isActive ? styles.active : ''}`
                    }
                    onClick={() => setMenuOpen(false)}
                  >
                    Início
                  </NavLink>
                  <NavLink
                    to="/sobre"
                    className={({ isActive }) =>
                      `${styles.drawerLink} ${isActive ? styles.active : ''}`
                    }
                    onClick={() => setMenuOpen(false)}
                  >
                    Sobre
                  </NavLink>
                  <NavLink
                    to="/login"
                    className={({ isActive }) =>
                      `${styles.drawerLink} ${isActive ? styles.active : ''}`
                    }
                    onClick={() => setMenuOpen(false)}
                  >
                    Entrar
                  </NavLink>
                  <Link
                    to="/onboarding"
                    className={styles.ctaLinkMobile}
                    onClick={() => setMenuOpen(false)}
                  >
                    Criar conta
                  </Link>
                </div>
              </nav>
            )}
          </>
        )}
      </div>
    </header>
  );
}
