let activeOverlayCount = 0;
const listeners = new Set<() => void>();

function emitPresenceChange(): void {
  for (const listener of listeners) {
    listener();
  }
}

/**
 * Registra um modal/drawer bloqueante aberto e devolve a função de limpeza ao fechar.
 */
export function registerBlockingOverlay(): () => void {
  activeOverlayCount += 1;
  emitPresenceChange();
  let released = false;

  return () => {
    if (released) return;
    released = true;
    activeOverlayCount = Math.max(0, activeOverlayCount - 1);
    emitPresenceChange();
  };
}

/**
 * Verifica se há qualquer modal/drawer interativo aberto na tela (excluindo o próprio pop-up de streak).
 */
export function hasBlockingOverlayOpen(): boolean {
  if (activeOverlayCount > 0) return true;
  if (typeof document === 'undefined') return false;
  return (
    document.querySelector('[role="dialog"][aria-modal="true"]:not([data-streak-celebration="true"])') !==
    null
  );
}

export function subscribeOverlayPresence(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
