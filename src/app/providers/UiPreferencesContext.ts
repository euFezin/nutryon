import { createContext, useContext } from 'react';
import {
  DEFAULT_USER_UI_PREFERENCES,
  type ResolvedUserUiPreferences,
  type UserUiPreferences,
} from '@/domain/types';

export interface UiPreferencesContextValue extends ResolvedUserUiPreferences {
  /** Verdadeiro quando o viewport atual é mobile (<= 767px). */
  isMobileViewport: boolean;
  /** Verdadeiro quando Modo Simplificado está ativo para o usuário autenticado (em mobile, tablet ou desktop). */
  isSimplifiedActive: boolean;
  /** Tema efetivamente aplicado ao DOM após resolver 'system'. */
  resolvedTheme: 'dark' | 'light';
  /** Identifica para qual userId as preferências atuais já foram carregadas do repositório. */
  loadedForUserId: string | null;
  updateUiPreferences: (
    patch: Partial<UserUiPreferences>,
    targetUserId?: string,
  ) => Promise<void>;
}

const defaultContextValue: UiPreferencesContextValue = {
  ...DEFAULT_USER_UI_PREFERENCES,
  isMobileViewport: false,
  isSimplifiedActive: false,
  resolvedTheme: 'dark',
  loadedForUserId: null,
  updateUiPreferences: async () => undefined,
};

export const UiPreferencesContext = createContext<UiPreferencesContextValue>(defaultContextValue);

export function useUiPreferences(): UiPreferencesContextValue {
  return useContext(UiPreferencesContext);
}
