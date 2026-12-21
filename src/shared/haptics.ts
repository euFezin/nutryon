export type HapticPattern = 'light' | 'success' | 'celebration';

const HAPTIC_PATTERNS: Record<HapticPattern, number | number[]> = {
  light: 10,
  success: [12, 28, 18],
  celebration: [18, 40, 24, 40, 36],
};

/**
 * Dispara feedback tátil leve em dispositivos compatíveis (Android/Web Vibration API),
 * respeitando `prefers-reduced-motion` e falhando silenciosamente em plataformas sem suporte.
 */
export function triggerHaptic(pattern: HapticPattern = 'light'): void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
  if (typeof navigator.vibrate !== 'function') return;

  try {
    if (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    navigator.vibrate(HAPTIC_PATTERNS[pattern]);
  } catch {
    // Falha silenciosa em ambientes restritos
  }
}
