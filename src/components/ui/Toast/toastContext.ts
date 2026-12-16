import { createContext, useContext } from 'react';
import type { ToastPreferenceMode } from '@/persistence/contracts/PreferencesRepository';

export const UI_PREFS_UPDATED_EVENT = 'nutryon:ui-prefs-updated';

export function notifyUiPreferencesUpdated(toastMode: ToastPreferenceMode): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<{ toastMode: ToastPreferenceMode }>(UI_PREFS_UPDATED_EVENT, {
      detail: { toastMode },
    }),
  );
}

export type ToastTone = 'success' | 'info' | 'warning' | 'error';

export interface ToastAction {
  label: string;
  onClick: () => void | Promise<void>;
}

export interface ToastInput {
  message: string;
  tone?: ToastTone;
  action?: ToastAction;
  durationMs?: number;
}

export interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
  action?: ToastAction;
}

export interface ToastContextValue {
  showToast: (input: ToastInput) => string;
  dismissToast: (id: string) => void;
}

const noopContext: ToastContextValue = {
  showToast: () => '',
  dismissToast: () => undefined,
};

export const ToastContext = createContext<ToastContextValue>(noopContext);

export function useToast(): ToastContextValue {
  return useContext(ToastContext);
}
