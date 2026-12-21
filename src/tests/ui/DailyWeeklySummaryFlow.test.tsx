import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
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

describe('Modal de Resumo Diário e Semanal (v1.24.0)', () => {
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
    await bundle.dbClient.close();
  });

  it('abre o Resumo pelo Painel padrão, exibe Hoje e alterna para Semana', async () => {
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

    const summaryBtn = await screen.findByRole('button', { name: /^Resumo$/i });
    fireEvent.click(summaryBtn);

    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText(/Destaques do dia/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/1 refeição registrada hoje/i)).toBeInTheDocument();
    expect(within(dialog).getByText('500 ml')).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('tab', { name: /^Semana$/i }));
    expect(await within(dialog).findByText(/Dias ativos na semana/i)).toBeInTheDocument();
    expect(within(dialog).getByText('1 / 7')).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: /^Fechar$/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
