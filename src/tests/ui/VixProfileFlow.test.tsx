import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '@/app/App';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { PersistenceProvider } from '@/app/providers/PersistenceProvider';
import { AuthService } from '@/application/AuthService';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('Fluxo Perfil, Editar Perfil e Meu VIX (/perfil, /meu-vix, /perfil/editar)', () => {
  let bundle: LocalPersistenceBundle;
  let userId: string;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_vix_profile_${crypto.randomUUID()}`);

    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    const user = await auth.register({
      name: 'Fernando Lins',
      email: 'fernando@nutryon.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });
    userId = user.id;
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  function renderApp(initialRoute: string) {
    return render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={[initialRoute]}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );
  }

  it('exibe hub /perfil com VIX interativo, grade rápida 2x2 e lista Mais opções enxuta', async () => {
    renderApp('/perfil');

    expect(await screen.findByRole('heading', { name: /^Perfil$/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Fernando' })).toBeInTheDocument();
    const initialBubble = screen.getByRole('status');
    const initialText = initialBubble.textContent?.trim() ?? '';
    expect(initialText.length).toBeGreaterThan(3);

    const quickNav = screen.getByRole('navigation', { name: /Atalhos do perfil/i });
    expect(within(quickNav).getByRole('link', { name: /Amigos/i })).toHaveAttribute(
      'href',
      '/amigos',
    );
    expect(within(quickNav).getByRole('link', { name: /Medalhas/i })).toHaveAttribute(
      'href',
      '/medalhas',
    );
    expect(screen.getByRole('link', { name: /Personalizar VIX/i })).toHaveAttribute(
      'href',
      '/meu-vix',
    );
    expect(screen.getByRole('link', { name: /Editar Perfil/i })).toHaveAttribute(
      'href',
      '/perfil/editar',
    );
    expect(within(quickNav).getByRole('link', { name: /Lojinha/i })).toHaveAttribute(
      'href',
      '/loja',
    );
    expect(within(quickNav).getByRole('link', { name: /Evolução/i })).toHaveAttribute(
      'href',
      '/evolucao',
    );
    expect(screen.queryByRole('link', { name: /Personalize seu VIX/i })).not.toBeInTheDocument();

    // Lista limpa Mais opções (sem Backup redundante e com Sair separado fora da seção)
    const moreSection = screen.getByRole('region', { name: /Mais opções/i });
    expect(within(moreSection).getByRole('button', { name: /Resumo diário/i })).toBeInTheDocument();
    expect(within(moreSection).getByRole('link', { name: /^Scores$/i })).toHaveAttribute(
      'href',
      '/scores',
    );
    expect(within(moreSection).getByRole('link', { name: /Metas Nutricionais/i })).toHaveAttribute(
      'href',
      '/calculadora',
    );
    expect(within(moreSection).getByRole('link', { name: /Configurações/i })).toHaveAttribute(
      'href',
      '/configuracoes',
    );
    expect(within(moreSection).queryByRole('button', { name: /Backup e dados/i })).not.toBeInTheDocument();
    expect(within(moreSection).queryByRole('button', { name: /^Sair$/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Sair$/i })).toBeInTheDocument();
    expect(within(moreSection).queryByRole('link', { name: /Progresso/i })).not.toBeInTheDocument();

    // Abre Resumo diário direto pelo hub Perfil
    fireEvent.click(within(moreSection).getByRole('button', { name: /Resumo diário/i }));
    const summaryDialog = await screen.findByRole('dialog');
    expect(
      await within(summaryDialog).findByRole('heading', { name: /Onde você mandou bem/i }),
    ).toBeInTheDocument();
    fireEvent.click(within(summaryDialog).getByRole('button', { name: /^Fechar resumo$/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    const vixButton = screen.getByRole('button', { name: /Interagir com VIX/i });
    fireEvent.click(vixButton);

    const bubbleAfterTap = await screen.findByRole('status');
    expect(bubbleAfterTap.textContent?.trim().length).toBeGreaterThan(3);
    expect(bubbleAfterTap.textContent?.trim()).not.toBe(initialText);
  });

  it('exibe tela /amigos com metas diárias, incentivo e persistência de privacidade', async () => {
    renderApp('/amigos');

    expect(await screen.findByRole('heading', { name: /^Amigos$/i })).toBeInTheDocument();
    expect(screen.getByText(/Seu cartão público/i)).toBeInTheDocument();
    expect(screen.getByText('Lucas Andrade')).toBeInTheDocument();

    // Abre detalhe do amigo e envia incentivo
    fireEvent.click(screen.getByRole('button', { name: /Ver detalhes de Lucas Andrade/i }));
    const detailDialog = await screen.findByRole('dialog');
    expect(within(detailDialog).getByText(/Medalhas em destaque/i)).toBeInTheDocument();
    fireEvent.click(within(detailDialog).getByRole('button', { name: /Mandar incentivo/i }));
    expect(
      await within(detailDialog).findByRole('button', { name: /Incentivo enviado hoje/i }),
    ).toBeDisabled();
    fireEvent.click(within(detailDialog).getByRole('button', { name: /Fechar detalhes do amigo/i }));

    // Altera privacidade para Apenas % e oculta Calorias
    fireEvent.click(screen.getByRole('tab', { name: /^Privacidade$/i }));
    fireEvent.click(screen.getByRole('radio', { name: /Apenas %/i }));
    fireEvent.click(screen.getByLabelText(/Calorias do dia/i));

    await waitFor(async () => {
      const prefs = await bundle.repositories.preferences.getPreferences();
      expect(prefs.uiPreferencesByUser?.[userId]?.friendsPrivacy?.displayMode).toBe('percent');
      expect(prefs.uiPreferencesByUser?.[userId]?.friendsPrivacy?.showCalories).toBe(false);
    });
  });

  it('permite equipar avatares comuns em /meu-vix, bloqueia lendários e persiste em UserPreferences', async () => {
    renderApp('/meu-vix');

    expect(await screen.findByRole('heading', { name: /^Meu Vix$/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Comum' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Hábitos' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Lendários' })).toBeInTheDocument();

    // Equipa avatar comum desbloqueado (VIX Branco e Verde)
    const commonBtn = await screen.findByRole('button', {
      name: /^VIX Branco e Verde$/i,
    });
    fireEvent.click(commonBtn);

    await waitFor(async () => {
      const prefs = await bundle.repositories.preferences.getPreferences();
      expect(prefs.uiPreferencesByUser?.[userId]?.selectedVixAvatarId).toBe(
        'vix_branco_verde',
      );
    });

    // Avatar lendário bloqueado exibe requisito e NÃO substitui o equipado
    const lockedFireBtn = screen.getByRole('button', {
      name: /^VIX Fogo — bloqueado/i,
    });
    fireEvent.click(lockedFireBtn);

    const prefsAfter = await bundle.repositories.preferences.getPreferences();
    expect(prefsAfter.uiPreferencesByUser?.[userId]?.selectedVixAvatarId).toBe(
      'vix_branco_verde',
    );
  });

  it('separa /perfil/editar (conta e dados corporais) de /configuracoes (metas e preferências)', async () => {
    renderApp('/perfil/editar');

    expect(await screen.findByRole('heading', { name: /^Editar Perfil$/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Voltar ao Perfil/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Meta de Exercícios/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Cidade/i }));
    const dialog = await screen.findByRole('dialog');
    const cityInput = within(dialog).getByLabelText(/^Cidade$/i);
    fireEvent.change(cityInput, { target: { value: 'São Paulo' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /^Salvar$/i }));

    await waitFor(async () => {
      const prefs = await bundle.repositories.preferences.getPreferences();
      expect(prefs.uiPreferencesByUser?.[userId]?.city).toBe('São Paulo');
    });

    // Altura pode ser definida diretamente em /perfil/editar mesmo sem onboarding completo
    fireEvent.click(screen.getByRole('button', { name: /Altura/i }));
    const heightDialog = await screen.findByRole('dialog');
    fireEvent.change(within(heightDialog).getByLabelText(/Altura \(cm\)/i), {
      target: { value: '181' },
    });
    fireEvent.click(within(heightDialog).getByRole('button', { name: /^Salvar$/i }));

    await waitFor(async () => {
      const profile = await bundle.repositories.profilePlans.getProfileByUserId(userId);
      expect(profile?.heightCm).toBe(181);
    });
  });

  it('salva meta de exercícios e alterna Tema (Escuro, Claro, Sistema) em /configuracoes', async () => {
    const themeMeta = document.createElement('meta');
    themeMeta.setAttribute('name', 'theme-color');
    themeMeta.setAttribute('content', '#0f172a');
    document.head.appendChild(themeMeta);

    const originalMatchMedia = window.matchMedia;
    const matchListeners: Array<(e: MediaQueryListEvent) => void> = [];
    let systemPrefersLight = true;
    window.matchMedia = ((query: string) => ({
      matches: query.includes('prefers-color-scheme: light') ? systemPrefersLight : false,
      media: query,
      onchange: null,
      addEventListener: (_ev: string, listener: EventListenerOrEventListenerObject) => {
        if (typeof listener === 'function') {
          matchListeners.push(listener as (e: MediaQueryListEvent) => void);
        }
      },
      removeEventListener: (_ev: string, listener: EventListenerOrEventListenerObject) => {
        const idx = matchListeners.indexOf(listener as (e: MediaQueryListEvent) => void);
        if (idx >= 0) matchListeners.splice(idx, 1);
      },
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    })) as typeof window.matchMedia;

    try {
      renderApp('/configuracoes');

      expect(await screen.findByRole('heading', { name: /^Configurações$/i })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Mudar nome de usuário/i })).not.toBeInTheDocument();
      expect(document.documentElement.dataset.theme).toBe('dark');

      fireEvent.click(screen.getByRole('button', { name: /Meta de Exercícios/i }));
      const exerciseDialog = await screen.findByRole('dialog');
      fireEvent.click(within(exerciseDialog).getByRole('radio', { name: /6 dias por semana/i }));

      await waitFor(async () => {
        const prefs = await bundle.repositories.preferences.getPreferences();
        expect(prefs.exerciseWeeklyDaysByUser?.[userId]).toBe(6);
      });

      fireEvent.click(screen.getByRole('button', { name: /^Tema/i }));
      const themeDialog = await screen.findByRole('dialog');
      fireEvent.click(within(themeDialog).getByRole('radio', { name: /Claro/i }));

      await waitFor(() => {
        expect(document.documentElement.dataset.theme).toBe('light');
        expect(themeMeta.getAttribute('content')).toBe('#F4F6F9');
      });

      const prefsAfterLight = await bundle.repositories.preferences.getPreferences();
      expect(prefsAfterLight.uiPreferencesByUser?.[userId]?.themePreference).toBe('light');

      fireEvent.click(screen.getByRole('button', { name: /^Tema/i }));
      const themeDialog2 = await screen.findByRole('dialog');
      fireEvent.click(within(themeDialog2).getByRole('radio', { name: /Sistema/i }));

      await waitFor(() => {
        expect(document.documentElement.dataset.theme).toBe('light');
      });

      systemPrefersLight = false;
      for (const listener of matchListeners) {
        listener({ matches: false } as MediaQueryListEvent);
      }

      await waitFor(() => {
        expect(document.documentElement.dataset.theme).toBe('dark');
        expect(themeMeta.getAttribute('content')).toBe('#0f172a');
      });

      fireEvent.click(screen.getByRole('button', { name: /^Tema/i }));
      const themeDialog3 = await screen.findByRole('dialog');
      fireEvent.click(within(themeDialog3).getByRole('radio', { name: /Escuro/i }));

      await waitFor(() => {
        expect(document.documentElement.dataset.theme).toBe('dark');
      });
    } finally {
      window.matchMedia = originalMatchMedia;
      themeMeta.remove();
      document.documentElement.dataset.theme = 'dark';
    }
  });
});
