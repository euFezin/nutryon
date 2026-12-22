import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { DATA_RESTORED_EVENT } from '@/application/BackupService';
import { StreakService } from '@/application/StreakService';
import { useUiPreferences } from '@/app/providers/UiPreferencesContext';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { isAuthInternalRoute } from '@/app/routing/authInternalRoutes';
import { StreakCelebrationModal } from '@/components/StreakCelebrationModal/StreakCelebrationModal';
import { resolveStreakFlame } from '@/domain/streak/streakFlame';
import type { DailyStreakSummary } from '@/domain/types';
import {
  STREAK_EVALUATED_EVENT,
  STREAK_REFRESH_EVENT,
} from '@/hooks/useCurrentStreak';
import { useLocalDate } from '@/hooks/useLocalDate';
import { triggerHaptic } from '@/shared/haptics';
import { hasBlockingOverlayOpen, subscribeOverlayPresence } from '@/shared/modalPresence';

/**
 * Escuta atualizações de streak em rotas autenticadas e exibe a tela comemorativa
 * no máximo 1 vez por dia local quando a chama do dia é acesa e o recurso está ativo.
 */
export function StreakCelebrationHost() {
  const { user, isLoading: authLoading } = useAuth();
  const repositories = useRepositories();
  const location = useLocation();
  const today = useLocalDate();
  const {
    loadedForUserId,
    lastStreakPopupDate,
    streakPopupEnabled,
    selectedStreakFlameTier,
    purchasedShopItems,
    streakGoalDays,
    updateUiPreferences,
  } = useUiPreferences();

  const [celebratedSummary, setCelebratedSummary] = useState<DailyStreakSummary | null>(null);
  const shownForDateRef = useRef<string | null>(null);
  const queuedSummaryRef = useRef<DailyStreakSummary | null>(null);
  const flushTimerRef = useRef<number | null>(null);

  const streakService = useMemo(
    () => new StreakService(repositories.mealLogs, repositories.dailyHabits),
    [repositories.mealLogs, repositories.dailyHabits],
  );

  const isEligibleRoute =
    !authLoading &&
    Boolean(user) &&
    loadedForUserId === user?.id &&
    streakPopupEnabled &&
    location.pathname !== '/onboarding' &&
    isAuthInternalRoute(location.pathname);

  const clearScheduledFlush = useCallback(() => {
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
  }, []);

  const evaluateCandidate = useCallback(
    (summary: DailyStreakSummary | null | undefined) => {
      if (!summary) return;
      if (!summary.isTodayCompleted || summary.evaluatedDate !== today) {
        if (queuedSummaryRef.current?.evaluatedDate === today) {
          queuedSummaryRef.current = null;
        }
        return;
      }
      if (!isEligibleRoute || !user) return;
      if (lastStreakPopupDate === today) {
        queuedSummaryRef.current = null;
        return;
      }

      const dedupeKey = `${user.id}:${today}`;
      if (shownForDateRef.current === dedupeKey) {
        queuedSummaryRef.current = null;
        return;
      }

      if (hasBlockingOverlayOpen()) {
        queuedSummaryRef.current = summary;
        return;
      }

      queuedSummaryRef.current = null;
      shownForDateRef.current = dedupeKey;

      triggerHaptic('celebration');
      setCelebratedSummary(summary);
      void updateUiPreferences({ lastStreakPopupDate: today });
    },
    [isEligibleRoute, lastStreakPopupDate, today, updateUiPreferences, user],
  );

  const scheduleQueuedFlush = useCallback(() => {
    clearScheduledFlush();
    if (!isEligibleRoute || !queuedSummaryRef.current || hasBlockingOverlayOpen()) {
      return;
    }
    flushTimerRef.current = window.setTimeout(() => {
      flushTimerRef.current = null;
      const queued = queuedSummaryRef.current;
      if (!queued || hasBlockingOverlayOpen()) return;
      evaluateCandidate(queued);
    }, 180);
  }, [clearScheduledFlush, evaluateCandidate, isEligibleRoute]);

  useEffect(() => {
    const unsubscribe = subscribeOverlayPresence(() => {
      if (hasBlockingOverlayOpen()) {
        clearScheduledFlush();
      } else {
        scheduleQueuedFlush();
      }
    });
    return () => {
      unsubscribe();
      clearScheduledFlush();
    };
  }, [clearScheduledFlush, scheduleQueuedFlush]);

  useEffect(() => {
    scheduleQueuedFlush();
  }, [location.pathname, scheduleQueuedFlush]);

  useEffect(() => {
    if (!isEligibleRoute || !user) return;
    let active = true;

    async function fetchAndCheck() {
      try {
        const next = await streakService.getSummary(user!.id, today);
        if (active) {
          evaluateCandidate(next);
        }
      } catch {
        // Falha silenciosa para nunca interromper navegação
      }
    }

    function handleEvaluated(event: Event) {
      const custom = event as CustomEvent<DailyStreakSummary | undefined>;
      evaluateCandidate(custom.detail);
    }

    function handleRefresh() {
      void fetchAndCheck();
    }

    window.addEventListener(STREAK_EVALUATED_EVENT, handleEvaluated);
    window.addEventListener(STREAK_REFRESH_EVENT, handleRefresh);
    window.addEventListener(DATA_RESTORED_EVENT, handleRefresh);

    return () => {
      active = false;
      window.removeEventListener(STREAK_EVALUATED_EVENT, handleEvaluated);
      window.removeEventListener(STREAK_REFRESH_EVENT, handleRefresh);
      window.removeEventListener(DATA_RESTORED_EVENT, handleRefresh);
    };
  }, [evaluateCandidate, isEligibleRoute, streakService, today, user]);

  const activeFlame = celebratedSummary
    ? resolveStreakFlame(celebratedSummary, selectedStreakFlameTier, purchasedShopItems)
    : null;

  if (!celebratedSummary || !activeFlame) {
    return null;
  }

  return (
    <StreakCelebrationModal
      summary={celebratedSummary}
      flame={activeFlame}
      streakGoalDays={streakGoalDays}
      onContinue={() => {
        triggerHaptic('light');
        setCelebratedSummary(null);
      }}
    />
  );
}
