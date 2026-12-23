import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '@/app/App';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { PersistenceProvider } from '@/app/providers/PersistenceProvider';
import { AuthService } from '@/application/AuthService';
import { CalorieTrackerService } from '@/application/CalorieTrackerService';
import { DailyHabitService } from '@/application/DailyHabitService';
import { toLocalISODate } from '@/domain/tracker/dateUtils';
import {
  createLocalPersistence,
  type LocalPersistenceBundle,
} from '@/persistence/local/createLocalPersistence';

describe('Resumo Diário em 2 passos (banner do Painel e hub Perfil)', () => {
  let bundle: LocalPersistenceBundle;
  let userId: string;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    bundle = createLocalPersistence(`nutryon_summary_modal_${crypto.randomUUID()}`);

    const auth = new AuthService(bundle.repositories, { pbkdf2Iterations: 1_000 });
    const registered = await auth.register({
      name: 'Rafael Souza',
      email: 'rafael@nutryon.app',
      password: 'Password123',
      confirmPassword: 'Password123',
      acceptTerms: true,
      persistAcrossRestarts: true,
    });
    userId = registered.id;

    const today = toLocalISODate();
    const prefs = await bundle.repositories.preferences.getPreferences();
    await bundle.repositories.preferences.savePreferences({
      ...prefs,
      uiPreferencesByUser: {
        ...(prefs.uiPreferencesByUser ?? {}),
        [userId]: {
          onboardingCompleted: true,
          lastStreakPopupDate: today,
        },
      },
    });
  });

  afterEach(async () => {
    vi.useRealTimers();
    await bundle.dbClient.close();
  });

  it('oculta banner no Painel fora da janela (14:00) e abre fluxo em 2 passos via Perfil', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 22, 14, 0, 0));

    const today = toLocalISODate();
    const tracker = new CalorieTrackerService(
      bundle.repositories.mealLogs,
      bundle.repositories.foodCatalog,
      bundle.repositories.customFoods,
      bundle.repositories.tbcaCatalog,
    );
    const habits = new DailyHabitService(
      bundle.repositories.dailyHabits,
      bundle.repositories.profilePlans,
      bundle.repositories.preferences,
    );

    await tracker.addFoodToMeal(userId, today, 'meal-lunch', 'taco-1', 150);
    await habits.addWaterMl(userId, today, 500);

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
    expect(screen.queryByRole('region', { name: /Resumo noturno do dia/i })).not.toBeInTheDocument();

    // Acesso via tela de Perfil -> Resumo diário
    fireEvent.click(screen.getByRole('link', { name: /^Perfil$/i }));
    const openSummaryBtn = await screen.findByRole('button', { name: /Resumo diário/i });
    fireEvent.click(openSummaryBtn);

    const dialog = await screen.findByRole('dialog');
    expect(
      await within(dialog).findByRole('heading', { name: /Onde você mandou bem/i }),
    ).toBeInTheDocument();
    expect(
      await within(dialog).findByText(/Primeira refeição registrada/i),
    ).toBeInTheDocument();
    expect(within(dialog).getByText(/Acompanhamento ativo/i)).toBeInTheDocument();

    // Sem aba de Semana e sem selos de IA
    expect(within(dialog).queryByRole('tab', { name: /Semana/i })).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/Powered by AI/i)).not.toBeInTheDocument();

    // Avança para o passo 2 ("No que focar agora")
    fireEvent.click(within(dialog).getByRole('button', { name: /Avançar para No que focar agora/i }));
    expect(
      await within(dialog).findByRole('heading', { name: /No que focar agora/i }),
    ).toBeInTheDocument();
    expect(within(dialog).getByText(/Completar hidratação:/i)).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: /^Bora lá!$/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('exibe o banner "Seu resumo diário está pronto!" no Painel entre 21:00 e 23:59 e abre o modal', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 22, 21, 30, 0));

    render(
      <PersistenceProvider repositories={bundle.repositories}>
        <AuthProvider pbkdf2Iterations={1_000}>
          <MemoryRouter initialEntries={['/dashboard']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </PersistenceProvider>,
    );

    const nightlyCard = await screen.findByRole('region', { name: /Resumo noturno do dia/i });
    fireEvent.click(
      within(nightlyCard).getByRole('button', { name: /Seu resumo diário está pronto!/i }),
    );

    const dialog = await screen.findByRole('dialog');
    expect(
      await within(dialog).findByRole('heading', { name: /Onde você mandou bem/i }),
    ).toBeInTheDocument();
  });
});
