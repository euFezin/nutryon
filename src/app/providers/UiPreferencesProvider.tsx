import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DATA_RESTORED_EVENT } from '@/application/BackupService';
import { useAuth } from '@/app/providers/useAuth';
import { useRepositories } from '@/app/providers/useRepositories';
import { notifyUiPreferencesUpdated } from '@/components/ui';
import {
  DEFAULT_USER_UI_PREFERENCES,
  resolveUserUiPreferences,
  type ResolvedUserUiPreferences,
  type UserUiPreferences,
} from '@/domain/types';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { UiPreferencesContext } from './UiPreferencesContext';

export interface UiPreferencesProviderProps {
  children: ReactNode;
}

export function UiPreferencesProvider({ children }: UiPreferencesProviderProps) {
  const { user } = useAuth();
  const { preferences } = useRepositories();
  const isMobileViewport = useMediaQuery('(max-width: 768px)');
  const [resolved, setResolved] = useState<ResolvedUserUiPreferences>(DEFAULT_USER_UI_PREFERENCES);
  const [loadedForUserId, setLoadedForUserId] = useState<string | null>(null);
  const isSimplifiedActive = Boolean(user) && resolved.interfaceMode === 'simplified' && isMobileViewport;

  const loadForUser = useCallback(async () => {
    if (!user) {
      setResolved(DEFAULT_USER_UI_PREFERENCES);
      setLoadedForUserId(null);
      return;
    }
    const prefs = await preferences.getPreferences();
    const next = resolveUserUiPreferences(prefs.uiPreferencesByUser?.[user.id]);
    setResolved(next);
    setLoadedForUserId(user.id);
  }, [preferences, user]);

  useEffect(() => {
    void loadForUser();
  }, [loadForUser]);

  useEffect(() => {
    function handleDataRestored() {
      void loadForUser();
    }
    window.addEventListener(DATA_RESTORED_EVENT, handleDataRestored);
    return () => window.removeEventListener(DATA_RESTORED_EVENT, handleDataRestored);
  }, [loadForUser]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (isSimplifiedActive) {
      document.documentElement.dataset.uiMode = 'simplified';
    } else {
      delete document.documentElement.dataset.uiMode;
    }
    return () => {
      delete document.documentElement.dataset.uiMode;
    };
  }, [isSimplifiedActive]);

  const updateUiPreferences = useCallback(
    async (patch: Partial<UserUiPreferences>, targetUserId?: string) => {
      const effectiveUserId = targetUserId ?? user?.id;
      if (!effectiveUserId) return;
      const current = await preferences.getPreferences();
      const existingUserPrefs = current.uiPreferencesByUser?.[effectiveUserId] ?? {};
      const merged: UserUiPreferences = {
        ...existingUserPrefs,
        ...patch,
      };
      const nextResolved = resolveUserUiPreferences(merged);
      setResolved(nextResolved);
      setLoadedForUserId(effectiveUserId);

      await preferences.savePreferences({
        ...current,
        uiPreferencesByUser: {
          ...(current.uiPreferencesByUser ?? {}),
          [effectiveUserId]: merged,
        },
      });

      if (patch.toastDuration !== undefined || patch.toastMode !== undefined) {
        notifyUiPreferencesUpdated(nextResolved.toastDuration);
      }
    },
    [preferences, user],
  );

  const value = useMemo(
    () => ({
      ...resolved,
      isMobileViewport,
      isSimplifiedActive,
      loadedForUserId,
      updateUiPreferences,
    }),
    [resolved, isMobileViewport, isSimplifiedActive, loadedForUserId, updateUiPreferences],
  );

  return (
    <UiPreferencesContext.Provider value={value}>{children}</UiPreferencesContext.Provider>
  );
}
