import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronRight,
  Database,
  LogOut,
  Settings,
  Sparkles,
  Target,
  TrendingUp,
  X,
} from 'lucide-react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { useAuth } from '@/app/providers/useAuth';
import {
  ExerciseDumbbellIcon,
  HabitsHeartCheckIcon,
  HomeNavIcon,
  MealsPlateIcon,
  MoreDotsIcon,
} from '@/components/icons/NutryonIcons';
import { Badge } from '@/components/ui';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useSetupStatus } from '@/hooks/useSetupStatus';
import styles from './BottomNav.module.css';

const STANDARD_TABS = [
  { to: '/dashboard', label: 'Painel', icon: HomeNavIcon },
  { to: '/habitos', label: 'Hábitos', icon: HabitsHeartCheckIcon },
  { to: '/exercicios', label: 'Exercícios', icon: ExerciseDumbbellIcon },
] as const;

const SIMPLIFIED_TABS = [
  { to: '/dashboard', label: 'Painel', icon: HomeNavIcon },
  { to: '/rastreador', label: 'Refeições', icon: MealsPlateIcon },
  { to: '/habitos', label: 'Hábitos', icon: HabitsHeartCheckIcon },
] as const;

const BASE_MORE_ROUTES = [
  '/evolucao',
  '/calculadora',
  '/alimentos',
  '/configuracoes',
  '/sobre',
  '/termos',
  '/privacidade',
] as const;

const STANDARD_MORE_ROUTES = ['/rastreador', ...BASE_MORE_ROUTES] as const;

const SIMPLIFIED_MORE_ROUTES = ['/exercicios', ...BASE_MORE_ROUTES] as const;

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function BottomNav() {
  const { user, isLoading, persistAcrossRestarts, logout } = useAuth();
  const { isSimplifiedActive: isSimplified, updateUiPreferences } = useUiPreferences();
  const isMobile = useMediaQuery('(max-width: 768px)');
  const { loading: setupLoading, hasActivePlan } = useSetupStatus();
  const location = useLocation();
  const navigate = useNavigate();

  const [moreOpen, setMoreOpen] = useState(false);
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  const hasPendingSetup = Boolean(user) && !setupLoading && !hasActivePlan;

  const [prevRouteContext, setPrevRouteContext] = useState({
    pathname: location.pathname,
    isMobile,
  });
  if (prevRouteContext.pathname !== location.pathname || prevRouteContext.isMobile !== isMobile) {
    setPrevRouteContext({ pathname: location.pathname, isMobile });
    if (moreOpen) {
      setMoreOpen(false);
    }
  }

  useEffect(() => {
    if (!moreOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMoreOpen(false);
        moreButtonRef.current?.focus();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [moreOpen]);

  if (isLoading || !user || !isMobile) {
    return null;
  }

  const primaryTabs = isSimplified ? SIMPLIFIED_TABS : STANDARD_TABS;
  const moreRoutes = isSimplified ? SIMPLIFIED_MORE_ROUTES : STANDARD_MORE_ROUTES;
  const isMoreRouteActive = moreRoutes.some((route) => location.pathname.startsWith(route));

  async function handleLogout() {
    setMoreOpen(false);
    navigate('/', { replace: true });
    await logout();
  }

  function handleToggleSimplified() {
    void updateUiPreferences({
      interfaceMode: isSimplified ? 'standard' : 'simplified',
    });
    setMoreOpen(false);
  }

  return (
    <>
      {moreOpen && (
        <div
          className={styles.sheetBackdrop}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setMoreOpen(false);
            }
          }}
        >
          <div
            id="mobile-more-sheet"
            className={styles.sheet}
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-more-sheet-title"
          >
            <div className={styles.sheetHeader}>
              <h2 id="mobile-more-sheet-title" className={styles.sheetTitle}>
                Mais opções
              </h2>
              <button
                type="button"
                className={styles.closeBtn}
                aria-label="Fechar painel Mais"
                onClick={() => setMoreOpen(false)}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className={styles.accountCompact}>
              <span className={styles.avatar} aria-hidden="true">
                {getInitials(user.name)}
              </span>
              <div className={styles.accountIdentity}>
                <strong className={styles.accountName}>{user.name}</strong>
                <span className={styles.accountEmail}>{user.email}</span>
              </div>
              <span className={styles.sessionPill}>
                <Check size={12} aria-hidden="true" />
                <span>{persistAcrossRestarts ? 'Sessão local' : 'Temporária'}</span>
              </span>
            </div>

            <section className={styles.sheetSection} aria-label="Navegação e ferramentas">
              <span className={styles.sectionLabel}>Navegação rápida</span>
              <div className={styles.gridCards}>
                {!isSimplified ? (
                  <NavLink
                    to="/rastreador"
                    className={({ isActive }) =>
                      `${styles.gridCard} ${isActive ? styles.gridCardActive : ''}`
                    }
                    onClick={() => setMoreOpen(false)}
                  >
                    <span className={`${styles.gridIcon} ${styles.gridIconMeals}`} aria-hidden="true">
                      <MealsPlateIcon size={21} />
                    </span>
                    <strong className={styles.gridTitle}>Refeições</strong>
                    <span className={styles.gridSub}>Diário e macros</span>
                  </NavLink>
                ) : (
                  <NavLink
                    to="/exercicios"
                    className={({ isActive }) =>
                      `${styles.gridCard} ${isActive ? styles.gridCardActive : ''}`
                    }
                    onClick={() => setMoreOpen(false)}
                  >
                    <span className={`${styles.gridIcon} ${styles.gridIconMeals}`} aria-hidden="true">
                      <ExerciseDumbbellIcon size={21} />
                    </span>
                    <strong className={styles.gridTitle}>Exercícios</strong>
                    <span className={styles.gridSub}>Treinos e gasto</span>
                  </NavLink>
                )}

                <NavLink
                  to="/alimentos"
                  className={({ isActive }) =>
                    `${styles.gridCard} ${isActive ? styles.gridCardActive : ''}`
                  }
                  onClick={() => setMoreOpen(false)}
                >
                  <span className={`${styles.gridIcon} ${styles.gridIconFoods}`} aria-hidden="true">
                    <Database size={20} />
                  </span>
                  <strong className={styles.gridTitle}>Alimentos</strong>
                  <span className={styles.gridSub}>Catálogo e itens</span>
                </NavLink>

                <NavLink
                  to="/evolucao"
                  className={({ isActive }) =>
                    `${styles.gridCard} ${isActive ? styles.gridCardActive : ''}`
                  }
                  onClick={() => setMoreOpen(false)}
                >
                  <span className={`${styles.gridIcon} ${styles.gridIconEvolution}`} aria-hidden="true">
                    <TrendingUp size={20} />
                  </span>
                  <strong className={styles.gridTitle}>Evolução</strong>
                  <span className={styles.gridSub}>Peso e relatórios</span>
                </NavLink>

                <NavLink
                  to="/calculadora"
                  className={({ isActive }) =>
                    `${styles.gridCard} ${isActive ? styles.gridCardActive : ''} ${
                      hasPendingSetup ? styles.gridCardFeatured : ''
                    }`
                  }
                  onClick={() => setMoreOpen(false)}
                >
                  <div className={styles.gridCardTopRow}>
                    <span className={`${styles.gridIcon} ${styles.gridIconGoals}`} aria-hidden="true">
                      <Target size={20} />
                    </span>
                    {hasPendingSetup && <Badge variant="warning">Configurar</Badge>}
                  </div>
                  <strong className={styles.gridTitle}>Perfil e Metas</strong>
                  <span className={styles.gridSub}>Objetivo e meta</span>
                </NavLink>
              </div>
            </section>

            <section className={styles.sheetSection} aria-label="Preferências e conta">
              <span className={styles.sectionLabel}>Preferências e conta</span>

              <div className={styles.bottomStack}>
                <div className={styles.prefsStrip}>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isSimplified}
                    aria-label="Modo Simplificado"
                    className={styles.stripActionBtn}
                    onClick={handleToggleSimplified}
                  >
                    <span className={styles.stripIconSparkle} aria-hidden="true">
                      <Sparkles size={18} />
                    </span>
                    <span className={styles.stripLabel}>Modo Simplificado</span>
                    <span
                      className={`${styles.switchTrack} ${
                        isSimplified ? styles.switchTrackOn : ''
                      }`}
                      aria-hidden="true"
                    >
                      <span className={styles.switchThumb} />
                    </span>
                  </button>

                  <NavLink
                    to="/configuracoes"
                    className={({ isActive }) =>
                      `${styles.stripActionBtn} ${isActive ? styles.stripActionActive : ''}`
                    }
                    onClick={() => setMoreOpen(false)}
                  >
                    <span className={styles.stripIconMuted} aria-hidden="true">
                      <Settings size={18} />
                    </span>
                    <span className={styles.stripLabel}>Configurações</span>
                    <ChevronRight size={17} className={styles.rowChevron} aria-hidden="true" />
                  </NavLink>
                </div>

                <button type="button" className={styles.logoutRow} onClick={handleLogout}>
                  <LogOut size={17} aria-hidden="true" />
                  <span className={styles.logoutLabel}>Sair</span>
                  <ChevronRight size={16} className={styles.logoutChevron} aria-hidden="true" />
                </button>
              </div>
            </section>
          </div>
        </div>
      )}

      <nav
        className={`${styles.bar} ${isSimplified ? styles.barSimplified : ''}`}
        aria-label="Navegação móvel"
      >
        {primaryTabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              className={({ isActive }) =>
                `${styles.tab} ${isActive && !moreOpen ? styles.tabActive : ''}`
              }
              onClick={() => setMoreOpen(false)}
            >
              <Icon size={21} aria-hidden="true" />
              <span className={styles.tabLabel}>{tab.label}</span>
            </NavLink>
          );
        })}

        <button
          ref={moreButtonRef}
          type="button"
          className={`${styles.tab} ${moreOpen || isMoreRouteActive ? styles.tabActive : ''}`}
          aria-expanded={moreOpen}
          aria-controls="mobile-more-sheet"
          onClick={() => setMoreOpen((prev) => !prev)}
        >
          <span className={styles.tabIconWrap} aria-hidden="true">
            <MoreDotsIcon size={21} />
            {hasPendingSetup && <span className={styles.pendingDot} />}
          </span>
          <span className={styles.tabLabel}>Mais</span>
        </button>
      </nav>
    </>
  );
}
