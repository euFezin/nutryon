import { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogOut, Settings } from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';
import { Badge } from '@/components/ui';
import type { PublicUser } from '@/domain/types';
import styles from './AccountMenu.module.css';

export interface AccountMenuProps {
  user: PublicUser;
  persistAcrossRestarts: boolean;
  onLogout: () => Promise<void> | void;
}

function getUserInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AccountMenu({ user, persistAcrossRestarts, onLogout }: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const location = useLocation();

  const firstName = user.name.trim().split(/\s+/)[0] ?? 'Conta';
  const initials = getUserInitials(user.name);
  const isSettingsActive = location.pathname === '/configuracoes';

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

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
    <div className={styles.wrapper} ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        className={`${styles.trigger} ${open || isSettingsActive ? styles.triggerActive : ''}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="account-menu-panel"
        aria-label="Menu da conta"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className={styles.avatar} aria-hidden="true">
          {initials}
        </span>
        <span className={styles.firstName}>{firstName}</span>
        <ChevronDown
          size={15}
          aria-hidden="true"
          className={`${styles.chevron} ${open ? styles.chevronOpen : ''}`}
        />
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
              <span className={styles.localHint}>Dados locais isolados neste navegador.</span>
            </div>
          </div>

          <div className={styles.actions}>
            <NavLink
              to="/configuracoes"
              className={({ isActive }) =>
                `${styles.actionLink} ${isActive ? styles.actionLinkActive : ''}`
              }
              onClick={() => setOpen(false)}
            >
              <Settings size={16} aria-hidden="true" />
              <span>Configurações</span>
            </NavLink>

            <button type="button" className={styles.logoutAction} onClick={handleLogoutClick}>
              <LogOut size={16} aria-hidden="true" />
              <span>Sair</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
