import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '@/app/App';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { PersistenceProvider } from '@/app/providers/PersistenceProvider';
import { AuthService } from '@/application/AuthService';
import { ExerciseService } from '@/application/ExerciseService';
import { ProfileNutritionService } from '@/application/ProfileNutritionService';
import { WeightTrackingService } from '@/application/WeightTrackingService';
import { shiftISODate, toLocalISODate } from '@/domain/tracker/dateUtils';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('Fluxo completo de Exercícios (/exercicios, Dashboard e /evolucao?tab=habits) (v1.13.0)', () => {
  let bundle: LocalPersistenceBundle;
  let userId: string;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_exercise_ui_${crypto.randomUUID()}`);

    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    const registered = await auth.register({
      name: 'Rafael Costa',
      email: 'rafael@nutryon.app',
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

  it('navega da Dashboard para /exercicios, ajusta meta semanal, usa tags de musculação, calcula pace e cria atividade personalizada', async () => {
    // 1. Dashboard exibe o indicador "Gastas" no card Resumo e leva direto para /exercicios
    renderApp('/dashboard');
    const burnedLink = await screen.findByRole('link', {
      name: /Calorias gastas/i,
    });
    expect(burnedLink).toBeInTheDocument();
    fireEvent.click(burnedLink);

    expect(await screen.findByRole('heading', { name: 'Exercícios', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Sugestão do dia/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Memórias' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Performance' })).toBeInTheDocument();
    expect(screen.queryByText(/Ref\. OMS: ≥ 150 min\/sem/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\bMET\b/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Compendium/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Registrar agora/i })).toBeInTheDocument();

    // 2. Toca na meta semanal em Sugestão (4x -> 5x)
    const goalBtn = screen.getByRole('button', {
      name: /Meta semanal: 0 de 4 treinos na semana/i,
    });
    fireEvent.click(goalBtn);
    const goalModal = await screen.findByRole('dialog');
    fireEvent.click(within(goalModal).getByRole('button', { name: '5x/sem' }));
    expect(await screen.findByText(/Meta: 5x\/sem/i)).toBeInTheDocument();

    // 3. Etapa 1 (Qual foi o treino?): filtra Musculação, seleciona na lista compacta para ir à Etapa 2 e valida Trocar + popstate
    fireEvent.click(screen.getByRole('button', { name: /Registrar agora/i }));
    const logDialog = await screen.findByRole('dialog');
    expect(within(logDialog).getByRole('heading', { name: /Qual foi o treino\?/i })).toBeInTheDocument();
    expect(within(logDialog).queryByText(/Tempo personalizado/i)).not.toBeInTheDocument();

    fireEvent.click(within(logDialog).getByRole('button', { name: 'Musculação' }));
    const strengthOption = within(logDialog).getAllByRole('option')[0];
    fireEvent.click(strengthOption);

    // Etapa 2: hero imersivo sem '~', estrela de favorito, Fator MET e rodapé fixo com Registrar exercício
    fireEvent.click(within(logDialog).getByRole('button', { name: /^Trocar$/i }));
    expect(within(logDialog).getByRole('heading', { name: /Qual foi o treino\?/i })).toBeInTheDocument();
    fireEvent.click(within(logDialog).getAllByRole('option')[0]);

    // Voltar pelo histórico do dispositivo (popstate) recua para a escolha do treino sem fechar o modal
    fireEvent(window, new PopStateEvent('popstate'));
    expect(within(logDialog).getByRole('heading', { name: /Qual foi o treino\?/i })).toBeInTheDocument();
    fireEvent.click(within(logDialog).getAllByRole('option')[0]);

    expect(within(logDialog).getByText(/Fator MET/i)).toBeInTheDocument();
    expect(within(logDialog).getByText(/Batimento Est\./i)).toBeInTheDocument();
    expect(within(logDialog).queryByText(/~/)).not.toBeInTheDocument();
    expect(within(logDialog).getByRole('radio', { name: 'Intensa' })).toBeInTheDocument();
    expect(within(logDialog).queryByRole('radio', { name: 'Vigorosa' })).not.toBeInTheDocument();

    fireEvent.change(within(logDialog).getByLabelText(/Duração personalizada/i), {
      target: { value: '60' },
    });
    fireEvent.click(within(logDialog).getByRole('button', { name: /Mais opções \(opcional\)/i }));
    fireEvent.click(within(logDialog).getByRole('button', { name: 'Quadríceps' }));
    fireEvent.click(within(logDialog).getByRole('button', { name: 'Posterior de coxa' }));
    fireEvent.click(within(logDialog).getByRole('button', { name: 'Glúteos' }));
    expect(within(logDialog).getByRole('status')).toHaveTextContent(/fadiga recente/i);
    fireEvent.click(within(logDialog).getByRole('button', { name: /Registrar exercício/i }));

    await waitFor(() => {
      expect(screen.getByText(/Meta semanal — 1 de 5 dias/i)).toBeInTheDocument();
      expect(screen.queryByText('#02054')).not.toBeInTheDocument();
    });

    // Performance exibe radar + resumo compacto de 6 grupos por padrão, expande os 20 grupos ao clicar e alterna Atividade | Recuperação
    expect(screen.getByText('3/20 grupos')).toBeInTheDocument();
    const subgroupsList = screen.getByRole('list', { name: /Principais grupos musculares/i });
    expect(within(subgroupsList).getAllByRole('listitem')).toHaveLength(6);
    fireEvent.click(screen.getByRole('button', { name: /Ver todos os 20 grupos/i }));
    const fullSubgroupsList = screen.getByRole('list', { name: /20 grupos musculares/i });
    expect(within(fullSubgroupsList).getAllByRole('listitem')).toHaveLength(20);

    const recoveryTab = screen.getByRole('tab', { name: 'Recuperação' });
    fireEvent.click(recoveryTab);
    expect(recoveryTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getAllByText('Fadiga').length).toBeGreaterThanOrEqual(3);

    // 4. Registra Corrida via Etapa 1 -> Etapa 2 com duração unificada e distância (30 min / 5 km)
    fireEvent.click(screen.getByRole('button', { name: /Registrar agora/i }));
    const runDialog = await screen.findByRole('dialog');
    fireEvent.click(within(runDialog).getByRole('button', { name: 'Corrida' }));
    fireEvent.click(within(runDialog).getAllByRole('option')[0]);

    const durationInput = within(runDialog).getByLabelText(/Duração personalizada/i) as HTMLInputElement;
    expect(durationInput.value).toBe('45');
    fireEvent.click(within(runDialog).getByRole('button', { name: 'Aumentar duração' }));
    expect(durationInput.value).toBe('50');
    fireEvent.click(within(runDialog).getByRole('button', { name: 'Diminuir duração' }));
    expect(durationInput.value).toBe('45');
    fireEvent.change(durationInput, {
      target: { value: '30' },
    });
    fireEvent.click(within(runDialog).getByRole('button', { name: /Mais opções \(opcional\)/i }));
    fireEvent.change(within(runDialog).getByLabelText(/Distância percorrida/i), {
      target: { value: '5' },
    });
    fireEvent.click(within(runDialog).getByRole('button', { name: /Registrar exercício/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Memórias já exibe os detalhes do dia selecionado abaixo do grid de 14 dias e abre modal mensal em "Ver tudo"
    expect(await screen.findByText('6:00 min/km')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Ver tudo/i }));
    expect(await screen.findByRole('heading', { name: /Memórias do mês/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Fechar calendário mensal/i }));

    // 5. Cria treino personalizado sem informar MET e registra com kcal manual opcional (600 kcal)
    fireEvent.click(screen.getByRole('button', { name: /Registrar agora/i }));
    const customDialog = await screen.findByRole('dialog');
    fireEvent.click(within(customDialog).getByRole('button', { name: /Criar novo/i }));
    fireEvent.change(within(customDialog).getByLabelText('Nome do treino'), {
      target: { value: 'Beach Tennis' },
    });
    fireEvent.click(within(customDialog).getByRole('button', { name: 'Intensa' }));
    fireEvent.click(within(customDialog).getByRole('button', { name: 'Usar este treino' }));

    expect(await within(customDialog).findByText('Beach Tennis')).toBeInTheDocument();

    fireEvent.change(within(customDialog).getByLabelText(/Duração personalizada/i), {
      target: { value: '60' },
    });
    fireEvent.click(within(customDialog).getByRole('button', { name: /Mais opções \(opcional\)/i }));
    fireEvent.change(within(customDialog).getByLabelText(/Calorias manuais \(opcional\)/i), {
      target: { value: '600' },
    });
    fireEvent.click(within(customDialog).getByRole('button', { name: /Registrar exercício/i }));

    // 6. Valida título limpo do exercício, músculos ocultos atrás de "Mostrar detalhes", exclusão e ausência do botão copiar
    expect((await screen.findAllByText(/~600 kcal/i)).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByRole('button', { name: /Repetir treino/i })).not.toBeInTheDocument();
    expect(screen.getByText('Musculação')).toBeInTheDocument();
    expect(screen.queryByText(/hipertrofia/i)).not.toBeInTheDocument();

    const detailsToggles = screen.getAllByRole('button', { name: /Mostrar detalhes/i });
    expect(detailsToggles.length).toBeGreaterThanOrEqual(1);
    fireEvent.click(detailsToggles[0]);
    expect(screen.getByRole('button', { name: /Ocultar detalhes/i })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });

  it('mantém /habitos limpo, redireciona /habitos?tab=exercises para /exercicios e exibe métricas 7d/30d/90d sem alterar meta alimentar', async () => {
    const today = toLocalISODate();
    const daysAgo1 = shiftISODate(today, -1);
    const daysAgo20 = shiftISODate(today, -20);
    const daysAgo60 = shiftISODate(today, -60);

    const profileService = new ProfileNutritionService(bundle.repositories.profilePlans);
    const { metrics, scenarios } = await profileService.calculateAndSaveProfile(userId, {
      sex: 'male',
      ageYears: 30,
      weightKg: 80,
      heightCm: 178,
      activityLevel: 'moderate',
      goal: 'maintenance',
    });
    const planBefore = await profileService.activateScenario(userId, metrics, scenarios[0]);

    const weightService = new WeightTrackingService(
      bundle.repositories.weightEntries,
      bundle.repositories.profilePlans,
      bundle.repositories.preferences,
    );
    await weightService.recordWeight(userId, { date: daysAgo1, weightKg: 80, notes: null });

    const exerciseService = new ExerciseService({
      exerciseEntries: bundle.repositories.exerciseEntries,
      customExercises: bundle.repositories.customExercises,
      weightEntries: bundle.repositories.weightEntries,
      profilePlans: bundle.repositories.profilePlans,
      preferences: bundle.repositories.preferences,
    });

    await exerciseService.logCompendiumExercise({
      userId,
      date: daysAgo1,
      compendiumCode: '02050', // 6.0 MET -> 60 min * 80 kg = 480 kcal
      durationMinutes: 60,
    });
    await exerciseService.logCompendiumExercise({
      userId,
      date: daysAgo20,
      compendiumCode: '12050', // 9.3 MET -> 30 min * 80 kg = 372 kcal
      durationMinutes: 30,
      distanceKm: 5,
    });
    await exerciseService.logCompendiumExercise({
      userId,
      date: daysAgo60,
      compendiumCode: '17190', // 3.8 MET -> 45 min * 80 kg = 228 kcal
      durationMinutes: 45,
      distanceKm: 3.5,
    });

    // Compatibilidade: /habitos?tab=exercises redireciona para /exercicios
    const redirectView = renderApp('/habitos?tab=exercises');
    expect(await screen.findByRole('heading', { name: 'Exercícios', level: 1 })).toBeInTheDocument();
    redirectView.unmount();

    renderApp('/evolucao?tab=habits');

    // Expande histórico completo em Evolução -> Hábitos para exibir Exercícios (7 / 30 / 90 dias)
    fireEvent.click(await screen.findByRole('button', { name: /Ver histórico completo/i }));

    // 7 dias: apenas a sessão de Musculação (60 min, ~480 kcal)
    expect(await screen.findByRole('heading', { name: 'Exercícios (7 dias)' })).toBeInTheDocument();
    expect(screen.getByText('~480 kcal')).toBeInTheDocument();
    expect(screen.getByText('Musculação e Força')).toBeInTheDocument();

    // 30 dias: soma Corrida (480 + 372 = 852 kcal)
    fireEvent.click(screen.getByRole('button', { name: '30 dias' }));
    expect(await screen.findByRole('heading', { name: 'Exercícios (30 dias)' })).toBeInTheDocument();
    expect(screen.getByText('~852 kcal')).toBeInTheDocument();
    expect(screen.getByText('Corrida')).toBeInTheDocument();

    // 90 dias: soma Caminhada (852 + 228 = 1.080 kcal)
    fireEvent.click(screen.getByRole('button', { name: '90 dias' }));
    expect(await screen.findByRole('heading', { name: 'Exercícios (90 dias)' })).toBeInTheDocument();
    expect(screen.getByText('~1.080 kcal')).toBeInTheDocument();
    expect(screen.getByText('Caminhada')).toBeInTheDocument();

    // Confirma que a meta alimentar permanece intacta
    const planAfter = await profileService.getActivePlan(userId);
    expect(planAfter?.targetCalories).toBe(planBefore.targetCalories);
  });

  it('configura rotina semanal recorrente, pré-seleciona músculos em "Seu treino de hoje" e respeita o Modo Simplificado sem aba Recuperação', async () => {
    const today = toLocalISODate();
    const [year, month, day] = today.split('-').map(Number);
    const todayDow = new Date(year, month - 1, day).getDay();

    const prefs = await bundle.repositories.preferences.getPreferences();
    await bundle.repositories.preferences.savePreferences({
      ...prefs,
      uiPreferencesByUser: {
        ...(prefs.uiPreferencesByUser ?? {}),
        [userId]: {
          onboardingCompleted: true,
          interfaceMode: 'standard',
          weeklyExerciseRoutine: {
            [todayDow]: {
              kind: 'workout',
              muscles: ['upper_chest', 'triceps'],
              label: 'Push do dia',
            },
          },
        },
      },
    });

    const standardView = renderApp('/exercicios');
    expect((await screen.findAllByText('Push do dia')).length).toBeGreaterThanOrEqual(1);
    const suggestionSection = screen.getByRole('region', {
      name: /Sugestão do dia e resumo semanal/i,
    });
    expect(
      within(suggestionSection).queryByText('Peitoral médio e superior'),
    ).not.toBeInTheDocument();
    expect(within(suggestionSection).getByRole('button', { name: /Rotina semanal/i })).toBeInTheDocument();

    // Tocar em "Registrar agora" abre o modal e pré-seleciona os subgrupos programados com aviso de fadiga
    fireEvent.click(screen.getByRole('button', { name: /Registrar agora/i }));
    const logDialog = await screen.findByRole('dialog');
    fireEvent.click(within(logDialog).getAllByRole('option')[0]);
    fireEvent.click(within(logDialog).getByRole('button', { name: /Mais opções \(opcional\)/i }));
    expect(within(logDialog).getByRole('button', { name: 'Peitoral médio e superior' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(logDialog).getByRole('status')).toHaveTextContent(/fadiga recente/i);
    fireEvent.click(within(logDialog).getByRole('button', { name: /Registrar exercício/i }));

    expect(await screen.findByText('Treino de hoje concluído')).toBeInTheDocument();
    standardView.unmount();

    // Agora ativa Modo Simplificado em viewport mobile (<= 768px)
    const originalMatchMedia = window.matchMedia;
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn((query: string) => ({
        matches: query.includes('max-width: 767px') || query.includes('max-width: 768px'),
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    try {
      const updatedPrefs = await bundle.repositories.preferences.getPreferences();
      await bundle.repositories.preferences.savePreferences({
        ...updatedPrefs,
        uiPreferencesByUser: {
          ...(updatedPrefs.uiPreferencesByUser ?? {}),
          [userId]: {
            ...(updatedPrefs.uiPreferencesByUser?.[userId] ?? {}),
            interfaceMode: 'simplified',
          },
        },
      });

      renderApp('/exercicios');
      expect(await screen.findByText(/\/10 grupos/i)).toBeInTheDocument();
      expect(screen.queryByRole('tab', { name: 'Recuperação' })).not.toBeInTheDocument();
      expect(screen.queryByText('Peitoral médio e superior')).not.toBeInTheDocument();

      // Detalhes do exercício no Modo Simplificado ocultam pill MET, Fator MET e os 3 cards inferiores
      fireEvent.click(screen.getByRole('button', { name: /Registrar agora/i }));
      const simpleLogDialog = await screen.findByRole('dialog');
      fireEvent.click(within(simpleLogDialog).getAllByRole('option')[0]);

      expect(within(simpleLogDialog).getByText('Gasto por minuto')).toBeInTheDocument();
      expect(within(simpleLogDialog).getByText('Duração total')).toBeInTheDocument();
      expect(within(simpleLogDialog).getByText('Nível de esforço')).toBeInTheDocument();
      expect(within(simpleLogDialog).queryByText(/\bMET\b/i)).not.toBeInTheDocument();
      expect(within(simpleLogDialog).queryByText(/Fator MET/i)).not.toBeInTheDocument();
      expect(within(simpleLogDialog).queryByText(/Batimento Est\./i)).not.toBeInTheDocument();
      expect(within(simpleLogDialog).queryByText(/^Impacto$/i)).not.toBeInTheDocument();
      expect(within(simpleLogDialog).queryByText(/^Tipo$/i)).not.toBeInTheDocument();
    } finally {
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: originalMatchMedia,
      });
    }
  });

  it('v1.34.0: exibe Score de Exercícios no topo, resumo vs edição na Rotina e atalhos Registrar treino da rotina', async () => {
    const today = toLocalISODate();
    const [year, month, day] = today.split('-').map(Number);
    const todayDow = new Date(year, month - 1, day).getDay();

    const prefs = await bundle.repositories.preferences.getPreferences();
    await bundle.repositories.preferences.savePreferences({
      ...prefs,
      uiPreferencesByUser: {
        ...(prefs.uiPreferencesByUser ?? {}),
        [userId]: {
          onboardingCompleted: true,
          interfaceMode: 'standard',
          weeklyExerciseRoutine: {
            [todayDow]: {
              kind: 'workout',
              muscles: ['upper_chest', 'triceps'],
              label: 'Treino A - Peito',
            },
          },
        },
      },
    });

    renderApp('/exercicios');

    // Card compacto de Score no topo com link para /scores
    const scoreLink = await screen.findByRole('link', { name: /Score de Exercícios/i });
    expect(scoreLink).toHaveAttribute('href', '/scores');

    // Abre Rotina semanal -> dia já configurado aparece em modo resumo (Editar / Remover), sem formulário aberto
    fireEvent.click(screen.getByRole('button', { name: /Rotina semanal/i }));
    const routineDialog = await screen.findByRole('dialog');
    expect(within(routineDialog).getByText('Treino A - Peito')).toBeInTheDocument();
    expect(within(routineDialog).getByRole('button', { name: /^Editar$/i })).toBeInTheDocument();
    expect(within(routineDialog).getByRole('button', { name: /^Remover$/i })).toBeInTheDocument();
    expect(within(routineDialog).queryByLabelText(/Nome da divisão/i)).not.toBeInTheDocument();
    expect(within(routineDialog).getByText('Atalho de adição rápida')).toBeInTheDocument();

    fireEvent.click(within(routineDialog).getByRole('button', { name: /^Editar$/i }));
    expect(within(routineDialog).getByLabelText(/Nome da divisão/i)).toBeInTheDocument();
    fireEvent.click(within(routineDialog).getByRole('button', { name: /Fechar rotina semanal/i }));

    // Em Memórias: atalho "Registrar treino da rotina" abre direto na tela de detalhes
    const memoriesSection = screen.getByRole('region', { name: /Memórias de treinos/i });
    fireEvent.click(within(memoriesSection).getByRole('button', { name: /Registrar treino da rotina/i }));
    const detailsDialog = await screen.findByRole('dialog');
    expect(within(detailsDialog).getByRole('button', { name: /Registrar exercício/i })).toBeInTheDocument();
    fireEvent.click(within(detailsDialog).getByRole('button', { name: /Fechar registro de treino/i }));

    // No modal de Registrar treino (etapa pick): atalho superior "Registrar treino da rotina" também abre detalhes
    fireEvent.click(screen.getByRole('button', { name: /Registrar agora/i }));
    const pickDialog = await screen.findByRole('dialog');
    fireEvent.click(within(pickDialog).getByRole('button', { name: /Registrar treino da rotina/i }));
    expect(within(pickDialog).getByRole('button', { name: /Registrar exercício/i })).toBeInTheDocument();
  });
});
