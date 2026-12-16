import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { PersistenceProvider } from '@/app/providers/PersistenceProvider';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { isAuthInternalRoute } from '@/app/routing/authInternalRoutes';
import { GuestOnlyRoute } from '@/app/routing/GuestOnlyRoute';
import { ProtectedRoute } from '@/app/routing/ProtectedRoute';
import { Footer } from '@/components/Footer/Footer';
import { BottomNav } from '@/components/Navbar/BottomNav';
import { Navbar } from '@/components/Navbar/Navbar';
import { ToastProvider } from '@/components/ui';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import type { ToastPreferenceMode } from '@/persistence/contracts';
import { AboutPage } from '@/pages/AboutPage/AboutPage';
import { LoginPage } from '@/pages/Auth/LoginPage';
import { RegisterPage } from '@/pages/Auth/RegisterPage';
import { CalculatorPage } from '@/pages/CalculatorPage/CalculatorPage';
import { CalorieTrackerPage } from '@/pages/CalorieTrackerPage/CalorieTrackerPage';
import { DashboardPage } from '@/pages/DashboardPage/DashboardPage';
import { EvolutionPage } from '@/pages/EvolutionPage/EvolutionPage';
import { ExercisesPage } from '@/pages/ExercisesPage/ExercisesPage';
import { FoodDatabasePage } from '@/pages/FoodDatabasePage/FoodDatabasePage';
import { HabitsPage } from '@/pages/HabitsPage/HabitsPage';
import { PrivacyPage } from '@/pages/Institutional/PrivacyPage';
import { TermsPage } from '@/pages/Institutional/TermsPage';
import { LandingPage } from '@/pages/LandingPage/LandingPage';
import { SettingsPage } from '@/pages/SettingsPage/SettingsPage';

export function AppRoutes() {
  const { user, isLoading } = useAuth();
  const { preferences } = useRepositories();
  const location = useLocation();
  const isMobile = useMediaQuery('(max-width: 768px)');
  const [toastMode, setToastMode] = useState<ToastPreferenceMode>('normal');
  const isAuthenticated = !isLoading && Boolean(user);
  const isDashboardRoute = location.pathname === '/dashboard';
  const isInternalAppRoute = isAuthInternalRoute(location.pathname);
  const hideFooter =
    isAuthenticated && (isDashboardRoute || (isMobile && isInternalAppRoute));

  useEffect(() => {
    if (!user) {
      setToastMode('normal');
      return;
    }
    let mounted = true;
    void preferences.getPreferences().then((prefs) => {
      if (!mounted) return;
      const saved = prefs.uiPreferencesByUser?.[user.id]?.toastMode;
      if (saved === 'normal' || saved === 'short' || saved === 'actions_only') {
        setToastMode(saved);
      } else {
        setToastMode('normal');
      }
    });
    return () => {
      mounted = false;
    };
  }, [preferences, user]);

  return (
    <ToastProvider toastMode={toastMode}>
      <div
        className={`app-shell ${isAuthenticated ? 'app-shell-authenticated' : ''} ${
          isAuthenticated && isInternalAppRoute ? 'app-shell-mobile-app' : ''
        }`}
      >
        <Navbar />
        <main className="app-main">
        <Routes>
          <Route path="/" element={<LandingPage />} />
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
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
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
            element={
              <ProtectedRoute>
                <FoodDatabasePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/configuracoes"
            element={
              <ProtectedRoute>
                <SettingsPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
        {!hideFooter && <Footer />}
        <BottomNav />
      </div>
    </ToastProvider>
  );
}

export function App() {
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
