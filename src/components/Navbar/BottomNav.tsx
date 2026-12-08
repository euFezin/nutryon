import { useEffect, useRef, useState } from 'react';
import {
  Calculator,
  Database,
  Droplets,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Settings,
  TrendingUp,
  Utensils,
  X,
} from 'lucide-react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/app/providers/useAuth';
import { Badge } from '@/components/ui';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import styles from './BottomNav.module.css';

const PRIMARY_TABS = [
  { to: '/dashboard', label: 'Painel', icon: LayoutDashboard },
  { to: '/rastreador', label: 'Rastreador', icon: Utensils },
  { to: '/habitos', label: 'Hábitos', icon: Droplets },
  { to: '/evolucao', label: 'Evolução', icon: TrendingUp },
] as const;

const MORE_ROUTES = ['/calculadora', '/alimentos', '/configuracoes'] as const;

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function BottomNav() {
  const { user, isLoading, persistAcrossRestarts, logout } = useAuth();
  const isMobile = useMediaQuery('(max-width: 768px)');
  const location = useLocation();
  const navigate = useNavigate();

  const [moreOpen, setMoreOpen] = useState(false);
  const moreButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMoreOpen(false);
  }, [location.pathname, isMobile]);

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

            <section className={styles.sheetSection} aria-label="Ferramentas e catálogo">
              <span className={styles.sectionLabel}>Ferramentas e catálogo</span>
              <div className={styles.sheetLinks}>
                <NavLink
                  to="/calculadora"
                  className={({ isActive }) =>
                    `${styles.sheetItem} ${isActive ? styles.sheetItemActive : ''}`
                  }
                  onClick={() => setMoreOpen(false)}
                >
                  <span className={styles.itemIcon} aria-hidden="true">
                    <Calculator size={18} />
                  </span>
                  <span className={styles.itemText}>
                    <strong className={styles.itemTitle}>Calculadora</strong>
                    <span className={styles.itemSubtitle}>
                      TMB, TDEE e metas de macronutrientes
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
                      Tabela TACO, TBCA/USP e Meus alimentos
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
                      Dados de acesso, senha e sessão local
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
              <Icon size={20} aria-hidden="true" />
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
          <LayoutGrid size={20} aria-hidden="true" />
          <span className={styles.tabLabel}>Mais</span>
        </button>
      </nav>
    </>
  );
}
