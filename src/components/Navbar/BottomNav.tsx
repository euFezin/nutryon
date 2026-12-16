import { useEffect, useRef, useState } from 'react';
import {
  Database,
  Droplets,
  Dumbbell,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Settings,
  Target,
  TrendingUp,
  Utensils,
  X,
} from 'lucide-react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/app/providers/useAuth';
import { Badge } from '@/components/ui';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useSetupStatus } from '@/hooks/useSetupStatus';
import styles from './BottomNav.module.css';

const PRIMARY_TABS = [
  { to: '/dashboard', label: 'Painel', icon: LayoutDashboard },
  { to: '/rastreador', label: 'Refeições', icon: Utensils },
  { to: '/habitos', label: 'Hábitos', icon: Droplets },
  { to: '/exercicios', label: 'Exercícios', icon: Dumbbell },
] as const;

const MORE_ROUTES = [
  '/evolucao',
  '/calculadora',
  '/alimentos',
  '/configuracoes',
  '/sobre',
  '/termos',
  '/privacidade',
] as const;

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function BottomNav() {
  const { user, isLoading, persistAcrossRestarts, logout } = useAuth();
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

  const isMoreRouteActive = MORE_ROUTES.some((route) => location.pathname.startsWith(route));

  async function handleLogout() {
    setMoreOpen(false);
    navigate('/', { replace: true });
    await logout();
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

            <div className={styles.accountBlock}>
              <div className={styles.accountTop}>
                <span className={styles.avatar} aria-hidden="true">
                  {getInitials(user.name)}
                </span>
                <div className={styles.accountIdentity}>
                  <strong className={styles.accountName}>{user.name}</strong>
                  <span className={styles.accountEmail}>{user.email}</span>
                </div>
              </div>
              <Badge variant="neutral">
                {persistAcrossRestarts ? 'Sessão persistente ativa' : 'Sessão temporária da aba'}
              </Badge>
            </div>

            <section className={styles.sheetSection} aria-label="Evolução, metas e catálogo">
              <span className={styles.sectionLabel}>Evolução, metas e catálogo</span>
              <div className={styles.sheetLinks}>
                <NavLink
                  to="/evolucao"
                  className={({ isActive }) =>
                    `${styles.sheetItem} ${isActive ? styles.sheetItemActive : ''}`
                  }
                  onClick={() => setMoreOpen(false)}
                >
                  <span className={styles.itemIcon} aria-hidden="true">
                    <TrendingUp size={18} />
                  </span>
                  <span className={styles.itemText}>
                    <strong className={styles.itemTitle}>Evolução</strong>
                    <span className={styles.itemSubtitle}>
                      Peso corporal, relatórios nutricionais e consistência
                    </span>
                  </span>
                </NavLink>

                <NavLink
                  to="/calculadora"
                  className={({ isActive }) =>
                    `${styles.sheetItem} ${isActive ? styles.sheetItemActive : ''} ${
                      hasPendingSetup ? styles.sheetItemFeatured : ''
                    }`
                  }
                  onClick={() => setMoreOpen(false)}
                >
                  <span className={styles.itemIcon} aria-hidden="true">
                    <Target size={18} />
                  </span>
                  <span className={styles.itemText}>
                    <span className={styles.itemTitleRow}>
                      <strong className={styles.itemTitle}>Perfil e Metas</strong>
                      {hasPendingSetup && <Badge variant="warning">Configurar</Badge>}
                    </span>
                    <span className={styles.itemSubtitle}>
                      Seus dados físicos, objetivo e meta diária
                    </span>
                  </span>
                </NavLink>

                <NavLink
                  to="/alimentos"
                  className={({ isActive }) =>
                    `${styles.sheetItem} ${isActive ? styles.sheetItemActive : ''}`
                  }
                  onClick={() => setMoreOpen(false)}
                >
                  <span className={styles.itemIcon} aria-hidden="true">
                    <Database size={18} />
                  </span>
                  <span className={styles.itemText}>
                    <strong className={styles.itemTitle}>Alimentos</strong>
                    <span className={styles.itemSubtitle}>
                      Tabelas oficiais e seus alimentos personalizados
                    </span>
                  </span>
                </NavLink>
              </div>
            </section>

            <section className={styles.sheetSection} aria-label="Conta e sessão">
              <span className={styles.sectionLabel}>Conta e sessão</span>
              <div className={styles.sheetLinks}>
                <NavLink
                  to="/configuracoes"
                  className={({ isActive }) =>
                    `${styles.sheetItem} ${isActive ? styles.sheetItemActive : ''}`
                  }
                  onClick={() => setMoreOpen(false)}
                >
                  <span className={styles.itemIcon} aria-hidden="true">
                    <Settings size={18} />
                  </span>
                  <span className={styles.itemText}>
                    <strong className={styles.itemTitle}>Configurações</strong>
                    <span className={styles.itemSubtitle}>
                      Dados de acesso, senha e sessão neste navegador
                    </span>
                  </span>
                </NavLink>

                <button type="button" className={styles.logoutItem} onClick={handleLogout}>
                  <span className={styles.logoutIcon} aria-hidden="true">
                    <LogOut size={18} />
                  </span>
                  <span className={styles.itemText}>
                    <strong className={styles.itemTitle}>Sair</strong>
                    <span className={styles.itemSubtitle}>Encerrar sessão atual neste navegador</span>
                  </span>
                </button>
              </div>
            </section>

            <footer className={styles.sheetFooter} aria-label="Links institucionais">
              <div className={styles.sheetFooterLinks}>
                <Link to="/sobre" className={styles.sheetFooterLink} onClick={() => setMoreOpen(false)}>
                  Sobre
                </Link>
                <span aria-hidden="true">·</span>
                <Link to="/termos" className={styles.sheetFooterLink} onClick={() => setMoreOpen(false)}>
                  Termos
                </Link>
                <span aria-hidden="true">·</span>
                <Link
                  to="/privacidade"
                  className={styles.sheetFooterLink}
                  onClick={() => setMoreOpen(false)}
                >
                  Privacidade
                </Link>
              </div>
              <span className={styles.sheetVersion}>Nutryon · v1.16.0</span>
            </footer>
          </div>
        </div>
      )}

      <nav className={styles.bar} aria-label="Navegação móvel">
        {PRIMARY_TABS.map((tab) => {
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
              <Icon size={18} aria-hidden="true" />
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
            <LayoutGrid size={18} />
            {hasPendingSetup && <span className={styles.pendingDot} />}
          </span>
          <span className={styles.tabLabel}>Mais</span>
        </button>
      </nav>
    </>
  );
}
