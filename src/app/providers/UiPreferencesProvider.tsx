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
  const [systemPrefersLight, setSystemPrefersLight] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: light)').matches
      : false,
  );
  const [resolved, setResolved] = useState<ResolvedUserUiPreferences>(DEFAULT_USER_UI_PREFERENCES);
  const [loadedForUserId, setLoadedForUserId] = useState<string | null>(null);
  const isSimplifiedActive = Boolean(user) && resolved.interfaceMode === 'simplified' && isMobileViewport;
  const resolvedTheme: 'dark' | 'light' =
    !user || resolved.themePreference === 'dark'
      ? 'dark'
      : resolved.themePreference === 'light'
        ? 'light'
        : systemPrefersLight
          ? 'light'
          : 'dark';

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: light)');
    setSystemPrefersLight(mediaQuery.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      setSystemPrefersLight(event.matches);
    };

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }
    mediaQuery.addListener?.(handleChange);
    return () => mediaQuery.removeListener?.(handleChange);
  }, []);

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

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset.theme = resolvedTheme;
    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (metaThemeColor) {
      metaThemeColor.setAttribute('content', resolvedTheme === 'light' ? '#F4F6F9' : '#090a14');
    }
    return () => {
      delete document.documentElement.dataset.theme;
      if (metaThemeColor) {
        metaThemeColor.setAttribute('content', '#090a14');
      }
    };
  }, [resolvedTheme]);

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
      resolvedTheme,
      loadedForUserId,
      updateUiPreferences,
    }),
    [
      resolved,
      isMobileViewport,
      isSimplifiedActive,
      resolvedTheme,
      loadedForUserId,
      updateUiPreferences,
    ],
  );

  return (
    <UiPreferencesContext.Provider value={value}>{children}</UiPreferencesContext.Provider>
  );
}
