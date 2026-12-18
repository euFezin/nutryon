import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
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
    expect(screen.queryByText(/Ref\. OMS: ≥ 150 min\/sem/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Registrar primeiro treino' })).toBeInTheDocument();

    // 2. Ajusta meta semanal configurável no rodapé expansível do card Ritmo (4x -> 5x)
    const goalBtn = screen.getByRole('button', { name: /Meta: 4x\/sem/i });
    expect(goalBtn).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(goalBtn);
    expect(goalBtn).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(screen.getByRole('button', { name: '5x' }));
    expect(await screen.findByText('0 / 5 dias')).toBeInTheDocument();

    // 3. Sem peso cadastrado: exibe aviso transparente e registra musculação com multi-select de grupos musculares
    expect(screen.getByText(/Sem peso corporal cadastrado/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Quadríceps' }));
    fireEvent.click(screen.getByRole('button', { name: 'Posterior' }));
    fireEvent.click(screen.getByRole('button', { name: 'Glúteos' }));
    fireEvent.change(screen.getByLabelText('Duração (obrigatória)'), {
      target: { value: '60' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar exercício' }));

    await waitFor(() => {
      expect(screen.getByText('1 / 5 dias')).toBeInTheDocument();
      expect(screen.queryByText('#02054')).not.toBeInTheDocument();
      expect(screen.queryByText('Repetir treino recente (1 clique)')).not.toBeInTheDocument();
      expect(
        screen.getByRole('heading', { name: /Equilíbrio Muscular · Últimos 7 dias/i }),
      ).toBeInTheDocument();
      expect(screen.getByText('3/10 grupos estimulados')).toBeInTheDocument();
    });

    // 4. Corrida com distância exibe pace calculado automaticamente (30 min / 5 km = 6:00 min/km)
    fireEvent.change(screen.getByLabelText('Pesquisar atividade'), {
      target: { value: '12050' },
    });
    fireEvent.click(await screen.findByRole('option', { name: /Corrida em ritmo constante/i }));
    fireEvent.change(screen.getByLabelText('Duração (obrigatória)'), {
      target: { value: '30' },
    });
    fireEvent.change(screen.getByLabelText('Distância (opcional)'), {
      target: { value: '5' },
    });
    expect(screen.getByText('6:00 min/km')).toBeInTheDocument();

    // 5. Cria atividade personalizada e registra com peso manual pontual (80 kg -> 600 kcal)
    fireEvent.click(screen.getByRole('tab', { name: /Meus exercícios/i }));
    fireEvent.click(screen.getByRole('button', { name: /Nova atividade/i }));

    fireEvent.change(screen.getByLabelText('Nome da atividade'), {
      target: { value: 'Beach Tennis' },
    });
    fireEvent.change(screen.getByLabelText('Intensidade referencial'), {
      target: { value: 'vigorous' }, // referência 7.5 MET
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar atividade personalizada' }));

    expect(await screen.findByRole('option', { name: /Beach Tennis/i })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Duração (obrigatória)'), {
      target: { value: '60' },
    });
    fireEvent.change(screen.getByLabelText(/Peso pontual para esta estimativa/i), {
      target: { value: '80' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar exercício' }));

    await waitFor(() => {
      expect(screen.getByText(/~600 kcal \(informativo\)/i)).toBeInTheDocument();
    });

    // 6. Duplica exercício registrado e desfaz pelo toast
    const duplicateBtn = screen.getByRole('button', { name: /Duplicar exercício Beach Tennis/i });
    fireEvent.click(duplicateBtn);
    expect(await screen.findByText('Treino duplicado')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getAllByText(/~600 kcal \(informativo\)/i)).toHaveLength(2);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }));
    await waitFor(() => {
      expect(screen.getAllByText(/~600 kcal \(informativo\)/i)).toHaveLength(1);
    });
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
});
