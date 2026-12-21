import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import {
  ONBOARDING_STATUS_UPDATED_EVENT,
  OnboardingStatusService,
} from '@/application/OnboardingStatusService';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { SETUP_UPDATED_EVENT } from '@/hooks/useSetupStatus';

export interface OnboardingGateRouteProps {
  mode: 'require_completed' | 'require_pending';
  children: ReactNode;
}

/**
 * Controla o redirecionamento automático entre `/dashboard` e `/onboarding`:
 * - Contas novas sem `onboardingCompleted` e sem dados prévios são guiadas ao `/onboarding`.
 * - Contas existentes com `onboardingCompleted === true` ou qualquer registro prévio vão direto ao `/dashboard`.
 */
export function OnboardingGateRoute({ mode, children }: OnboardingGateRouteProps) {
  const { user, isLoading } = useAuth();
  const { onboardingCompleted } = useUiPreferences();
  const repositories = useRepositories();

  const onboardingService = useMemo(
    () => new OnboardingStatusService(repositories),
    [repositories],
  );

  const [checking, setChecking] = useState(!onboardingCompleted);
  const [onboardingRequired, setOnboardingRequired] = useState(false);

  useEffect(() => {
    if (!user) return;
    if (onboardingCompleted) {
      setOnboardingRequired(false);
      setChecking(false);
      return;
    }

    let mounted = true;

    async function check() {
      setChecking(true);
      try {
        const required = await onboardingService.resolveOnboardingRequired(user!.id);
        if (mounted) {
          setOnboardingRequired(required);
        }
      } finally {
        if (mounted) {
          setChecking(false);
        }
      }
    }

    void check();

    function handleRevalidate() {
      void check();
    }

    window.addEventListener(ONBOARDING_STATUS_UPDATED_EVENT, handleRevalidate);
    window.addEventListener(SETUP_UPDATED_EVENT, handleRevalidate);
    return () => {
      mounted = false;
      window.removeEventListener(ONBOARDING_STATUS_UPDATED_EVENT, handleRevalidate);
      window.removeEventListener(SETUP_UPDATED_EVENT, handleRevalidate);
    };
  }, [onboardingCompleted, onboardingService, user]);

  if (isLoading) {
    return null;
  }

  if (!user) {
    return <>{children}</>;
  }

  if (onboardingCompleted) {
    if (mode === 'require_pending') {
      return <Navigate to="/dashboard" replace />;
    }
    return <>{children}</>;
  }

  if (checking) {
    return (
      <div className="container" role="status" aria-live="polite">
        <p style={{ color: 'var(--color-text-muted)' }}>Preparando sua conta...</p>
      </div>
    );
  }

  if (mode === 'require_completed' && onboardingRequired) {
    return <Navigate to="/onboarding" replace />;
  }

  if (mode === 'require_pending' && !onboardingRequired) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}
