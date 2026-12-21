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

  const shouldFetch = enabled && overrideSummary === undefined && Boolean(user);

  useEffect(() => {
    if (!shouldFetch || !user) return;
    let mounted = true;

    async function load() {
      try {
        const next = await streakService.getSummary(user!.id, today);
        if (mounted) {
          setSummary(next);
          if (next.isTodayCompleted) {
            notifyStreakEvaluated(next);
          }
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
