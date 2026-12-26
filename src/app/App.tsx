import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { PersistenceProvider } from '@/app/providers/PersistenceProvider';
import { StreakCelebrationHost } from '@/app/providers/StreakCelebrationHost';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { UiPreferencesProvider } from '@/app/providers/UiPreferencesProvider';
import { useAuth } from '@/app/providers/useAuth';
import {
  isAuthInternalRoute,
  isImmersiveSubRoutePath,
} from '@/app/routing/authInternalRoutes';
import { GuestOnlyRoute } from '@/app/routing/GuestOnlyRoute';
import { OnboardingGateRoute } from '@/app/routing/OnboardingGateRoute';
import { ProtectedRoute } from '@/app/routing/ProtectedRoute';
import { Footer } from '@/components/Footer/Footer';
import { BottomNav } from '@/components/Navbar/BottomNav';
import { Navbar } from '@/components/Navbar/Navbar';
import { ToastProvider } from '@/components/ui';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { AboutPage } from '@/pages/AboutPage/AboutPage';
import { LoginPage } from '@/pages/Auth/LoginPage';
import { RegisterPage } from '@/pages/Auth/RegisterPage';
import { CalculatorPage } from '@/pages/CalculatorPage/CalculatorPage';
import { CalorieTrackerPage } from '@/pages/CalorieTrackerPage/CalorieTrackerPage';
import { DashboardPage } from '@/pages/DashboardPage/DashboardPage';
import { EvolutionPage } from '@/pages/EvolutionPage/EvolutionPage';
import { ExercisesPage } from '@/pages/ExercisesPage/ExercisesPage';
import { FastingDetailPage } from '@/pages/FastingPage/FastingDetailPage';
import { FastingSetupPage } from '@/pages/FastingPage/FastingSetupPage';
import { FriendsPage } from '@/pages/FriendsPage/FriendsPage';
import { HabitsPage } from '@/pages/HabitsPage/HabitsPage';
import { PrivacyPage } from '@/pages/Institutional/PrivacyPage';
import { TermsPage } from '@/pages/Institutional/TermsPage';
import { LandingPage } from '@/pages/LandingPage/LandingPage';
import { MedalsPage } from '@/pages/MedalsPage/MedalsPage';
import { MeuVixPage } from '@/pages/MeuVixPage/MeuVixPage';
import { OnboardingPage } from '@/pages/OnboardingPage/OnboardingPage';
import { EditProfilePage } from '@/pages/ProfilePage/EditProfilePage';
import { ProfilePage } from '@/pages/ProfilePage/ProfilePage';
import { ScoresPage } from '@/pages/ScoresPage/ScoresPage';
import { SettingsPage } from '@/pages/SettingsPage/SettingsPage';
import { ShopItemDetailPage } from '@/pages/ShopPage/ShopItemDetailPage';
import { ShopPage } from '@/pages/ShopPage/ShopPage';
import { StreaksPage } from '@/pages/StreaksPage/StreaksPage';

function AppShellRoutes() {
  const { user, isLoading } = useAuth();
  const { toastDuration } = useUiPreferences();
  const location = useLocation();
  const isMobileLandingViewport = useMediaQuery('(max-width: 1023px)');

  useEffect(() => {
    if (!location.pathname.startsWith('/loja') && typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem('nutryon_last_non_shop_route', location.pathname + location.search);
      } catch {
        // Ignora indisponibilidade de sessionStorage
      }
    }
  }, [location.pathname, location.search]);
  const isAuthenticated = !isLoading && Boolean(user);
  const isOnboardingRoute = location.pathname === '/onboarding';
  const isLoginRoute = location.pathname === '/login';
  const isFastingRoute =
    location.pathname === '/jejum' || location.pathname === '/jejum/configurar';
  const isStandaloneAuthRoute = isOnboardingRoute || isLoginRoute;
  const isPublicDocRoute =
    location.pathname === '/sobre' ||
    location.pathname === '/termos' ||
    location.pathname === '/privacidade';
  const isImmersiveSubRoute = isImmersiveSubRoutePath(location.pathname);
  const isInternalAppRoute = isAuthInternalRoute(location.pathname);
  const isGuestMobileLanding =
    !isLoading && !user && location.pathname === '/' && isMobileLandingViewport;
  const hideFooter =
    isStandaloneAuthRoute ||
    isFastingRoute ||
    isGuestMobileLanding ||
    (isAuthenticated && !isPublicDocRoute);

  const toastBottomOffset: 'nav' | 'bar' | 'edge' =
    !isAuthenticated || isOnboardingRoute
      ? 'edge'
      : location.pathname.startsWith('/loja/')
        ? 'bar'
        : isImmersiveSubRoute || isFastingRoute
          ? 'edge'
          : 'nav';

  return (
    <ToastProvider toastDuration={toastDuration} bottomOffsetMode={toastBottomOffset}>
      <div
        className={`app-shell ${
          isStandaloneAuthRoute || isFastingRoute || isGuestMobileLanding
            ? 'app-shell-onboarding'
            : isAuthenticated
              ? 'app-shell-authenticated'
              : ''
        } ${
          !isStandaloneAuthRoute && !isFastingRoute && isAuthenticated && isInternalAppRoute
            ? 'app-shell-mobile-app'
            : ''
        } ${
          !isStandaloneAuthRoute && !isFastingRoute && isAuthenticated && isImmersiveSubRoute
            ? 'app-shell-no-bottom-nav'
            : ''
        }`}
      >
        {!isStandaloneAuthRoute && !isFastingRoute && !isGuestMobileLanding && <Navbar />}
        <main className="app-main">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/painel" element={<Navigate to="/dashboard" replace />} />
          <Route path="/sobre" element={<AboutPage />} />
          <Route path="/termos" element={<TermsPage />} />
          <Route path="/privacidade" element={<PrivacyPage />} />

          <Route
            path="/login"
            element={
              <GuestOnlyRoute>
                <LoginPage />
              </GuestOnlyRoute>
            }
          />
          <Route
            path="/cadastro"
            element={
              <GuestOnlyRoute>
                <RegisterPage />
              </GuestOnlyRoute>
            }
          />

          <Route
            path="/onboarding"
            element={
              <OnboardingGateRoute mode="require_pending">
                <OnboardingPage />
              </OnboardingGateRoute>
            }
          />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <OnboardingGateRoute mode="require_completed">
                  <DashboardPage />
                </OnboardingGateRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/calculadora"
            element={
              <ProtectedRoute>
                <CalculatorPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/rastreador"
            element={
              <ProtectedRoute>
                <CalorieTrackerPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/habitos"
            element={
              <ProtectedRoute>
                <HabitsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/jejum"
            element={
              <ProtectedRoute>
                <FastingDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/jejum/configurar"
            element={
              <ProtectedRoute>
                <FastingSetupPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/exercicios"
            element={
              <ProtectedRoute>
                <ExercisesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/evolucao"
            element={
              <ProtectedRoute>
                <EvolutionPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/alimentos"
            element={<Navigate to="/rastreador" replace />}
          />
          <Route
            path="/configuracoes"
            element={
              <ProtectedRoute>
                <SettingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/perfil"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/perfil/editar"
            element={
              <ProtectedRoute>
                <EditProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/meu-vix"
            element={
              <ProtectedRoute>
                <MeuVixPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/medalhas"
            element={
              <ProtectedRoute>
                <MedalsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/amigos"
            element={
              <ProtectedRoute>
                <FriendsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/scores"
            element={
              <ProtectedRoute>
                <ScoresPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/streaks"
            element={
              <ProtectedRoute>
                <StreaksPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/loja"
            element={
              <ProtectedRoute>
                <ShopPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/loja/:itemId"
            element={
              <ProtectedRoute>
                <ShopItemDetailPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
        {!hideFooter && <Footer />}
      </div>
      {!isOnboardingRoute && !isImmersiveSubRoute && <BottomNav />}
      <StreakCelebrationHost />
    </ToastProvider>
  );
}

export function AppRoutes() {
  return (
    <UiPreferencesProvider>
      <AppShellRoutes />
    </UiPreferencesProvider>
  );
}

export function App() {
  useEffect(() => {
    const handleContextMenu = (event: MouseEvent) => {
      if (event.target instanceof HTMLImageElement) {
        event.preventDefault();
      }
    };
    document.addEventListener('contextmenu', handleContextMenu);
    return () => {
      document.removeEventListener('contextmenu', handleContextMenu);
    };
  }, []);

  return (
    <PersistenceProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </PersistenceProvider>
  );
}
