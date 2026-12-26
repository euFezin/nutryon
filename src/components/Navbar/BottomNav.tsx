import type { ComponentType } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { useAuth } from '@/app/providers/useAuth';
import { isImmersiveSubRoutePath } from '@/app/routing/authInternalRoutes';
import {
  EvolutionNavIcon,
  ExerciseDumbbellIcon,
  HabitsHeartCheckIcon,
  HomeNavIcon,
  MealsPlateIcon,
  ProfileNavIcon,
} from '@/components/icons/NutryonIcons';
import {
  DEFAULT_SIMPLIFIED_BOTTOM_NAV_ITEMS,
  DEFAULT_STANDARD_BOTTOM_NAV_ITEMS,
  type BottomNavRouteId,
} from '@/domain/types';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useSetupStatus } from '@/hooks/useSetupStatus';
import { triggerHaptic } from '@/shared/haptics';
import styles from './BottomNav.module.css';

interface BottomNavTabConfig {
  id: BottomNavRouteId;
  to: string;
  label: string;
  icon: ComponentType<{ size?: number; 'aria-hidden'?: boolean | 'true' | 'false' }>;
}

const BOTTOM_NAV_TAB_MAP: Record<BottomNavRouteId, BottomNavTabConfig> = {
  dashboard: { id: 'dashboard', to: '/dashboard', label: 'Painel', icon: HomeNavIcon },
  habits: { id: 'habits', to: '/habitos', label: 'Hábitos', icon: HabitsHeartCheckIcon },
  exercises: { id: 'exercises', to: '/exercicios', label: 'Exercícios', icon: ExerciseDumbbellIcon },
  tracker: { id: 'tracker', to: '/rastreador', label: 'Refeições', icon: MealsPlateIcon },
  evolution: { id: 'evolution', to: '/evolucao', label: 'Evolução', icon: EvolutionNavIcon },
  profile: { id: 'profile', to: '/perfil', label: 'Perfil', icon: ProfileNavIcon },
};

const PROFILE_RELATED_ROUTES = [
  '/perfil',
  '/perfil/editar',
  '/meu-vix',
  '/medalhas',
  '/amigos',
  '/configuracoes',
  '/calculadora',
  '/loja',
  '/streaks',
  '/evolucao',
  '/sobre',
  '/termos',
  '/privacidade',
] as const;

export function BottomNav() {
  const { user, isLoading } = useAuth();
  const { bottomNavItems, isSimplifiedActive: isSimplified } = useUiPreferences();
  const isMobile = useMediaQuery('(max-width: 767px)');
  const { loading: setupLoading, hasActivePlan } = useSetupStatus();
  const location = useLocation();

  const hasPendingSetup = Boolean(user) && !setupLoading && !hasActivePlan;
  const isImmersiveSubRoute = isImmersiveSubRoutePath(location.pathname);

  if (isLoading || !user || !isMobile || isImmersiveSubRoute) {
    return null;
  }

  const defaultPinned = isSimplified
    ? DEFAULT_SIMPLIFIED_BOTTOM_NAV_ITEMS
    : DEFAULT_STANDARD_BOTTOM_NAV_ITEMS;
  const customWithoutProfile =
    bottomNavItems?.filter((id) => id !== 'profile') ?? [];
  const pinnedIds = customWithoutProfile.length >= 1 ? customWithoutProfile : defaultPinned;
  const primaryTabs = pinnedIds.map((id) => BOTTOM_NAV_TAB_MAP[id]);
  const pinnedRoutes = new Set(primaryTabs.map((tab) => tab.to));
  const isProfileHubActive = PROFILE_RELATED_ROUTES.some(
    (route) => !pinnedRoutes.has(route) && location.pathname.startsWith(route),
  );

  return (
    <>
      <div className={styles.bottomSafeScrim} aria-hidden="true" />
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
              aria-label={tab.label}
              title={tab.label}
              className={({ isActive }) =>
                `${styles.tab} ${isActive ? styles.tabActive : ''}`
              }
              onClick={() => triggerHaptic('light')}
            >
              <Icon size={23} aria-hidden="true" />
            </NavLink>
          );
        })}

        <NavLink
          to="/perfil"
          aria-label="Perfil"
          title="Perfil"
          className={({ isActive }) =>
            `${styles.tab} ${isActive || isProfileHubActive ? styles.tabActive : ''}`
          }
          onClick={() => triggerHaptic('light')}
        >
          <span className={styles.tabIconWrap} aria-hidden="true">
            <ProfileNavIcon size={23} />
            {hasPendingSetup && <span className={styles.pendingDot} />}
          </span>
        </NavLink>
      </nav>
    </>
  );
}
