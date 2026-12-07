import { useState } from 'react';
import { LogOut, Menu, X } from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '@/app/providers/useAuth';
import { BrandLogo } from '@/components/BrandLogo/BrandLogo';
import styles from './Navbar.module.css';

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  async function handleLogout() {
    setMenuOpen(false);
    navigate('/', { replace: true });
    await logout();
  }

  return (
    <header className={styles.header}>
      <div className={`container ${styles.inner}`}>
        <Link
          to={user ? '/dashboard' : '/'}
          className={styles.brandLink}
          onClick={() => setMenuOpen(false)}
        >
          <BrandLogo size="sm" />
        </Link>

        <button
          type="button"
          className={styles.menuButton}
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>

        <nav
          id="primary-navigation"
          aria-label="Navegação principal"
          className={`${styles.nav} ${menuOpen ? styles.navOpen : ''}`}
        >
          {user ? (
            <>
              <NavLink
                to="/dashboard"
                className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}
                onClick={() => setMenuOpen(false)}
              >
                Painel
              </NavLink>
              <NavLink
                to="/calculadora"
                className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}
                onClick={() => setMenuOpen(false)}
              >
                Calculadora
              </NavLink>
              <NavLink
                to="/rastreador"
                className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}
                onClick={() => setMenuOpen(false)}
              >
                Rastreador
              </NavLink>
              <NavLink
                to="/habitos"
                className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}
                onClick={() => setMenuOpen(false)}
              >
                Hábitos
              </NavLink>
              <NavLink
                to="/evolucao"
                className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}
                onClick={() => setMenuOpen(false)}
              >
                Evolução
              </NavLink>
              <NavLink
                to="/alimentos"
                className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}
                onClick={() => setMenuOpen(false)}
              >
                Alimentos
              </NavLink>
              <NavLink
                to="/configuracoes"
                className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}
                onClick={() => setMenuOpen(false)}
              >
                Configurações
              </NavLink>
              <button type="button" className={styles.logoutButton} onClick={handleLogout}>
                <LogOut size={15} aria-hidden="true" />
                Sair
              </button>
            </>
          ) : (
            <>
              <NavLink
                to="/"
                end
                className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}
                onClick={() => setMenuOpen(false)}
              >
                Início
              </NavLink>
              <NavLink
                to="/sobre"
                className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}
                onClick={() => setMenuOpen(false)}
              >
                Sobre
              </NavLink>
              <NavLink
                to="/login"
                className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}
                onClick={() => setMenuOpen(false)}
              >
                Entrar
              </NavLink>
              <Link
                to="/cadastro"
                className={styles.ctaLink}
                onClick={() => setMenuOpen(false)}
              >
                Criar conta
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
