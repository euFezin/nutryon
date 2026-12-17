import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { DATA_RESTORED_EVENT } from '@/application/BackupService';
import { StreakService } from '@/application/StreakService';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import type { DailyStreakSummary } from '@/domain/types';
import { useLocalDate } from './useLocalDate';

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

  const streakService = useMemo(
    () => new StreakService(repositories.mealLogs, repositories.dailyHabits),
    [repositories.mealLogs, repositories.dailyHabits],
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
        }
      } catch {
        // Falha silenciosa para nunca bloquear o cabeçalho
      }
    }

    void load();

    const handleRestored = () => {
      void load();
    };
    window.addEventListener(DATA_RESTORED_EVENT, handleRestored);

    return () => {
      mounted = false;
      window.removeEventListener(DATA_RESTORED_EVENT, handleRestored);
    };
  }, [location.pathname, refreshKey, shouldFetch, streakService, today, user]);

  if (overrideSummary !== undefined) {
    return overrideSummary;
  }

  return user ? summary : null;
}
