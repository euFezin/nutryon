import { useCallback, useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms?: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

const PWA_BANNER_DISMISSED_KEY = 'nutryon_pwa_install_dismissed_v1';

let deferredInstallPrompt: BeforeInstallPromptEvent | null = null;
let installedInSession = false;
let listenerInitialized = false;
const listeners = new Set<() => void>();

function notifyListeners(): void {
  for (const listener of listeners) {
    listener();
  }
}

/**
 * Inicializa listeners globais de `beforeinstallprompt` e `appinstalled` uma única vez,
 * preservando o evento mesmo antes de componentes específicos serem montados.
 */
export function initPwaInstallListener(
  win: Window | undefined = typeof window !== 'undefined' ? window : undefined,
): void {
  if (!win || listenerInitialized) return;
  listenerInitialized = true;

  win.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstallPrompt = event as BeforeInstallPromptEvent;
    installedInSession = false;
    notifyListeners();
  });

  win.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    installedInSession = true;
    notifyListeners();
  });
}

/** Verifica se o Nutryon já está rodando instalado em modo `standalone` ou `fullscreen`. */
export function isPwaStandalone(
  win: Window | undefined = typeof window !== 'undefined' ? window : undefined,
  doc: Document | undefined = typeof document !== 'undefined' ? document : undefined,
): boolean {
  if (!win) return false;
  const hasMatchMedia = typeof win.matchMedia === 'function';
  const nav = win.navigator as Navigator & { standalone?: boolean };

  return (
    installedInSession ||
    nav.standalone === true ||
    (hasMatchMedia &&
      (win.matchMedia('(display-mode: standalone)').matches ||
        win.matchMedia('(display-mode: fullscreen)').matches)) ||
    Boolean(doc?.referrer?.startsWith('android-app://'))
  );
}

/** Detecta Safari em dispositivos iOS / iPadOS (onde `beforeinstallprompt` não existe). */
export function isIosSafariBrowser(
  win: Window | undefined = typeof window !== 'undefined' ? window : undefined,
): boolean {
  if (!win) return false;
  const nav = win.navigator;
  const ua = nav?.userAgent ?? '';
  const platform = nav?.platform ?? '';
  const maxTouchPoints = nav?.maxTouchPoints ?? 0;

  const isIosDevice =
    /iPhone|iPad|iPod/i.test(ua) ||
    (/Macintosh|MacIntel/i.test(platform) && maxTouchPoints > 1);
  if (!isIosDevice) return false;

  const isSafariEngine = /Safari/i.test(ua);
  const isAlternativeIosBrowser = /(CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo|GSA)/i.test(ua);
  return isSafariEngine && !isAlternativeIosBrowser;
}

function readDismissedFlag(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(PWA_BANNER_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

function writeDismissedFlag(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PWA_BANNER_DISMISSED_KEY, '1');
  } catch {
    // Ignora indisponibilidade de localStorage
  }
}

export interface UsePwaInstallState {
  isStandalone: boolean;
  isIosSafari: boolean;
  canPromptNative: boolean;
  isInstallable: boolean;
  bannerDismissed: boolean;
  shouldShowBanner: boolean;
  iosModalOpen: boolean;
  openIosModal: () => void;
  closeIosModal: () => void;
  dismissBanner: () => void;
  triggerInstall: () => Promise<'accepted' | 'dismissed' | 'ios_guide' | 'unavailable'>;
}

export function usePwaInstall(): UsePwaInstallState {
  const [, setTick] = useState(0);
  const [bannerDismissed, setBannerDismissed] = useState<boolean>(() => readDismissedFlag());
  const [iosModalOpen, setIosModalOpen] = useState(false);

  useEffect(() => {
    initPwaInstallListener();
    const forceUpdate = () => setTick((prev) => prev + 1);
    listeners.add(forceUpdate);

    const mediaQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(display-mode: standalone)')
        : null;
    mediaQuery?.addEventListener?.('change', forceUpdate);

    return () => {
      listeners.delete(forceUpdate);
      mediaQuery?.removeEventListener?.('change', forceUpdate);
    };
  }, []);

  const standalone = isPwaStandalone();
  const iosSafari = isIosSafariBrowser();
  const canPromptNative = !standalone && deferredInstallPrompt !== null;
  const isInstallable = !standalone && (canPromptNative || iosSafari);
  const shouldShowBanner = isInstallable && !bannerDismissed;

  const dismissBanner = useCallback(() => {
    writeDismissedFlag();
    setBannerDismissed(true);
  }, []);

  const openIosModal = useCallback(() => {
    setIosModalOpen(true);
  }, []);

  const closeIosModal = useCallback(() => {
    setIosModalOpen(false);
  }, []);

  const triggerInstall = useCallback(async () => {
    if (isPwaStandalone()) return 'unavailable';

    if (deferredInstallPrompt) {
      const promptEvent = deferredInstallPrompt;
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        deferredInstallPrompt = null;
        if (choice.outcome === 'accepted') {
          installedInSession = true;
        }
        notifyListeners();
        return choice.outcome;
      } catch {
        return 'unavailable';
      }
    }

    if (isIosSafariBrowser()) {
      setIosModalOpen(true);
      return 'ios_guide';
    }

    return 'unavailable';
  }, []);

  return {
    isStandalone: standalone,
    isIosSafari: iosSafari,
    canPromptNative,
    isInstallable,
    bannerDismissed,
    shouldShowBanner,
    iosModalOpen,
    openIosModal,
    closeIosModal,
    dismissBanner,
    triggerInstall,
  };
}

/** Utilitário exclusivo para testes unitários limparem estado global entre cenários. */
export function resetPwaInstallStateForTests(): void {
  deferredInstallPrompt = null;
  installedInSession = false;
  listenerInitialized = false;
  listeners.clear();
}
