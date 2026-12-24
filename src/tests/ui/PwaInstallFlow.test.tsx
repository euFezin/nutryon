import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PwaInstallBanner } from '@/components/PwaInstall/PwaInstallBanner';
import { ToastProvider } from '@/components/ui';
import {
  isIosSafariBrowser,
  isPwaStandalone,
  resetPwaInstallStateForTests,
} from '@/hooks/usePwaInstall';

describe('Prompt e atalho de instalação PWA (v1.32.0)', () => {
  const originalUserAgent = window.navigator.userAgent;
  const originalPlatform = window.navigator.platform;
  const originalMaxTouchPoints = window.navigator.maxTouchPoints;
  const originalMatchMedia = window.matchMedia;

  function mockNavigator(ua: string, platform = 'Linux armv8l', maxTouchPoints = 5) {
    Object.defineProperty(window.navigator, 'userAgent', {
      configurable: true,
      value: ua,
    });
    Object.defineProperty(window.navigator, 'platform', {
      configurable: true,
      value: platform,
    });
    Object.defineProperty(window.navigator, 'maxTouchPoints', {
      configurable: true,
      value: maxTouchPoints,
    });
  }

  function mockStandaloneMatchMedia(standalone: boolean) {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: standalone && query.includes('standalone'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
  }

  beforeEach(() => {
    window.localStorage.clear();
    resetPwaInstallStateForTests();
    mockStandaloneMatchMedia(false);
    mockNavigator(
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
    );
  });

  afterEach(() => {
    resetPwaInstallStateForTests();
    window.matchMedia = originalMatchMedia;
    mockNavigator(originalUserAgent, originalPlatform, originalMaxTouchPoints);
  });

  it('não exibe nada quando já está rodando em modo standalone', () => {
    mockStandaloneMatchMedia(true);
    expect(isPwaStandalone()).toBe(true);

    render(
      <MemoryRouter>
        <ToastProvider>
          <PwaInstallBanner />
        </ToastProvider>
      </MemoryRouter>,
    );

    expect(screen.queryByRole('region', { name: /Instalar aplicativo Nutryon/i })).not.toBeInTheDocument();
  });

  it('captura beforeinstallprompt no Android, dispara prompt nativo e persiste dispensa no localStorage', async () => {
    const { rerender } = render(
      <MemoryRouter>
        <ToastProvider>
          <PwaInstallBanner />
        </ToastProvider>
      </MemoryRouter>,
    );

    const promptMock = vi.fn().mockResolvedValue(undefined);
    const installEvent = new Event('beforeinstallprompt') as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
    };
    installEvent.prompt = promptMock;
    installEvent.userChoice = Promise.resolve({ outcome: 'accepted', platform: 'web' });

    act(() => {
      window.dispatchEvent(installEvent);
    });

    // Dispensa primeiro e confirma persistência no localStorage
    const dismissBtn = await screen.findByRole('button', { name: /Dispensar aviso de instalação/i });
    fireEvent.click(dismissBtn);

    expect(window.localStorage.getItem('nutryon_pwa_install_dismissed_v1')).toBe('1');
    expect(screen.queryByRole('region', { name: /Instalar aplicativo Nutryon/i })).not.toBeInTheDocument();

    // Em uma nova renderização sem dispensa, o clique em "Instalar app" dispara o prompt nativo
    window.localStorage.clear();
    rerender(
      <MemoryRouter key="retry">
        <ToastProvider>
          <PwaInstallBanner />
        </ToastProvider>
      </MemoryRouter>,
    );
    const installBtn = await screen.findByRole('button', { name: /^Instalar app$/i });
    await act(async () => {
      fireEvent.click(installBtn);
    });
    expect(promptMock).toHaveBeenCalledTimes(1);
    expect(isPwaStandalone()).toBe(true);
  });

  it('detecta iOS Safari e abre modal com passo a passo visual ao clicar em Como instalar', async () => {
    mockNavigator(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
      'iPhone',
      5,
    );
    expect(isIosSafariBrowser()).toBe(true);

    render(
      <MemoryRouter>
        <ToastProvider>
          <PwaInstallBanner />
        </ToastProvider>
      </MemoryRouter>,
    );

    const iosBtn = await screen.findByRole('button', { name: /Como instalar/i });
    fireEvent.click(iosBtn);

    expect(
      await screen.findByRole('heading', { name: /Instalar no iPhone \/ iPad/i }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/Adicionar à Tela de Início/i).length).toBeGreaterThanOrEqual(1);
  });
});
