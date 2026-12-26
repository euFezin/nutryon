import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '@/app/App';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { PersistenceProvider } from '@/app/providers/PersistenceProvider';
import { AuthService } from '@/application/AuthService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

function mockMobileViewport() {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn((query: string) => ({
      matches: /max-width:\s*(820|768|767)px/.test(query),
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: () => true,
    })),
  });
}

describe('Modo Simplificado (v1.17.0): Dashboard, BottomNav 4 abas e Configurações', () => {
  let bundle: LocalPersistenceBundle;
  const originalMatchMedia = window.matchMedia;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    delete document.documentElement.dataset.uiMode;
    bundle = createLocalPersistence(`nutryon_simple_mode_${crypto.randomUUID()}`);

    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    const user = await auth.register({
      name: 'Fernando Lins',
      email: 'fernando@nutryon.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });

    const profileService = new ProfileNutritionService(bundle.repositories.profilePlans);
    const { metrics, scenarios } = await profileService.calculateAndSaveProfile(user.id, {
      sex: 'male',
      ageYears: 25,
      weightKg: 80,
      heightCm: 180,
      activityLevel: 'moderate',
      goal: 'maintenance',
    });
    await profileService.activateScenario(user.id, metrics, scenarios[0]);
  });

  afterEach(async () => {
    delete document.documentElement.dataset.uiMode;
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: originalMatchMedia,
    });
    await bundle.dbClient.close();
  });

  it('ativa Modo Simplificado em Configurações, renderiza protótipo fiel com 4 hábitos + peso, troca macro em foco e reduz BottomNav para 4 abas', async () => {
    mockMobileViewport();

    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/configuracoes']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    const simplifiedBtn = await screen.findByRole('switch', { name: /^Modo Simplificado$/i });
    fireEvent.click(simplifiedBtn);

    await waitFor(() => {
      expect(document.documentElement.dataset.uiMode).toBe('simplified');
    });

    // /configuracoes oculta BottomNav e exibe botão X para fechar
    expect(screen.queryByRole('navigation', { name: /Navegação móvel/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Fechar configurações/i }));

    // Em /perfil, BottomNav no Modo Simplificado possui 4 abas: Painel, Refeições, Hábitos e Perfil (sem Mais)
    const bottomNav = await screen.findByRole('navigation', { name: /Navegação móvel/i });
    expect(within(bottomNav).getByRole('link', { name: /^Painel$/i })).toBeInTheDocument();
    expect(within(bottomNav).getByRole('link', { name: /^Refeições$/i })).toBeInTheDocument();
    expect(within(bottomNav).getByRole('link', { name: /^Hábitos$/i })).toBeInTheDocument();
    expect(within(bottomNav).getByRole('link', { name: /^Perfil$/i })).toBeInTheDocument();
    expect(within(bottomNav).queryByRole('button', { name: /^Mais$/i })).not.toBeInTheDocument();
    expect(within(bottomNav).queryByRole('link', { name: /^Exercícios$/i })).not.toBeInTheDocument();

    // Navega para Painel
    fireEvent.click(within(bottomNav).getByRole('link', { name: /^Painel$/i }));

    // Verifica cabeçalho com seletor de dia (< Hoje >) + cápsulas Streak e NutryCoins (sem Menu da conta)
    expect(await screen.findByRole('heading', { name: /^Hoje$/i })).toBeInTheDocument();
    expect(screen.queryByText(/Olá, Fernando!/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Modo Simples/i)).not.toBeInTheDocument();
    expect(await screen.findByLabelText(/Sequência atual:/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Lojinha:|Abrir Lojinha/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Menu da conta/i })).not.toBeInTheDocument();

    // Testa navegação de data na Dashboard Simplificada (Dia anterior -> Ontem -> Próximo dia -> Hoje, sem atalho "Hoje" extra)
    fireEvent.click(screen.getByRole('button', { name: /Dia anterior/i }));
    expect(await screen.findByRole('heading', { name: /^Ontem$/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Hoje$/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Próximo dia/i }));
    expect(await screen.findByRole('heading', { name: /^Hoje$/i })).toBeInTheDocument();

    expect(await screen.findByText(/kcal restantes/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Registrar Refeição/i })).toBeInTheDocument();

    // Hábitos de Hoje: 4 cards no grid (Água com botão '+ Copo (250 ml)', Passos, Sono, Exercícios) + Peso corporal abaixo
    expect(screen.getByRole('heading', { name: /Hábitos de Hoje/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /\+ Copo \(250 ml\)/i })).toBeInTheDocument();
    expect(screen.getByText(/^Passos:/i)).toBeInTheDocument();
    expect(screen.getByText(/^Sono:/i)).toBeInTheDocument();
    expect(screen.getByText(/^Exercícios:/i)).toBeInTheDocument();
    expect(screen.getByText(/Peso corporal/i)).toBeInTheDocument();

    // Alterna macro em destaque de Proteína para Carboidratos
    fireEvent.click(screen.getByRole('button', { name: /Macro em destaque: Proteína/i }));
    fireEvent.click(screen.getByRole('radio', { name: /^Carboidratos$/i }));
    await waitFor(() => {
      expect(screen.getByText(/Carboidratos:/i)).toBeInTheDocument();
    });

    // Botão laranja Registrar Refeição abre AddFoodModal simplificado SEM pré-seleção (gaveta oculta inicialmente)
    fireEvent.click(screen.getByRole('button', { name: /Registrar Refeição/i }));
    const addDialog = await screen.findByRole('dialog');
    expect(within(addDialog).getByPlaceholderText(/Qual alimento você comeu\?/i)).toBeInTheDocument();
    expect(within(addDialog).getByRole('button', { name: /^Todos$/i })).toBeInTheDocument();
    expect(within(addDialog).getByRole('button', { name: /^Recentes$/i })).toBeInTheDocument();
    expect(within(addDialog).getByRole('button', { name: /^Favoritos$/i })).toBeInTheDocument();
    expect(within(addDialog).getByRole('button', { name: /\+ Criar Alimento/i })).toBeInTheDocument();
    expect(within(addDialog).queryByLabelText(/^Categoria$/i)).not.toBeInTheDocument();
    expect(within(addDialog).queryByText(/Porção para/i)).not.toBeInTheDocument();

    fireEvent.change(within(addDialog).getByLabelText(/Pesquisar alimento/i), {
      target: { value: 'arroz branco' },
    });
    const riceSimpleOption = (
      await within(addDialog).findAllByRole('option', { name: /Arroz cozido/i }, { timeout: 3000 })
    )[0];
    // Tocar abre tela cheia de detalhe do alimento no Modo Simplificado (sem tags abaixo do score, sem fibra/subnutrientes/vitaminas)
    fireEvent.click(riceSimpleOption);
    expect(within(addDialog).getByText(/Score de saúde/i)).toBeInTheDocument();
    expect(within(addDialog).getByRole('button', { name: /Voltar aos resultados/i })).toBeInTheDocument();
    expect(within(addDialog).queryByText(/Baixo em sódio/i)).not.toBeInTheDocument();
    expect(within(addDialog).queryByText(/Baixa gordura sat\./i)).not.toBeInTheDocument();
    expect(within(addDialog).queryByText(/^Fibra$/i)).not.toBeInTheDocument();
    expect(within(addDialog).queryByText(/^Gordura Sat\.$/i)).not.toBeInTheDocument();
    expect(within(addDialog).queryByText(/^Açúcares$/i)).not.toBeInTheDocument();
    expect(within(addDialog).queryByText(/^Sódio$/i)).not.toBeInTheDocument();
    expect(within(addDialog).queryByText(/Vitaminas e minerais/i)).not.toBeInTheDocument();

    // Exibe 3 cards lado a lado + multiplicador e oculta campo manual enquanto Caseira estiver ativo
    expect(within(addDialog).queryByLabelText(/Quantidade consumida/i)).not.toBeInTheDocument();
    expect(within(addDialog).getByRole('group', { name: /Medidas caseiras calibradas/i })).toBeInTheDocument();
    expect(within(addDialog).getByRole('button', { name: /^Caseira$/i })).toHaveAttribute('aria-pressed', 'true');
    const favBtn = within(addDialog).getByRole('button', { name: /Adicionar .* aos favoritos/i });
    fireEvent.click(favBtn);
    expect(
      await within(addDialog).findByRole('button', { name: /Remover .* dos favoritos/i }),
    ).toBeInTheDocument();
    fireEvent.click(within(addDialog).getByRole('button', { name: /Incluir na listinha/i }));

    // Volta para a busca com barra fixa inferior e só fecha ao confirmar lote
    expect(within(addDialog).queryByText(/Score de saúde/i)).not.toBeInTheDocument();
    expect(within(addDialog).getByRole('button', { name: /1 item ·/i })).toBeInTheDocument();
    fireEvent.click(within(addDialog).getByRole('button', { name: /Adicionar à refeição/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Navega para Hábitos (/habitos) no Modo Simplificado: título curto "Hábitos", botões amplos e steppers livres
    fireEvent.click(within(bottomNav).getByRole('link', { name: /^Hábitos$/i }));
    expect(await screen.findByRole('heading', { name: /^Hábitos$/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ajustes avançados/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /\+ 1\.000 passos/i }));
    expect(await screen.findByText(/~40 kcal gastas/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Registrar 7h30 de sono/i }));
    expect(await screen.findByText('7h 30min')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Aumentar 5 minutos de sono/i }));
    expect(await screen.findByText('7h 35min')).toBeInTheDocument();

    // Navega para Refeições (/rastreador) no Modo Simplificado: resumo 1-macro, sem Score de Nutrição e itens sem linha P/C/G
    fireEvent.click(within(bottomNav).getByRole('link', { name: /^Refeições$/i }));
    expect(await screen.findByText(/Resumo do Dia/i)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Score de Nutrição/i })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Refeições de Hoje/i })).toBeInTheDocument();
    expect(screen.getByText(/Carboidratos:/i)).toBeInTheDocument();
    expect(screen.queryByText(/P: .* · C: .* · G:/i)).not.toBeInTheDocument();

    // Acessa Configurações via aba Perfil da BottomNav para voltar ao Modo Padrão
    fireEvent.click(within(bottomNav).getByRole('link', { name: /^Perfil$/i }));
    fireEvent.click(await screen.findByRole('link', { name: /Configurações/i }));
    const configSimplifiedSwitch = await screen.findByRole('switch', {
      name: /^Modo Simplificado$/i,
    });
    expect(configSimplifiedSwitch).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(configSimplifiedSwitch);

    await waitFor(() => {
      expect(document.documentElement.dataset.uiMode).toBeUndefined();
    });
    fireEvent.click(screen.getByRole('button', { name: /Fechar configurações/i }));
    const restoredNav = await screen.findByRole('navigation', { name: /Navegação móvel/i });
    expect(within(restoredNav).getByRole('link', { name: /^Exercícios$/i })).toBeInTheDocument();
    expect(within(restoredNav).queryByRole('link', { name: /^Refeições$/i })).not.toBeInTheDocument();
  });

  it('Desktop (> 767px): libera Modo Simplificado em Configurações e oculta Barra de navegação mobile', async () => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: () => true,
      })),
    });

    const user = (await bundle.repositories.users.findByEmail('fernando@nutryon.app'))!;
    const currentPrefs = await bundle.repositories.preferences.getPreferences();
    await bundle.repositories.preferences.savePreferences({
      ...currentPrefs,
      uiPreferencesByUser: {
        ...(currentPrefs.uiPreferencesByUser ?? {}),
        [user.id]: { interfaceMode: 'simplified' },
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

    // No desktop com preferência 'simplified', data-ui-mode="simplified" fica ativo
    expect(await screen.findByRole('heading', { name: /^Hoje$/i })).toBeInTheDocument();
    await waitFor(() => {
      expect(document.documentElement.dataset.uiMode).toBe('simplified');
    });

    // Desktop não exibe Menu da conta e navega para Configurações via Perfil
    expect(screen.queryByRole('button', { name: /Menu da conta/i })).not.toBeInTheDocument();

    // Em Configurações no desktop, Modo Simplificado está disponível e Barra de navegação fica oculta
    fireEvent.click(screen.getByRole('link', { name: /^Perfil$/i }));
    fireEvent.click(await screen.findByRole('link', { name: /Configurações/i }));
    expect(await screen.findByRole('heading', { name: /Preferências do App/i })).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: /^Modo Simplificado$/i })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(screen.queryByRole('button', { name: /Barra de navegação/i })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('switch', { name: /Porções Caseiras/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Tempo de Avisos Rápidos/i })).toBeInTheDocument();
  });

  it('remove "Porções Caseiras" de Configurações e permite alternar entre Caseira e Manual direto no AddFoodModal', async () => {
    mockMobileViewport();

    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/configuracoes']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    const simplifiedBtn = await screen.findByRole('switch', { name: /^Modo Simplificado$/i });
    fireEvent.click(simplifiedBtn);
    await waitFor(() => {
      expect(document.documentElement.dataset.uiMode).toBe('simplified');
    });

    expect(screen.queryByRole('switch', { name: /Porções Caseiras/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Fechar configurações/i }));

    const bottomNav = await screen.findByRole('navigation', { name: /Navegação móvel/i });
    fireEvent.click(within(bottomNav).getByRole('link', { name: /^Painel$/i }));
    expect(await screen.findByText(/kcal restantes/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Registrar Refeição/i }));

    const addDialog = await screen.findByRole('dialog');
    fireEvent.change(within(addDialog).getByLabelText(/Pesquisar alimento/i), {
      target: { value: 'arroz branco' },
    });
    const riceOption = (
      await within(addDialog).findAllByRole('option', { name: /Arroz cozido/i }, { timeout: 3000 })
    )[0];
    fireEvent.click(riceOption);

    // No Modo Simplificado abre em Caseira e alterna direto para Manual e de volta para Caseira
    expect(within(addDialog).getByRole('button', { name: /Guia de porções/i })).toBeInTheDocument();
    fireEvent.click(within(addDialog).getByRole('button', { name: /^Manual$/i }));
    expect(within(addDialog).getByLabelText(/Quantidade consumida/i)).toBeInTheDocument();
    expect(within(addDialog).queryByRole('button', { name: /Guia de porções/i })).not.toBeInTheDocument();
    fireEvent.click(within(addDialog).getByRole('button', { name: /^Caseira$/i }));
    expect(within(addDialog).getByRole('button', { name: /Guia de porções/i })).toBeInTheDocument();
    fireEvent.click(within(addDialog).getByRole('button', { name: /Incluir na listinha/i }));
    fireEvent.click(within(addDialog).getByRole('button', { name: /Adicionar à refeição/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Em /rastreador (SimplifiedTrackerView), editar item oferece alternância rápida 1-toque entre Porção caseira e g/ml
    fireEvent.click(within(bottomNav).getByRole('link', { name: /^Refeições$/i }));
    const editBtn = await screen.findByRole('button', { name: /Editar gramas de Arroz cozido/i });
    fireEvent.click(editBtn);

    const modeGroup = screen.getByRole('group', { name: /Modo de porção para Arroz cozido/i });
    const householdModeBtn = within(modeGroup).getByRole('button', { name: /Porção caseira/i });
    const manualModeBtn = within(modeGroup).getByRole('button', { name: /^g$/i });
    expect(householdModeBtn).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(manualModeBtn);
    expect(manualModeBtn).toHaveAttribute('aria-pressed', 'true');
    const inlineInput = screen.getByLabelText(/Nova gramagem para Arroz cozido/i);
    fireEvent.change(inlineInput, { target: { value: '140' } });
    fireEvent.click(screen.getByRole('button', { name: /^Salvar$/i }));

    expect(await screen.findByText(/·\s*140 g/i)).toBeInTheDocument();
  });
});
