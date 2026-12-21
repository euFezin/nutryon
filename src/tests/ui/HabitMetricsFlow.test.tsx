import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '@/app/App';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { PersistenceProvider } from '@/app/providers/PersistenceProvider';
import { AuthService } from '@/application/AuthService';
import { DailyHabitService } from '@/application/DailyHabitService';
import { WeightTrackingService } from '@/application/WeightTrackingService';
import { shiftISODate, toLocalISODate } from '@/domain/tracker/dateUtils';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('Fluxo Métricas Consolidadas de Hábitos (/habitos -> /evolucao?tab=habits) (Etapa 2 — v1.12.0)', () => {
  let bundle: LocalPersistenceBundle;
  let userId: string;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_habit_metrics_ui_${crypto.randomUUID()}`);

    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    const registered = await auth.register({
      name: 'Camila Dias',
      email: 'camila@nutryon.app',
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

  it('navega de /habitos para a aba Métricas de hábitos, exibe estado vazio, alterna entre 7/30/90 dias e recalcula ao personalizar metas', async () => {
    const today = toLocalISODate();
    const daysAgo2 = shiftISODate(today, -2);
    const daysAgo20 = shiftISODate(today, -20);
    const daysAgo60 = shiftISODate(today, -60);

    // 1. Sem registros: navega via link discreto em /habitos -> /evolucao?tab=habits e vê estado vazio
    const firstRender = renderApp('/habitos');
    fireEvent.click(
      await screen.findByRole('link', { name: /Ver métricas de 7, 30 e 90 dias em Evolução/i }),
    );

    expect(
      await screen.findByRole('heading', { name: /^Meus Hábitos$/i }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(/Nenhum hábito registrado nos últimos 7 dias/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Registre ao menos 2 pesagens no período/i)).toBeInTheDocument();
    firstRender.unmount();

    // 2. Popula registros distribuídos nas janelas de 7d, 30d e 90d
    const habitService = new DailyHabitService(
      bundle.repositories.dailyHabits,
      bundle.repositories.profilePlans,
      bundle.repositories.preferences,
    );
    const weightService = new WeightTrackingService(
      bundle.repositories.weightEntries,
      bundle.repositories.profilePlans,
      bundle.repositories.preferences,
    );

    // Dentro de 7d (2 dias atrás): 2000 ml, 7.5 h, 9000 passos
    await habitService.setWaterMl(userId, daysAgo2, 2000);
    await habitService.setSleepHours(userId, daysAgo2, 7.5);
    await habitService.setSteps(userId, daysAgo2, 9000);

    // Dentro de 30d (20 dias atrás): 3000 ml, 6.5 h, 5000 passos
    await habitService.setWaterMl(userId, daysAgo20, 3000);
    await habitService.setSleepHours(userId, daysAgo20, 6.5);
    await habitService.setSteps(userId, daysAgo20, 5000);

    // Dentro de 90d (60 dias atrás): 4000 ml, 8 h, 10000 passos
    await habitService.setWaterMl(userId, daysAgo60, 4000);
    await habitService.setSleepHours(userId, daysAgo60, 8);
    await habitService.setSteps(userId, daysAgo60, 10000);

    // Pesagens na janela de 30d e 90d
    await weightService.recordWeight(userId, { date: daysAgo20, weightKg: 71.5 });
    await weightService.recordWeight(userId, { date: today, weightKg: 70.2 });

    // Refeição direta em meal_logs para cruzar calorias sem tocar catálogos
    await bundle.repositories.mealLogs.save({
      id: `${userId}:${daysAgo2}`,
      userId,
      date: daysAgo2,
      meals: [
        {
          id: 'meal-lunch',
          name: 'Almoço',
          slot: 'lunch',
          items: [
            {
              id: 'item-1',
              foodId: 'taco-1',
              foodSource: 'taco',
              foodName: 'Alimento teste',
              grams: 200,
              kcal: 1850,
              proteinG: 120,
              carbsG: 200,
              fatG: 50,
              addedAt: `${daysAgo2}T12:00:00.000Z`,
            },
          ],
        },
      ],
      updatedAt: `${daysAgo2}T12:00:00.000Z`,
    });

    renderApp('/evolucao?tab=habits');

    // Janela padrão 7 dias: média 2.000 ml, 7h 30min, 9.000 passos, 1.850 kcal
    expect((await screen.findAllByText('2.000 ml')).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('7h 30min')).toBeInTheDocument();
    expect(screen.getAllByText('9.000').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('1.850 kcal')).toBeInTheDocument();

    // Troca para 30 dias -> média água (2000+3000)/2 = 2.500 ml, variação peso -1,3 kg, expande histórico completo
    fireEvent.click(screen.getByRole('button', { name: '30 dias' }));
    expect((await screen.findAllByText('2.500 ml')).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Peso: -1,3 kg/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Ver histórico completo/i }));
    expect(screen.getByText(/Evolução por blocos semanais/i)).toBeInTheDocument();

    // Troca para 90 dias -> média água (2000+3000+4000)/3 = 3.000 ml, total 9,0 L
    fireEvent.click(screen.getByRole('button', { name: '90 dias' }));
    expect((await screen.findAllByText('3.000 ml')).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/9,0 L/i)).toBeInTheDocument();

    // Personaliza metas de referência (sono: 8 h, passos: 10.000) e verifica atualização imediata dos badges
    fireEvent.click(
      screen.getByRole('button', { name: /Ajustar metas de referência \(sono e passos\)/i }),
    );
    fireEvent.change(screen.getByLabelText(/^Meta de sono/i), { target: { value: '8' } });
    fireEvent.change(screen.getByLabelText(/^Meta de passos/i), { target: { value: '10000' } });
    fireEvent.click(screen.getByRole('button', { name: /Salvar referências/i }));

    await waitFor(() => {
      expect(screen.getByText('Meta: 8 h')).toBeInTheDocument();
      expect(screen.getByText('Meta: 10.000')).toBeInTheDocument();
    });
  });
});
