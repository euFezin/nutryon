import { useEffect, useRef, useState } from 'react';
import { LogOut, Menu, Settings, X } from 'lucide-react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/app/providers/useAuth';
import { isAuthInternalRoute } from '@/app/routing/authInternalRoutes';
import { BrandLogo } from '@/components/BrandLogo/BrandLogo';
import {
  ExerciseDumbbellIcon,
  HabitsHeartCheckIcon,
  HomeNavIcon,
  MealsPlateIcon,
} from '@/components/icons/NutryonIcons';
import { Badge } from '@/components/ui';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useSetupStatus } from '@/hooks/useSetupStatus';
import { AccountMenu } from './AccountMenu';
import styles from './Navbar.module.css';

const PRIMARY_AUTH_LINKS = [
  { to: '/dashboard', label: 'Painel', icon: HomeNavIcon },
  { to: '/calculadora', label: 'Perfil e Metas', icon: null },
  { to: '/rastreador', label: 'Refeições', icon: MealsPlateIcon },
  { to: '/habitos', label: 'Hábitos', icon: HabitsHeartCheckIcon },
  { to: '/exercicios', label: 'Exercícios', icon: ExerciseDumbbellIcon },
  { to: '/evolucao', label: 'Evolução', icon: null },
  { to: '/alimentos', label: 'Alimentos', icon: null },
] as const;

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Navbar() {
  const { user, isLoading, persistAcrossRestarts, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const isMobile = useMediaQuery('(max-width: 768px)');
  const isCompactNav = useMediaQuery('(max-width: 1120px)');
  const { loading: setupLoading, hasActivePlan } = useSetupStatus();
  const hasPendingSetup = Boolean(user) && !setupLoading && !hasActivePlan;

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

  async function handleLogout() {
    setMenuOpen(false);
    navigate('/', { replace: true });
    await logout();
  }

  const showTabletDrawer = Boolean(user) && isCompactNav && !isMobile;
  const showGuestMobileMenu = !user && isMobile;
  const showMenuToggle = !isLoading && (showTabletDrawer || showGuestMobileMenu);

  // No mobile (<= 768px) das rotas internas autenticadas, o cabeçalho limpo em 1 linha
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
          <BrandLogo size="sm" />
        </Link>

        {isLoading ? (
          <div className={styles.loadingSlot} aria-hidden="true" />
        ) : user ? (
          <>
            {!isCompactNav && (
              <div className={styles.desktopNavGroup}>
                <nav
                  id="primary-navigation"
                  aria-label="Navegação principal"
                  className={styles.nav}
                >
                  {PRIMARY_AUTH_LINKS.map((item) => {
                    const showPendingDot = item.to === '/calculadora' && hasPendingSetup;
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        title={
                          showPendingDot
                            ? 'Configure seu perfil e ative sua meta nutricional'
                            : undefined
                        }
                        className={({ isActive }) =>
                          `${styles.navLink} ${isActive ? styles.active : ''}`
                        }
                      >
                        {Icon && <Icon size={15} aria-hidden="true" />}
                        {item.label}
                        {showPendingDot && <span className={styles.pendingDot} aria-hidden="true" />}
                      </NavLink>
                    );
                  })}
                </nav>

                <AccountMenu
                  user={user}
                  persistAcrossRestarts={persistAcrossRestarts}
                  onLogout={handleLogout}
                />
              </div>
            )}

            {isMobile && (
              <AccountMenu
                user={user}
                persistAcrossRestarts={persistAcrossRestarts}
                onLogout={handleLogout}
                showProfileGoalsLink
                hasPendingSetup={hasPendingSetup}
                compact
              />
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

            {showTabletDrawer && menuOpen && (
              <nav
                id="primary-navigation"
                aria-label="Navegação principal"
                className={styles.drawer}
              >
                <div className={styles.drawerAccount}>
                  <div className={styles.drawerAccountTop}>
                    <span className={styles.drawerAvatar} aria-hidden="true">
                      {getInitials(user.name)}
                    </span>
                    <div className={styles.drawerIdentity}>
                      <strong className={styles.drawerFullName}>{user.name}</strong>
                      <span className={styles.drawerEmail}>{user.email}</span>
                    </div>
                  </div>
                  <Badge variant="neutral">
                    {persistAcrossRestarts ? 'Sessão persistente ativa' : 'Sessão temporária da aba'}
                  </Badge>
                </div>

                <div className={styles.drawerLinksGrid}>
                  {PRIMARY_AUTH_LINKS.map((item) => {
                    const showPendingDot = item.to === '/calculadora' && hasPendingSetup;
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        className={({ isActive }) =>
                          `${styles.drawerLink} ${isActive ? styles.active : ''}`
                        }
                        onClick={() => setMenuOpen(false)}
                      >
                        {Icon && <Icon size={16} aria-hidden="true" />}
                        {item.label}
                        {showPendingDot && <span className={styles.pendingDot} aria-hidden="true" />}
                      </NavLink>
                    );
                  })}
                </div>

                <div className={styles.drawerAccountActions}>
                  <NavLink
                    to="/configuracoes"
                    className={({ isActive }) =>
                      `${styles.drawerAccountLink} ${isActive ? styles.active : ''}`
                    }
                    onClick={() => setMenuOpen(false)}
                  >
                    <Settings size={16} aria-hidden="true" />
                    <span>Configurações</span>
                  </NavLink>
                  <button type="button" className={styles.logoutButton} onClick={handleLogout}>
                    <LogOut size={15} aria-hidden="true" />
                    <span>Sair</span>
                  </button>
                </div>
              </nav>
            )}
          </>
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
                <Link to="/cadastro" className={styles.ctaLink}>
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
                    to="/cadastro"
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
