export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function scrollToElement(
  element: HTMLElement | null,
  block: ScrollLogicalPosition = 'start',
): void {
  if (!element || typeof element.scrollIntoView !== 'function') {
    return;
  }
  element.scrollIntoView({
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    block,
  });
}
