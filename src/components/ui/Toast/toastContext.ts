import { createContext, useContext } from 'react';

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
