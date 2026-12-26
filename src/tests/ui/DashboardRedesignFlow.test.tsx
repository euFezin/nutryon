import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '@/app/App';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { PersistenceProvider } from '@/app/providers/PersistenceProvider';
import { AuthService } from '@/application/AuthService';
import { ExerciseService } from '@/application/ExerciseService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { toLocalISODate } from '@/domain/tracker/dateUtils';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('Dashboard Redesign (v1.15.0 — Etapas 1 e 2)', () => {
  let bundle: LocalPersistenceBundle;
  let userId: string;
  let targetCalories: number;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_dash_redesign_${crypto.randomUUID()}`);

    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    const user = await auth.register({
      name: 'Clara Oliveira',
      email: 'clara@nutryon.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });
    userId = user.id;

    const nutrition = new ProfileNutritionService(bundle.repositories.profilePlans);
    const { metrics, scenarios } = await nutrition.calculateAndSaveProfile(userId, {
      sex: 'female',
      ageYears: 28,
      weightKg: 65,
      heightCm: 165,
      activityLevel: 'moderate',
      goal: 'maintenance',
    });
    const plan = await nutrition.activateScenario(userId, metrics, scenarios[0]);
    targetCalories = plan.targetCalories;

    const prefs = await bundle.repositories.preferences.getPreferences();
    await bundle.repositories.preferences.savePreferences({
      ...prefs,
      uiPreferencesByUser: {
        ...(prefs.uiPreferencesByUser ?? {}),
        [userId]: {
          onboardingCompleted: true,
          lastStreakPopupDate: toLocalISODate(),
        },
      },
    });
  });

  afterEach(async () => {
    await bundle.dbClient.close();
  });

  function renderDashboard() {
    return render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/dashboard']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );
  }

  it('exibe cabeçalho compacto com navegação de data, card Resumo (Queimadas informativo sem somar à meta) e remove blocos redundantes', async () => {
    const today = toLocalISODate();
    const exerciseService = new ExerciseService({
      exerciseEntries: bundle.repositories.exerciseEntries,
      customExercises: bundle.repositories.customExercises,
      weightEntries: bundle.repositories.weightEntries,
      profilePlans: bundle.repositories.profilePlans,
      preferences: bundle.repositories.preferences,
    });
    await exerciseService.logCompendiumExercise({
      userId,
      date: today,
      compendiumCode: '02050', // 6.0 MET * 65 kg * 1h = 390 kcal
      durationMinutes: 60,
    });

    renderDashboard();

    // Cabeçalho 1 linha com "Hoje"
    expect(await screen.findByRole('heading', { name: /^Hoje$/i, level: 1 })).toBeInTheDocument();

    // Card Resumo: Consumidas (0), Restantes (= targetCalories sem somar Queimadas), Queimadas (390)
    const summarySection = screen.getByRole('region', { name: /Resumo nutricional/i });
    const gauge = await within(summarySection).findByRole('progressbar', {
      name: /Calorias consumidas/i,
    });
    expect(gauge).toHaveAttribute('aria-valuemax', String(targetCalories));
    expect(
      within(summarySection).getByRole('link', {
        name: /Calorias gastas \(informativo\): 390 kcal/i,
      }),
    ).toBeInTheDocument();
    expect(within(summarySection).getByText(/^Gastas$/i)).toBeInTheDocument();

    // Ordem dos 3 macros: Proteínas · Carboidratos · Gorduras
    const macroLabels = Array.from(
      within(summarySection)
        .getByLabelText(/Macronutrientes do dia/i)
        .querySelectorAll('span'),
    )
      .map((el) => el.textContent)
      .filter((t) => t === 'Proteínas' || t === 'Carboidratos' || t === 'Gorduras');
    expect(macroLabels).toEqual(['Proteínas', 'Carboidratos', 'Gorduras']);

    // Gaveta Detalhes abre qualidade nutricional
    fireEvent.click(within(summarySection).getByRole('button', { name: /Detalhes/i }));
    expect(within(summarySection).getByText(/Qualidade nutricional/i)).toBeInTheDocument();
    expect(within(summarySection).getByText(/^Fibras$/i)).toBeInTheDocument();
    expect(within(summarySection).getByText(/^Sódio$/i)).toBeInTheDocument();

    // Blocos redundantes antigos e Footer foram removidos da Dashboard
    expect(screen.queryByText(/Meta nutricional ativa/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /Sua conta local/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();

    // Navegação rápida de data (< Ontem e voltar pela seta Próximo dia, sem botão Hoje extra)
    fireEvent.click(screen.getByRole('button', { name: /Dia anterior/i }));
    expect(await screen.findByRole('heading', { name: /^Ontem$/i, level: 1 })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Hoje$/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Próximo dia/i }));
    expect(await screen.findByRole('heading', { name: /^Hoje$/i, level: 1 })).toBeInTheDocument();
  });

  it('permite adicionar alimento direto pelo botão + da seção Nutrição atualizando calorias, prévia e Streak', async () => {
    renderDashboard();

    const nutritionSection = await screen.findByRole('region', { name: /^Nutrição$/i });
    expect(within(nutritionSection).queryByRole('heading', { name: /^Nutrição$/i })).not.toBeInTheDocument();
    expect(within(nutritionSection).queryByRole('link', { name: /Ver tudo/i })).not.toBeInTheDocument();
    expect(await within(nutritionSection).findByText('Café da manhã')).toBeInTheDocument();
    expect(within(nutritionSection).getByText('Almoço')).toBeInTheDocument();
    expect(within(nutritionSection).getByText('Jantar')).toBeInTheDocument();
    expect(within(nutritionSection).getByText('Lanche')).toBeInTheDocument();

    // Clica no + de Almoço -> abre AddFoodModal já na refeição Almoço
    fireEvent.click(
      within(nutritionSection).getByRole('button', { name: /Adicionar alimento em Almoço/i }),
    );
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Adicionar alimento em Almoço/i)).toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText(/Pesquisar alimento/i), {
      target: { value: 'arroz integral cozido' },
    });
    fireEvent.click(
      (await within(dialog).findAllByRole('option', { name: /Arroz integral cozido/i }))[0],
    );
    fireEvent.click(within(dialog).getByRole('button', { name: /Incluir na listinha/i }));
    fireEvent.click(within(dialog).getByRole('button', { name: /Adicionar à refeição/i }));

    // Modal fecha, prévia limpa aparece na linha do Almoço e Streak sobe para 1 dia
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(within(nutritionSection).getByText(/Arroz integral cozido/i)).toBeInTheDocument();
    expect(
      await screen.findByLabelText(/Sequência atual: 1 dia\. Recorde histórico: 1 dia\./i),
    ).toBeInTheDocument();
  });

  it('desktop (>= 1024px): exibe Evolução de peso e pilha de 4 cards horizontais (Exercícios, Água, Sono e Passos) com modais rápidos', async () => {
    renderDashboard();

    const habitsSection = await screen.findByRole('region', { name: /Hábitos e corpo/i });

    // Card de Evolução de peso e os 4 cards horizontais da pilha direita
    expect(within(habitsSection).getByRole('heading', { name: /Evolução de peso/i })).toBeInTheDocument();
    expect(within(habitsSection).getByText('Exercícios hoje')).toBeInTheDocument();
    expect(within(habitsSection).getByRole('link', { name: /Registrar exercício/i })).toBeInTheDocument();
    expect(within(habitsSection).getByText('Água hoje')).toBeInTheDocument();
    expect(within(habitsSection).getByText('Sono hoje')).toBeInTheDocument();
    expect(within(habitsSection).getByText('Passos hoje')).toBeInTheDocument();

    // Água rápida (+250 ml)
    fireEvent.click(within(habitsSection).getByRole('button', { name: '+250 ml' }));
    expect(await within(habitsSection).findByText('250 ml')).toBeInTheDocument();

    // Sono via modal rápido (atalho 7h -> com Água, completa 2 categorias secundárias e ativa Streak)
    fireEvent.click(within(habitsSection).getByRole('button', { name: /Registrar sono/i }));
    const sleepDialog = await screen.findByRole('dialog');
    fireEvent.click(within(sleepDialog).getByRole('button', { name: '7h' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(within(habitsSection).getByText('7 h')).toBeInTheDocument();
    expect(
      await screen.findByLabelText(/Sequência atual: 1 dia\. Recorde histórico: 1 dia\./i),
    ).toBeInTheDocument();

    // Passos via modal rápido (+1.000 e +500): mantém o modal aberto para múltiplas adições até fechamento manual
    fireEvent.click(within(habitsSection).getByRole('button', { name: /Atualizar passos/i }));
    const stepsDialog = await screen.findByRole('dialog');
    fireEvent.click(within(stepsDialog).getByRole('button', { name: '+1.000' }));
    expect(await within(stepsDialog).findByText('1.000 passos')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(within(stepsDialog).getByRole('button', { name: '+500' }));
    expect(await within(stepsDialog).findByText('1.500 passos')).toBeInTheDocument();
    fireEvent.click(within(stepsDialog).getByRole('button', { name: /Fechar atualização de passos/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(within(habitsSection).getByText('1.500')).toBeInTheDocument();

    // Peso via modal rápido inline -> atualiza gráfico de Evolução de peso
    fireEvent.click(within(habitsSection).getByRole('button', { name: /Registrar peso/i }));
    const weightDialog = await screen.findByRole('dialog');
    fireEvent.change(within(weightDialog).getByLabelText(/^Peso$/i), {
      target: { value: '64.4' },
    });
    fireEvent.click(within(weightDialog).getByRole('button', { name: /Salvar medição/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(within(habitsSection).getByText(/64,4 kg hoje/i)).toBeInTheDocument();
  });

  it('mobile (< 768px): preserva barra de Água e 3 mini-cards inferiores e adiciona card horizontal de Exercícios', async () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = (query: string) =>
      ({
        matches:
          query.includes('max-width: 767px') ||
          query.includes('max-width: 768px') ||
          query.includes('max-width: 1023px'),
        media: query,
        onchange: null,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        addListener: () => undefined,
        removeListener: () => undefined,
        dispatchEvent: () => false,
      }) as MediaQueryList;

    try {
      renderDashboard();

      const habitsSection = await screen.findByRole('region', { name: /Hábitos e corpo/i });
      // Novo card horizontal de Exercícios no mobile
      expect(within(habitsSection).getByText(/^Exercícios$/i)).toBeInTheDocument();
      expect(
        within(habitsSection).getByRole('link', { name: /Registrar exercício/i }),
      ).toBeInTheDocument();
      // Card de Água + 3 mini-cards inferiores preservados (sem gráfico grande desktop)
      expect(within(habitsSection).getByRole('button', { name: '+250 ml' })).toBeInTheDocument();
      expect(within(habitsSection).getByRole('button', { name: /Sono:/i })).toBeInTheDocument();
      expect(within(habitsSection).getByRole('button', { name: /Passos:/i })).toBeInTheDocument();
      expect(within(habitsSection).getByRole('button', { name: /Peso atual:/i })).toBeInTheDocument();
      expect(
        within(habitsSection).queryByRole('heading', { name: /Evolução de peso/i }),
      ).not.toBeInTheDocument();
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });

  it('soma gasto estimado por passos ao campo Gastas quando toggle está ativo e remove ao desativar, sem alterar meta calórica', async () => {
    const today = toLocalISODate();
    await bundle.repositories.dailyHabits.save({
      id: `${userId}:${today}`,
      userId,
      date: today,
      waterMl: 0,
      sleepHours: null,
      steps: 4000, // 0,0005 * 65 * 4000 = 130 kcal
      updatedAt: new Date().toISOString(),
    });

    const firstRender = renderDashboard();
    const summarySection = await screen.findByRole('region', { name: /Resumo nutricional/i });
    expect(
      await within(summarySection).findByRole('link', {
        name: /Calorias gastas \(informativo\): 130 kcal/i,
      }),
    ).toBeInTheDocument();
    expect(
      within(summarySection).getByRole('progressbar', { name: /Calorias consumidas/i }),
    ).toHaveAttribute('aria-valuemax', String(targetCalories));
    firstRender.unmount();

    // Desliga toggle includeStepsInSummary nas preferências -> Gastas volta para 0 kcal
    const prefs = await bundle.repositories.preferences.getPreferences();
    await bundle.repositories.preferences.savePreferences({
      ...prefs,
      uiPreferencesByUser: {
        ...(prefs.uiPreferencesByUser ?? {}),
        [userId]: { includeStepsInSummary: false },
      },
    });

    renderDashboard();
    const updatedSummary = await screen.findByRole('region', { name: /Resumo nutricional/i });
    expect(
      await within(updatedSummary).findByRole('link', {
        name: /Calorias gastas \(informativo\): 0 kcal/i,
      }),
    ).toBeInTheDocument();
  });

  it('v1.34.0: exibe banner de jejum ativo acima do Resumo Diário quando há sessão em andamento', async () => {
    const startedAtIso = new Date(Date.now() - 10 * 3_600_000).toISOString();
    const prefs = await bundle.repositories.preferences.getPreferences();
    await bundle.repositories.preferences.savePreferences({
      ...prefs,
      uiPreferencesByUser: {
        ...(prefs.uiPreferencesByUser ?? {}),
        [userId]: {
          ...(prefs.uiPreferencesByUser?.[userId] ?? {}),
          onboardingCompleted: true,
          fastingState: {
            selectedProtocolId: '16:8',
            customTargetHours: 16,
            onboardingCompleted: true,
            activeSession: {
              id: 'fast-active-1',
              protocolId: '16:8',
              targetHours: 16,
              startedAtIso,
            },
            history: [],
          },
        },
      },
    });

    renderDashboard();
    const fastingRegion = await screen.findByRole('region', { name: /Jejum intermitente ativo/i });
    expect(within(fastingRegion).getByText(/para sua primeira refeição/i)).toBeInTheDocument();
    const bannerLink = within(fastingRegion).getByRole('link');
    expect(bannerLink).toHaveAttribute('href', '/jejum');

    // Clicar no banner leva para tela cheia (/jejum) sem barra de navegação nem pílula, apenas com X, plano e cronômetro
    fireEvent.click(bannerLink);
    expect(await screen.findByRole('region', { name: /Plano de jejum atual/i })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /Cronômetro do jejum/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Fechar detalhes do jejum/i })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: /Navegação móvel/i })).not.toBeInTheDocument();
  });
});
