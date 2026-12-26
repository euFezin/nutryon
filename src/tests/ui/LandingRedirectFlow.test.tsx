import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '@/app/App';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { PersistenceProvider } from '@/app/providers/PersistenceProvider';
import { AuthService } from '@/application/AuthService';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

function mockViewportWidth(width: number) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn((query: string): MediaQueryList => {
      const match = query.match(/max-width:\s*(\d+)px/);
      const matches = match ? width <= Number(match[1]) : false;
      return {
        matches,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: () => true,
      } as unknown as MediaQueryList;
    }),
  });
}

describe('Redirecionamento da Landing e Entrada Mobile-First (v1.25.0)', () => {
  let bundle: LocalPersistenceBundle;
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_landing_redirect_${crypto.randomUUID()}`);
  });

  afterEach(async () => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: originalMatchMedia,
    });
    await bundle.dbClient.close();
  });

  it('redireciona usuário logado que acessa / diretamente para /dashboard sem renderizar Landing Page', async () => {
    mockViewportWidth(1280);
    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    const user = await auth.register({
      name: 'Camila Oliveira',
      email: 'camila.redirect@nutryon.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });
    const prefs = await bundle.repositories.preferences.getPreferences();
    await bundle.repositories.preferences.savePreferences({
      ...prefs,
      uiPreferencesByUser: {
        ...(prefs.uiPreferencesByUser ?? {}),
        [user.id]: { onboardingCompleted: true },
      },
    });

    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    expect(await screen.findByRole('heading', { name: /^Hoje$/i })).toBeInTheDocument();
    expect(screen.queryByText(/Comece em 3 passos simples/i)).not.toBeInTheDocument();
  });

  it('mantém landing completa no desktop (>= 1024px) e mostra entrada 100dvh para /onboarding no mobile (< 1024px)', async () => {
    mockViewportWidth(1280);

    const desktopRender = render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    expect(await screen.findByText(/Comece em 3 passos simples/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Criar conta gratuita/i })).toHaveAttribute(
      'href',
      '/onboarding',
    );
    desktopRender.unmount();

    mockViewportWidth(390);
    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    expect(
      await screen.findByRole('heading', { name: /Nutrição clara para a sua rotina real/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Começar agora$/i })).toHaveAttribute(
      'href',
      '/onboarding',
    );
    expect(screen.getByRole('link', { name: /^Já possuo uma conta$/i })).toHaveAttribute(
      'href',
      '/login',
    );
  });
});
