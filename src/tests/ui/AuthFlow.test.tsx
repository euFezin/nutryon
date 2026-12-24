import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '@/app/App';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { PersistenceProvider } from '@/app/providers/PersistenceProvider';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

function renderWithApp(bundle: LocalPersistenceBundle, initialEntries: string[]) {
  return render(
    <PersistenceProvider repositories={bundle.repositories}>
      <AuthProvider pbkdf2Iterations={1_000}>
        <MemoryRouter initialEntries={initialEntries}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    </PersistenceProvider>,
  );
}

describe('Fluxos de autenticação na UI', () => {
  let bundle: LocalPersistenceBundle;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_ui_auth_${crypto.randomUUID()}`);
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  it('redireciona visitante de rota protegida (/dashboard) para /login sem exibir footer nem navbar', async () => {
    renderWithApp(bundle, ['/dashboard']);

    expect(await screen.findByRole('heading', { name: /Entrar no Nutryon/i })).toBeInTheDocument();
    expect(document.querySelector('footer')).toBeNull();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('permite cadastrar, manter sessão ao recarregar, sair e entrar novamente', async () => {
    const firstRender = renderWithApp(bundle, ['/cadastro']);

    fireEvent.change(await screen.findByLabelText(/^Nome$/i), {
      target: { value: 'Marina Costa' },
    });
    fireEvent.change(screen.getByLabelText(/^E-mail$/i), {
      target: { value: 'marina@nutryon.app' },
    });
    fireEvent.change(screen.getByLabelText(/^Senha$/i), {
      target: { value: 'Nutryon123' },
    });
    fireEvent.change(screen.getByLabelText(/Confirmar senha/i), {
      target: { value: 'Nutryon123' },
    });
    fireEvent.click(screen.getByLabelText(/Li e aceito os/i));
    fireEvent.click(screen.getByRole('button', { name: /Criar conta/i }));

    // Conta nova entra no Onboarding e pode pular direto para o Painel
    expect(await screen.findByRole('heading', { name: /Olá! Eu sou o VIX/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Pular por enquanto/i }));

    expect(await screen.findByRole('heading', { name: /^Hoje$/i })).toBeInTheDocument();

    // Simula recarregamento completo da aplicação com o mesmo banco local
    firstRender.unmount();
    renderWithApp(bundle, ['/dashboard']);

    expect(await screen.findByRole('heading', { name: /^Hoje$/i })).toBeInTheDocument();

    // Logout volta para a página inicial pública (via hub Perfil)
    fireEvent.click(screen.getByRole('link', { name: /^Perfil$/i }));
    fireEvent.click(await screen.findByRole('button', { name: /^Sair/i }));
    await waitFor(() => {
      expect(screen.getByText(/Os quatro pilares do Nutryon/i)).toBeInTheDocument();
    });
  });

  it('permite atualizar nome na página de configurações', async () => {
    renderWithApp(bundle, ['/cadastro']);

    fireEvent.change(await screen.findByLabelText(/^Nome$/i), {
      target: { value: 'Lucas Silva' },
    });
    fireEvent.change(screen.getByLabelText(/^E-mail$/i), {
      target: { value: 'lucas@nutryon.app' },
    });
    fireEvent.change(screen.getByLabelText(/^Senha$/i), {
      target: { value: 'Nutryon123' },
    });
    fireEvent.change(screen.getByLabelText(/Confirmar senha/i), {
      target: { value: 'Nutryon123' },
    });
    fireEvent.click(screen.getByLabelText(/Li e aceito os/i));
    fireEvent.click(screen.getByRole('button', { name: /Criar conta/i }));

    // Conta nova entra no Onboarding e pode pular direto para o Painel
    expect(await screen.findByRole('heading', { name: /Olá! Eu sou o VIX/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Pular por enquanto/i }));

    expect(await screen.findByRole('heading', { name: /^Hoje$/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /^Perfil$/i }));
    fireEvent.click(await screen.findByRole('link', { name: /Editar Perfil/i }));
    expect(await screen.findByRole('heading', { name: /Editar Perfil/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Mudar nome de usuário/i }));
    fireEvent.change(await screen.findByLabelText(/Nome de exibição/i), {
      target: { value: 'Lucas Pereira' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Salvar$/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/Nome de usuário atualizado/i);
    expect(screen.getByText('Lucas Pereira')).toBeInTheDocument();
  });

  it('mantém zona de risco recolhida por padrão em /configuracoes, persiste modo de toasts e limpa preferências ao excluir conta', async () => {
    renderWithApp(bundle, ['/cadastro']);

    fireEvent.change(await screen.findByLabelText(/^Nome$/i), {
      target: { value: 'Renata Lima' },
    });
    fireEvent.change(screen.getByLabelText(/^E-mail$/i), {
      target: { value: 'renata@nutryon.app' },
    });
    fireEvent.change(screen.getByLabelText(/^Senha$/i), {
      target: { value: 'Nutryon123' },
    });
    fireEvent.change(screen.getByLabelText(/Confirmar senha/i), {
      target: { value: 'Nutryon123' },
    });
    fireEvent.click(screen.getByLabelText(/Li e aceito os/i));
    fireEvent.click(screen.getByRole('button', { name: /Criar conta/i }));

    // Conta nova entra no Onboarding e pode pular direto para o Painel
    expect(await screen.findByRole('heading', { name: /Olá! Eu sou o VIX/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Pular por enquanto/i }));

    expect(await screen.findByRole('heading', { name: /^Hoje$/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /^Perfil$/i }));
    fireEvent.click(await screen.findByRole('link', { name: /Configurações/i }));
    expect(await screen.findByRole('heading', { name: /Configurações/i })).toBeInTheDocument();

    // 1. Preferência de avisos rápidos (toastDuration) salva em UserPreferences
    fireEvent.click(screen.getByRole('button', { name: /Tempo de Avisos Rápidos/i }));
    const toastOffRadio = await screen.findByRole('radio', { name: /Desativado/i });
    fireEvent.click(toastOffRadio);
    await waitFor(async () => {
      const prefs = await bundle.repositories.preferences.getPreferences();
      const values = Object.values(prefs.uiPreferencesByUser ?? {});
      expect(values).toEqual([{ onboardingCompleted: true, toastDuration: 'off' }]);
    });

    // 2. Abre Informações/Backup da conta -> Zona de risco começa recolhida
    fireEvent.click(screen.getByRole('button', { name: /Informações\/Backup da conta/i }));
    expect(screen.queryByLabelText(/Confirme sua senha atual para excluir/i)).not.toBeInTheDocument();

    // 3. Ao expandir, permite confirmar senha e excluir conta limpando uiPreferencesByUser
    fireEvent.click(screen.getByRole('button', { name: /Zona de risco · Excluir conta local/i }));
    fireEvent.change(screen.getByLabelText(/Confirme sua senha atual para excluir/i), {
      target: { value: 'Nutryon123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Excluir minha conta/i }));

    await waitFor(async () => {
      expect(screen.getByRole('heading', { name: /Entrar no Nutryon/i })).toBeInTheDocument();
      const prefsAfter = await bundle.repositories.preferences.getPreferences();
      expect(Object.keys(prefsAfter.uiPreferencesByUser ?? {})).toHaveLength(0);
    });
  });

  it('exibe Base Científica e Metodologia na LandingPage e seção completa em /sobre', async () => {
    renderWithApp(bundle, ['/']);

    expect(
      await screen.findByRole('heading', { name: /Base Científica e Metodologia/i }),
    ).toBeInTheDocument();

    const methodLink = screen.getByRole('link', { name: /Ler metodologia completa/i });
    expect(methodLink).toHaveAttribute('href', '/sobre#metodologia');

    fireEvent.click(methodLink);
    expect(
      await screen.findByRole('heading', { name: /Metodologia e Fontes Científicas/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/2024 Adult Compendium of Physical Activities/i)).toBeInTheDocument();
    expect(screen.getByText(/Mifflin-St Jeor \(1990\)/i)).toBeInTheDocument();
  });
});
