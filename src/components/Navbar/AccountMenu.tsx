import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Database,
  LogOut,
  Settings,
  ShoppingBag,
  Sparkles,
  Target,
  UserCircle2,
} from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { Badge } from '@/components/ui';
import { getVixAvatarById } from '@/domain/vix/vixCatalog';
import type { PublicUser } from '@/domain/types';
import styles from './AccountMenu.module.css';

export interface AccountMenuProps {
  user: PublicUser;
  persistAcrossRestarts: boolean;
  onLogout: () => Promise<void> | void;
  /** Mantido para compatibilidade com chamadores; Perfil e Metas agora integra a lista hierárquica. */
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
  onLogout,
  showProfileGoalsLink = false,
  hasPendingSetup = false,
  compact = false,
  embedded = false,
}: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const [avatarImgFailed, setAvatarImgFailed] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  const {
    isMobileViewport,
    isSimplifiedActive,
    selectedVixAvatarId,
    updateUiPreferences,
  } = useUiPreferences();

  const vixAvatar = getVixAvatarById(selectedVixAvatarId);
  const [prevAvatarId, setPrevAvatarId] = useState(vixAvatar.id);
  if (prevAvatarId !== vixAvatar.id) {
    setPrevAvatarId(vixAvatar.id);
    if (avatarImgFailed) {
      setAvatarImgFailed(false);
    }
  }

  const firstName = user.name.trim().split(/\s+/)[0] ?? 'Conta';
  const initials = getUserInitials(user.name);
  const isSettingsActive =
    location.pathname === '/configuracoes' || location.pathname === '/perfil/editar';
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

  function handleToggleSimplifiedMode() {
    const nextMode = isSimplifiedActive ? 'standard' : 'simplified';
    void updateUiPreferences({ interfaceMode: nextMode });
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
          {!avatarImgFailed ? (
            <img
              src={vixAvatar.imagePath}
              alt=""
              className={styles.avatarImg}
              onError={() => setAvatarImgFailed(true)}
            />
          ) : (
            initials
          )}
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
          <div className={styles.headerSection}>
            <div className={styles.summaryTop}>
              <span className={styles.avatarLg} aria-hidden="true">
                {!avatarImgFailed ? (
                  <img
                    src={vixAvatar.imagePath}
                    alt=""
                    className={styles.avatarImgLg}
                    onError={() => setAvatarImgFailed(true)}
                  />
                ) : (
                  initials
                )}
              </span>
              <div className={styles.identity}>
                <strong className={styles.fullName}>{user.name}</strong>
                <span className={styles.email}>{user.email}</span>
              </div>
            </div>
          </div>

          <div className={styles.divider} aria-hidden="true" />

          <div className={styles.actions}>
            <NavLink
              to="/perfil"
              className={({ isActive }) =>
                `${styles.optionRow} ${isActive ? styles.optionRowActive : ''}`
              }
              onClick={() => setOpen(false)}
            >
              <span className={`${styles.optionIcon} ${styles.iconTarget}`} aria-hidden="true">
                <UserCircle2 size={18} />
              </span>
              <span className={styles.optionText}>
                <strong className={styles.optionTitle}>Meu Perfil</strong>
                <span className={styles.optionDesc}>Avatar VIX, conta e metas</span>
              </span>
              <ChevronRight size={16} className={styles.optionChevron} aria-hidden="true" />
            </NavLink>

            <NavLink
              to="/meu-vix"
              className={({ isActive }) =>
                `${styles.optionRow} ${isActive ? styles.optionRowActive : ''}`
              }
              onClick={() => setOpen(false)}
            >
              <span className={`${styles.optionIcon} ${styles.iconSparkles}`} aria-hidden="true">
                <Sparkles size={18} />
              </span>
              <span className={styles.optionText}>
                <strong className={styles.optionTitle}>Meu VIX</strong>
                <span className={styles.optionDesc}>{vixAvatar.name}</span>
              </span>
              <ChevronRight size={16} className={styles.optionChevron} aria-hidden="true" />
            </NavLink>

            <NavLink
              to="/calculadora"
              className={({ isActive }) =>
                `${styles.optionRow} ${isActive ? styles.optionRowActive : ''}`
              }
              onClick={() => setOpen(false)}
            >
              <span className={`${styles.optionIcon} ${styles.iconTarget}`} aria-hidden="true">
                <Target size={18} />
              </span>
              <span className={styles.optionText}>
                <span className={styles.optionTitleRow}>
                  <strong className={styles.optionTitle}>Perfil e Metas</strong>
                  {hasPendingSetup && <Badge variant="warning">Configurar</Badge>}
                </span>
                <span className={styles.optionDesc}>Dados físicos, objetivo e meta diária</span>
              </span>
              <ChevronRight size={16} className={styles.optionChevron} aria-hidden="true" />
            </NavLink>

            <NavLink
              to="/alimentos"
              className={({ isActive }) =>
                `${styles.optionRow} ${isActive ? styles.optionRowActive : ''}`
              }
              onClick={() => setOpen(false)}
            >
              <span className={`${styles.optionIcon} ${styles.iconTarget}`} aria-hidden="true">
                <Database size={18} />
              </span>
              <span className={styles.optionText}>
                <strong className={styles.optionTitle}>Alimentos</strong>
                <span className={styles.optionDesc}>Catálogo TACO, TBCA e meus itens</span>
              </span>
              <ChevronRight size={16} className={styles.optionChevron} aria-hidden="true" />
            </NavLink>

            <NavLink
              to="/loja"
              className={({ isActive }) =>
                `${styles.optionRow} ${isActive ? styles.optionRowActive : ''}`
              }
              onClick={() => setOpen(false)}
            >
              <span className={`${styles.optionIcon} ${styles.iconSparkles}`} aria-hidden="true">
                <ShoppingBag size={18} />
              </span>
              <span className={styles.optionText}>
                <strong className={styles.optionTitle}>Lojinha</strong>
                <span className={styles.optionDesc}>Escudos de streak e recompensas</span>
              </span>
              <ChevronRight size={16} className={styles.optionChevron} aria-hidden="true" />
            </NavLink>

            {isMobileViewport && (
              <button
                type="button"
                role="switch"
                aria-checked={isSimplifiedActive}
                className={styles.optionRow}
                onClick={handleToggleSimplifiedMode}
              >
                <span className={`${styles.optionIcon} ${styles.iconSparkles}`} aria-hidden="true">
                  <Sparkles size={18} />
                </span>
                <span className={styles.optionText}>
                  <strong className={styles.optionTitle}>Modo Simplificado</strong>
                  <span className={styles.optionDesc}>Visual limpo e essencial</span>
                </span>
                <span
                  className={`${styles.switchTrack} ${
                    isSimplifiedActive ? styles.switchTrackOn : ''
                  }`}
                  aria-hidden="true"
                >
                  <span className={styles.switchThumb} />
                </span>
              </button>
            )}

            <NavLink
              to="/perfil/editar"
              className={({ isActive }) =>
                `${styles.optionRow} ${isActive ? styles.optionRowActive : ''}`
              }
              onClick={() => setOpen(false)}
            >
              <span className={`${styles.optionIcon} ${styles.iconSettings}`} aria-hidden="true">
                <Settings size={18} />
              </span>
              <span className={styles.optionText}>
                <strong className={styles.optionTitle}>Configurações</strong>
                <span className={styles.optionDesc}>Preferências e conta</span>
              </span>
              <ChevronRight size={16} className={styles.optionChevron} aria-hidden="true" />
            </NavLink>
          </div>

          <div className={styles.divider} aria-hidden="true" />

          <button type="button" className={styles.logoutRow} onClick={handleLogoutClick}>
            <span className={styles.logoutIcon} aria-hidden="true">
              <LogOut size={18} />
            </span>
            <span className={styles.logoutText}>Sair</span>
            <ChevronRight size={16} className={styles.logoutChevron} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
