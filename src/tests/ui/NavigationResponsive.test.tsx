import { act, fireEvent, render, screen, within } from '@testing-library/react';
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

type ChangeListener = (event: MediaQueryListEvent) => void;

function createViewportController(initialWidth: number) {
  let width = initialWidth;
  const listeners = new Map<string, Set<ChangeListener>>();

  function evaluate(query: string): boolean {
    const match = query.match(/max-width:\s*(\d+)px/);
    if (!match) return false;
    return width <= Number(match[1]);
  }

  const matchMediaMock = vi.fn((query: string): MediaQueryList => {
    if (!listeners.has(query)) {
      listeners.set(query, new Set());
    }
    const queryListeners = listeners.get(query)!;

    return {
      get matches() {
        return evaluate(query);
      },
      media: query,
      onchange: null,
      addEventListener: (_type: string, listener: EventListenerOrEventListenerObject) => {
        if (typeof listener === 'function') {
          queryListeners.add(listener as ChangeListener);
        }
      },
      removeEventListener: (_type: string, listener: EventListenerOrEventListenerObject) => {
        if (typeof listener === 'function') {
          queryListeners.delete(listener as ChangeListener);
        }
      },
      addListener: (listener: ChangeListener) => {
        queryListeners.add(listener);
      },
      removeListener: (listener: ChangeListener) => {
        queryListeners.delete(listener);
      },
      dispatchEvent: () => true,
    } as MediaQueryList;
  });

  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: matchMediaMock,
  });

  return {
    setWidth(nextWidth: number) {
      width = nextWidth;
      for (const [query, set] of listeners.entries()) {
        const matches = evaluate(query);
        for (const cb of set) {
          cb({ matches, media: query } as MediaQueryListEvent);
        }
      }
    },
  };
}

describe('Navegação responsiva da Onda 1 (Navbar, AccountMenu, BottomNav e flash de auth)', () => {
  let bundle: LocalPersistenceBundle;
  let userId: string;
  const originalMatchMedia = window.matchMedia;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_nav_resp_${crypto.randomUUID()}`);

    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    const registered = await auth.register({
      name: 'Camila Andrade',
      email: 'camila@nutryon.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });
    userId = registered.id;
    const prefs = await bundle.repositories.preferences.getPreferences();
    await bundle.repositories.preferences.savePreferences({
      ...prefs,
      uiPreferencesByUser: {
        ...(prefs.uiPreferencesByUser ?? {}),
        [userId]: { onboardingCompleted: true },
      },
    });
  });

  afterEach(async () => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: originalMatchMedia,
    });
    await bundle.dbClient.close();
  });

  it('evita flash da navbar de visitante durante a hidratação inicial da sessão', async () => {
    createViewportController(1280);

    const originalGetSession = bundle.repositories.session.getSession.bind(
      bundle.repositories.session,
    );
    const releases: Array<() => void> = [];

    vi.spyOn(bundle.repositories.session, 'getSession').mockImplementation(async () => {
      await new Promise<void>((resolve) => {
        releases.push(resolve);
      });
      return originalGetSession();
    });

    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/dashboard']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    // Enquanto hidrata, links de visitante NÃO devem piscar na navbar
    expect(screen.queryByRole('link', { name: /^Entrar$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Criar conta$/i })).not.toBeInTheDocument();

    act(() => {
      releases.splice(0).forEach((release) => release());
    });

    expect(await screen.findByRole('heading', { name: /^Hoje$/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Abrir Lojinha|Lojinha:/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Menu da conta/i })).not.toBeInTheDocument();
  });

  it('Desktop (1280px): exibe links com Perfil, cápsulas Streak + NutryCoins no topo sem AccountMenu e oculta Footer no Dashboard', async () => {
    createViewportController(1280);

    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/dashboard']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    expect(await screen.findByRole('heading', { name: /^Hoje$/i })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: /Navegação móvel/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Menu da conta/i })).not.toBeInTheDocument();

    const mainNav = screen.getByRole('navigation', { name: /Navegação principal/i });
    expect(within(mainNav).getByRole('link', { name: /^Perfil$/i })).toBeInTheDocument();
    expect(within(mainNav).queryByRole('link', { name: /Alimentos/i })).not.toBeInTheDocument();

    // Topo direito com cápsulas de Streak (/streaks) e NutryCoins (/loja)
    expect((await screen.findAllByLabelText(/Sequência atual:/i)).length).toBeGreaterThanOrEqual(1);
    const shopLinks = screen.getAllByRole('link', { name: /Lojinha:|Abrir Lojinha/i });
    expect(shopLinks[0]).toHaveAttribute('href', '/loja');
  });

  it('Tablet (900px) -> Desktop (1280px): exibe Navbar horizontal compacta sem menu suspenso e mantém pílula de status', async () => {
    const viewport = createViewportController(900);

    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/dashboard']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    expect(await screen.findByRole('heading', { name: /^Hoje$/i })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: /Navegação móvel/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Abrir menu/i })).not.toBeInTheDocument();
    expect((await screen.findAllByLabelText(/Sequência atual:/i)).length).toBeGreaterThanOrEqual(1);

    const tabletNav = screen.getByRole('navigation', { name: /Navegação principal/i });
    expect(within(tabletNav).getByRole('link', { name: /^Painel$/i })).toBeInTheDocument();
    expect(within(tabletNav).getByRole('link', { name: /^Refeições$/i })).toBeInTheDocument();
    expect(within(tabletNav).getByRole('link', { name: /^Evolução$/i })).toBeInTheDocument();
    expect(within(tabletNav).getByRole('link', { name: /^Perfil$/i })).toBeInTheDocument();

    // Redimensiona para Desktop -> links e pílula de status permanecem únicos e intactos
    act(() => {
      viewport.setWidth(1280);
    });

    expect(screen.queryByRole('button', { name: /Abrir menu/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Lojinha:|Abrir Lojinha/i })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /^Painel$/i })).toHaveLength(1);
    expect(screen.getAllByLabelText(/Sequência atual:/i).length).toBeGreaterThanOrEqual(1);
  });

  it('Mobile (390px): exibe Streak + NutryCoins no topo e BottomNav com Perfil no lugar de Mais', async () => {
    createViewportController(390);

    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/dashboard']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    expect(await screen.findByRole('heading', { name: /^Hoje$/i })).toBeInTheDocument();

    // Navbar superior redundante oculta no Dashboard mobile e sem Menu da conta
    expect(screen.queryByRole('button', { name: /Abrir menu/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'Nutryon' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Menu da conta/i })).not.toBeInTheDocument();

    // Cápsulas Streak (/streaks) + NutryCoins (/loja) no cabeçalho
    expect(await screen.findByLabelText(/Sequência atual:/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Lojinha:|Abrir Lojinha/i })).toHaveAttribute(
      'href',
      '/loja',
    );

    const bottomNav = screen.getByRole('navigation', { name: /Navegação móvel/i });
    expect(bottomNav.closest('.app-shell')).toBeNull();
    expect(screen.getAllByRole('link', { name: /^Painel$/i })).toHaveLength(1);
    expect(within(bottomNav).queryByRole('link', { name: /^Refeições$/i })).not.toBeInTheDocument();
    expect(within(bottomNav).getByRole('link', { name: /^Hábitos$/i })).toBeInTheDocument();
    expect(within(bottomNav).getByRole('link', { name: /^Exercícios$/i })).toBeInTheDocument();
    expect(within(bottomNav).queryByRole('button', { name: /^Mais$/i })).not.toBeInTheDocument();
    expect(within(bottomNav).getByRole('link', { name: /^Perfil$/i })).toHaveAttribute(
      'href',
      '/perfil',
    );

    // Tocar na aba Perfil abre o hub /perfil com acesso a Configurações e cabeçalho limpo
    fireEvent.click(within(bottomNav).getByRole('link', { name: /^Perfil$/i }));
    expect(await screen.findByRole('heading', { name: /^Perfil$/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Configurações/i })).toBeInTheDocument();
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
  });

  it('Mobile (390px): respeita customização de bottomNavItems sem duplicar Perfil fixo', async () => {
    createViewportController(390);
    const prefs = await bundle.repositories.preferences.getPreferences();
    await bundle.repositories.preferences.savePreferences({
      ...prefs,
      uiPreferencesByUser: {
        ...(prefs.uiPreferencesByUser ?? {}),
        [userId]: {
          onboardingCompleted: true,
          bottomNavItems: ['dashboard', 'tracker', 'evolution', 'profile'],
        },
      },
    });

    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/dashboard']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    expect(await screen.findByRole('heading', { name: /^Hoje$/i })).toBeInTheDocument();
    const bottomNav = screen.getByRole('navigation', { name: /Navegação móvel/i });
    expect(within(bottomNav).getByRole('link', { name: /^Painel$/i })).toBeInTheDocument();
    expect(
      await within(bottomNav).findByRole('link', { name: /^Refeições$/i }),
    ).toBeInTheDocument();
    expect(within(bottomNav).getByRole('link', { name: /^Evolução$/i })).toBeInTheDocument();
    expect(within(bottomNav).getAllByRole('link', { name: /^Perfil$/i })).toHaveLength(1);
    expect(within(bottomNav).queryByRole('button', { name: /^Mais$/i })).not.toBeInTheDocument();
  });

  it('Mobile (390px) visitante: exibe landing mobile-first enxuta em / e abre menu de visitante em /sobre', async () => {
    createViewportController(390);
    await bundle.repositories.session.clearSession();

    const firstRender = render(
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
    expect(screen.queryByRole('navigation', { name: /Navegação móvel/i })).not.toBeInTheDocument();
    firstRender.unmount();

    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/sobre']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: /Abrir menu/i }));
    const nav = screen.getByRole('navigation', { name: /Navegação principal/i });
    expect(within(nav).getByRole('link', { name: /^Entrar$/i })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: /^Criar conta$/i })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('navigation', { name: /Navegação principal/i })).not.toBeInTheDocument();
  });

  it('Mobile (390px): oculta BottomNav em /streaks e /loja, e /loja exibe Voltar sem pílula superior duplicada', async () => {
    createViewportController(390);

    const streaksView = render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/streaks']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    expect(await screen.findByRole('heading', { name: /^Streaks$/i })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: /Navegação móvel/i })).not.toBeInTheDocument();
    streaksView.unmount();

    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/loja']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    expect(await screen.findByRole('heading', { name: /^Lojinha$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Fechar Lojinha$/i })).toBeInTheDocument();
    expect(screen.queryByLabelText(/Sequência atual:/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: /Navegação móvel/i })).not.toBeInTheDocument();
  });

  it('Desktop (1024px): exibe Navbar completa, oculta Footer nas telas internas e mantém Footer em /sobre, /termos e /privacidade', async () => {
    createViewportController(1024);

    const internalView = render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/habitos']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    expect(await screen.findByRole('heading', { name: /^Hábitos$/i })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /Navegação principal/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Abrir menu/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /^Exercícios$/i }));
    expect(await screen.findByRole('heading', { name: /^Exercícios$/i })).toBeInTheDocument();
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
    internalView.unmount();

    for (const [route, heading] of [
      ['/sobre', /^Sobre o Nutryon$/i],
      ['/termos', /^Termos de Uso$/i],
      ['/privacidade', /^Política de Privacidade$/i],
    ] as const) {
      const publicView = render(
        <PersistenceProvider repositories={bundle.repositories}>
          <AuthProvider pbkdf2Iterations={1_000}>
            <MemoryRouter initialEntries={[route]}>
              <AppRoutes />
            </MemoryRouter>
          </AuthProvider>
        </PersistenceProvider>,
      );

      expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument();
      expect(screen.getByRole('contentinfo')).toBeInTheDocument();
      publicView.unmount();
    }
  });
});
