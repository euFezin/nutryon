import { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogOut, Settings, Sparkles, Target } from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { Badge } from '@/components/ui';
import type { PublicUser } from '@/domain/types';
import styles from './AccountMenu.module.css';

export interface AccountMenuProps {
  user: PublicUser;
  persistAcrossRestarts: boolean;
  onLogout: () => Promise<void> | void;
  /** Exibe atalho direto para Perfil e Metas (/calculadora) dentro do menu (usado no cabeçalho mobile). */
  showProfileGoalsLink?: boolean;
  /** Destaca visualmente quando o usuário ainda não concluiu a ativação da meta nutricional. */
  hasPendingSetup?: boolean;
  /** Modo compacto sem divisor lateral esquerdo (usado no cabeçalho mobile). */
  compact?: boolean;
  /** Modo embutido dentro da pílula unificada do Dashboard mobile (apenas avatar, sem borda própria). */
  embedded?: boolean;
}

function getUserInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AccountMenu({
  user,
  persistAcrossRestarts,
  onLogout,
  showProfileGoalsLink = false,
  hasPendingSetup = false,
  compact = false,
  embedded = false,
}: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  const { isMobileViewport, isSimplifiedActive, updateUiPreferences } = useUiPreferences();

  const firstName = user.name.trim().split(/\s+/)[0] ?? 'Conta';
  const initials = getUserInitials(user.name);
  const isSettingsActive = location.pathname === '/configuracoes';
  const isProfileGoalsActive = location.pathname === '/calculadora';

  const [prevPathname, setPrevPathname] = useState(location.pathname);
  if (prevPathname !== location.pathname) {
    setPrevPathname(location.pathname);
    if (open) {
      setOpen(false);
    }
  }

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    function handlePointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [open]);

  async function handleLogoutClick() {
    setOpen(false);
    await onLogout();
  }

  return (
    <div
      className={`${styles.wrapper} ${compact || embedded ? styles.wrapperCompact : ''}`}
      ref={containerRef}
    >
      <button
        ref={triggerRef}
        type="button"
        className={`${styles.trigger} ${embedded ? styles.triggerEmbedded : ''} ${
          open || isSettingsActive || (showProfileGoalsLink && isProfileGoalsActive)
            ? styles.triggerActive
            : ''
        }`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="account-menu-panel"
        aria-label="Menu da conta"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className={styles.avatar} aria-hidden="true">
          {initials}
          {hasPendingSetup && <span className={styles.pendingDot} />}
        </span>
        {!embedded && (
          <>
            <span className={styles.firstName}>{firstName}</span>
            <ChevronDown
              size={15}
              aria-hidden="true"
              className={`${styles.chevron} ${open ? styles.chevronOpen : ''}`}
            />
          </>
        )}
      </button>

      {open && (
        <div
          id="account-menu-panel"
          className={styles.panel}
          role="region"
          aria-label="Informações e ações da conta"
        >
          <div className={styles.accountSummary}>
            <div className={styles.summaryTop}>
              <span className={styles.avatarLg} aria-hidden="true">
                {initials}
              </span>
              <div className={styles.identity}>
                <strong className={styles.fullName}>{user.name}</strong>
                <span className={styles.email}>{user.email}</span>
              </div>
            </div>
            <div className={styles.sessionMeta}>
              <Badge variant="neutral">
                {persistAcrossRestarts ? 'Sessão persistente ativa' : 'Sessão temporária da aba'}
              </Badge>
              <span className={styles.localHint}>
                Dados salvos apenas neste navegador e dispositivo.
              </span>
            </div>
          </div>

          <div className={styles.actions}>
            {showProfileGoalsLink && (
              <NavLink
                to="/calculadora"
                className={({ isActive }) =>
                  `${styles.actionLink} ${isActive ? styles.actionLinkActive : ''}`
                }
                onClick={() => setOpen(false)}
              >
                <Target size={16} aria-hidden="true" />
                <span className={styles.actionText}>Perfil e Metas</span>
                {hasPendingSetup && <Badge variant="warning">Configurar</Badge>}
              </NavLink>
            )}

            {isMobileViewport && (
              <button
                type="button"
                className={styles.actionLink}
                onClick={() => {
                  const nextMode = isSimplifiedActive ? 'standard' : 'simplified';
                  void updateUiPreferences({ interfaceMode: nextMode });
                  setOpen(false);
                }}
              >
                <Sparkles size={16} aria-hidden="true" />
                <span className={styles.actionText}>
                  {isSimplifiedActive ? 'Voltar ao Modo Padrão' : 'Modo Simples'}
                </span>
                {isSimplifiedActive && <Badge variant="brand">Ativo</Badge>}
              </button>
            )}

            <NavLink
              to="/configuracoes"
              className={({ isActive }) =>
                `${styles.actionLink} ${isActive ? styles.actionLinkActive : ''}`
              }
              onClick={() => setOpen(false)}
            >
              <Settings size={16} aria-hidden="true" />
              <span className={styles.actionText}>Configurações</span>
            </NavLink>

            <button type="button" className={styles.logoutAction} onClick={handleLogoutClick}>
              <LogOut size={16} aria-hidden="true" />
              <span className={styles.actionText}>Sair</span>
            </button>
          </div>

          <div className={styles.institutionalFooter} aria-label="Links institucionais">
            <div className={styles.institutionalLinks}>
              <Link to="/sobre" className={styles.institutionalLink} onClick={() => setOpen(false)}>
                Sobre
              </Link>
              <span aria-hidden="true">·</span>
              <Link to="/termos" className={styles.institutionalLink} onClick={() => setOpen(false)}>
                Termos
              </Link>
              <span aria-hidden="true">·</span>
              <Link
                to="/privacidade"
                className={styles.institutionalLink}
                onClick={() => setOpen(false)}
              >
                Privacidade
              </Link>
            </div>
            <span className={styles.versionTag}>Nutryon · v1.19.0</span>
          </div>
        </div>
      )}
    </div>
  );
}
