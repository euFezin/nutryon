import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { DATA_RESTORED_EVENT } from '@/application/BackupService';
import { StreakService } from '@/application/StreakService';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import type { DailyStreakSummary } from '@/domain/types';
import { useLocalDate } from './useLocalDate';

export const STREAK_EVALUATED_EVENT = 'nutryon:streak-evaluated';
export const STREAK_REFRESH_EVENT = 'nutryon:streak-refresh';

export function notifyStreakEvaluated(summary: DailyStreakSummary | null | undefined): void {
  if (typeof window !== 'undefined' && summary) {
    window.dispatchEvent(new CustomEvent(STREAK_EVALUATED_EVENT, { detail: summary }));
  }
}

export function notifyStreakRefresh(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(STREAK_REFRESH_EVENT));
  }
}

interface UseCurrentStreakOptions {
  enabled?: boolean;
  overrideSummary?: DailyStreakSummary | null;
  refreshKey?: string | number | null;
}

export function useCurrentStreak({
  enabled = true,
  overrideSummary,
  refreshKey,
}: UseCurrentStreakOptions = {}): DailyStreakSummary | null {
  const { user } = useAuth();
  const repositories = useRepositories();
  const today = useLocalDate();
  const location = useLocation();
  const [summary, setSummary] = useState<DailyStreakSummary | null>(null);
  const [localRefreshTick, setLocalRefreshTick] = useState(0);

  const streakService = useMemo(
    () =>
      new StreakService(
        repositories.mealLogs,
        repositories.dailyHabits,
        repositories.preferences,
      ),
    [repositories.dailyHabits, repositories.mealLogs, repositories.preferences],
  );

  // No Painel (/dashboard), o DashboardPage calcula o streak em O(1) e publica via STREAK_EVALUATED_EVENT
  const drivenByDashboard = location.pathname === '/dashboard';
  const shouldFetch = enabled && overrideSummary === undefined && Boolean(user) && !drivenByDashboard;

  useEffect(() => {
    if (!enabled || overrideSummary !== undefined || !user) return;
    const handleEvaluated = (event: Event) => {
      const detail = (event as CustomEvent<DailyStreakSummary | undefined>).detail;
      if (detail) {
        setSummary(detail);
      }
    };
    window.addEventListener(STREAK_EVALUATED_EVENT, handleEvaluated);
    return () => {
      window.removeEventListener(STREAK_EVALUATED_EVENT, handleEvaluated);
    };
  }, [enabled, overrideSummary, user]);

  useEffect(() => {
    if (!shouldFetch || !user) return;
    let mounted = true;

    async function load() {
      try {
        const next = await streakService.getSummary(user!.id, today);
        if (mounted) {
          setSummary(next);
          notifyStreakEvaluated(next);
        }
      } catch {
        // Falha silenciosa para nunca bloquear o cabeçalho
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
  }, [localRefreshTick, location.pathname, refreshKey, shouldFetch, streakService, today, user]);

  if (overrideSummary !== undefined) {
    return overrideSummary;
  }

  return user ? summary : null;
}
