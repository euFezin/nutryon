import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import type { NutritionPlan, PhysicalProfile } from '@/domain/types';

export const SETUP_UPDATED_EVENT = 'nutryon:setup-updated';

export function notifySetupUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(SETUP_UPDATED_EVENT));
  }
}

export interface SetupStatusState {
  loading: boolean;
  profile: PhysicalProfile | null;
  activePlan: NutritionPlan | null;
  hasProfile: boolean;
  hasActivePlan: boolean;
  isSetupComplete: boolean;
  refresh: () => Promise<void>;
}

/**
 * Deriva o estágio de configuração inicial exclusivamente a partir dos dados já persistidos
 * (perfil físico e plano nutricional ativo), sem exigir novas estruturas no IndexedDB.
 */
export function useSetupStatus(): SetupStatusState {
  const { user } = useAuth();
  const { profilePlans } = useRepositories();
  const location = useLocation();

  const [loading, setLoading] = useState(Boolean(user));
  const [profile, setProfile] = useState<PhysicalProfile | null>(null);
  const [activePlan, setActivePlan] = useState<NutritionPlan | null>(null);

  const load = useCallback(async () => {
    if (!user) {
      setProfile(null);
      setActivePlan(null);
      setLoading(false);
      return;
    }

    const [savedProfile, savedPlan] = await Promise.all([
      profilePlans.getProfileByUserId(user.id),
      profilePlans.getActivePlanByUserId(user.id),
    ]);
    setProfile(savedProfile);
    setActivePlan(savedPlan);
    setLoading(false);
  }, [profilePlans, user]);

  useEffect(() => {
    let active = true;
    async function run() {
      if (!user) {
        if (active) {
          setProfile(null);
          setActivePlan(null);
          setLoading(false);
        }
        return;
      }

      const [savedProfile, savedPlan] = await Promise.all([
        profilePlans.getProfileByUserId(user.id),
        profilePlans.getActivePlanByUserId(user.id),
      ]);
      if (!active) return;
      setProfile(savedProfile);
      setActivePlan(savedPlan);
      setLoading(false);
    }

    void run();

    function handleExternalUpdate() {
      void run();
    }

    window.addEventListener(SETUP_UPDATED_EVENT, handleExternalUpdate);
    return () => {
      active = false;
      window.removeEventListener(SETUP_UPDATED_EVENT, handleExternalUpdate);
    };
  }, [location.pathname, profilePlans, user]);

  const hasProfile = profile !== null;
  const hasActivePlan = activePlan !== null;

  return {
    loading,
    profile,
    activePlan,
    hasProfile,
    hasActivePlan,
    isSetupComplete: hasProfile && hasActivePlan,
    refresh: load,
  };
}
