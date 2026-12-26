import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { DATA_RESTORED_EVENT } from '@/application/BackupService';
import { ShopService } from '@/application/ShopService';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { STREAK_REFRESH_EVENT } from './useCurrentStreak';

export const NUTRYCOINS_EVALUATED_EVENT = 'nutryon:nutrycoins-evaluated';

const coinsCacheByUser = new Map<string, number>();

export function notifyNutryCoinsEvaluated(
  availableCoins: number | null | undefined,
  userId?: string,
): void {
  if (typeof availableCoins === 'number' && userId) {
    coinsCacheByUser.set(userId, availableCoins);
  }
  if (typeof window !== 'undefined' && typeof availableCoins === 'number') {
    window.dispatchEvent(new CustomEvent(NUTRYCOINS_EVALUATED_EVENT, { detail: availableCoins }));
  }
}

interface UseNutryCoinsOptions {
  enabled?: boolean;
  overrideCoins?: number | null;
  refreshKey?: string | number | null;
}

export function useNutryCoins({
  enabled = true,
  overrideCoins,
  refreshKey,
}: UseNutryCoinsOptions = {}): number | null {
  const { user } = useAuth();
  const repositories = useRepositories();
  const location = useLocation();
  const [availableCoins, setAvailableCoins] = useState<number | null>(() =>
    user ? (coinsCacheByUser.get(user.id) ?? null) : null,
  );
  const [localRefreshTick, setLocalRefreshTick] = useState(0);

  const shopService = useMemo(() => new ShopService(repositories), [repositories]);
  const drivenByDashboard = location.pathname === '/dashboard';
  const shouldFetch = enabled && overrideCoins === undefined && Boolean(user) && !drivenByDashboard;

  useEffect(() => {
    if (!user) {
      setAvailableCoins(null);
      return;
    }
    const cached = coinsCacheByUser.get(user.id);
    if (typeof cached === 'number') {
      setAvailableCoins(cached);
    }
  }, [user]);

  useEffect(() => {
    if (!enabled || overrideCoins !== undefined || !user) return;
    const activeUserId = user.id;
    const handleEvaluated = (event: Event) => {
      const detail = (event as CustomEvent<number | undefined>).detail;
      if (typeof detail === 'number') {
        coinsCacheByUser.set(activeUserId, detail);
        setAvailableCoins(detail);
      }
    };
    window.addEventListener(NUTRYCOINS_EVALUATED_EVENT, handleEvaluated);
    return () => {
      window.removeEventListener(NUTRYCOINS_EVALUATED_EVENT, handleEvaluated);
    };
  }, [enabled, overrideCoins, user]);

  // Fallback seguro no /dashboard: se nenhum evento chegou ainda e não há cache, busca diretamente
  useEffect(() => {
    if (!enabled || overrideCoins !== undefined || !user || !drivenByDashboard) return;
    if (coinsCacheByUser.has(user.id)) return;
    let mounted = true;
    const activeUserId = user.id;

    const timer = window.setTimeout(() => {
      if (!mounted || coinsCacheByUser.has(activeUserId)) return;
      void shopService
        .getAvailableCoinsOnly(activeUserId)
        .then((next) => {
          if (!mounted) return;
          coinsCacheByUser.set(activeUserId, next);
          setAvailableCoins(next);
          notifyNutryCoinsEvaluated(next, activeUserId);
        })
        .catch(() => {
          // Falha silenciosa para nunca bloquear o cabeçalho
        });
    }, 350);

    return () => {
      mounted = false;
      window.clearTimeout(timer);
    };
  }, [drivenByDashboard, enabled, overrideCoins, shopService, user]);

  useEffect(() => {
    if (!shouldFetch || !user) return;
    let mounted = true;
    const activeUserId = user.id;

    async function load() {
      try {
        const next = await shopService.getAvailableCoinsOnly(activeUserId);
        if (mounted) {
          coinsCacheByUser.set(activeUserId, next);
          setAvailableCoins(next);
          notifyNutryCoinsEvaluated(next, activeUserId);
        }
      } catch {
        // Falha silenciosa para nunca bloquear o cabeçalho ou hub de perfil
      }
    }

    void load();

    const handleRefresh = () => {
      setLocalRefreshTick((prev) => prev + 1);
    };
    window.addEventListener(DATA_RESTORED_EVENT, handleRefresh);
    window.addEventListener(STREAK_REFRESH_EVENT, handleRefresh);

    return () => {
      mounted = false;
      window.removeEventListener(DATA_RESTORED_EVENT, handleRefresh);
      window.removeEventListener(STREAK_REFRESH_EVENT, handleRefresh);
    };
  }, [localRefreshTick, location.pathname, refreshKey, shopService, shouldFetch, user]);

  if (overrideCoins !== undefined) {
    return overrideCoins;
  }

  return user ? availableCoins : null;
}
