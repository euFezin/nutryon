import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import {
  TOAST_DURATION_MS,
  isValidToastDuration,
  type ToastDuration,
} from '@/domain/types';
import {
  ToastContext,
  UI_PREFS_UPDATED_EVENT,
  type ToastInput,
  type ToastItem,
} from './toastContext';
import styles from './ToastViewport.module.css';

const ACTION_EXTRA_MS = 1500;
const MAX_VISIBLE_TOASTS = 2;

export interface ToastProviderProps {
  children: ReactNode;
  toastDuration?: ToastDuration;
  bottomOffsetMode?: 'nav' | 'bar' | 'edge';
}

export function ToastProvider({
  children,
  toastDuration = '2s',
  bottomOffsetMode = 'nav',
}: ToastProviderProps) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [activeDuration, setActiveDuration] = useState<ToastDuration>(toastDuration);
  const activeDurationRef = useRef<ToastDuration>(activeDuration);
  activeDurationRef.current = activeDuration;
  const timersRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    setActiveDuration(toastDuration);
  }, [toastDuration]);

  useEffect(() => {
    function handlePrefsUpdated(event: Event) {
      const detail = (event as CustomEvent<{ toastDuration?: unknown }>).detail;
      if (isValidToastDuration(detail?.toastDuration)) {
        setActiveDuration(detail.toastDuration);
      }
    }
    window.addEventListener(UI_PREFS_UPDATED_EVENT, handlePrefsUpdated);
    return () => window.removeEventListener(UI_PREFS_UPDATED_EVENT, handlePrefsUpdated);
  }, []);

  const dismissToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback((input: ToastInput): string => {
    const durationSetting = activeDurationRef.current;
    const tone = input.tone ?? 'success';
    // Em 'off', suprime todos os toasts exceto erros (Desfazer permanece nos cards).
    if (durationSetting === 'off' && tone !== 'error') {
      return '';
    }

    const id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `toast-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const nextItem: ToastItem = {
      id,
      message: input.message,
      tone,
      action: input.action,
    };

    setToasts((prev) => {
      const trimmed = prev.slice(-(MAX_VISIBLE_TOASTS - 1));
      return [...trimmed, nextItem];
    });

    const baseDurationMs =
      durationSetting === 'off'
        ? TOAST_DURATION_MS['2s']
        : TOAST_DURATION_MS[durationSetting];
    const duration =
      input.durationMs ?? (input.action ? baseDurationMs + ACTION_EXTRA_MS : baseDurationMs);

    if (duration > 0) {
      const timerId = window.setTimeout(() => {
        timersRef.current.delete(id);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, duration);
      timersRef.current.set(id, timerId);
    }

    return id;
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timerId of timers.values()) {
        window.clearTimeout(timerId);
      }
      timers.clear();
    };
  }, []);

  const value = useMemo(() => ({ showToast, dismissToast }), [showToast, dismissToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toasts.length > 0 && (
        <div
          className={styles.viewport}
          data-bottom-offset={bottomOffsetMode}
          aria-label="Notificações"
        >
          {toasts.map((toast) => {
            const Icon =
              toast.tone === 'error' || toast.tone === 'warning'
                ? AlertTriangle
                : toast.tone === 'info'
                  ? Info
                  : CheckCircle2;

            return (
              <div
                key={toast.id}
                role={toast.tone === 'error' ? 'alert' : 'status'}
                aria-live={toast.tone === 'error' ? 'assertive' : 'polite'}
                className={`${styles.toast} ${styles[toast.tone]}`}
                onClick={() => dismissToast(toast.id)}
              >
                <Icon size={15} className={styles.icon} aria-hidden="true" />
                <span className={styles.message}>{toast.message}</span>
                {toast.action && (
                  <button
                    type="button"
                    className={styles.actionBtn}
                    onClick={(event) => {
                      event.stopPropagation();
                      const fn = toast.action?.onClick;
                      dismissToast(toast.id);
                      if (fn) {
                        void fn();
                      }
                    }}
                  >
                    {toast.action.label}
                  </button>
                )}
                <button
                  type="button"
                  className={styles.closeBtn}
                  aria-label="Fechar notificação"
                  onClick={(event) => {
                    event.stopPropagation();
                    dismissToast(toast.id);
                  }}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </ToastContext.Provider>
  );
}
