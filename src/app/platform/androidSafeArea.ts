/**
 * Detects whether the app is running as an installed Android PWA (`standalone` or `fullscreen`)
 * and marks `html[data-android-standalone="true"]` so CSS can enforce a minimum top clearance
 * when Android edge-to-edge mode overlaps the status bar and `env(safe-area-inset-top)` resolves to 0px.
 */
export function syncAndroidStandaloneDataset(
  win: Window | undefined = typeof window !== 'undefined' ? window : undefined,
  doc: Document | undefined = typeof document !== 'undefined' ? document : undefined,
): boolean {
  if (!win || !doc) return false;

  const isAndroid = /android/i.test(win.navigator?.userAgent ?? '');
  const hasMatchMedia = typeof win.matchMedia === 'function';
  const isStandalone =
    (hasMatchMedia &&
      (win.matchMedia('(display-mode: standalone)').matches ||
        win.matchMedia('(display-mode: fullscreen)').matches)) ||
    doc.referrer.startsWith('android-app://');

  const active = isAndroid && isStandalone;
  if (active) {
    doc.documentElement.dataset.androidStandalone = 'true';
  } else {
    delete doc.documentElement.dataset.androidStandalone;
  }
  return active;
}
