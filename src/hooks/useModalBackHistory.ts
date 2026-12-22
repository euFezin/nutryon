import { useEffect, useId, useRef } from 'react';

interface ModalBackHistoryOptions {
  active: boolean;
  onBack: () => boolean | void;
}

interface ModalBackStep {
  token: string;
  onBackRef: { current: () => boolean | void };
  poppedByBrowser: boolean;
}

const TOKEN_FIELD = '__nutryonModalToken';
const historyStepStack: ModalBackStep[] = [];
let listenerAttached = false;
let pendingProgrammaticBacks = 0;
let suppressPopCount = 0;
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let suppressSafetyTimer: ReturnType<typeof setTimeout> | null = null;

function readCurrentHistoryState(): Record<string, unknown> {
  if (typeof window === 'undefined') return {};
  const raw = window.history.state;
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  return {};
}

function pushHistoryToken(token: string): void {
  if (typeof window === 'undefined') return;
  suppressPopCount = 0;
  if (suppressSafetyTimer !== null) {
    clearTimeout(suppressSafetyTimer);
    suppressSafetyTimer = null;
  }
  try {
    const nextState = {
      ...readCurrentHistoryState(),
      [TOKEN_FIELD]: token,
    };
    window.history.pushState(nextState, '');
  } catch {
    // Ambientes restritos sem history manipulável não devem quebrar modais.
  }
}

function scheduleFlushProgrammaticBacks(): void {
  if (typeof window === 'undefined') return;
  if (flushTimer !== null) return;

  flushTimer = setTimeout(() => {
    flushTimer = null;
    if (pendingProgrammaticBacks <= 0) return;

    const count = pendingProgrammaticBacks;
    pendingProgrammaticBacks = 0;
    suppressPopCount += 1;

    if (suppressSafetyTimer !== null) {
      clearTimeout(suppressSafetyTimer);
    }
    suppressSafetyTimer = setTimeout(() => {
      suppressPopCount = 0;
      suppressSafetyTimer = null;
    }, 250);

    try {
      window.history.go(-count);
    } catch {
      suppressPopCount = Math.max(0, suppressPopCount - 1);
    }
  }, 0);
}

function handleWindowPopState(): void {
  if (suppressPopCount > 0) {
    suppressPopCount -= 1;
    if (suppressPopCount === 0 && suppressSafetyTimer !== null) {
      clearTimeout(suppressSafetyTimer);
      suppressSafetyTimer = null;
    }
    return;
  }

  const topStep = historyStepStack[historyStepStack.length - 1];
  if (!topStep) {
    return;
  }

  const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
  if (
    activeEl instanceof HTMLInputElement ||
    activeEl instanceof HTMLTextAreaElement ||
    activeEl instanceof HTMLSelectElement
  ) {
    activeEl.blur();
    pushHistoryToken(topStep.token);
    return;
  }

  const handled = topStep.onBackRef.current();
  if (handled === false) {
    pushHistoryToken(topStep.token);
    return;
  }

  topStep.poppedByBrowser = true;
  const index = historyStepStack.lastIndexOf(topStep);
  if (index >= 0) {
    historyStepStack.splice(index, 1);
  }
}

function ensurePopStateListener(): void {
  if (typeof window === 'undefined' || listenerAttached) return;
  window.addEventListener('popstate', handleWindowPopState);
  listenerAttached = true;
}

/**
 * Gerencia entradas no histórico do navegador para modais e sub-etapas no mobile/desktop,
 * garantindo que o gesto/botão "Voltar" feche teclado aberto primeiro ou retorne apenas uma etapa.
 */
export function useModalBackHistory({ active, onBack }: ModalBackHistoryOptions): void {
  const token = useId();
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!active || typeof window === 'undefined') return;

    ensurePopStateListener();

    const step: ModalBackStep = {
      token,
      onBackRef,
      poppedByBrowser: false,
    };

    if (pendingProgrammaticBacks > 0) {
      pendingProgrammaticBacks -= 1;
      try {
        window.history.replaceState(
          {
            ...readCurrentHistoryState(),
            [TOKEN_FIELD]: token,
          },
          '',
        );
      } catch {
        pushHistoryToken(token);
      }
    } else {
      pushHistoryToken(token);
    }

    historyStepStack.push(step);

    return () => {
      const idx = historyStepStack.lastIndexOf(step);
      if (idx >= 0) {
        historyStepStack.splice(idx, 1);
      }
      if (!step.poppedByBrowser) {
        pendingProgrammaticBacks += 1;
        scheduleFlushProgrammaticBacks();
      }
    };
  }, [active, token]);
}
